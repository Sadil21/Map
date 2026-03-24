import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { LatLng } from "react-native-maps";
import {
  formatDistance,
  formatDuration,
  type RouteDetails,
  type RouteStep,
  type TravelMode,
} from "../utils/osrm";

interface RouteBottomSheetProps {
  startPoint: LatLng | null;
  endPoint: LatLng | null;
  travelMode: TravelMode;
  route: RouteDetails | null;
  isLoading: boolean;
  error: string | null;
  canRoute: boolean;
  onShowRoute: () => void;
  onReverse: () => void;
  onReset: () => void;
  onOpenInGoogleMaps: () => void;
  onTravelModeChange: (mode: TravelMode) => void | Promise<void>;
}

type SheetState =
  | "waiting-start"
  | "waiting-end"
  | "loading"
  | "error"
  | "ready"
  | "empty-route";

const TRAVEL_MODES: {
  key: TravelMode;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}[] = [
  { key: "driving", label: "Car", icon: "car-outline" },
  { key: "walking", label: "Walk", icon: "walk-outline" },
  { key: "bicycling", label: "Bike", icon: "bicycle-outline" },
];

const formatCoordinate = (value: number | null | undefined) => {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "--";
  }

  return value.toFixed(5);
};

const getSheetState = ({
  startPoint,
  endPoint,
  isLoading,
  error,
  route,
}: Pick<
  RouteBottomSheetProps,
  "startPoint" | "endPoint" | "isLoading" | "error" | "route"
>): SheetState => {
  if (!startPoint) {
    return "waiting-start";
  }

  if (!endPoint) {
    return "waiting-end";
  }

  if (isLoading) {
    return "loading";
  }

  if (error) {
    return "error";
  }

  if (route) {
    return "ready";
  }

  return "empty-route";
};

const getStateCopy = (state: SheetState) => {
  switch (state) {
    case "waiting-start":
      return {
        title: "Start pin needed",
        body: "Tap the map to place your starting point.",
      };
    case "waiting-end":
      return {
        title: "Destination needed",
        body: "Drag the start if needed, then tap the map again to place the end pin.",
      };
    case "loading":
      return {
        title: "Loading route",
        body: "Fetching route geometry, ETA, and turn-by-turn steps from OSRM.",
      };
    case "error":
      return {
        title: "Route unavailable",
        body: "No route was returned for the selected points right now. Try moving a pin or refreshing.",
      };
    case "empty-route":
      return {
        title: "Ready to route",
        body: "Both pins are set. Route details will appear here as soon as data arrives.",
      };
    case "ready":
    default:
      return {
        title: "Route details",
        body: "Distance, ETA, and directions stay in sync with your current pins and mode.",
      };
  }
};

function StepItem({ item, index }: { item: RouteStep; index: number }) {
  return (
    <View style={styles.stepCard}>
      <Text style={styles.stepTitle}>
        {index + 1}. {item.instruction}
      </Text>
      <Text style={styles.stepMeta}>
        {item.distanceText} | {item.durationText}
      </Text>
    </View>
  );
}

export function RouteBottomSheet({
  startPoint,
  endPoint,
  travelMode,
  route,
  isLoading,
  error,
  canRoute,
  onShowRoute,
  onReverse,
  onReset,
  onOpenInGoogleMaps,
  onTravelModeChange,
}: RouteBottomSheetProps) {
  const sheetState = getSheetState({
    startPoint,
    endPoint,
    isLoading,
    error,
    route,
  });
  const stateCopy = getStateCopy(sheetState);
  const steps = route?.steps ?? [];

  const renderHeader = () => (
    <View>
      <View style={styles.handle} />

      <View style={styles.actionBar}>
        <TouchableOpacity
          style={[
            styles.primaryAction,
            !canRoute ? styles.disabledAction : null,
          ]}
          onPress={onShowRoute}
          activeOpacity={0.85}
          disabled={!canRoute || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Ionicons name="navigate-outline" size={18} color="#ffffff" />
          )}
          <Text style={styles.primaryActionText}>Show Route</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.actionChip,
            !canRoute ? styles.disabledActionLight : null,
          ]}
          onPress={onReverse}
          activeOpacity={0.85}
          disabled={!canRoute}
        >
          <Ionicons name="swap-vertical-outline" size={18} color="#111827" />
          <Text style={styles.actionChipText}>Reverse</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.resetChip}
          onPress={onReset}
          activeOpacity={0.85}
        >
          <Ionicons name="refresh-outline" size={18} color="#b91c1c" />
          <Text style={styles.resetChipText}>Reset</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.actionChip,
            !canRoute ? styles.disabledActionLight : null,
          ]}
          onPress={onOpenInGoogleMaps}
          activeOpacity={0.85}
          disabled={!canRoute}
        >
          <Ionicons name="logo-google" size={18} color="#111827" />
          <Text style={styles.actionChipText}>Google Maps</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.headerBlock}>
        <Text style={styles.title}>{stateCopy.title}</Text>
        <Text style={styles.subtitle}>{stateCopy.body}</Text>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>

      <View style={styles.coordinateRow}>
        <View style={styles.coordinateCard}>
          <View style={styles.coordinateHeader}>
            <View style={[styles.pinDot, styles.startDot]} />
            <Text style={styles.coordinateLabel}>Start</Text>
          </View>
          <Text style={styles.coordinateValue}>
            {formatCoordinate(startPoint?.latitude)}
          </Text>
          <Text style={styles.coordinateValueMuted}>
            {formatCoordinate(startPoint?.longitude)}
          </Text>
        </View>

        <View style={styles.coordinateCard}>
          <View style={styles.coordinateHeader}>
            <View style={[styles.pinDot, styles.endDot]} />
            <Text style={styles.coordinateLabel}>End</Text>
          </View>
          <Text style={styles.coordinateValue}>
            {formatCoordinate(endPoint?.latitude)}
          </Text>
          <Text style={styles.coordinateValueMuted}>
            {formatCoordinate(endPoint?.longitude)}
          </Text>
        </View>
      </View>

      <View style={styles.modeRow}>
        {TRAVEL_MODES.map((modeOption) => {
          const isActive = travelMode === modeOption.key;

          return (
            <TouchableOpacity
              key={modeOption.key}
              style={[styles.modeChip, isActive ? styles.modeChipActive : null]}
              onPress={() => onTravelModeChange(modeOption.key)}
              activeOpacity={0.85}
            >
              <Ionicons
                name={modeOption.icon}
                size={16}
                color={isActive ? "#ffffff" : "#4b5563"}
              />
              <Text
                style={[
                  styles.modeChipText,
                  isActive ? styles.modeChipTextActive : null,
                ]}
              >
                {modeOption.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Distance</Text>
          <Text style={styles.summaryValue}>
            {route ? formatDistance(route.distanceMeters) : "--"}
          </Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>ETA</Text>
          <Text style={styles.summaryValue}>
            {route ? formatDuration(route.durationSeconds) : "--"}
          </Text>
        </View>
      </View>

      <Text style={styles.sectionLabel}>Directions</Text>
    </View>
  );

  return (
    <View style={styles.sheet}>
      <FlatList
        data={sheetState === "ready" ? steps : []}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => <StepItem item={item} index={index} />}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {sheetState === "loading" ? (
              <ActivityIndicator size="small" color="#111827" />
            ) : null}
            <Text style={styles.emptyTitle}>{stateCopy.title}</Text>
            <Text style={styles.emptyText}>{stateCopy.body}</Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    height: 380,
    backgroundColor: "rgba(255,255,255,0.98)",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 8,
    overflow: "hidden",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  handle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: "#d1d5db",
    marginTop: 10,
    marginBottom: 14,
  },
  actionBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  primaryAction: {
    minWidth: 132,
    flexGrow: 1,
    flexBasis: "48%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#111827",
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 12,
  },
  primaryActionText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  actionChip: {
    minWidth: 132,
    flexGrow: 1,
    flexBasis: "48%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#f3f4f6",
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 12,
  },
  actionChipText: {
    color: "#111827",
    fontSize: 13,
    fontWeight: "700",
  },
  resetChip: {
    minWidth: 132,
    flexGrow: 1,
    flexBasis: "48%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#fef2f2",
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  resetChipText: {
    color: "#b91c1c",
    fontSize: 13,
    fontWeight: "800",
  },
  disabledAction: {
    opacity: 0.55,
  },
  disabledActionLight: {
    opacity: 0.45,
  },
  headerBlock: {
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
  },
  subtitle: {
    marginTop: 4,
    color: "#6b7280",
    fontSize: 13,
    lineHeight: 19,
  },
  errorText: {
    marginTop: 8,
    color: "#dc2626",
    fontSize: 13,
  },
  coordinateRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  coordinateCard: {
    flex: 1,
    backgroundColor: "#f9fafb",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "#f3f4f6",
  },
  coordinateHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  pinDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  startDot: {
    backgroundColor: "#2563eb",
  },
  endDot: {
    backgroundColor: "#10b981",
  },
  coordinateLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: "#6b7280",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  coordinateValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  coordinateValueMuted: {
    marginTop: 2,
    fontSize: 13,
    color: "#6b7280",
  },
  modeRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  modeChip: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#f9fafb",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    paddingVertical: 10,
  },
  modeChipActive: {
    backgroundColor: "#111827",
    borderColor: "#111827",
  },
  modeChipText: {
    color: "#4b5563",
    fontSize: 13,
    fontWeight: "700",
  },
  modeChipTextActive: {
    color: "#ffffff",
  },
  summaryRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 14,
  },
  summaryLabel: {
    color: "#9ca3af",
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  summaryValue: {
    color: "#111827",
    fontSize: 18,
    fontWeight: "800",
  },
  sectionLabel: {
    color: "#9ca3af",
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  stepCard: {
    backgroundColor: "#f9fafb",
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#f3f4f6",
  },
  stepTitle: {
    color: "#111827",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    marginBottom: 4,
  },
  stepMeta: {
    color: "#6b7280",
    fontSize: 12,
  },
  emptyState: {
    alignItems: "flex-start",
    backgroundColor: "#f9fafb",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#f3f4f6",
    padding: 14,
    gap: 8,
  },
  emptyTitle: {
    color: "#111827",
    fontSize: 14,
    fontWeight: "800",
  },
  emptyText: {
    color: "#6b7280",
    fontSize: 13,
    lineHeight: 19,
  },
});
