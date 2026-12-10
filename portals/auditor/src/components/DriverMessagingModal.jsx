import React, { useEffect, useMemo, useState } from "react";
import { MessageSquare, Send, Truck, User, X, Loader2 } from "lucide-react";
import { useMessages } from "../../../../src/hooks/useCryoData.js";
import { sendDirectMessage } from "../../../../src/api/cryoApi.js";

function formatTimestamp(sentAt) {
  if (!sentAt) return "";
  const d = new Date(sentAt);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function DriverMessagingModal({
  consignments = [],
  initialDriverId = "",
  initialShipmentId = "",
  profile,
  onClose,
  onToast,
}) {
  // Build unique driver roster from consignments assigned to this facility
  const driverRoster = useMemo(() => {
    const map = new Map();
    consignments.forEach((c) => {
      if (!c.workerId) return;
      if (!map.has(c.workerId)) {
        map.set(c.workerId, {
          workerId: c.workerId,
          driverName: c.carrierDriver || "Assigned Driver",
          phone: c.carrierPhone || "",
          vehicleId: c.vehicleId || "",
          shipmentId: c.id,
          companyId: c.companyId || "",
          companyName: c.companyName || "",
        });
      }
    });
    return Array.from(map.values());
  }, [consignments]);

  const [selectedDriverId, setSelectedDriverId] = useState(
    initialDriverId || driverRoster[0]?.workerId || ""
  );
  const [selectedShipmentId, setSelectedShipmentId] = useState(
    initialShipmentId || driverRoster[0]?.shipmentId || ""
  );
  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  useEffect(() => {
    if (initialDriverId) setSelectedDriverId(initialDriverId);
    if (initialShipmentId) setSelectedShipmentId(initialShipmentId);
  }, [initialDriverId, initialShipmentId]);

  const selectedDriver =
    driverRoster.find((d) => d.workerId === selectedDriverId) ||
    driverRoster[0] ||
    null;

  const facilityId = profile?.facilityId || "FAC-PUN-001";
  const auditorId = profile?.userId || facilityId;

  const { messages, loading, error, reload } = useMessages({
    workerId: selectedDriver?.workerId || "",
    facilityId,
    enabled: Boolean(selectedDriver?.workerId),
  });

  // Show facility-driver messages or manager-driver messages scoped cleanly to this conversation
  const conversation = useMemo(() => {
    return (messages || []).filter(
      (msg) =>
        msg.workerId === selectedDriver?.workerId &&
        (!msg.facilityId || msg.facilityId === facilityId)
    );
  }, [messages, selectedDriver?.workerId, facilityId]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = messageText.trim();
    if (!text || !selectedDriver) return;

    setSending(true);
    setSendError("");
    try {
      await sendDirectMessage({
        workerId: selectedDriver.workerId,
        toUserId: selectedDriver.workerId,
        fromUserId: auditorId,
        fromName: profile?.name || "Receiving Auditor",
        fromRole: "Auditor",
        auditorId,
        facilityId,
        facilityName: profile?.firmName || "",
        companyId: selectedDriver.companyId,
        companyName: selectedDriver.companyName,
        shipmentId: selectedShipmentId || selectedDriver.shipmentId,
        message: text,
      });
      setMessageText("");
      await reload();
      if (onToast) {
        onToast({
          type: "success",
          title: "Message Sent to Driver",
          message: `Instruction delivered to ${selectedDriver.driverName}.`,
        });
      }
    } catch (err) {
      setSendError(err.message || "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-dialog modal-dialog--wide"
        style={{ maxWidth: "720px" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-header__title-group">
            <MessageSquare className="modal-header__icon text-cyan" size={22} />
            <div>
              <h3>Auditor-to-Driver Communication</h3>
              <p>
                Direct receiving bay messaging · {profile?.firmName || "Receiving Facility"}
              </p>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close messaging">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: "grid", gridTemplateColumns: "210px 1fr", gap: "14px", minHeight: "360px" }}>
          {/* Driver Selector List */}
          <div
            style={{
              borderRight: "1px solid var(--border-subtle, #1e293b)",
              paddingRight: "10px",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              maxHeight: "380px",
              overflowY: "auto",
            }}
          >
            <div style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted, #94a3b8)", marginBottom: "4px" }}>
              Assigned Drivers ({driverRoster.length})
            </div>

            {driverRoster.length === 0 ? (
              <div style={{ fontSize: "0.8rem", color: "var(--text-muted, #94a3b8)" }}>
                No drivers assigned to this facility yet.
              </div>
            ) : (
              driverRoster.map((d) => {
                const isSelected = d.workerId === selectedDriver?.workerId;
                return (
                  <button
                    key={d.workerId}
                    type="button"
                    onClick={() => {
                      setSelectedDriverId(d.workerId);
                      setSelectedShipmentId(d.shipmentId);
                      setSendError("");
                    }}
                    style={{
                      textAlign: "left",
                      padding: "9px 10px",
                      borderRadius: "8px",
                      background: isSelected ? "var(--cyan-deep)" : "var(--bg-card-alt)",
                      border: isSelected ? "1px solid var(--cyan)" : "1px solid var(--border-subtle)",
                      color: "var(--text-primary)",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: "0.82rem", display: "flex", alignItems: "center", gap: "6px" }}>
                      <User size={13} className="text-cyan" />
                      <span>{d.driverName}</span>
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted, #94a3b8)", marginTop: "3px" }}>
                      {d.vehicleId} · {d.shipmentId}
                    </div>
                    {d.phone && (
                      <div className="mono" style={{ fontSize: "0.68rem", color: "var(--cg-primary)", marginTop: "2px" }}>
                        {d.phone}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Conversation Panel */}
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", minHeight: 0 }}>
            {selectedDriver ? (
              <>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "8px 12px",
                    borderRadius: "8px",
                    background: "var(--bg-card-alt)",
                    border: "1px solid var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "0.86rem" }}>
                      {selectedDriver.driverName}
                    </div>
                    <div style={{ fontSize: "0.73rem", color: "var(--text-muted, #94a3b8)" }}>
                      <Truck size={12} style={{ verticalAlign: "middle", marginRight: "4px" }} />
                      {selectedDriver.vehicleId} · Shipment {selectedShipmentId || selectedDriver.shipmentId}
                      {selectedDriver.phone ? ` · ${selectedDriver.phone}` : ""}
                    </div>
                  </div>
                  <span className="badge badge--pending mono">{selectedDriver.workerId}</span>
                </div>

                {/* History */}
                <div
                  style={{
                    flex: 1,
                    maxHeight: "240px",
                    overflowY: "auto",
                    padding: "10px",
                    borderRadius: "8px",
                    background: "var(--bg-card-alt)",
                    border: "1px solid var(--border-subtle)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  {loading && conversation.length === 0 ? (
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--cg-primary)", fontSize: "0.82rem" }}>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Loading conversation history…</span>
                    </div>
                  ) : error && conversation.length === 0 ? (
                    <div style={{ color: "var(--cg-danger)", fontSize: "0.82rem" }}>{error}</div>
                  ) : conversation.length === 0 ? (
                    <div style={{ color: "var(--text-muted, #94a3b8)", fontSize: "0.82rem", textAlign: "center", margin: "auto 0" }}>
                      No messages exchanged with {selectedDriver.driverName} yet. Start the conversation below.
                    </div>
                  ) : (
                    conversation.map((msg) => {
                      const isAuditor = msg.fromUserId === auditorId || msg.fromRole === "Auditor";
                      return (
                        <div
                          key={msg.id}
                          style={{
                            alignSelf: isAuditor ? "flex-end" : "flex-start",
                            maxWidth: "82%",
                            padding: "8px 11px",
                            borderRadius: "10px",
                            background: isAuditor
                              ? "var(--cyan-deep)"
                              : "var(--bg-card)",
                            border: isAuditor
                              ? "1px solid var(--cyan-badge-bdr)"
                              : "1px solid var(--border-subtle)",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "0.7rem", color: "var(--cg-primary)", marginBottom: "3px", fontWeight: 700 }}>
                            <span>
                              {msg.fromName || (isAuditor ? "Auditor" : "Driver")} ({msg.fromRole || (msg.facilityId ? "Auditor" : "Manager")})
                            </span>
                            <span style={{ color: "var(--text-muted, #94a3b8)", fontWeight: 500 }}>
                              {formatTimestamp(msg.sentAt)}
                            </span>
                          </div>
                          <div style={{ fontSize: "0.82rem", color: "var(--text-primary, #f1f5f9)", lineHeight: 1.45 }}>
                            {msg.message}
                          </div>
                          {msg.shipmentId && (
                            <div className="mono" style={{ fontSize: "0.66rem", color: "var(--text-muted, #94a3b8)", marginTop: "3px" }}>
                              Ref: {msg.shipmentId}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Send Form */}
                <form onSubmit={handleSend} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      className="form-input"
                      style={{ flex: 1 }}
                      placeholder={`Message ${selectedDriver.driverName} regarding dock entry or temp...`}
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      disabled={sending}
                      maxLength={500}
                    />
                    <button
                      type="submit"
                      className="btn-primary"
                      disabled={sending || !messageText.trim()}
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                    >
                      <Send size={14} />
                      <span>{sending ? "Sending…" : "Send"}</span>
                    </button>
                  </div>
                  {sendError && (
                    <div style={{ color: "var(--cg-danger)", fontSize: "0.78rem" }} role="alert">
                      {sendError}
                    </div>
                  )}
                </form>
              </>
            ) : (
              <div style={{ margin: "auto", color: "var(--text-muted, #94a3b8)", fontSize: "0.85rem" }}>
                Select a driver from the left to open the conversation.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
