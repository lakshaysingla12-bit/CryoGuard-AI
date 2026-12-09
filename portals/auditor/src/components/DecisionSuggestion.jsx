import { useMemo } from "react";
import { buildDecisionSuggestion } from "../utils/decisionSupport";

export default function DecisionSuggestion({ consignment, decision, overrideReason, onOverrideReasonChange }) {
  const suggestion = useMemo(() => buildDecisionSuggestion(consignment), [consignment]);
  const recommendedDecision = suggestion.recommendation === "ADMIT"
    ? "ADMITTED"
    : suggestion.recommendation === "REJECT" ? "REJECTED" : "MANUAL_REVIEW";
  const isOverride = recommendedDecision !== "MANUAL_REVIEW" && recommendedDecision !== decision;

  return (
    <section className="decision-ai-card" aria-label="AI decision suggestion">
      <div className="decision-ai-card__heading">
        <div><strong>AI Decision Suggestion</strong><span>Evidence-based support · Auditor makes the final decision</span></div>
        <b className={`decision-risk decision-risk--${suggestion.risk.toLowerCase().replaceAll(" ", "-")}`}>{suggestion.risk}</b>
      </div>
      <p><strong>{suggestion.recommendation === "MANUAL REVIEW" ? "Manual review required" : `Recommend ${suggestion.recommendation.toLowerCase()}`}</strong></p>
      <ul>{suggestion.findings.map((finding) => <li key={finding}>{finding}</li>)}</ul>
      <small>Generated from this shipment’s available telemetry and inspection history. Missing data is called out explicitly.</small>
      {isOverride && (
        <label className="decision-ai-card__override">
          Your decision differs from the suggestion. Record a brief justification to continue.
          <textarea value={overrideReason} onChange={(event) => onOverrideReasonChange(event.target.value)} rows={2} required />
        </label>
      )}
    </section>
  );
}
