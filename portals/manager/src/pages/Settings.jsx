import { useEffect, useState } from "react";
import { api } from "@manager/api/client.js";
import { useAuth } from "@manager/context/AuthContext.jsx";
import PageHeader from "@shared/components/Feedback/PageHeader.jsx";
import { useLive } from "@manager/context/LiveContext.jsx";
import { resetDemoDatabase } from "@shared/api/cryoApi.js";

function Settings() {
  const { user } = useAuth();
  const { showToast, setToastNotificationsEnabled, refresh } = useLive();
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [resetting, setResetting] = useState(false);

  const canEdit = user.role === "Manager";

  useEffect(() => {
    api("/settings").then((settings) => {
      const next = { ...settings, toastNotifications: settings.toastNotifications !== false };
      setForm(next);
      setToastNotificationsEnabled(next.toastNotifications);
      localStorage.setItem("cryoguard_toast_notifications", String(next.toastNotifications));
    });
  }, []);

  // one handler for every input, it uses the input's name
  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setForm({ ...form, [name]: type === "checkbox" ? checked : value });
    setMessage({ type: "", text: "" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const saved = await api("/settings", { method: "PUT", body: form });
      const next = { ...saved, toastNotifications: saved.toastNotifications !== false };
      setForm(next);
      setToastNotificationsEnabled(next.toastNotifications);
      localStorage.setItem("cryoguard_toast_notifications", String(next.toastNotifications));
      setMessage({ type: "success", text: "Settings saved" });
      showToast({ title: "Settings saved", message: `${user.companyName || "Company"} settings have been updated.`, kind: "success" });
    } catch (err) {
      setMessage({ type: "danger", text: err.message });
      showToast({ title: "Could not save settings", message: err.message, kind: "error" });
    }
  }

  if (!form) return <p className="text-secondary">Loading settings...</p>;

  return (
    <>
      <PageHeader title="Settings" subtitle="Company details, alert rules and notifications" />

      <form onSubmit={handleSubmit}>
        <fieldset disabled={!canEdit}>
          <div className="row g-3">
            <div className="col-lg-6">
              <div className="card-box h-100">
                <h5 className="card-title-text">Company</h5>
                <label className="form-label">Company name (shown on PDF reports)</label>
                <input className="form-control" name="companyName" value={form.companyName} onChange={handleChange} />
              </div>
            </div>

            <div className="col-lg-6">
              <div className="card-box h-100">
                <h5 className="card-title-text">Alert rules</h5>
                <div className="row">
                  <div className="col-12 col-md-6">
                    <label className="form-label">AI look-ahead (min)</label>
                    <input type="number" step="10" className="form-control" name="aiHorizonMinutes" value={form.aiHorizonMinutes} onChange={handleChange} />
                  </div>
                </div>
              </div>
            </div>

            <div className="col-12">
              <div className="card-box">
                <h5 className="card-title-text">Notifications</h5>

                <div className="form-check form-switch">
                  <input className="form-check-input" type="checkbox" id="toastNotifications" name="toastNotifications" checked={form.toastNotifications} onChange={handleChange} />
                  <label className="form-check-label" htmlFor="toastNotifications">Show toast notifications</label>
                </div>
              </div>
            </div>
          </div>
        </fieldset>

        <div className="mt-3 d-flex align-items-center gap-3 flex-wrap">
          {canEdit ? (
            <button type="submit" className="btn btn-info">Save changes</button>
          ) : (
            <span className="text-secondary">Only a Manager can change settings.</span>
          )}
          <button
            type="button"
            className="btn btn-outline-warning"
            disabled={resetting}
            onClick={async () => {
              setResetting(true);
              try {
                await resetDemoDatabase();
                await refresh?.();
                setMessage({ type: "success", text: "Demo data restored to defaults" });
                showToast({
                  title: "Demo data reset",
                  message: "Shared demo database has been restored from db.json.",
                  kind: "success",
                });
              } catch (err) {
                setMessage({ type: "danger", text: err.message });
              } finally {
                setResetting(false);
              }
            }}
          >
            {resetting ? "Resetting..." : "Reset Demo Data"}
          </button>
          {message.text && <span className={"text-" + message.type}>{message.text}</span>}
        </div>
      </form>
    </>
  );
}

export default Settings;
