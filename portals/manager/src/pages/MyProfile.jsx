import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import {
  getMyProfile,
  updateMyProfile,
} from "@manager/api/client.js";
import { useAuth } from "@manager/context/AuthContext.jsx";
import { useLive } from "@manager/context/LiveContext.jsx";
import { getInitials } from "@shared/utils/format.js";
import { isValidContactPhone, isValidEmail, validateFullName } from "@shared/utils/validation.js";

export default function MyProfile() {
  const { user, updateCurrentUser } = useAuth();
  const { showToast } = useLive();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getMyProfile()
      .then((myProfile) => {
        if (!myProfile) {
          throw new Error("My Profile db.json mein nahi mili.");
        }

        setForm({
          ...myProfile,
          role: "Manager",
          team: myProfile.companyName || "Manager",
        });
      })
      .catch((err) => {
        console.error("My Profile load error:", err);
        setError(err.message || "Profile load nahi ho payi.");
      })
      .finally(() => setLoading(false));
  }, []);

  function change(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    setSaved(false);
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const nameErr = validateFullName(form?.name, 2);
    if (nameErr) {
      setError(nameErr);
      return;
    }
    if (!isValidEmail(form?.email)) {
      setError("Please enter a valid company email address.");
      return;
    }
    if (!isValidContactPhone(form?.phone)) {
      setError("Please enter a valid phone number.");
      return;
    }
    setSaving(true);
    setError("");
    setSaved(false);

    try {
      const updated = await updateMyProfile({
        ...form,
        role: "Manager",
        team: "Manager",
        avatar: getInitials(form.name),
      });

      setForm({
        ...updated,
        role: "Manager",
        team: updated.companyName || "Manager",
      });

      updateCurrentUser({ name: updated.name, email: updated.email, location: updated.location, phone: updated.phone });

      window.dispatchEvent(
        new CustomEvent("cryoguard-demo-profile-updated", {
          detail: {
            ...updated,
            role: "Manager",
            team: "Manager",
          },
        })
      );

      setSaved(true);
      showToast({ title: "Profile saved", message: "Your manager profile has been updated.", kind: "success" });
    } catch (err) {
      console.error("My Profile save error:", err);
      setError(err.message || "Profile save nahi ho payi.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="profiles-page">
        <div className="card-box text-secondary">
          Loading your profile…
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="profiles-page">
        <h1 className="h3 mb-3">My Profile</h1>
        <div className="alert alert-danger">
          {error || "Profile load nahi ho payi."}
        </div>
      </div>
    );
  }

  const initials = form.avatar || getInitials(form.name);

  return (
    <div className="profiles-page">
      <div className="mb-4">
        <h1 className="h3 mb-1">My Profile</h1>
        <p className="text-secondary mb-0">
          View and update your profile details
        </p>
      </div>

      <div className="card-box mb-3 d-flex flex-wrap align-items-center gap-3">
        <div
          className="avatar profile-avatar-large"
          style={{ background: form.color || "#24475b" }}
        >
          {initials || "VM"}
        </div>

        <div>
          <h2 className="h5 mb-1">{form.name}</h2>
          <div className="text-secondary">{form.companyName || "Manager"}</div>
        </div>
      </div>

      <form className="card-box" onSubmit={submit}>
        <h2 className="card-title-text">Profile details</h2>

        <div className="profile-form-grid">
          <label>
            Full name
            <input
              className="form-control"
              name="name"
              value={form.name || ""}
              onChange={change}
              required
            />
          </label>

          <label>
            Company email address
            <input
              className="form-control"
              type="email"
              name="email"
              value={form.email || ""}
              onChange={change}
              required
            />
          </label>

          <label>
            Role
            <input
              className="form-control"
              name="role"
              value="Manager"
              readOnly
            />
          </label>

          <label>
            Team
            <input
              className="form-control"
              name="team"
              value={form.companyName || user?.companyName || "Manager"}
              readOnly
            />
          </label>

          <label>
            Company ID / Login Account ID
            <input className="form-control" value={form.companyId || form.accountId || user?.accountId || user?.id || "—"} readOnly />
          </label>

          <label>
            Location
            <input
              className="form-control"
              name="location"
              value={form.location || ""}
              onChange={change}
            />
          </label>

          <label>
            Phone
            <input
              className="form-control"
              name="phone"
              value={form.phone || ""}
              onChange={change}
            />
          </label>
        </div>

        {error && (
          <div className="alert alert-danger py-2 mt-3 mb-0">
            {error}
          </div>
        )}

        <div className="d-flex align-items-center gap-3 mt-4">
          <button
            type="submit"
            className="btn btn-info"
            disabled={saving}
          >
            {saving ? "Saving…" : "Save profile"}
          </button>

          {saved && <span className="text-success small d-inline-flex align-items-center gap-1"><CheckCircle2 size={15} strokeWidth={1.8} />Profile saved</span>}
        </div>
      </form>
    </div>
  );
}
