import { useState } from "react";
import { Link } from "react-router-dom";
import { UserRound, Users } from "lucide-react";
import { api } from "@manager/api/client.js";
import { useFetch } from "@shared/hooks/useFetch.js";
import { useDebounce } from "@shared/hooks/useDebounce.js";
import { useLive } from "@manager/context/LiveContext.jsx";
import { useAuth } from "@manager/context/AuthContext.jsx";
import Modal from "@shared/components/ui/Modal/Modal.jsx";
import StatusBadge from "@shared/components/Feedback/StatusBadge.jsx";
import SearchInput from "@shared/components/ui/Search/SearchInput.jsx";
import TaskFormModal from "./TaskFormModal.jsx";

function TeamSupervision() {
  const { user: manager } = useAuth();
  const { tick, showToast } = useLive();
  const { data: users } = useFetch(api, "/users");
  const { data: assignments, reload: reloadAssignments } = useFetch(api, "/assignments", [tick]);
  const { data: shipments } = useFetch(api, "/shipments", [tick]);
  const { data: messages, reload: reloadMessages } = useFetch(api, "/messages", [tick]);
  const [messagingWorker, setMessagingWorker] = useState(null);
  const [messageText, setMessageText] = useState("");
  const [messageError, setMessageError] = useState("");
  const [sending, setSending] = useState(false);
  const [taskDialog, setTaskDialog] = useState(null);
  const [driverSearch, setDriverSearch] = useState("");
  const debouncedSearch = useDebounce(driverSearch, 150);

  if (!users || !assignments || !shipments) {
    return (
      <div className="card-box mb-4">
        <h5 className="card-title-text mb-0">Driver Supervision</h5>
        <p className="text-secondary small mt-3 mb-0">Loading driver assignments…</p>
      </div>
    );
  }

  const workers = users.filter((user) => ["Worker", "Driver"].includes(user.role));
  const teamAssignments = manager?.companyId
    ? assignments.filter((assignment) => assignment.companyId === manager.companyId || assignment.supervisorId === manager.id)
    : assignments;
  const shipmentById = new Map(shipments.map((shipment) => [shipment.id, shipment]));
  const rows = workers.map((worker) => {
    const assigned = teamAssignments.filter((assignment) => assignment.workerId === worker.id);
    const completed = assigned.filter((assignment) => assignment.status === "Completed").length;
    const active = assigned.filter((assignment) => assignment.status !== "Completed");
    const attention = assigned.filter((assignment) => {
      const shipment = shipmentById.get(assignment.shipmentId);
      return shipment?.displayStatus === "Delayed" || shipment?.displayStatus === "Critical";
    }).length;

    return { worker, assigned, completed, active, attention };
  });
  const normalizedSearch = debouncedSearch.trim().toLowerCase();
  const visibleRows = normalizedSearch
    ? rows.filter(({ worker }) => [worker.name, worker.location, worker.team, worker.id]
      .some((value) => String(value || "").toLowerCase().includes(normalizedSearch)))
    : rows;

  const activeCount = rows.reduce((total, row) => total + row.active.length, 0);
  const attentionCount = rows.reduce((total, row) => total + row.attention, 0);

  async function sendMessage(event) {
    event.preventDefault();
    const text = messageText.trim();
    if (!text || !messagingWorker || sending) return;

    setSending(true);
    setMessageError("");
    try {
      await api("/messages", {
        method: "POST",
        body: {
          id: `MSG-${Date.now()}`,
          workerId: messagingWorker.id,
          toUserId: messagingWorker.id,
          fromUserId: manager?.id || "mgr-001",
          fromName: manager?.name || "Supervisor",
          companyId: manager?.companyId || messagingWorker.companyId || "",
          companyName: manager?.companyName || messagingWorker.companyName || "",
          message: text,
          sentAt: new Date().toISOString(),
          read: false,
        },
      });
      await reloadMessages();
      setMessagingWorker(null);
      setMessageText("");
      showToast({ title: "Message sent", message: `Your note was sent to ${messagingWorker.name}.`, kind: "success" });
    } catch (error) {
      setMessageError(error.message || "Message could not be sent. Please try again.");
      showToast({ title: "Could not send message", message: error.message, kind: "error" });
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <section className="card-box mb-4" aria-labelledby="team-supervision-title">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
          <div>
            <h5 id="team-supervision-title" className="card-title-text mb-1">Driver Supervision</h5>
            <p className="text-secondary small mb-0">
              {rows.length} drivers · {activeCount} active tasks · {attentionCount} tasks linked to shipments that need attention
            </p>
          </div>
          <Link to="/users" className="btn btn-outline-info manage-workers-button d-inline-flex align-items-center gap-2">
            <Users size={15} strokeWidth={1.8} aria-hidden="true" />Manage drivers
          </Link>
        </div>

        <SearchInput
          value={driverSearch}
          onChange={setDriverSearch}
          placeholder="Search drivers by name, city, or ID"
          ariaLabel="Search drivers by name, city, or ID"
          className="supervision-search mb-3"
          inputClassName="form-control"
          showClear={false}
        />

        <div className="table-responsive supervision-table-scroll">
          <table className="table align-middle mb-0 supervision-table">
            <colgroup>
              <col className="supervision-col-worker" />
              <col className="supervision-col-tasks" />
              <col className="supervision-col-progress" />
              <col className="supervision-col-attention" />
              <col className="supervision-col-actions" />
            </colgroup>
            <thead>
              <tr>
                <th>Driver</th>
                <th>Tasks</th>
                <th>Completion</th>
                <th>Needs attention</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(({ worker, assigned, completed, active, attention }) => {
                const progress = assigned.length ? Math.round((completed / assigned.length) * 100) : 0;
                const latestMessage = messages?.filter((entry) => entry.workerId === worker.id && entry.type !== "worker_problem_report")
                  .sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt))[0];
                return (
                  <tr key={worker.id}>
                    <td>
                      <div className="fw-semibold">{worker.name}</div>
                      <small className="d-block text-secondary">{worker.location || worker.team || "Driver"}</small>
                      <details className="worker-description-disclosure">
                        <summary><UserRound size={13} strokeWidth={1.8} aria-hidden="true" /> Driver details</summary>
                        <div className="worker-description-content">
                          <div><strong>Driver ID:</strong> {worker.id}</div>
                          <div><strong>Latest message:</strong> {latestMessage?.message || "No messages yet"}</div>
                        </div>
                      </details>
                    </td>
                    <td>{active.length} active <span className="text-secondary">/ {assigned.length} total</span></td>
                    <td className="supervision-attention-cell">
                      <div className="d-flex justify-content-between gap-2 mb-1">
                        <small className="text-secondary">{completed}/{assigned.length} complete</small>
                        <small className="num">{progress}%</small>
                      </div>
                      <div className="progress" style={{ height: 6 }}>
                        <div className="progress-bar bg-success" style={{ width: `${progress}%` }} />
                      </div>
                    </td>
                    <td className="supervision-actions-cell">
                      {attention > 0 ? (
                        <span><StatusBadge status="Warning" /> <small className="text-secondary">{attention}</small></span>
                      ) : <span className="text-secondary">None</span>}
                    </td>
                    <td>
                      <div className="d-grid gap-2 supervision-actions">
                        <button
                          className="btn btn-info btn-sm"
                          onClick={() => setTaskDialog({ worker, assignment: null })}
                        >
                          Assign task
                        </button>
                        <button
                          className="btn btn-outline-info btn-sm"
                          onClick={() => { setMessagingWorker(worker); setMessageText(""); setMessageError(""); }}
                        >
                          Message
                        </button>
                        <Link className="btn btn-outline-secondary btn-sm" to={`/workers/${encodeURIComponent(worker.id)}`}>
                          View tasks
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visibleRows.length === 0 && (
            <p className="text-secondary text-center mt-3 mb-0">
              {normalizedSearch ? "No drivers match your search." : "No driver assignments are linked to this supervisor yet."}
            </p>
          )}
        </div>
      </section>

      {taskDialog && (
        <TaskFormModal
          worker={taskDialog.worker}
          assignment={taskDialog.assignment}
          shipments={shipments}
          manager={manager}
          showToast={showToast}
          onClose={() => setTaskDialog(null)}
          onSaved={async () => {
            await reloadAssignments();
            setTaskDialog(null);
          }}
        />
      )}

      {messagingWorker && (
        <Modal title={`Message ${messagingWorker.name}`} onClose={() => !sending && setMessagingWorker(null)}>
          <form onSubmit={sendMessage}>
            <label className="form-label" htmlFor="supervisor-message">Supervisor message</label>
            <textarea
              id="supervisor-message"
              className="form-control"
              rows="4"
              maxLength={500}
              required
              value={messageText}
              onChange={(event) => setMessageText(event.target.value)}
              placeholder="Write a short update or instruction…"
            />
            {messageError && <div className="text-danger small mt-2" role="alert">{messageError}</div>}
            <div className="d-flex justify-content-end gap-2 mt-3">
              <button type="button" className="btn btn-outline-secondary" onClick={() => setMessagingWorker(null)} disabled={sending}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={sending || !messageText.trim()}>
                {sending ? "Sending…" : "Send message"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export default TeamSupervision;
