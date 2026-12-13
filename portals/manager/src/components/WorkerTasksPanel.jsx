import { useState } from "react";
import { api } from "@manager/api/client.js";
import { useFetch } from "@shared/hooks/useFetch.js";
import { useLive } from "@manager/context/LiveContext.jsx";
import { useAuth } from "@manager/context/AuthContext.jsx";
import StatusBadge from "@shared/components/Feedback/StatusBadge.jsx";
import TaskFormModal from "./TaskFormModal.jsx";

function WorkerTasksPanel({ workerId }) {
  const { user: manager } = useAuth();
  const { tick, showToast } = useLive();
  const { data: users } = useFetch(api, "/users");
  const { data: assignments, reload: reloadAssignments } = useFetch(api, "/assignments", [tick]);
  const { data: shipments } = useFetch(api, "/shipments", [tick]);
  const [editing, setEditing] = useState(null);

  if (!users || !assignments || !shipments) return null;

  const worker = users.find((entry) => entry.id === workerId && ["Worker", "Driver"].includes(entry.role));
  if (!worker) return null;

  const workerTasks = assignments
    .filter((assignment) => assignment.workerId === worker.id)
    .sort((a, b) => Number(a.status === "Completed") - Number(b.status === "Completed"));
  const activeTaskCount = workerTasks.filter((assignment) => assignment.status !== "Completed").length;
  const workerShipments = shipments.filter((shipment) => shipment.workerId === worker.id);
  const shipmentById = new Map(workerShipments.map((shipment) => [shipment.id, shipment]));

  return (
    <section className="card-box mb-4" aria-labelledby="worker-tasks-title">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
        <div>
          <h5 id="worker-tasks-title" className="card-title-text mb-1">{worker.name} · Assigned tasks</h5>
          <p className="text-secondary small mb-0">
            {workerTasks.length} total · {activeTaskCount} active · {workerTasks.length - activeTaskCount} completed
          </p>
        </div>
        <button className="btn btn-info btn-sm" onClick={() => setEditing({})}>
          <i className="bi bi-plus-lg me-1" />Assign task
        </button>
      </div>

      {workerTasks.length ? (
        <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3">
          {workerTasks.map((assignment) => {
            const shipment = shipmentById.get(assignment.shipmentId);
            return (
              <div className="col" key={assignment.id}>
                <article className="border border-secondary-subtle rounded-3 p-3 h-100 d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
                    <div className="fw-semibold">{assignment.task}</div>
                    <StatusBadge status={assignment.status} />
                  </div>
                  <div className="small text-secondary mb-3">
                    {assignment.shipmentId ? (
                      <>
                        <div className="text-body">{assignment.shipmentId}</div>
                        {shipment && <div>{shipment.origin} → {shipment.destination}</div>}
                      </>
                    ) : <div>No shipment linked</div>}
                  </div>
                  <div className="mt-auto pt-2 border-top border-secondary-subtle d-flex justify-content-between align-items-center gap-2">
                    <small className="text-secondary">
                      {assignment.vehicleId || "No vehicle"}
                      {assignment.dueAt ? ` · Due ${assignment.dueAt}` : ""}
                      {assignment.priority ? ` · ${assignment.priority}` : ""}
                    </small>
                    <button className="btn btn-outline-secondary btn-sm" onClick={() => setEditing(assignment)}>Edit</button>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-secondary border-top pt-3 mb-0">No tasks assigned to {worker.name} yet.</p>
      )}

      {editing && (
        <TaskFormModal
          worker={worker}
          assignment={editing.id ? editing : null}
          shipments={shipments}
          manager={manager}
          showToast={showToast}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            await reloadAssignments();
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

export default WorkerTasksPanel;
