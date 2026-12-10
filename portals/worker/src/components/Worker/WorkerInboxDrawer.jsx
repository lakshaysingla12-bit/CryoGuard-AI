import { useEffect, useMemo, useState } from "react";
import {
  Inbox,
  Mail,
  MailOpen,
  Send,
  X,
  ArrowLeft,
  Clock,
  Package,
  User,
  CheckCheck,
} from "lucide-react";
import { useWorker } from "../../context/WorkerContext";
import { sendDirectMessage, patchResource } from "../../../../../src/api/cryoApi.js";

function formatInboxTime(sentAt) {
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

export default function WorkerInboxDrawer({
  isOpen,
  onClose,
  sidebarCollapsed = true,
  messages = [],
  loading = false,
  error = "",
  reload,
  optimisticReadIds,
  onMarkLocalRead,
}) {
  const { worker, shipments } = useWorker();
  const [selectedMessageId, setSelectedMessageId] = useState(null);
  const [filterMode, setFilterMode] = useState("received"); // "received" | "sent"
  const [replyText, setReplyText] = useState("");
  const [selectedTarget, setSelectedTarget] = useState("manager");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);

  const activeShipment = shipments[0] || null;
  const authorizedFacilityId = activeShipment?.facilityId || "";
  const authorizedAuditorName = activeShipment?.auditorName || "Receiving Auditor";

  // Scope strictly to messages belonging to the logged-in worker's account
  const workerScopedMessages = useMemo(() => {
    if (!worker?.id) return [];
    return (Array.isArray(messages) ? messages : [])
      .filter(
        (m) =>
          m.type !== "worker_problem_report" &&
          (m.workerId === worker.id || m.toUserId === worker.id || m.fromUserId === worker.id)
      )
      .sort((a, b) => new Date(b.sentAt || 0) - new Date(a.sentAt || 0));
  }, [messages, worker?.id]);

  const receivedMessages = useMemo(
    () =>
      workerScopedMessages.filter(
        (m) => m.fromUserId !== worker?.id && (m.toUserId === worker?.id || m.workerId === worker?.id)
      ),
    [workerScopedMessages, worker?.id]
  );

  const sentMessages = useMemo(
    () => workerScopedMessages.filter((m) => m.fromUserId === worker?.id),
    [workerScopedMessages, worker?.id]
  );

  const displayedList = filterMode === "sent" ? sentMessages : receivedMessages;

  const isUnread = (msg) =>
    msg.fromUserId !== worker?.id &&
    msg.read !== true &&
    !(optimisticReadIds && optimisticReadIds.has(msg.id));

  const unreadCount = useMemo(
    () => receivedMessages.filter((m) => isUnread(m)).length,
    [receivedMessages, optimisticReadIds, worker?.id]
  );

  const selectedMessage = useMemo(
    () => workerScopedMessages.find((m) => m.id === selectedMessageId) || null,
    [workerScopedMessages, selectedMessageId]
  );

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const handleSelectMessage = async (msg) => {
    setSelectedMessageId(msg.id);
    setComposeOpen(false);
    setSendError("");
    // Default reply recipient based on who sent the message
    if (msg.facilityId || String(msg.fromRole || "").toLowerCase().includes("auditor")) {
      if (authorizedFacilityId || msg.facilityId) {
        setSelectedTarget("auditor");
      }
    } else {
      setSelectedTarget("manager");
    }

    if (isUnread(msg)) {
      onMarkLocalRead?.(msg.id);
      try {
        await patchResource("messages", msg.id, { read: true }, "messages");
        reload?.();
      } catch {
        // Keep optimistic read state cleanly in session if server patch fails
      }
    }
  };

  const handleMarkAllRead = async () => {
    const unread = receivedMessages.filter((m) => isUnread(m));
    if (!unread.length) return;
    unread.forEach((m) => onMarkLocalRead?.(m.id));
    await Promise.allSettled(
      unread.map((m) => patchResource("messages", m.id, { read: true }, "messages"))
    );
    reload?.();
  };

  const handleSendReply = async (event) => {
    event.preventDefault();
    const text = replyText.trim();
    if (!text || !worker?.id) return;

    setSending(true);
    setSendError("");
    try {
      const targetFacilityId =
        selectedMessage?.facilityId || authorizedFacilityId;
      const isAuditorTarget = selectedTarget === "auditor" && Boolean(targetFacilityId);
      await sendDirectMessage({
        workerId: worker.id,
        toUserId: isAuditorTarget
          ? selectedMessage?.auditorId ||
            selectedMessage?.fromUserId ||
            activeShipment?.auditorId ||
            targetFacilityId
          : selectedMessage?.fromUserId && selectedMessage?.fromRole !== "Driver" && !selectedMessage?.facilityId
          ? selectedMessage.fromUserId
          : worker.companyManagerId || "cmgr-001",
        fromUserId: worker.id,
        fromName: worker.name,
        fromRole: "Driver",
        auditorId: isAuditorTarget
          ? selectedMessage?.auditorId || activeShipment?.auditorId || targetFacilityId
          : "",
        facilityId: isAuditorTarget ? targetFacilityId : "",
        facilityName: isAuditorTarget
          ? selectedMessage?.facilityName || activeShipment?.facilityName || ""
          : "",
        companyId: worker.companyId || "",
        companyName: worker.companyName || "",
        shipmentId:
          selectedMessage?.shipmentId ||
          activeShipment?.id ||
          worker.assignedShipmentId ||
          "",
        message: text,
      });
      setReplyText("");
      setComposeOpen(false);
      await reload?.();
    } catch (err) {
      setSendError(err?.message || "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="cg-inbox-backdrop" onClick={onClose} role="presentation">
      <aside
        className={`cg-inbox-drawer${sidebarCollapsed ? " is-slim-sidebar" : " is-wide-sidebar"}`}
        role="dialog"
        aria-label="Driver Inbox"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="cg-inbox-header">
          <div className="cg-inbox-title-group">
            <span className="cg-inbox-icon">
              <Inbox size={18} strokeWidth={1.85} />
            </span>
            <div>
              <div className="cg-inbox-heading-row">
                <h2>Inbox</h2>
                {unreadCount > 0 && (
                  <span className="cg-inbox-unread-pill">{unreadCount} unread</span>
                )}
              </div>
              <p>Messages &amp; operational updates for {worker?.name || "Driver"}</p>
            </div>
          </div>

          <button
            type="button"
            className="cg-inbox-close-btn"
            onClick={onClose}
            aria-label="Close Inbox"
            title="Close Inbox"
          >
            <X size={16} />
          </button>
        </div>

        {/* Filter Tabs & Quick Actions */}
        {!selectedMessage && !composeOpen && (
          <div className="cg-inbox-toolbar">
            <div className="cg-inbox-tabs" role="tablist" aria-label="Inbox filter">
              <button
                type="button"
                role="tab"
                aria-selected={filterMode === "received"}
                className={`cg-tab-btn${filterMode === "received" ? " cg-tab-btn--active" : ""}`}
                onClick={() => setFilterMode("received")}
              >
                <Mail size={13} />
                <span>Received ({receivedMessages.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filterMode === "sent"}
                className={`cg-tab-btn${filterMode === "sent" ? " cg-tab-btn--active" : ""}`}
                onClick={() => setFilterMode("sent")}
              >
                <Send size={13} />
                <span>Sent ({sentMessages.length})</span>
              </button>
            </div>

            <div className="cg-inbox-toolbar-actions">
              {unreadCount > 0 && filterMode === "received" && (
                <button
                  type="button"
                  className="cg-inbox-text-btn"
                  onClick={handleMarkAllRead}
                  title="Mark all as read"
                >
                  <CheckCheck size={14} />
                  <span>Mark read</span>
                </button>
              )}
              <button
                type="button"
                className="cg-inbox-compose-btn"
                onClick={() => {
                  setComposeOpen(true);
                  setSendError("");
                }}
              >
                <Send size={13} />
                <span>New</span>
              </button>
            </div>
          </div>
        )}

        {/* Drawer Body */}
        <div className="cg-inbox-body">
          {composeOpen ? (
            <div className="cg-inbox-detail">
              <button
                type="button"
                className="cg-inbox-back-btn"
                onClick={() => {
                  setComposeOpen(false);
                  setSendError("");
                }}
              >
                <ArrowLeft size={14} />
                <span>Back to Inbox</span>
              </button>

              <div className="cg-inbox-detail-card">
                <h3>New Message</h3>
                <p className="cg-inbox-detail-sub">
                  Send a direct operational update to fleet dispatch or your receiving auditor.
                </p>

                <form className="cg-inbox-reply-form" onSubmit={handleSendReply}>
                  <label className="cg-inbox-field">
                    <span>Recipient</span>
                    <select
                      value={selectedTarget}
                      onChange={(e) => setSelectedTarget(e.target.value)}
                      aria-label="Select recipient"
                    >
                      <option value="manager">
                        Manager · {worker?.companyManagerName || "Fleet Manager"}
                      </option>
                      {authorizedFacilityId && (
                        <option value="auditor">
                          Auditor · {authorizedAuditorName} ({authorizedFacilityId})
                        </option>
                      )}
                    </select>
                  </label>

                  <label className="cg-inbox-field">
                    <span>Message</span>
                    <textarea
                      rows={4}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a message to dispatch or receiving auditor..."
                      maxLength={500}
                      disabled={sending}
                    />
                  </label>

                  {sendError && (
                    <div className="cg-inbox-error" role="alert">
                      {sendError}
                    </div>
                  )}

                  <div className="cg-inbox-reply-actions">
                    <button
                      type="submit"
                      className="cg-inbox-send-btn"
                      disabled={sending || !replyText.trim()}
                    >
                      <Send size={14} />
                      <span>{sending ? "Sending..." : "Send Message"}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : selectedMessage ? (
            <div className="cg-inbox-detail">
              <button
                type="button"
                className="cg-inbox-back-btn"
                onClick={() => setSelectedMessageId(null)}
              >
                <ArrowLeft size={14} />
                <span>Back to {filterMode === "sent" ? "Sent" : "Received"}</span>
              </button>

              <div className="cg-inbox-detail-card">
                <div className="cg-inbox-detail-meta">
                  <div className="cg-inbox-sender-avatar">
                    <User size={16} />
                  </div>
                  <div className="cg-inbox-sender-info">
                    <strong>
                      {selectedMessage.fromUserId === worker?.id
                        ? "You (Driver)"
                        : selectedMessage.fromName || worker?.companyManagerName || "Manager"}
                    </strong>
                    <span>
                      {selectedMessage.fromUserId === worker?.id
                        ? "Sent Message"
                        : selectedMessage.fromRole ||
                          (selectedMessage.facilityId ? "Auditor" : "Manager")}
                    </span>
                  </div>
                  <span className="cg-inbox-time">
                    <Clock size={12} />
                    {formatInboxTime(selectedMessage.sentAt)}
                  </span>
                </div>

                <div className="cg-inbox-subject">
                  <span>
                    {selectedMessage.subject ||
                      selectedMessage.title ||
                      (selectedMessage.shipmentId
                        ? `Shipment ${selectedMessage.shipmentId}`
                        : "Operational Dispatch")}
                  </span>
                  {selectedMessage.shipmentId && (
                    <span className="cg-inbox-shipment-tag">
                      <Package size={12} />
                      {selectedMessage.shipmentId}
                    </span>
                  )}
                </div>

                <div className="cg-inbox-message-body">{selectedMessage.message}</div>

                <form className="cg-inbox-reply-form" onSubmit={handleSendReply}>
                  <label className="cg-inbox-field">
                    <span>Reply to</span>
                    <select
                      value={selectedTarget}
                      onChange={(e) => setSelectedTarget(e.target.value)}
                      aria-label="Reply recipient"
                    >
                      <option value="manager">
                        Manager · {worker?.companyManagerName || "Fleet Manager"}
                      </option>
                      {(authorizedFacilityId || selectedMessage.facilityId) && (
                        <option value="auditor">
                          Auditor · {selectedMessage.facilityName || authorizedAuditorName}
                        </option>
                      )}
                    </select>
                  </label>

                  <label className="cg-inbox-field">
                    <span>Reply</span>
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a reply..."
                      maxLength={500}
                      disabled={sending}
                    />
                  </label>

                  {sendError && (
                    <div className="cg-inbox-error" role="alert">
                      {sendError}
                    </div>
                  )}

                  <div className="cg-inbox-reply-actions">
                    <button
                      type="submit"
                      className="cg-inbox-send-btn"
                      disabled={sending || !replyText.trim()}
                    >
                      <Send size={14} />
                      <span>{sending ? "Sending..." : "Send Reply"}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : loading && displayedList.length === 0 ? (
            <div className="cg-inbox-empty">
              <MailOpen size={28} strokeWidth={1.6} />
              <strong>Loading messages…</strong>
              <span>Syncing messages for your account.</span>
            </div>
          ) : error && displayedList.length === 0 ? (
            <div className="cg-inbox-empty">
              <MailOpen size={28} strokeWidth={1.6} />
              <strong>Unable to load Inbox</strong>
              <span>{error}</span>
            </div>
          ) : displayedList.length === 0 ? (
            <div className="cg-inbox-empty">
              <MailOpen size={28} strokeWidth={1.6} />
              <strong>
                {filterMode === "sent" ? "No sent messages yet" : "Your inbox is empty"}
              </strong>
              <span>
                {filterMode === "sent"
                  ? "Replies and messages you send will appear here."
                  : "Messages sent to you by your manager or receiving auditor will appear here."}
              </span>
            </div>
          ) : (
            <div className="cg-inbox-list" role="list">
              {displayedList.map((msg) => {
                const unread = isUnread(msg);
                const isOwn = msg.fromUserId === worker?.id;
                const roleLabel = isOwn
                  ? "Sent"
                  : msg.fromRole || (msg.facilityId ? "Auditor" : "Manager");
                const senderName = isOwn
                  ? `To: ${msg.facilityName || worker?.companyManagerName || "Manager"}`
                  : msg.fromName || worker?.companyManagerName || "Manager";
                const subjectTitle =
                  msg.subject ||
                  msg.title ||
                  (msg.shipmentId ? `Shipment ${msg.shipmentId}` : "Dispatch Message");

                return (
                  <button
                    key={msg.id}
                    type="button"
                    role="listitem"
                    className={`cg-inbox-item${unread ? " cg-inbox-item--unread" : ""}`}
                    onClick={() => handleSelectMessage(msg)}
                  >
                    <div className="cg-inbox-item-top">
                      <div className="cg-inbox-item-sender">
                        {unread && <span className="cg-unread-dot" aria-label="Unread" />}
                        <strong>{senderName}</strong>
                        <span className="cg-inbox-role-tag">{roleLabel}</span>
                      </div>
                      <span className="cg-inbox-item-time">{formatInboxTime(msg.sentAt)}</span>
                    </div>

                    <div className="cg-inbox-item-subject">
                      <span>{subjectTitle}</span>
                      <span className={`cg-inbox-status-label${unread ? " is-unread" : ""}`}>
                        {isOwn ? "Sent" : unread ? "Unread" : "Read"}
                      </span>
                    </div>

                    <p className="cg-inbox-item-preview">{msg.message}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
