import { useWorker } from "../../context/WorkerContext";
import { useState } from "react";
import {
  FileText,
  MapPin,
  ArrowRight,
  Clock,
  ArrowLeft,
  CheckCircle,
  Play,
} from "lucide-react";

function Assignments() {
  const { assignments, startAssignment, completeAssignment } = useWorker();
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [activeTask, setActiveTask] = useState(false);

  const visibleAssignments = showAll
    ? assignments
    : assignments.slice(0, 3);

  async function startTask() {
    try {
      if (selectedAssignment.status !== "In Progress") {
        await startAssignment(selectedAssignment.id);
        setSelectedAssignment((previous) => ({ ...previous, status: "In Progress" }));
      }
      setActiveTask(true);
    } catch (error) {
      window.alert(error.message || "Could not start this task.");
    }
  }

async function completeTask() {
  try {
    await completeAssignment(selectedAssignment.id);

  setSelectedAssignment((previous) => ({
    ...previous,
    status: "Completed",
  }));

  setActiveTask(false);
  } catch (error) {
    window.alert(error.message || "Could not save task completion.");
  }
}

  function goBack() {
    setSelectedAssignment(null);
    setActiveTask(false);
  }

  // Task work screen
  if (selectedAssignment && activeTask) {
    const Icon = selectedAssignment.icon || FileText;

    return (
      <section className="dashboard-card assignments-card assignment-details">
        <button className="back-button" onClick={goBack}>
          <ArrowLeft size={16} />
          Back to assignments
        </button>

        <div className="details-header">
          <div className="assignment-icon">
            <Icon size={22} />
          </div>

          <div>
            <h2>Working on Task</h2>
            <p>{selectedAssignment.id}</p>
          </div>
        </div>

        <div className="details-content">
          <h3>{selectedAssignment.title}</h3>

          <div className="detail-row">
            <MapPin size={17} />
            <div>
              <span>Location</span>
              <strong>{selectedAssignment.location}</strong>
            </div>
          </div>

          <div className="detail-row">
            <Clock size={17} />
            <div>
              <span>Deadline</span>
              <strong>{selectedAssignment.due}</strong>
            </div>
          </div>

          <div className="detail-description">
            <h3>Task Instructions</h3>
            <p>{selectedAssignment.description}</p>
          </div>

          <div className="detail-row">
            <CheckCircle size={17} />
            <div>
              <span>Current status</span>
              <strong>{selectedAssignment.status}</strong>
            </div>
          </div>
        </div>

        {selectedAssignment.status !== "Completed" ? (
          <button
            className="start-task-button"
            onClick={completeTask}
          >
            <CheckCircle size={17} />
            Mark as Completed
          </button>
        ) : (
          <p role="status">
            <CheckCircle size={17} /> Task completed successfully.
          </p>
        )}
      </section>
    );
  }

  // Task details screen
  if (selectedAssignment) {
    const Icon = selectedAssignment.icon || FileText;

    return (
      <section className="dashboard-card assignments-card assignment-details">
        <button className="back-button" onClick={goBack}>
          <ArrowLeft size={16} />
          Back to assignments
        </button>

        <div className="details-header">
          <div className="assignment-icon">
            <Icon size={22} />
          </div>

          <div>
            <h2>{selectedAssignment.type}</h2>
            <p>Shipment #{selectedAssignment.id}</p>
          </div>
        </div>

        <div className="details-content">
          <div className="detail-row">
            <MapPin size={17} />
            <div>
              <span>Location</span>
              <strong>{selectedAssignment.location}</strong>
            </div>
          </div>

          <div className="detail-row">
            <Clock size={17} />
            <div>
              <span>Due</span>
              <strong>{selectedAssignment.due}</strong>
            </div>
          </div>

          <div className="detail-row">
            <CheckCircle size={17} />
            <div>
              <span>Status</span>
              <strong>{selectedAssignment.status}</strong>
            </div>
          </div>

          <div className="detail-description">
            <h3>Task Description</h3>
            <p>{selectedAssignment.description}</p>
          </div>
        </div>

        {selectedAssignment.status !== "Completed" && (
          <button className="start-task-button" onClick={startTask}>
            Start Task
            <Play size={16} />
          </button>
        )}
      </section>
    );
  }

  // Assignments list
  return (
    <section className="dashboard-card assignments-card">
      <div className="section-header">
        <h2>
          {showAll ? "All Assignments" : "Today's Assignments"}
        </h2>

        <button
          onClick={() => setShowAll((previous) => !previous)}
        >
          {showAll ? "Show less" : "View all"}
        </button>
      </div>

      <div className="assignment-list">
        {visibleAssignments.map((assignment) => {
          const Icon = assignment.icon || FileText;

          return (
            <button
              className="assignment-item"
              key={assignment.id}
              onClick={() => setSelectedAssignment(assignment)}
            >
              <div className="assignment-icon">
                <Icon size={20} />
              </div>

              <div className="assignment-info">
                <h3>{assignment.title}</h3>

                <p>
                  <MapPin size={12} />
                  {assignment.location}
                </p>

                <span>{assignment.status}</span>
              </div>

              <span className={`due ${assignment.priority}`}>
                {assignment.due}
              </span>

              <ArrowRight size={16} />
            </button>
          );
        })}
      </div>

      <p className="assignment-count">
        {assignments.length} total assignments ·{" "}
        {assignments.filter((task) => task.status === "Completed").length} completed
      </p>
    </section>
  );
}

export default Assignments;
