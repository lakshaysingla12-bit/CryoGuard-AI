import { Inbox } from "lucide-react";
import { useWorker } from "../../context/WorkerContext";
import { useWorkerInbox } from "../../context/InboxContext";

function WorkerHeader() {
  const { worker } = useWorker();
  const { unreadCount, openInbox } = useWorkerInbox();

  return (
    <div className="worker-header" style={{ marginBottom: "16px" }}>
      <div className="worker-title">
        <h1 className="cg-page-title">Driver Cockpit</h1>
      </div>

      <div className="worker-profile">
        <button
          type="button"
          className="profile-button"
          aria-label={`Open Inbox for ${worker?.name || "Driver"}`}
          onClick={openInbox}
        >
          <Inbox size={17} aria-hidden="true" />
          <span>Inbox</span>
          {unreadCount > 0 && (
            <span className="cg-header-unread-pill">{unreadCount}</span>
          )}
        </button>
      </div>
    </div>
  );
}

export default WorkerHeader;
