import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LatLng } from "react-native-maps";
import { fetchOsrmRoute, type RouteDetails, type TravelMode } from "../utils/osrm";

interface UseRoutePlannerParams {
  start: LatLng | null;
  end: LatLng | null;
  mode: TravelMode;
}

type RefreshReason = "initial" | "drag" | "mode" | "reverse" | "manual";
type RouteRefreshParams = Partial<UseRoutePlannerParams>;

const AUTO_REFRESH_DELAY: Record<RefreshReason, number> = {
  initial: 0,
  drag: 450,
  mode: 200,
  reverse: 0,
  manual: 0,
};

export function useRoutePlanner({
  start,
  end,
  mode,
}: UseRoutePlannerParams) {
  const [route, setRoute] = useState<RouteDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRequestIdRef = useRef(0);

  const canRoute = useMemo(() => Boolean(start && end), [start, end]);

  const clearScheduledRefresh = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const clearRoute = useCallback(() => {
    clearScheduledRefresh();
    latestRequestIdRef.current += 1;
    setRoute(null);
    setError(null);
    setIsLoading(false);
  }, [clearScheduledRefresh]);

  const refreshRoute = useCallback(
    async (params?: RouteRefreshParams) => {
      const resolvedStart = params?.start ?? start;
      const resolvedEnd = params?.end ?? end;
      const resolvedMode = params?.mode ?? mode;

      if (!resolvedStart || !resolvedEnd) {
        clearRoute();
        return null;
      }

      const requestId = latestRequestIdRef.current + 1;
      latestRequestIdRef.current = requestId;
      setIsLoading(true);
      setError(null);

      try {
        const nextRoute = await fetchOsrmRoute(
          resolvedStart,
          resolvedEnd,
          resolvedMode,
        );

        if (latestRequestIdRef.current === requestId) {
          setRoute(nextRoute);
        }

        return nextRoute;
      } catch (routeError) {
        if (latestRequestIdRef.current === requestId) {
          setRoute(null);
          setError(
            routeError instanceof Error
              ? routeError.message
              : "Unable to load route right now",
          );
        }

        return null;
      } finally {
        if (latestRequestIdRef.current === requestId) {
          setIsLoading(false);
        }
      }
    },
    [clearRoute, end, mode, start],
  );

  const scheduleRefresh = useCallback(
    (reason: RefreshReason, params?: RouteRefreshParams) => {
      const resolvedStart = params?.start ?? start;
      const resolvedEnd = params?.end ?? end;

      if (!resolvedStart || !resolvedEnd) {
        clearRoute();
        return;
      }

      clearScheduledRefresh();
      timeoutRef.current = setTimeout(() => {
        refreshRoute(params);
      }, AUTO_REFRESH_DELAY[reason]);
    },
    [clearRoute, clearScheduledRefresh, end, refreshRoute, start],
  );

  useEffect(() => {
    return () => {
      clearScheduledRefresh();
    };
  }, [clearScheduledRefresh]);

  return {
    route,
    isLoading,
    error,
    canRoute,
    clearRoute,
    refreshRoute,
    scheduleRefresh,
  };
}
