import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtClock } from "../utils/format";
import { useTheme } from "../context/ThemeContext";

// Fleet average temperature over the last few minutes.
function FleetTrendChart({ trend, mode }) {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const limit = mode === "chilled" ? 8 : -18;

  const gridColor = isLight ? "#eae8df" : "#28354c";
  const axisColor = isLight ? "#858b82" : "#9ba8bf";
  const linePrimary = isLight ? "#789dbf" : "#91aec9";
  const lineAmber = isLight ? "#d5b77d" : "#e2be78";
  const lineRed = isLight ? "#c9827d" : "#e28d87";

  const tooltipProps = {
    contentStyle: {
      background: isLight ? "#fffdf8" : "#182235",
      border: `1px solid ${isLight ? "#eae8df" : "#28354c"}`,
      borderRadius: 10,
      fontSize: 12.5,
      color: isLight ? "#38423d" : "#e7edf7",
      boxShadow: isLight ? "0 6px 18px rgba(56, 66, 61, 0.08)" : "0 8px 20px rgba(0, 0, 0, 0.35)",
    },
    labelStyle: { color: axisColor },
  };

  const data = trend
    .map((p) => ({ t: p.t, average: p[mode + "Avg"], warmest: p[mode + "Max"] }))
    .filter((p) => p.average !== null);

  return (
    <ResponsiveContainer width="100%" height={270}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
        <CartesianGrid stroke={gridColor} vertical={false} />
        <XAxis dataKey="t" tickFormatter={fmtClock} stroke={axisColor} fontSize={12} minTickGap={50} />
        <YAxis
          stroke={axisColor}
          fontSize={12}
          unit="°"
          domain={[(min) => Math.floor(Math.min(min, limit) - 1), (max) => Math.ceil(Math.max(max, limit) + 1)]}
        />
        <Tooltip {...tooltipProps} labelFormatter={fmtClock} formatter={(v) => v.toFixed(1) + "°C"} />
        <ReferenceLine
          y={limit}
          stroke={lineRed}
          strokeDasharray="5 4"
          label={{ value: `Max limit ${limit}°C`, fill: lineRed, fontSize: 12, position: "insideTopRight" }}
        />
        <Line type="monotone" dataKey="average" name="Fleet average" stroke={linePrimary} strokeWidth={2.2} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="warmest" name="Warmest vehicle" stroke={lineAmber} strokeWidth={1.6} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export default FleetTrendChart;
