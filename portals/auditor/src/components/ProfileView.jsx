import React, { useEffect, useState } from "react";
import { Building2, Camera, Pencil, Save, ShieldCheck, X } from "lucide-react";
import { getInitials } from "../../../../src/shared/utils/format.js";
import { isValidContactPhone, isValidEmail, validateFullName } from "../../../../src/shared/utils/validation.js";

export default function ProfileView({ profile = {}, onUpdateProfile, onToast, onAddAuditLog }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({});

  useEffect(() => {
    setForm({
      name: profile.name || "",
      email: profile.email || "",
      contactNo: profile.contactNo || "",
      designation: profile.designation || "",
      department: profile.department || "",
      avatarDataUrl: profile.avatarDataUrl || "",
    });
  }, [profile]);

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const handleImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("Choose an image file."); return; }
    if (file.size > 1024 * 1024) { setError("Profile images must be 1 MB or smaller."); return; }
    const reader = new FileReader();
    reader.onload = () => { setForm((current) => ({ ...current, avatarDataUrl: String(reader.result || "") })); setError(""); };
    reader.onerror = () => setError("Could not read this image.");
    reader.readAsDataURL(file);
  };

  const cancel = () => {
    setForm({ name: profile.name || "", email: profile.email || "", contactNo: profile.contactNo || "", designation: profile.designation || "", department: profile.department || "", avatarDataUrl: profile.avatarDataUrl || "" });
    setError("");
    setEditing(false);
  };

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.contactNo.trim();
    const nameErr = validateFullName(name, 2);
    if (nameErr) { setError(nameErr); return; }
    if (!isValidEmail(email)) { setError("Enter a valid email address."); return; }
    if (!isValidContactPhone(phone)) { setError("Enter a valid phone number."); return; }
    setSaving(true);
    setError("");
    try {
      const updated = { ...profile, ...form, name, email, contactNo: phone };
      await onUpdateProfile?.(updated);
      onAddAuditLog?.("OFFICER_PROFILE_UPDATED", profile.userId, "Auditor profile contact and professional details updated.");
      onToast?.({ type: "success", title: "Profile updated", message: "Your changes have been saved to your account." });
      setEditing(false);
    } catch (err) {
      setError(err?.message || "Could not save profile changes.");
      onToast?.({ type: "error", title: "Profile not saved", message: err?.message || "Could not save profile changes." });
    } finally { setSaving(false); }
  };

  const initials = getInitials(profile.name, "AU");

  return (
    <section className="account-page" aria-labelledby="profile-title">
      <header className="account-page__heading"><h1 id="profile-title">My Profile</h1><p>Manage your auditor contact and professional details.</p></header>
      <div className="account-identity-card">
        <div className="account-avatar" style={profile.avatarDataUrl ? { backgroundImage: `url(${profile.avatarDataUrl})`, backgroundSize: "cover", color: "transparent" } : undefined}>{initials}</div>
        <div className="account-identity-info">
          <div className="account-identity-name-row"><h2>{profile.name}</h2><span className="account-verified-tag"><ShieldCheck size={13} /> GxP Authorized Officer</span></div>
          <p className="account-role-text">{profile.designation}</p>
          <p className="account-role-text">Login Account ID: <strong>{profile.accountId || profile.userId || "—"}</strong></p>
          <div className="account-hospital-badge"><Building2 size={16} className="text-cyan" /><div className="account-hospital-badge__text"><span className="account-hospital-badge__label">HOSPITAL / ORGANIZATION</span><span className="account-hospital-badge__name">{profile.firmName || "Facility"}</span></div></div>
        </div>
        {!editing && <button type="button" className="account-save-btn" onClick={() => setEditing(true)}><Pencil size={16} /> Edit Profile</button>}
      </div>
      <form className="account-details-card" onSubmit={save}>
        <h2>Profile details</h2>
        <div className="account-form-grid">
          {[
            ["name", "Full name", "text"], ["email", "Facility email address", "email"], ["contactNo", "Phone number", "tel"], ["designation", "Designation", "text"], ["department", "Department", "text"],
          ].map(([name, label, type]) => <label key={name}><span>{label}</span><input name={name} type={type} value={form[name] || ""} onChange={update} readOnly={!editing} required={name === "name" || name === "email"} /></label>)}
          <label className="account-form-grid__full"><span>Facility</span><input value={profile.firmName || ""} readOnly /></label>
          {editing && <label className="account-form-grid__full"><span><Camera size={14} /> Profile image (up to 1 MB)</span><input type="file" accept="image/*" onChange={handleImage} /><small>Image data is saved to your auditor account.</small></label>}
        </div>
        {error && <p role="alert" className="profile-form-error">{error}</p>}
        {editing && <div className="account-edit-actions"><button type="button" className="btn-secondary" onClick={cancel} disabled={saving}><X size={15} /> Cancel</button><button type="submit" className="account-save-btn" disabled={saving}><Save size={16} /> {saving ? "Saving…" : "Save Changes"}</button></div>}
      </form>
    </section>
  );
}
