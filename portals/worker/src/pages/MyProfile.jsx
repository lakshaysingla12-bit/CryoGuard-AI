import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useWorker } from "../context/WorkerContext.jsx";
import { useSettings } from "../context/SettingsContext.jsx";
import { getInitials } from "../../../../src/shared/utils/format.js";
import { isValidContactPhone, isValidEmail, validateFullName } from "../../../../src/shared/utils/validation.js";

export default function MyProfile() {
  const { worker, vehicle, updateWorker } = useWorker();
  const { showToast } = useSettings();

  const [form, setForm] = useState({
    name: worker?.name || "",
    email: worker?.email || "",
    phone: worker?.phone || "",
    location: worker?.location || "Mumbai",
  });
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      name: worker?.name || "",
      email: worker?.email || "",
      phone: worker?.phone || "",
      location: worker?.location || "Mumbai",
    });
  }, [worker?.name, worker?.email, worker?.phone, worker?.location]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSaved(false);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const cleanName = form.name.trim();
    const cleanEmail = form.email.trim();
    const cleanPhone = form.phone.trim();

    const nameErr = validateFullName(cleanName, 2);
    if (nameErr) {
      setError(nameErr);
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!isValidContactPhone(cleanPhone)) {
      setError("Please enter a valid contact phone number.");
      return;
    }

    setSaving(true);
    try {
      await updateWorker({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        location: form.location.trim(),
      });
      setSaved(true);
      showToast?.("Your driver profile has been updated.", "success");
    } catch (saveError) {
      setError(saveError.message || "Your driver profile could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const initials = getInitials(form.name || "DR");

  return (
    <div className="worker-my-profile">
      <div className="cg-page-header" style={{ marginBottom: "1.25rem" }}>
        <h1 className="cg-page-title">My Profile</h1>
        <p className="cg-page-subtitle">View and update your driver profile and vehicle assignment details</p>
      </div>

      <div
        className="cg-card-box"
        style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}
      >
        <div
          className="cg-user-avatar"
          style={{ width: "58px", height: "58px", fontSize: "1.1rem" }}
        >
          {initials}
        </div>
        <div>
          <h2 className="cg-card-title" style={{ marginBottom: "0.2rem" }}>
            {form.name || "Assigned Driver"}
          </h2>
          <div style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            {worker?.companyName || "Cold-Chain Fleet"} · {vehicle?.id || worker?.vehicleId || "TRK-01"}
          </div>
        </div>
      </div>

      <form className="cg-card-box" onSubmit={handleSubmit}>
        <h2 className="cg-card-title">Profile details</h2>

        <div className="worker-profile-grid">
          <label>
            <span>Full name</span>
            <input name="name" value={form.name} onChange={handleChange} required />
          </label>

          <label>
            <span>Email address</span>
            <input type="email" name="email" value={form.email} onChange={handleChange} required />
          </label>

          <label>
            <span>Role</span>
            <input value="Driver" readOnly />
          </label>

          <label>
            <span>Company</span>
            <input value={worker?.companyName || "Mumbai Coastal Protein Exports"} readOnly />
          </label>

          <label>
            <span>Login Account ID</span>
            <input value={worker?.accountId || worker?.id || "—"} readOnly />
          </label>

          {worker?.companyId && (
            <label>
              <span>Company ID</span>
              <input value={worker.companyId} readOnly />
            </label>
          )}

          <label>
            <span>Assigned Vehicle</span>
            <input value={vehicle?.id || worker?.vehicleId || "TRK-01"} readOnly />
          </label>

          <label>
            <span>Base Location</span>
            <input name="location" value={form.location} onChange={handleChange} />
          </label>

          <label>
            <span>Phone</span>
            <input name="phone" value={form.phone} onChange={handleChange} />
          </label>
        </div>

        {error && (
          <div style={{ color: "var(--cg-danger, #f87171)", fontSize: "0.875rem", marginTop: "0.85rem" }} role="alert">
            {error}
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginTop: "1.25rem" }}>
          <button type="submit" className="worker-primary-btn" disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </button>
          {saved && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "var(--cg-success, #4ade80)", fontSize: "0.85rem" }}>
              <CheckCircle2 size={15} /> Profile saved
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
