import { useMemo, useState } from "react";
import { Send, User } from "lucide-react";
import { useWorker } from "../../context/WorkerContext";
import { useMessages } from "../../../../../src/hooks/useCryoData.js";
import { sendDirectMessage } from "../../../../../src/api/cryoApi.js";

function formatMessageTime(sentAt) {
  if (!sentAt) return "";
  const date = new Date(sentAt);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function Messages() {
  const { worker, shipments } = useWorker();
  const { messages, loading, error, reload } = useMessages({
    workerId: worker?.id,
    enabled: Boolean(worker?.id),
  });
  const [showAll, setShowAll] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [selectedTarget, setSelectedTarget] = useState("manager");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  // Identify authorized manager & destination auditors linked to this driver's shipments
  const activeShipment = shipments[0] || null;
  const authorizedFacilityId = activeShipment?.facilityId || "";
  const authorizedAuditorName = activeShipment?.auditorName || "Receiving Auditor";

  const visibleMessages = useMemo(() => {
    const sorted = [...messages].sort(
      (a, b) => new Date(b.sentAt || 0) - new Date(a.sentAt || 0)
    );
    return showAll ? sorted : sorted.slice(0, 3);
  }, [messages, showAll]);

  async function handleSendReply(event) {
    event.preventDefault();
    const text = replyText.trim();
    if (!text || !worker?.id) return;

    setSending(true);
    setSendError("");
    try {
      const isAuditorTarget = selectedTarget === "auditor" && authorizedFacilityId;
      await sendDirectMessage({
        workerId: worker.id,
        toUserId: isAuditorTarget
          ? activeShipment?.auditorId || authorizedFacilityId
          : worker.companyManagerId || "cmgr-001",
        fromUserId: worker.id,
        fromName: worker.name,
        fromRole: "Driver",
        auditorId: isAuditorTarget ? activeShipment?.auditorId || authorizedFacilityId : "",
        facilityId: isAuditorTarget ? authorizedFacilityId : "",
        facilityName: isAuditorTarget ? activeShipment?.facilityName || "" : "",
        companyId: worker.companyId || "",
        companyName: worker.companyName || "",
        shipmentId: activeShipment?.id || worker.assignedShipmentId || "",
        message: text,
      });
      setReplyText("");
      await reload();
    } catch (err) {
      setSendError(err.message || "Could not send reply.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="dashboard-card messages-card">
      <div className="section-header">
        <h2>Messages</h2>
        {messages.length > 3 && (
          <button type="button" onClick={() => setShowAll((value) => !value)}>
            {showAll ? "Show latest" : `View all (${messages.length})`}
          </button>
        )}
      </div>

      {loading && messages.length === 0 ? (
        <p className="messages-empty">Loading messages…</p>
      ) : error && messages.length === 0 ? (
        <p className="messages-empty">{error}</p>
      ) : visibleMessages.length > 0 ? (
        visibleMessages.map((message) => {
          const isOwn = message.fromUserId === worker?.id;
          const roleLabel = isOwn
            ? "You (Driver)"
            : message.fromRole || (message.facilityId ? "Auditor" : "Manager");
          return (
            <div className="message-item" key={message.id}>
              <div className="message-icon">
                <User size={18} />
              </div>

              <div className="message-content">
                <h3>
                  {isOwn ? "You" : message.fromName || worker.companyManagerName || "Manager"}{" "}
                  <small style={{ fontWeight: 500, opacity: 0.75 }}>
                    · {roleLabel}
                    {message.shipmentId ? ` · ${message.shipmentId}` : ""}
                  </small>
                </h3>
                <p>{message.message}</p>
              </div>

              <span className="message-time">{formatMessageTime(message.sentAt)}</span>
            </div>
          );
        })
      ) : (
        <p className="messages-empty">No messages from your manager or receiving auditor yet.</p>
      )}

      <form
        onSubmit={handleSendReply}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          marginTop: "12px",
          paddingTop: "12px",
          borderTop: "1px solid rgba(148, 163, 184, 0.16)",
        }}
      >
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <select
            value={selectedTarget}
            onChange={(e) => setSelectedTarget(e.target.value)}
            aria-label="Select recipient"
            className="worker-msg-select"
            style={{
              background: "var(--cg-bg-subtle)",
              color: "var(--cg-text-main)",
              border: "1px solid var(--cg-border)",
              borderRadius: "9px",
              padding: "7px 10px",
              fontSize: "12.5px",
            }}
          >
            <option value="manager">
              Manager: {worker.companyManagerName || "Fleet Manager"}
            </option>
            {authorizedFacilityId && (
              <option value="auditor">
                Auditor: {authorizedAuditorName} ({authorizedFacilityId})
              </option>
            )}
          </select>

          <input
            type="text"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Write a message to dispatch or receiving auditor..."
            disabled={sending}
            maxLength={500}
            className="worker-msg-input"
            style={{
              flex: 1,
              minWidth: "160px",
              background: "var(--cg-bg-subtle)",
              color: "var(--cg-text-main)",
              border: "1px solid var(--cg-border)",
              borderRadius: "9px",
              padding: "7px 11px",
              fontSize: "13px",
            }}
          />

          <button
            type="submit"
            disabled={sending || !replyText.trim()}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              background: "var(--cg-primary)",
              color: "#ffffff",
              border: "none",
              borderRadius: "9px",
              padding: "7px 14px",
              fontWeight: 600,
              fontSize: "13px",
              cursor: sending || !replyText.trim() ? "not-allowed" : "pointer",
              opacity: sending || !replyText.trim() ? 0.6 : 1,
            }}
          >
            <Send size={14} />
            <span>{sending ? "Sending..." : "Send"}</span>
          </button>
        </div>
        {sendError && (
          <small style={{ color: "#f43f5e" }} role="alert">
            {sendError}
          </small>
        )}
      </form>
    </section>
  );
}

export default Messages;
