/**
 * Client-Side AI Thermal Breach Predictor
 * Uses a sliding-window linear drift model over recent telemetry checkpoints
 * to forecast thermal tolerance breaches before cargo spoilage occurs.
 */

export function predictThermalBreach(readings, tempMax) {
  const safeFallback = {
    riskLevel: "SAFE",
    minutesToBreach: null,
    slope: "0.00",
    message: "Thermal trajectory stable.",
    recommendedAction: "Maintain standard cold-chain monitoring cadence.",
  };

  if (!Array.isArray(readings) || readings.length < 3) {
    return safeFallback;
  }

  const numericMax = Number(tempMax);
  if (!Number.isFinite(numericMax)) {
    return safeFallback;
  }

  // Normalize readings and drop entries with non-numeric temperature
  const normalized = readings
    .map((entry) => ({
      time: entry?.time ?? entry?.timestamp ?? "",
      temp: Number(entry?.temp ?? entry?.temperature),
      humidity: entry?.humidity,
    }))
    .filter((entry) => Number.isFinite(entry.temp));

  if (normalized.length < 3) {
    return safeFallback;
  }

  // Sliding window of the last 5 readings
  const windowSlice = normalized.slice(-5);
  const oldest = windowSlice[0];
  const latest = windowSlice[windowSlice.length - 1];

  const rawSlope = (latest.temp - oldest.temp) / (windowSlice.length - 1);

  if (rawSlope <= 0.05) {
    return {
      riskLevel: "SAFE",
      minutesToBreach: null,
      slope: rawSlope.toFixed(2),
      message: "Thermal trajectory stable.",
      recommendedAction: "Continue standard periodic telemetry monitoring.",
    };
  }

  const minutesToBreach = Math.max(
    1,
    Math.round((numericMax - latest.temp) / rawSlope)
  );
  const riskLevel = minutesToBreach <= 45 ? "CRITICAL" : "WARNING";
  const formattedSlope = rawSlope.toFixed(2);

  const alreadyBreached = latest.temp >= numericMax;
  const message = alreadyBreached
    ? `Cargo at ${latest.temp.toFixed(1)}°C has reached or exceeded the ${numericMax.toFixed(1)}°C upper threshold.`
    : `Positive drift (+${formattedSlope}°C/tick) projects threshold breach of ${numericMax.toFixed(1)}°C in ~${minutesToBreach} min.`;

  const recommendedAction =
    riskLevel === "CRITICAL"
      ? "Dispatch immediate reefer turbo-cool boost, verify door seals, and alert destination QA."
      : "Monitor compressor cycle closely and prepare pre-emptive cooling intervention at next checkpoint.";

  return {
    riskLevel,
    minutesToBreach,
    slope: formattedSlope,
    message,
    recommendedAction,
  };
}
