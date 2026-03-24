import type { LatLng } from "react-native-maps";

export type TravelMode = "driving" | "walking" | "bicycling";

export interface RouteStep {
  id: string;
  instruction: string;
  distanceText: string;
  durationText: string;
  name?: string;
}

export interface RouteDetails {
  coordinates: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
  steps: RouteStep[];
}

interface OsrmManeuver {
  modifier?: string;
  type?: string;
}

interface OsrmIntersectionStep {
  distance?: number;
  duration?: number;
  name?: string;
  maneuver?: OsrmManeuver;
}

interface OsrmLeg {
  steps?: OsrmIntersectionStep[];
}

interface OsrmRoute {
  distance?: number;
  duration?: number;
  geometry?: {
    coordinates?: [number, number][];
  };
  legs?: OsrmLeg[];
}

interface OsrmResponse {
  code?: string;
  message?: string;
  routes?: OsrmRoute[];
}

const OSRM_PROFILES: Record<TravelMode, string> = {
  driving: "driving",
  walking: "walking",
  bicycling: "cycling",
};

const ESTIMATED_SPEEDS_METERS_PER_SECOND: Record<TravelMode, number> = {
  driving: 13.89,
  walking: 1.4,
  bicycling: 4.5,
};

export const formatDistance = (meters?: number) => {
  if (!meters || Number.isNaN(meters)) {
    return "0 km";
  }

  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }

  return `${(meters / 1000).toFixed(meters >= 10000 ? 0 : 1)} km`;
};

export const formatDuration = (seconds?: number) => {
  if (!seconds || Number.isNaN(seconds)) {
    return "0 min";
  }

  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours <= 0) {
    return `${Math.max(totalMinutes, 1)} min`;
  }

  if (minutes === 0) {
    return `${hours} hr`;
  }

  return `${hours} hr ${minutes} min`;
};

const sentenceCase = (value?: string) => {
  if (!value) {
    return "";
  }

  return value.charAt(0).toUpperCase() + value.slice(1);
};

const buildInstruction = (step: OsrmIntersectionStep) => {
  const maneuverType = step.maneuver?.type ?? "continue";
  const modifier = step.maneuver?.modifier;
  const roadName = step.name?.trim();

  const maneuverLabel =
    maneuverType === "turn" && modifier
      ? `Turn ${modifier}`
      : `${sentenceCase(maneuverType)}${modifier ? ` ${modifier}` : ""}`;

  if (roadName) {
    return `${maneuverLabel} onto ${roadName}`;
  }

  return maneuverLabel;
};

const parseSteps = (legs?: OsrmLeg[]) =>
  (legs ?? []).flatMap((leg, legIndex) =>
    (leg.steps ?? []).map((step, stepIndex) => ({
      id: `${legIndex}-${stepIndex}`,
      instruction: buildInstruction(step),
      distanceText: formatDistance(step.distance),
      durationText: formatDuration(step.duration),
      name: step.name,
    })),
  );

const parseCoordinates = (coordinates?: [number, number][]) =>
  (coordinates ?? [])
    .filter(
      (point): point is [number, number] =>
        Array.isArray(point) &&
        point.length >= 2 &&
        Number.isFinite(point[0]) &&
        Number.isFinite(point[1]),
    )
    .map(([longitude, latitude]) => ({
      latitude,
      longitude,
    }));

const getModeAwareDuration = (
  distanceMeters: number,
  durationSeconds: number | undefined,
  mode: TravelMode,
) => {
  const estimatedDuration =
    distanceMeters > 0
      ? distanceMeters / ESTIMATED_SPEEDS_METERS_PER_SECOND[mode]
      : 0;

  if (!durationSeconds || Number.isNaN(durationSeconds) || durationSeconds <= 0) {
    return estimatedDuration;
  }

  if (mode === "driving") {
    return durationSeconds;
  }

  return Math.max(durationSeconds, estimatedDuration);
};

export const getGoogleMapsDirectionsUrl = (
  origin: LatLng,
  destination: LatLng,
  mode: TravelMode,
) => {
  const googleMode =
    mode === "bicycling" ? "bicycling" : mode === "walking" ? "walking" : "driving";

  const originText = `${origin.latitude},${origin.longitude}`;
  const destinationText = `${destination.latitude},${destination.longitude}`;

  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originText)}&destination=${encodeURIComponent(destinationText)}&travelmode=${googleMode}`;
};

export const fetchOsrmRoute = async (
  start: LatLng,
  end: LatLng,
  mode: TravelMode,
): Promise<RouteDetails> => {
  const profile = OSRM_PROFILES[mode] ?? OSRM_PROFILES.driving;
  const coordinates = `${start.longitude},${start.latitude};${end.longitude},${end.latitude}`;
  const url = `https://router.project-osrm.org/route/v1/${profile}/${coordinates}?overview=full&geometries=geojson&steps=true`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`OSRM request failed with status ${response.status}`);
  }

  const data = (await response.json()) as OsrmResponse;

  if (data.code !== "Ok") {
    throw new Error(data.message || "Unable to load route");
  }

  const firstRoute = data.routes?.[0];

  if (!firstRoute) {
    throw new Error("No route found");
  }

  const distanceMeters = firstRoute.distance ?? 0;
  const durationSeconds = getModeAwareDuration(
    distanceMeters,
    firstRoute.duration,
    mode,
  );

  return {
    coordinates: parseCoordinates(firstRoute.geometry?.coordinates),
    distanceMeters,
    durationSeconds,
    steps: parseSteps(firstRoute.legs),
  };
};
