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
    colorLight: "#4c7754",
    colorDark: "#6ec486",
    bgLight: "#eaf3ec",
    bgDark: "rgba(110, 196, 134, 0.14)",
    borderLight: "#cde0d1",
    borderDark: "rgba(110, 196, 134, 0.34)",
    Icon: ShieldCheck,
    label: "SAFE",
  },
  WARNING: {
    colorLight: "#8c6e35",
    colorDark: "#e2be78",
    bgLight: "#f9f4e7",
    bgDark: "rgba(226, 190, 120, 0.14)",
    borderLight: "#eadbc0",
    borderDark: "rgba(226, 190, 120, 0.34)",
    Icon: AlertTriangle,
    label: "WARNING",
  },
  CRITICAL: {
    colorLight: "#994f4a",
    colorDark: "#e28d87",
    bgLight: "#faeceb",
    bgDark: "rgba(226, 141, 135, 0.14)",
    borderLight: "#e8c7c4",
    borderDark: "rgba(226, 141, 135, 0.36)",
    Icon: AlertOctagon,
    label: "CRITICAL",
  },
};

export default function AiPredictionCard({ telemetry = [], tempMax, batchId, theme: themeProp }) {
  const prediction = useMemo(
    () => predictThermalBreach(telemetry, tempMax),
    [telemetry, tempMax]
  );

  const isDark =
    themeProp === "dark" ||
    (themeProp === undefined &&
      typeof document !== "undefined" &&
      document.documentElement?.dataset?.theme === "dark");

  const risk = RISK_STYLES[prediction.riskLevel] || RISK_STYLES.SAFE;
  const RiskIcon = risk.Icon;
  const riskColor = isDark ? risk.colorDark : risk.colorLight;
  const riskBg = isDark ? risk.bgDark : risk.bgLight;
  const riskBorder = isDark ? risk.borderDark : risk.borderLight;

  const numericSlope = Number(prediction.slope || 0);
  const formattedSlope = `${numericSlope > 0 ? "+" : ""}${Number.isFinite(numericSlope) ? numericSlope.toFixed(2) : "0.00"}°C / tick`;

  const formattedTempMax = Number.isFinite(Number(tempMax))
    ? `${Number(tempMax).toFixed(1)}°C`
    : "limit";

  const breachText =
    prediction.minutesToBreach !== null
      ? `~${prediction.minutesToBreach} min before crossing ${formattedTempMax}`
      : `No breach projected (${formattedTempMax} limit)`;

  const cardBg = isDark ? "#182235" : "#fffdf8";
  const cardBorder = isDark ? "#28354c" : "#eae8df";
  const tileBg = isDark ? "#121a2a" : "#f3f1e9";
  const tileBorder = isDark ? "1px solid #28354c" : "1px solid #eae8df";
  const headingColor = isDark ? "#e7edf7" : "#38423d";
  const mutedColor = isDark ? "#9ba8bf" : "#858b82";
  const bodyColor = isDark ? "#c1cbdb" : "#58615b";
  const summaryBg = isDark ? "#1f2b42" : "#eaf2fa";
  const summaryBorder = isDark ? "1px solid rgba(145, 174, 201, 0.28)" : "1px solid #c5d9ec";
  const accentBlue = isDark ? "#91aec9" : "#526f8c";
  const accentSoftBg = isDark ? "rgba(120, 157, 191, 0.16)" : "#eaf2fa";
  const accentSoftBorder = isDark ? "rgba(145, 174, 201, 0.34)" : "#c5d9ec";

  return (
    <section
      aria-label="AI Thermal Breach Predictor"
      style={{
        background: cardBg,
        border: `1px solid ${cardBorder}`,
        borderRadius: "12px",
        padding: "16px 18px",
        color: headingColor,
        boxShadow: isDark
          ? "0 2px 6px rgba(0, 0, 0, 0.22)"
          : "0 1px 3px rgba(56, 66, 61, 0.04)",
        marginTop: "14px",
        fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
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
              borderRadius: "9px",
              background: accentSoftBg,
              border: `1px solid ${accentSoftBorder}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: accentBlue,
              flexShrink: 0,
            }}
          >
            <BrainCircuit size={18} strokeWidth={1.8} />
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
                  fontSize: "15px",
                  fontWeight: 600,
                  color: headingColor,
                }}
              >
                AI Thermal Breach Predictor
              </span>
              {batchId && (
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 600,
                    fontFamily: "'JetBrains Mono', monospace",
                    color: accentBlue,
                    background: accentSoftBg,
                    border: `1px solid ${accentSoftBorder}`,
                    padding: "2px 7px",
                    borderRadius: "6px",
                  }}
                >
                  {batchId}
                </span>
              )}
            </div>
            <div style={{ fontSize: "12px", color: mutedColor, marginTop: "2px" }}>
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
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "0.04em",
            color: riskColor,
            background: riskBg,
            border: `1px solid ${riskBorder}`,
          }}
        >
          <RiskIcon size={13} strokeWidth={2} />
          {risk.label}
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
            background: tileBg,
            border: tileBorder,
            borderRadius: "10px",
            padding: "10px 12px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "11px",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              fontWeight: 600,
              color: mutedColor,
              marginBottom: "4px",
            }}
          >
            <TrendingUp size={13} style={{ color: accentBlue }} />
            Thermal Drift Rate
          </div>
          <div
            style={{
              fontSize: "14px",
              fontWeight: 700,
              fontFamily: "'JetBrains Mono', monospace",
              color: numericSlope > 0.05 ? riskColor : accentBlue,
            }}
          >
            {formattedSlope}
          </div>
        </div>

        <div
          style={{
            background: tileBg,
            border: tileBorder,
            borderRadius: "10px",
            padding: "10px 12px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "11px",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              fontWeight: 600,
              color: mutedColor,
              marginBottom: "4px",
            }}
          >
            <Clock size={13} style={{ color: riskColor }} />
            Projected Time-to-Breach
          </div>
          <div
            style={{
              fontSize: "13px",
              fontWeight: 600,
              color: prediction.minutesToBreach !== null ? riskColor : isDark ? "#6ec486" : "#4c7754",
            }}
          >
            {breachText}
          </div>
        </div>
      </div>

      {/* Trajectory Summary & Recommended Action */}
      <div
        style={{
          background: summaryBg,
          border: summaryBorder,
          borderRadius: "10px",
          padding: "10px 12px",
          fontSize: "12.5px",
          lineHeight: 1.45,
        }}
      >
        <div style={{ color: bodyColor, marginBottom: "4px" }}>
          {prediction.message}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "6px",
            color: accentBlue,
            fontSize: "12px",
          }}
        >
          <Sparkles size={14} style={{ flexShrink: 0, marginTop: "2px" }} />
          <span>
            <strong style={{ color: headingColor }}>Operator Action:</strong>{" "}
            {prediction.recommendedAction || "Continue standard monitoring."}
          </span>
        </div>
      </div>
    </section>
  );
}
