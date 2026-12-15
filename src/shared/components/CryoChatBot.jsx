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
  "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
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

function getChatPalette(isDark) {
  if (isDark) {
    return {
      isDark: true,
      drawerBg: "rgba(24, 34, 53, 0.98)",
      drawerBorder: "#28354c",
      drawerShadow: "0 18px 44px rgba(0, 0, 0, 0.55)",
      headerBg: "#141d2e",
      chipsBg: "#121a2a",
      messagesBg: "#0f1624",
      inputWrapBg: "#141d2e",
      inputBg: "#121a2a",
      border: "#28354c",
      borderStrong: "#364765",
      textMain: "#e7edf7",
      textSecondary: "#c1cbdb",
      textMuted: "#9ba8bf",
      accent: "#91aec9",
      accentStrong: "#789dbf",
      accentSoftBg: "rgba(120, 157, 191, 0.16)",
      accentSoftBorder: "rgba(145, 174, 201, 0.34)",
      userBubbleBg: "rgba(120, 157, 191, 0.22)",
      userBubbleBorder: "rgba(145, 174, 201, 0.42)",
      botBubbleBg: "#182235",
      botBubbleBorder: "#28354c",
      errorBg: "rgba(226, 141, 135, 0.14)",
      errorBorder: "rgba(226, 141, 135, 0.36)",
      errorText: "#e28d87",
      statusColor: "#6ec486",
      closeBg: "#1f2b42",
      scrollTrack: "#121a2a",
      scrollThumb: "rgba(145, 174, 201, 0.42)",
      pillBg: "#789dbf",
      pillBorder: "#6489ac",
      pillText: "#fffdf8",
    };
  }
  return {
    isDark: false,
    drawerBg: "#fffdf8",
    drawerBorder: "#eae8df",
    drawerShadow: "0 14px 36px rgba(56, 66, 61, 0.14)",
    headerBg: "#f1efe7",
    chipsBg: "#f3f1e9",
    messagesBg: "#f8f7f2",
    inputWrapBg: "#f1efe7",
    inputBg: "#faf9f5",
    border: "#eae8df",
    borderStrong: "#d8d5ca",
    textMain: "#38423d",
    textSecondary: "#58615b",
    textMuted: "#858b82",
    accent: "#526f8c",
    accentStrong: "#789dbf",
    accentSoftBg: "#eaf2fa",
    accentSoftBorder: "#c5d9ec",
    userBubbleBg: "#dceaf7",
    userBubbleBorder: "#c5d9ec",
    botBubbleBg: "#fffdf8",
    botBubbleBorder: "#eae8df",
    errorBg: "#faeceb",
    errorBorder: "#e8c7c4",
    errorText: "#994f4a",
    statusColor: "#4c7754",
    closeBg: "#faf9f5",
    scrollTrack: "#f3f1e9",
    scrollThumb: "#91aec9",
    pillBg: "#789dbf",
    pillBorder: "#526f8c",
    pillText: "#fffdf8",
  };
}

function renderInlineFormatting(text, keyPrefix, palette) {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  const parts = String(text).split(tokenRegex);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={key} style={{ color: palette.textMain, fontWeight: 700 }}>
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
            color: palette.accent,
            background: palette.accentSoftBg,
            border: `1px solid ${palette.accentSoftBorder}`,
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
        <em key={key} style={{ color: palette.textSecondary, fontStyle: "italic" }}>
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function FormattedMessage({ text, palette }) {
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
              style={{ color: palette.textSecondary, paddingLeft: "2px" }}
            >
              {renderInlineFormatting(item, `oli-${keySuffix}-${idx}`, palette)}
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
                color: palette.textSecondary,
              }}
            >
              <span
                style={{
                  width: "5px",
                  height: "5px",
                  borderRadius: "50%",
                  background: palette.accentStrong,
                  marginTop: "7px",
                  flexShrink: 0,
                }}
              />
              <span>{renderInlineFormatting(item, `uli-${keySuffix}-${idx}`, palette)}</span>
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
            color: palette.accent,
            letterSpacing: "0.02em",
            marginTop: blocks.length > 0 ? "4px" : "0",
          }}
        >
          {renderInlineFormatting(headingMatch[1], `h-${index}`, palette)}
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
      <p key={`p-${index}`} style={{ margin: 0, color: palette.textSecondary }}>
        {renderInlineFormatting(trimmed, `p-${index}`, palette)}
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

export default function CryoChatBot({ liveContext = {}, theme: themeProp }) {
  const isLanding = liveContext?.portal === "landing";
  const starterChips = isLanding ? LANDING_STARTER_CHIPS : PORTAL_STARTER_CHIPS;

  const [observedDark, setObservedDark] = useState(() => {
    if (themeProp === "dark") return true;
    if (themeProp === "light") return false;
    if (typeof document !== "undefined") {
      return (
        document.documentElement?.dataset?.theme === "dark" ||
        document.body?.dataset?.theme === "dark"
      );
    }
    return false;
  });

  useEffect(() => {
    if (themeProp === "dark") {
      setObservedDark(true);
      return;
    }
    if (themeProp === "light") {
      setObservedDark(false);
      return;
    }
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const syncTheme = () => {
      const domTheme =
        document.documentElement?.dataset?.theme || document.body?.dataset?.theme;
      if (domTheme === "dark") setObservedDark(true);
      else if (domTheme === "light") setObservedDark(false);
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, [themeProp]);

  const palette = getChatPalette(observedDark);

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
          scrollbar-color: ${palette.scrollThumb} ${palette.scrollTrack};
        }
        .cg-chat-scroll::-webkit-scrollbar {
          width: 6px;
        }
        .cg-chat-scroll::-webkit-scrollbar-track {
          background: ${palette.scrollTrack};
          border-left: 1px solid ${palette.border};
        }
        .cg-chat-scroll::-webkit-scrollbar-thumb {
          background: ${palette.scrollThumb};
          border-radius: 999px;
        }
        .cg-chat-scroll::-webkit-scrollbar-thumb:hover {
          background: ${palette.accentStrong};
        }

        .cg-chips-scroll {
          scrollbar-width: thin;
          scrollbar-color: ${palette.scrollThumb} ${palette.scrollTrack};
        }
        .cg-chips-scroll::-webkit-scrollbar {
          height: 5px;
        }
        .cg-chips-scroll::-webkit-scrollbar-track {
          background: ${palette.scrollTrack};
        }
        .cg-chips-scroll::-webkit-scrollbar-thumb {
          background: ${palette.scrollThumb};
          border-radius: 999px;
        }
        .cg-chips-scroll::-webkit-scrollbar-thumb:hover {
          background: ${palette.accentStrong};
        }

        .cg-chip-btn {
          transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
        }
        .cg-chip-btn:hover:not(:disabled) {
          background: ${palette.userBubbleBg} !important;
          border-color: ${palette.accentStrong} !important;
        }

        @media (max-width: 520px) {
          .cg-chat-fab {
            bottom: 14px !important;
            right: 14px !important;
            padding: 9px 14px !important;
            font-size: 12.5px !important;
          }

          .cg-chat-drawer {
            left: 12px !important;
            right: 12px !important;
            bottom: 64px !important;
            width: auto !important;
            max-width: none !important;
            height: min(440px, calc(100dvh - 82px)) !important;
            max-height: calc(100dvh - 82px) !important;
          }
        }
      `}</style>

      {isOpen && (
        <div
          role="dialog"
          aria-label="CryoGuard AI Assistant"
          data-theme={palette.isDark ? "dark" : "light"}
          className="cg-chat-drawer"
          style={{
            position: "fixed",
            bottom: "82px",
            right: "24px",
            zIndex: 1020,
            width: "350px",
            maxWidth: "calc(100vw - 32px)",
            height: "460px",
            maxHeight: "calc(100vh - 110px)",
            background: palette.drawerBg,
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            border: `1px solid ${palette.drawerBorder}`,
            borderRadius: "14px",
            boxShadow: palette.drawerShadow,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            color: palette.textMain,
            fontFamily: CHAT_FONT_UI,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 14px",
              background: palette.headerBg,
              borderBottom: `1px solid ${palette.border}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
              <div
                style={{
                  width: "31px",
                  height: "31px",
                  borderRadius: "8px",
                  background: palette.accentSoftBg,
                  border: `1px solid ${palette.accentSoftBorder}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: palette.accent,
                }}
              >
                <Bot size={17} />
              </div>
              <div>
                <div
                  style={{
                    fontSize: "0.86rem",
                    fontWeight: 700,
                    color: palette.textMain,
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
                    color: palette.statusColor,
                    marginTop: "2px",
                  }}
                >
                  <span
                    style={{
                      width: "6px",
                      height: "6px",
                      borderRadius: "50%",
                      background: palette.statusColor,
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
                background: palette.closeBg,
                border: `1px solid ${palette.border}`,
                borderRadius: "7px",
                color: palette.textMuted,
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

          <div
            className="cg-chips-scroll"
            style={{
              display: "flex",
              gap: "6px",
              padding: "9px 12px 8px",
              overflowX: "auto",
              borderBottom: `1px solid ${palette.border}`,
              background: palette.chipsBg,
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
                  background: palette.accentSoftBg,
                  border: `1px solid ${palette.accentSoftBorder}`,
                  color: palette.accent,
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

          <div
            className="cg-chat-scroll"
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "13px 12px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              background: palette.messagesBg,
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
                      ? palette.userBubbleBg
                      : msg.isError
                      ? palette.errorBg
                      : palette.botBubbleBg,
                    border: isUser
                      ? `1px solid ${palette.userBubbleBorder}`
                      : msg.isError
                      ? `1px solid ${palette.errorBorder}`
                      : `1px solid ${palette.botBubbleBorder}`,
                    color: msg.isError ? palette.errorText : palette.textSecondary,
                    fontSize: "0.8rem",
                    wordBreak: "break-word",
                    boxShadow: "0 1px 3px rgba(15, 22, 36, 0.06)",
                  }}
                >
                  {msg.isError && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "5px",
                        color: palette.errorText,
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
                    <div style={{ lineHeight: 1.48, fontWeight: 500, color: palette.textMain }}>
                      {msg.text}
                    </div>
                  ) : (
                    <FormattedMessage text={msg.text} palette={palette} />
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
                  background: palette.botBubbleBg,
                  border: `1px solid ${palette.accentSoftBorder}`,
                  color: palette.accent,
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

          <form
            onSubmit={handleSubmit}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 12px",
              background: palette.inputWrapBg,
              borderTop: `1px solid ${palette.border}`,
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
                background: palette.inputBg,
                border: `1px solid ${palette.border}`,
                borderRadius: "8px",
                padding: "8px 10px",
                color: palette.textMain,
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
                background: palette.pillBg,
                color: palette.pillText,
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

      <button
        type="button"
        className="cg-chat-fab"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Toggle CryoGuard AI Assistant"
        style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          zIndex: 1020,
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          padding: "10px 16px",
          borderRadius: "999px",
          background: palette.pillBg,
          border: `1px solid ${palette.pillBorder}`,
          color: palette.pillText,
          boxShadow: palette.isDark
            ? "0 6px 18px rgba(0, 0, 0, 0.42)"
            : "0 4px 14px rgba(56, 66, 61, 0.16)",
          fontFamily: CHAT_FONT_UI,
          fontWeight: 600,
          fontSize: "13px",
          letterSpacing: "0.01em",
          cursor: "pointer",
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
