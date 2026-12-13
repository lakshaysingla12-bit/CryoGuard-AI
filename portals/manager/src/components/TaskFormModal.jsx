import { useState } from "react";
import { api } from "@manager/api/client.js";
import Modal from "@shared/components/ui/Modal/Modal.jsx";

/**
 * Shared Manager modal for assigning or editing a driver task across TeamSupervision and WorkerTasksPanel.
 */
export default function TaskFormModal({
  worker,
  assignment = null,
  shipments = [],
  manager = null,
  onClose,
  onSaved,
  showToast,
}) {
  const isEditing = Boolean(assignment?.id);
  const [form, setForm] = useState({
    task: assignment?.task || "",
    shipmentId: assignment?.shipmentId || "",
    dueAt: assignment?.dueAt || "",
    priority: assignment?.priority || "Normal",
    status: assignment?.status || "Assigned",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const workerShipments = shipments.filter((shipment) => shipment.workerId === worker.id);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.task.trim() || saving) return;

    setSaving(true);
    setError("");
    const shipment = workerShipments.find((entry) => entry.id === form.shipmentId);
    const payload = {
      task: form.task.trim(),
      workerId: worker.id,
      workerName: worker.name,
      supervisorId: manager?.id || "mgr-001",
      companyId: shipment?.companyId || manager?.companyId || worker.companyId || "",
      companyName: shipment?.companyName || manager?.companyName || worker.companyName || "",
      companyManagerId: manager?.id || "mgr-001",
      companyManagerName: manager?.name || "Aarav Sharma",
      auditorId: shipment?.auditorId || "",
      hospitalId: shipment?.hospitalId || "",
      hospitalName: shipment?.hospitalName || "",
      facilityId: shipment?.facilityId || "",
      facilityName: shipment?.facilityName || "",
      shipmentId: shipment?.id || "",
      vehicleId: shipment?.vehicleId || "",
      dueAt: form.dueAt.trim(),
      priority: form.priority,
      status: form.status,
    };

    try {
      if (isEditing) {
        await api(`/assignments/${encodeURIComponent(assignment.id)}`, {
          method: "PATCH",
          body: payload,
        });
      } else {
        await api("/assignments", {
          method: "POST",
          body: { id: `ASN-${Date.now()}`, ...payload },
        });
      }
      showToast?.({
        title: isEditing ? "Task updated" : "Task assigned",
        message: `${payload.task} · ${worker.name}`,
        kind: "success",
      });
      await onSaved?.();
    } catch (saveError) {
      setError(saveError.message || "Task could not be saved. Please try again.");
      showToast?.({ title: "Could not save task", message: saveError.message, kind: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={`${isEditing ? "Edit" : "Assign"} task · ${worker.name}`}
      onClose={() => !saving && onClose?.()}
    >
      <form onSubmit={handleSubmit}>
        <label className="form-label" htmlFor="driver-task-input">Task</label>
        <input
          id="driver-task-input"
          className="form-control mb-3"
          maxLength={120}
          required
          value={form.task}
          onChange={(event) => setForm({ ...form, task: event.target.value })}
          placeholder="e.g. Confirm cargo seal"
        />
        <label className="form-label" htmlFor="driver-task-shipment">Related shipment (optional)</label>
        <select
          id="driver-task-shipment"
          className="form-select mb-3"
          value={form.shipmentId}
          onChange={(event) => setForm({ ...form, shipmentId: event.target.value })}
        >
          <option value="">No shipment linked</option>
          {workerShipments.map((shipment) => (
            <option key={shipment.id} value={shipment.id}>
              {shipment.id} · {shipment.origin} → {shipment.destination} · {shipment.displayStatus}
            </option>
          ))}
        </select>
        <div className="row g-3 mb-3">
          <div className="col-sm-6">
            <label className="form-label" htmlFor="driver-task-due">Due</label>
            <input
              id="driver-task-due"
              className="form-control"
              maxLength={40}
              value={form.dueAt}
              onChange={(event) => setForm({ ...form, dueAt: event.target.value })}
              placeholder="e.g. 1h 30m"
            />
          </div>
          <div className="col-sm-6">
            <label className="form-label" htmlFor="driver-task-priority">Priority</label>
            <select
              id="driver-task-priority"
              className="form-select"
              value={form.priority}
              onChange={(event) => setForm({ ...form, priority: event.target.value })}
            >
              <option>Normal</option>
              <option>Medium</option>
              <option>High</option>
            </select>
          </div>
        </div>
        {isEditing && (
          <>
            <label className="form-label" htmlFor="driver-task-status">Status</label>
            <select
              id="driver-task-status"
              className="form-select mb-3"
              value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value })}
            >
              <option>Assigned</option>
              <option>In Progress</option>
              <option>Completed</option>
            </select>
          </>
        )}
        {error && <div className="text-danger small mb-3" role="alert">{error}</div>}
        <div className="d-flex justify-content-end gap-2">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving || !form.task.trim()}
          >
            {saving ? "Saving…" : isEditing ? "Save changes" : "Assign task"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
