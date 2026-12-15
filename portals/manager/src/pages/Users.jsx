import { useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import {
  api,
  getUsers,
  addUser,
  updateUser,
  deleteUser,
} from "@manager/api/client.js";
import { useFetch } from "@shared/hooks/useFetch.js";
import { usePagination } from "@shared/hooks/usePagination.js";
import Pagination from "@shared/components/ui/Pagination/Pagination.jsx";
import { useAuth } from "@manager/context/AuthContext.jsx";
import { useLive } from "@manager/context/LiveContext.jsx";
import { isValidContactPhone, isValidEmail, validateFullName } from "@shared/utils/validation.js";

const emptyForm = {
  name: "",
  email: "",
  role: "Driver",
  team: "",
  status: "Active",
  location: "",
  phone: "",
  facilityId: "",
};

export default function Users() {
  const { user: currentUser } = useAuth();
  const { showToast } = useLive();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { data: facilities } = useFetch(api, "/facilities");
  const { data: destinationAuditors } = useFetch(api, "/destination-auditors");
  const {
    pageItems: pagedUsers,
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    setPage,
  } = usePagination(users, { pageSize: 15 });

  async function loadUsers() {
    try {
      setError("");
      const data = await getUsers();
      setUsers(data);
    } catch (err) {
      setError(err.message || "Users load nahi ho paaye.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  function openAddForm() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setError("");
    setShowForm(true);
  }

  function startEdit(user) {
    setEditingId(user.id);
    setForm({
      name: user.name || "",
      email: user.email || "",
      role: user.role === "Worker" ? "Driver" : (user.role || "Driver"),
      team: user.team || "",
      status: user.status || "Active",
      location: user.location || "",
      phone: user.phone || "",
      facilityId: user.facilityId || user.hospitalId || "",
    });
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    setError("");
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => {
      if (name === "name" && currentUser.companyId && ["Worker", "Driver"].includes(current.role) && !editingId) {
        const suffix = currentUser.companyId.toLowerCase();
        const localName = value.toLowerCase().trim().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");
        return { ...current, name: value, email: localName ? `${localName}.${suffix}@example.com` : "" };
      }
      return { ...current, [name]: value };
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    const nameErr = validateFullName(form.name, 2);
    if (nameErr) {
      setError(nameErr);
      return;
    }
    if (!isValidEmail(form.email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!isValidContactPhone(form.phone)) {
      setError("Please enter a valid contact phone number.");
      return;
    }
    setSaving(true);
    setError("");
    const wasEditing = Boolean(editingId);
    const savedName = form.name;

    try {
      const facility = form.role === "Auditor"
        ? facilities?.find((entry) => entry.id === form.facilityId)
        : null;
      if (form.role === "Auditor" && !facility) {
        throw new Error("Select the facility this auditor is responsible for.");
      }
      const companyId = currentUser.companyId?.toUpperCase() || "CG-001";
      const driverIdPrefix = `DR-${companyId}-`;
      const nextCompanyDriverNumber = users.reduce((max, entry) => {
        const id = String(entry.id || "");
        const sequence = id.startsWith(driverIdPrefix) ? Number(id.slice(driverIdPrefix.length)) : 0;
        return Math.max(max, sequence || 0);
      }, 0) + 1;
      const isDriverRole = ["Worker", "Driver"].includes(form.role);
      const userId = form.role === "Auditor" ? facility.id : (editingId || (currentUser.companyId && isDriverRole
        ? `DR-${companyId}-${String(nextCompanyDriverNumber).padStart(2, "0")}`
        : `usr-${Date.now()}`));
      const userPayload = form.role === "Auditor"
        ? {
            ...form,
            id: userId,
            facilityId: facility.id,
            facilityName: facility.name,
            facilityType: facility.facilityType || facility.type,
            hospitalId: facility.type === "Hospital" ? facility.id : "",
            hospitalName: facility.type === "Hospital" ? facility.name : "",
            location: facility.location,
            locationId: facility.locationId,
          }
        : { ...form, id: userId, ...(isDriverRole ? { accountId: userId } : {}) };

      if (editingId) {
        const previous = users.find((user) => user.id === editingId);
        const previousFacilityId = previous?.facilityId || previous?.hospitalId;
        if (previous?.role === "Auditor" && previousFacilityId && previousFacilityId !== userPayload.facilityId) {
          await api(`/facilities/${encodeURIComponent(previousFacilityId)}`, {
            method: "PATCH",
            body: { auditorId: "", auditorName: "" },
          });
          await deleteUser(editingId);
          await addUser(userPayload);
        } else {
          await updateUser(editingId, userPayload);
        }
      } else {
        await addUser(userPayload);
      }
      if (facility) {
        await api(`/facilities/${encodeURIComponent(facility.id)}`, {
          method: "PATCH",
          body: { auditorId: userId, auditorName: form.name },
        });
      }

      closeForm();
      await loadUsers();
      const roleWord = form.role === "Worker" ? "Driver" : form.role;
      showToast({ title: wasEditing ? `${roleWord} updated` : `${roleWord} added`, message: `${savedName} · ${userId}`, kind: "success" });
    } catch (err) {
      setError(err.message || "Could not save driver details.");
      showToast({ title: "Could not save driver", message: err.message, kind: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(user) {
    if (!window.confirm(`Remove driver/user profile for ${user.name}?`)) return;

    try {
      setError("");
      const facilityId = user.role === "Auditor" ? (user.facilityId || user.hospitalId) : null;
      if (facilityId) {
        await api(`/facilities/${encodeURIComponent(facilityId)}`, {
          method: "PATCH",
          body: { auditorId: "", auditorName: "" },
        });
      }
      await deleteUser(user.id);
      await loadUsers();
      showToast({ title: user.role === "Auditor" ? "Auditor removed" : "Driver removed", message: `${user.name} was removed from the roster.`, kind: "success" });
    } catch (err) {
      setError(err.message || "Could not remove driver.");
      showToast({ title: "Could not remove driver", message: err.message, kind: "error" });
    }
  }

  return (
    <div className="profiles-page">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <h1 className="h3 mb-1">Drivers &amp; Team</h1>
          <p className="text-secondary mb-0">
            {currentUser?.companyId ? `Your company drivers and auditors at shipment destinations · ${currentUser.companyId}` : "Manage Driver, Manager and Auditor profiles"}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-info d-inline-flex align-items-center gap-2"
          onClick={openAddForm}
        >
          <UserPlus size={16} strokeWidth={1.8} aria-hidden="true" />
          {currentUser?.companyId ? "Add driver" : "Add user"}
        </button>
      </div>

      {showForm && (
        <form className="card-box mb-4" onSubmit={handleSubmit}>
          <h2 className="card-title-text">
            {editingId ? "Edit driver" : currentUser?.companyId ? "Add driver" : "Add user"}
          </h2>

          <div className="profile-form-grid">
            <label>
              Full name
              <input
                className="form-control"
                name="name"
                value={form.name}
                onChange={handleChange}
                required
              />
            </label>

            <label>
              Email
              <input
                className="form-control"
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                required
                readOnly={Boolean(currentUser.companyId && !editingId)}
              />
              {currentUser.companyId && !editingId && <small className="text-secondary">Generated from the driver name and your company ID.</small>}
            </label>

            <label>
              Role
              <select
                className="form-select"
                name="role"
                value={form.role}
                onChange={handleChange}
                disabled={Boolean(currentUser.companyId)}
              >
                <option value="Driver">Driver</option>
                {!currentUser.companyId && <><option>Manager</option><option>Auditor</option></>}
              </select>
            </label>

            <label>
              Team
              <input
                className="form-control"
                name="team"
                value={form.team}
                onChange={handleChange}
                placeholder="e.g. Logistics"
              />
            </label>

            {form.role === "Auditor" && (
              <label>
                Receiving facility
                <select
                  className="form-select"
                  name="facilityId"
                  value={form.facilityId}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select a facility</option>
                  {(facilities || []).filter((entry) => !entry.auditorId || entry.auditorId === editingId).map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} · {entry.id}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label>
              Location
              <input
                className="form-control"
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="City, Country"
              />
            </label>

            <label>
              Phone
              <input
                className="form-control"
                name="phone"
                value={form.phone}
                onChange={handleChange}
              />
            </label>

            <label>
              Status
              <select
                className="form-select"
                name="status"
                value={form.status}
                onChange={handleChange}
              >
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </label>
          </div>

          {error && (
            <div className="alert alert-danger py-2 mt-3 mb-0">
              {error}
            </div>
          )}

          <div className="d-flex gap-2 mt-4">
            <button
              className="btn btn-info"
              type="submit"
              disabled={saving}
            >
              {saving
                ? "Saving…"
                : editingId
                  ? "Save changes"
                  : currentUser?.companyId ? "Add driver" : "Add user"}
            </button>

            <button
              className="btn btn-outline-secondary"
              type="button"
              onClick={closeForm}
              disabled={saving}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {currentUser?.companyId && <section className="card-box mt-4 mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
          <div>
            <h2 className="card-title-text mb-1">Destination auditors</h2>
            <p className="text-secondary small mb-0">Auditors responsible for facilities receiving your company’s shipments.</p>
          </div>
          <span className="badge facility-count-badge">{destinationAuditors?.length || 0} facilities</span>
        </div>
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead><tr><th>Auditor</th><th>Receiving destination</th><th>Auditor account ID</th><th>Facility ID</th></tr></thead>
            <tbody>
              {(destinationAuditors || []).map((auditor) => <tr key={auditor.facilityId}>
                <td><div className="fw-semibold">{auditor.name}</div><small className="text-secondary">{auditor.email || "Facility auditor"}</small></td>
                <td><div>{auditor.facilityName}</div><small className="text-secondary">{auditor.facilityType} · {auditor.location}</small></td>
                <td>{auditor.accountId || auditor.auditorId || "—"}</td>
                <td>{auditor.facilityId || "—"}</td>
              </tr>)}
            </tbody>
          </table>
          {destinationAuditors?.length === 0 && <p className="text-secondary text-center mt-3 mb-0">No destination auditors are linked to current shipments.</p>}
        </div>
      </section>}

      <section className="card-box">
        <h2 className="card-title-text">Driver profiles</h2>

        {error && !showForm && (
          <div className="alert alert-danger">{error}</div>
        )}

        {loading ? (
          <p className="text-secondary mb-0">Loading drivers…</p>
        ) : users.length === 0 ? (
          <p className="text-secondary mb-0">No drivers added yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Team</th>
                  <th>Company / facility</th>
                  <th>Driver ID</th>
                  <th>Status</th>
                  <th className="users-actions-heading">Actions</th>
                </tr>
              </thead>

              <tbody>
                {pagedUsers.map((user) => (
                  <tr key={user.id}>
                    <td>{user.name}</td>
                    <td>{user.email}</td>
                    <td>{["Worker", "Driver"].includes(user.role) ? "Driver" : user.role}</td>
                    <td>{user.team || "—"}</td>
                    <td>
                      {["Worker", "Driver"].includes(user.role) ? (user.companyName || user.team || "Company driver") :
                        user.role === "Auditor" ? (user.facilityName || user.hospitalName || "Facility") :
                        user.role === "Company Manager" ? (user.companyName || "—") : "—"}
                    </td>
                    <td>{["Worker", "Driver"].includes(user.role) ? user.id : "—"}</td>
                    <td>{user.status || "Active"}</td>
                    <td className="users-actions-cell">
                      <div className="d-flex justify-content-center gap-2">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-info"
                          onClick={() => startEdit(user)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleDelete(user)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              startIndex={startIndex}
              endIndex={endIndex}
              onPageChange={setPage}
              itemLabel="profiles"
            />
          </div>
        )}
      </section>
    </div>
  );
}
