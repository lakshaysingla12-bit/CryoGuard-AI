import React from "react";
import UnifiedTripMap from "../../../../src/shared/components/Map/UnifiedTripMap.jsx";
import { useTheme } from "../../../../src/shared/contexts/ThemeContext.jsx";

export default function LiveFleetMap({
  vehicles = [],
  selectedId,
  onSelect,
  height = 380,
}) {
  const { theme } = useTheme();
  return (
    <UnifiedTripMap
      trips={vehicles}
      selectedId={selectedId}
      onSelect={onSelect}
      height={typeof height === "number" ? `${height}px` : height}
      userRole="manager"
      theme={theme}
    />
  );
}
