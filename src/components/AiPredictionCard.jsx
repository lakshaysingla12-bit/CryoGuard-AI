import React, { useMemo } from "react";
import {
  BrainCircuit,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  TrendingUp,
  Clock,
  Sparkles,
} from "lucide-react";
import { predictThermalBreach } from "../utils/aiPredictor";

const RISK_STYLES = {
  SAFE: {
    color: "#10b981",
    bg: "rgba(16, 185, 129, 0.14)",
    border: "rgba(16, 185, 129, 0.35)",
    cardBorder: "rgba(56, 189, 248, 0.25)",
    Icon: ShieldCheck,
    label: "SAFE",
  },
  WARNING: {
    color: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.14)",
    border: "rgba(245, 158, 11, 0.4)",
    cardBorder: "rgba(245, 158, 11, 0.35)",
    Icon: AlertTriangle,
    label: "WARNING",
  },
  CRITICAL: {
    color: "#f43f5e",
    bg: "rgba(244, 63, 94, 0.14)",
    border: "rgba(244, 63, 94, 0.45)",
    cardBorder: "rgba(244, 63, 94, 0.4)",
    Icon: AlertOctagon,
    label: "CRITICAL",
  },
};

export default function AiPredictionCard({ telemetry = [], tempMax, batchId }) {
  const prediction = useMemo(
    () => predictThermalBreach(telemetry, tempMax),
    [telemetry, tempMax]
  );

  const theme = RISK_STYLES[prediction.riskLevel] || RISK_STYLES.SAFE;
  const RiskIcon = theme.Icon;
  const numericSlope = Number(prediction.slope || 0);
  const formattedSlope = `${numericSlope > 0 ? "+" : ""}${Number.isFinite(numericSlope) ? numericSlope.toFixed(2) : "0.00"}°C / tick`;

  const formattedTempMax = Number.isFinite(Number(tempMax))
    ? `${Number(tempMax).toFixed(1)}°C`
    : "limit";

  const breachText =
    prediction.minutesToBreach !== null
      ? `~${prediction.minutesToBreach} min before crossing ${formattedTempMax}`
      : `No breach projected (${formattedTempMax} limit)`;

  return (
    <section
      aria-label="AI Thermal Breach Predictor"
      style={{
        background: "linear-gradient(145deg, #030814 0%, #0f172a 100%)",
        border: `1px solid ${theme.cardBorder}`,
        borderRadius: "12px",
        padding: "16px 18px",
        color: "#f1f5f9",
        boxShadow: "0 8px 24px rgba(0, 0, 0, 0.35)",
        marginTop: "14px",
        fontFamily: "inherit",
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "8px",
              background: "rgba(56, 189, 248, 0.14)",
              border: "1px solid rgba(56, 189, 248, 0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#38bdf8",
              flexShrink: 0,
            }}
          >
            <BrainCircuit size={18} />
          </div>
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <span
                style={{
                  fontSize: "0.9rem",
                  fontWeight: 700,
                  color: "#f8fafc",
                  letterSpacing: "0.01em",
                }}
              >
                AI Thermal Breach Predictor
              </span>
              {batchId && (
                <span
                  style={{
                    fontSize: "0.7rem",
                    fontWeight: 600,
                    fontFamily: "'JetBrains Mono', monospace",
                    color: "#38bdf8",
                    background: "rgba(56, 189, 248, 0.1)",
                    border: "1px solid rgba(56, 189, 248, 0.25)",
                    padding: "2px 7px",
                    borderRadius: "5px",
                  }}
                >
                  {batchId}
                </span>
              )}
            </div>
            <div style={{ fontSize: "0.74rem", color: "#94a3b8", marginTop: "2px" }}>
              Sliding-window thermal drift forecasting (last 5 checkpoints)
            </div>
          </div>
        </div>

        {/* Risk Badge */}
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "4px 10px",
            borderRadius: "999px",
            fontSize: "0.74rem",
            fontWeight: 700,
            letterSpacing: "0.04em",
            color: theme.color,
            background: theme.bg,
            border: `1px solid ${theme.border}`,
          }}
        >
          <RiskIcon size={14} />
          {theme.label}
        </span>
      </div>

      {/* Key Metrics Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
          gap: "10px",
          marginBottom: "12px",
        }}
      >
        <div
          style={{
            background: "rgba(3, 8, 20, 0.72)",
            border: "1px solid #1e293b",
            borderRadius: "8px",
            padding: "10px 12px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "0.7rem",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "#94a3b8",
              marginBottom: "4px",
            }}
          >
            <TrendingUp size={13} style={{ color: "#38bdf8" }} />
            Thermal Drift Rate
          </div>
          <div
            style={{
              fontSize: "0.95rem",
              fontWeight: 700,
              fontFamily: "'JetBrains Mono', monospace",
              color: numericSlope > 0.05 ? theme.color : "#38bdf8",
            }}
          >
            {formattedSlope}
          </div>
        </div>

        <div
          style={{
            background: "rgba(3, 8, 20, 0.72)",
            border: "1px solid #1e293b",
            borderRadius: "8px",
            padding: "10px 12px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "0.7rem",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "#94a3b8",
              marginBottom: "4px",
            }}
          >
            <Clock size={13} style={{ color: theme.color }} />
            Projected Time-to-Breach
          </div>
          <div
            style={{
              fontSize: "0.88rem",
              fontWeight: 600,
              color: prediction.minutesToBreach !== null ? theme.color : "#10b981",
            }}
          >
            {breachText}
          </div>
        </div>
      </div>

      {/* Trajectory Summary & Recommended Action */}
      <div
        style={{
          background: "rgba(15, 23, 42, 0.85)",
          border: "1px solid rgba(56, 189, 248, 0.18)",
          borderRadius: "8px",
          padding: "10px 12px",
          fontSize: "0.8rem",
          lineHeight: 1.45,
        }}
      >
        <div style={{ color: "#e2e8f0", marginBottom: "4px" }}>
          {prediction.message}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "6px",
            color: "#38bdf8",
            fontSize: "0.76rem",
          }}
        >
          <Sparkles size={14} style={{ flexShrink: 0, marginTop: "2px" }} />
          <span>
            <strong style={{ color: "#cbd5e1" }}>Operator Action:</strong>{" "}
            {prediction.recommendedAction || "Continue standard monitoring."}
          </span>
        </div>
      </div>
    </section>
  );
}
