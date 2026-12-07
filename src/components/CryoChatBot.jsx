import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bot,
  Send,
  X,
  Sparkles,
  Loader2,
  ShieldAlert,
} from "lucide-react";

const PORTAL_STARTER_CHIPS = [
  "Summarize active risks",
  "Check compliance status",
  "Explain thermal drift",
];

const LANDING_STARTER_CHIPS = [
  "What is CryoGuard AI?",
  "How do early warnings work?",
  "Tell me about the portals",
];

const CHAT_FONT_UI =
  "'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
const CHAT_FONT_MONO =
  "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

function getInitialMessage(isLanding) {
  return {
    id: "welcome-msg",
    role: "assistant",
    text: isLanding
      ? "Welcome to **CryoGuard AI**. Ask about our predictive cold-chain monitoring, early temperature warnings, live fleet tracking, or role-based portals."
      : "**CryoGuard AI Assistant** is online. Ask about live fleet temperatures, thermal breach predictions, active alerts, or compliance status.",
  };
}

function buildSystemInstruction(liveContext) {
  let serializedContext = "{}";
  try {
    serializedContext = JSON.stringify(liveContext ?? {});
  } catch {
    serializedContext = "{}";
  }

  const isLanding = liveContext?.portal === "landing";

  const roleGuidance = isLanding
    ? "You are CryoGuard AI Assistant on the CryoGuard AI platform landing page. Answer visitor questions accurately using ONLY the platform overview, features, workflow, stats, FAQs, contact details, and portal descriptions provided in LIVE CONTEXT below. Do not invent features, pricing, or external acronyms not present in LIVE CONTEXT."
    : "You are CryoGuard AI Assistant, a cold-chain logistics, sensor telemetry, and compliance operations copilot. Answer accurately using ONLY the LIVE CONTEXT below when referencing shipments, vehicles, temperatures, predictions, alerts, or compliance statuses. When `aiPredictions` or predictive alerts are present in LIVE CONTEXT, cite exact batch/vehicle IDs, current temperatures, drift slopes (`°C/tick`), projected minutes to breach, and recommended actions directly from the data. Never fabricate numbers or mention terms not in LIVE CONTEXT.";

  return [
    roleGuidance,
    "If the user asks something that is not covered by LIVE CONTEXT, state clearly what is visible in the current context rather than guessing.",
    "Format every response cleanly using short section headers (`### Heading`), bold labels (`**Label:**`), inline backticks for IDs and values (such as `TRK-1042` or `7.2°C`), and concise bullet points (`- `) so users can scan answers quickly.",
    "",
    "LIVE CONTEXT (JSON):",
    serializedContext,
  ].join("\n");
}

function renderInlineFormatting(text, keyPrefix) {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  const parts = String(text).split(tokenRegex);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={key} style={{ color: "#f8fafc", fontWeight: 700 }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={key}
          style={{
            fontFamily: CHAT_FONT_MONO,
            fontSize: "0.74rem",
            color: "#38bdf8",
            background: "rgba(56, 189, 248, 0.12)",
            border: "1px solid rgba(56, 189, 248, 0.25)",
            borderRadius: "5px",
            padding: "1px 5px",
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={key} style={{ color: "#cbd5e1", fontStyle: "italic" }}>
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function FormattedMessage({ text }) {
  const lines = String(text || "").split(/\r?\n/);
  const blocks = [];
  let listItems = [];
  let listType = null;

  const flushList = (keySuffix) => {
    if (listItems.length === 0) return;
    if (listType === "ol") {
      blocks.push(
        <ol
          key={`ol-${keySuffix}`}
          style={{
            margin: "2px 0",
            paddingLeft: "18px",
            display: "flex",
            flexDirection: "column",
            gap: "5px",
          }}
        >
          {listItems.map((item, idx) => (
            <li
              key={`oli-${keySuffix}-${idx}`}
              style={{ color: "#e2e8f0", paddingLeft: "2px" }}
            >
              {renderInlineFormatting(item, `oli-${keySuffix}-${idx}`)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul
          key={`ul-${keySuffix}`}
          style={{
            margin: "2px 0",
            paddingLeft: "0",
            listStyle: "none",
            display: "flex",
            flexDirection: "column",
            gap: "5px",
          }}
        >
          {listItems.map((item, idx) => (
            <li
              key={`uli-${keySuffix}-${idx}`}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "7px",
                color: "#e2e8f0",
              }}
            >
              <span
                style={{
                  width: "5px",
                  height: "5px",
                  borderRadius: "50%",
                  background: "#38bdf8",
                  boxShadow: "0 0 6px rgba(56, 189, 248, 0.7)",
                  marginTop: "7px",
                  flexShrink: 0,
                }}
              />
              <span>{renderInlineFormatting(item, `uli-${keySuffix}-${idx}`)}</span>
            </li>
          ))}
        </ul>
      );
    }
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList(index);
      return;
    }

    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      flushList(index);
      blocks.push(
        <div
          key={`h-${index}`}
          style={{
            fontSize: "0.78rem",
            fontWeight: 700,
            color: "#38bdf8",
            letterSpacing: "0.02em",
            marginTop: blocks.length > 0 ? "4px" : "0",
          }}
        >
          {renderInlineFormatting(headingMatch[1], `h-${index}`)}
        </div>
      );
      return;
    }

    const bulletMatch = trimmed.match(/^(?:[-*•])\s+(.+)$/);
    if (bulletMatch) {
      if (listType && listType !== "ul") flushList(index);
      listType = "ul";
      listItems.push(bulletMatch[1]);
      return;
    }

    const orderedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (listType && listType !== "ol") flushList(index);
      listType = "ol";
      listItems.push(orderedMatch[1]);
      return;
    }

    flushList(index);
    blocks.push(
      <p key={`p-${index}`} style={{ margin: 0, color: "#e2e8f0" }}>
        {renderInlineFormatting(trimmed, `p-${index}`)}
      </p>
    );
  });

  flushList("end");

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "7px",
        lineHeight: 1.55,
      }}
    >
      {blocks}
    </div>
  );
}

export default function CryoChatBot({ liveContext = {} }) {
  const isLanding = liveContext?.portal === "landing";
  const starterChips = isLanding ? LANDING_STARTER_CHIPS : PORTAL_STARTER_CHIPS;

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(() => [getInitialMessage(isLanding)]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, isOpen]);

  const sendMessage = async (rawText) => {
    const query = String(rawText ?? inputValue).trim();
    if (!query || isLoading) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: "user",
      text: query,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (rawText === undefined) {
      setInputValue("");
    }
    setIsLoading(true);

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey || apiKey === "your_gemini_api_key_here") {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          isError: true,
          text: "Gemini API key is not configured. Add `VITE_GEMINI_API_KEY` to your `.env` file (see `.env.example`) and restart Vite to enable live AI responses.",
        },
      ]);
      setIsLoading(false);
      return;
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    // Build clean multi-turn contents (last 6 messages, excluding welcome/error notices)
    const conversationTurns = nextHistory
      .filter((msg) => msg.id !== "welcome-msg" && !msg.isError)
      .slice(-6)
      .map((msg) => ({
        role: msg.role === "user" ? "user" : "model",
        parts: [{ text: msg.text }],
      }));

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: buildSystemInstruction(liveContext) }],
          },
          contents: conversationTurns,
          generationConfig: {
            temperature: 0.2,
            topP: 0.9,
            maxOutputTokens: 1500,
          },
        }),
      });

      if (!response.ok) {
        let errDetail = `HTTP ${response.status}`;
        try {
          const errJson = await response.json();
          if (errJson?.error?.message) {
            errDetail = errJson.error.message;
          }
        } catch {
          // ignore JSON parse failure on error body
        }
        throw new Error(errDetail);
      }

      const data = await response.json();
      const aiText =
        data?.candidates?.[0]?.content?.parts
          ?.map((part) => part?.text || "")
          .join("")
          .trim() || "No response received from CryoGuard AI.";

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: "assistant",
          text: aiText,
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          isError: true,
          text: `Unable to reach Gemini AI right now (${error?.message || "Network error"}). Please check your connection or API key and try again.`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  const widget = (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

        @keyframes cgChatPulse {
          0%, 100% { box-shadow: 0 0 18px rgba(56, 189, 248, 0.45), 0 6px 20px rgba(3, 8, 20, 0.75); }
          50% { box-shadow: 0 0 28px rgba(56, 189, 248, 0.7), 0 6px 24px rgba(3, 8, 20, 0.85); }
        }
        @keyframes cgSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .cg-chat-drawer,
        .cg-chat-drawer * {
          font-family: ${CHAT_FONT_UI};
        }

        .cg-chat-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(56, 189, 248, 0.42) #030814;
        }
        .cg-chat-scroll::-webkit-scrollbar {
          width: 6px;
        }
        .cg-chat-scroll::-webkit-scrollbar-track {
          background: #030814;
          border-left: 1px solid rgba(30, 41, 59, 0.7);
        }
        .cg-chat-scroll::-webkit-scrollbar-thumb {
          background: linear-gradient(180deg, rgba(56, 189, 248, 0.55), rgba(14, 165, 233, 0.35));
          border-radius: 999px;
        }
        .cg-chat-scroll::-webkit-scrollbar-thumb:hover {
          background: #38bdf8;
        }

        .cg-chips-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(56, 189, 248, 0.35) #030814;
        }
        .cg-chips-scroll::-webkit-scrollbar {
          height: 5px;
        }
        .cg-chips-scroll::-webkit-scrollbar-track {
          background: #030814;
        }
        .cg-chips-scroll::-webkit-scrollbar-thumb {
          background: rgba(56, 189, 248, 0.35);
          border-radius: 999px;
        }
        .cg-chips-scroll::-webkit-scrollbar-thumb:hover {
          background: #38bdf8;
        }

        .cg-chip-btn {
          transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
        }
        .cg-chip-btn:hover:not(:disabled) {
          background: rgba(56, 189, 248, 0.2) !important;
          border-color: rgba(56, 189, 248, 0.55) !important;
          transform: translateY(-1px);
        }
      `}</style>

      {/* Glassmorphic Chat Drawer */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="CryoGuard AI Assistant"
          className="cg-chat-drawer"
          style={{
            position: "fixed",
            bottom: "82px",
            right: "24px",
            zIndex: 9999,
            width: "350px",
            maxWidth: "calc(100vw - 32px)",
            height: "460px",
            maxHeight: "calc(100vh - 110px)",
            background: "rgba(15, 23, 42, 0.94)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
            border: "1px solid rgba(56, 189, 248, 0.28)",
            borderRadius: "14px",
            boxShadow:
              "0 20px 50px rgba(3, 8, 20, 0.85), 0 0 24px rgba(56, 189, 248, 0.16)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            color: "#f1f5f9",
            fontFamily: CHAT_FONT_UI,
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 14px",
              background: "rgba(3, 8, 20, 0.92)",
              borderBottom: "1px solid #1e293b",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
              <div
                style={{
                  width: "31px",
                  height: "31px",
                  borderRadius: "8px",
                  background: "rgba(56, 189, 248, 0.15)",
                  border: "1px solid rgba(56, 189, 248, 0.35)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#38bdf8",
                }}
              >
                <Bot size={17} />
              </div>
              <div>
                <div
                  style={{
                    fontSize: "0.86rem",
                    fontWeight: 700,
                    color: "#f8fafc",
                    letterSpacing: "0.01em",
                    lineHeight: 1.2,
                  }}
                >
                  CryoGuard AI Assistant
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "5px",
                    fontSize: "0.68rem",
                    fontWeight: 600,
                    color: "#10b981",
                    marginTop: "2px",
                  }}
                >
                  <span
                    style={{
                      width: "6px",
                      height: "6px",
                      borderRadius: "50%",
                      background: "#10b981",
                      boxShadow: "0 0 6px rgba(16, 185, 129, 0.8)",
                      display: "inline-block",
                    }}
                  />
                  {isLanding ? "Platform Guide Active" : "Live Context Synced"}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close CryoGuard AI Assistant"
              style={{
                background: "rgba(30, 41, 59, 0.75)",
                border: "1px solid #1e293b",
                borderRadius: "7px",
                color: "#94a3b8",
                width: "28px",
                height: "28px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <X size={15} />
            </button>
          </div>

          {/* Upper Starter Quick-Action Chips */}
          <div
            className="cg-chips-scroll"
            style={{
              display: "flex",
              gap: "6px",
              padding: "9px 12px 8px",
              overflowX: "auto",
              borderBottom: "1px solid #1e293b",
              background: "rgba(3, 8, 20, 0.65)",
              flexShrink: 0,
            }}
          >
            {starterChips.map((chip) => (
              <button
                key={chip}
                type="button"
                className="cg-chip-btn"
                disabled={isLoading}
                onClick={() => sendMessage(chip)}
                style={{
                  background: "rgba(56, 189, 248, 0.1)",
                  border: "1px solid rgba(56, 189, 248, 0.28)",
                  color: "#38bdf8",
                  borderRadius: "999px",
                  padding: "5px 11px",
                  fontSize: "0.71rem",
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  cursor: isLoading ? "not-allowed" : "pointer",
                  opacity: isLoading ? 0.55 : 1,
                }}
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Scrollable Message History */}
          <div
            className="cg-chat-scroll"
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "13px 12px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              background: "rgba(15, 23, 42, 0.55)",
            }}
          >
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  style={{
                    alignSelf: isUser ? "flex-end" : "flex-start",
                    maxWidth: "88%",
                    padding: "10px 12px",
                    borderRadius: isUser
                      ? "12px 12px 3px 12px"
                      : "12px 12px 12px 3px",
                    background: isUser
                      ? "linear-gradient(135deg, rgba(14, 165, 233, 0.28), rgba(56, 189, 248, 0.16))"
                      : msg.isError
                      ? "rgba(244, 63, 94, 0.12)"
                      : "#030814",
                    border: isUser
                      ? "1px solid rgba(56, 189, 248, 0.45)"
                      : msg.isError
                      ? "1px solid rgba(244, 63, 94, 0.4)"
                      : "1px solid #1e293b",
                    color: msg.isError ? "#fda4af" : "#e2e8f0",
                    fontSize: "0.8rem",
                    wordBreak: "break-word",
                    boxShadow: isUser
                      ? "0 4px 14px rgba(14, 165, 233, 0.12)"
                      : "0 4px 12px rgba(0, 0, 0, 0.25)",
                  }}
                >
                  {msg.isError && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "5px",
                        color: "#f43f5e",
                        fontWeight: 700,
                        fontSize: "0.72rem",
                        marginBottom: "4px",
                      }}
                    >
                      <ShieldAlert size={13} />
                      <span>Assistant Notice</span>
                    </div>
                  )}
                  {isUser ? (
                    <div style={{ lineHeight: 1.48, fontWeight: 500, color: "#f8fafc" }}>
                      {msg.text}
                    </div>
                  ) : (
                    <FormattedMessage text={msg.text} />
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div
                style={{
                  alignSelf: "flex-start",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px",
                  padding: "8px 12px",
                  borderRadius: "12px 12px 12px 3px",
                  background: "#030814",
                  border: "1px solid rgba(56, 189, 248, 0.25)",
                  color: "#38bdf8",
                  fontSize: "0.77rem",
                  fontWeight: 600,
                }}
              >
                <Loader2
                  size={14}
                  style={{ animation: "cgSpin 1s linear infinite" }}
                />
                <span>Analyzing telemetry...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Form */}
          <form
            onSubmit={handleSubmit}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 12px",
              background: "rgba(3, 8, 20, 0.94)",
              borderTop: "1px solid #1e293b",
            }}
          >
            <input
              type="text"
              placeholder={
                isLanding
                  ? "Ask about CryoGuard features, alerts..."
                  : "Ask about shipments, temp, alerts..."
              }
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={isLoading}
              style={{
                flex: 1,
                background: "#0f172a",
                border: "1px solid #1e293b",
                borderRadius: "8px",
                padding: "8px 10px",
                color: "#f8fafc",
                fontSize: "0.8rem",
                fontFamily: CHAT_FONT_UI,
                outline: "none",
              }}
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              aria-label="Send message"
              style={{
                background: "#38bdf8",
                color: "#030814",
                border: "none",
                borderRadius: "8px",
                width: "34px",
                height: "34px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor:
                  isLoading || !inputValue.trim() ? "not-allowed" : "pointer",
                opacity: isLoading || !inputValue.trim() ? 0.5 : 1,
                flexShrink: 0,
              }}
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Toggle CryoGuard AI Assistant"
        style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          zIndex: 9999,
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          padding: "11px 16px",
          borderRadius: "999px",
          background: "linear-gradient(135deg, #030814 0%, #0f172a 100%)",
          border: "1px solid rgba(56, 189, 248, 0.55)",
          color: "#38bdf8",
          fontFamily: CHAT_FONT_UI,
          fontWeight: 700,
          fontSize: "0.84rem",
          letterSpacing: "0.01em",
          cursor: "pointer",
          animation: "cgChatPulse 2.8s infinite ease-in-out",
        }}
      >
        <Sparkles size={16} />
        <span>CryoGuard AI</span>
      </button>
    </>
  );

  return typeof document !== "undefined"
    ? createPortal(widget, document.body)
    : widget;
}
