import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Dimensions,
  Linking,
  Platform,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, {
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
  type LatLng,
  type MapPressEvent,
} from "react-native-maps";
import { RouteBottomSheet } from "./components/RouteBottomSheet";
import { useRoutePlanner } from "./hooks/useRoutePlanner";
import { usePinStore } from "./store";
import { getGoogleMapsDirectionsUrl, type TravelMode } from "./utils/osrm";

const { width, height } = Dimensions.get("window");
const SHEET_HEIGHT = 380;
const HIDDEN_OFFSET = SHEET_HEIGHT + 48;

const COLOMBO_REGION = {
  latitude: 6.9271,
  longitude: 79.8612,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

export default function MapScreen() {
  const router = useRouter();
  const pins = usePinStore((state) => state.pins);
  const mapRef = useRef<MapView | null>(null);
  const hadCompleteRouteRef = useRef(false);
  const previousEndPointRef = useRef<LatLng | null>(null);
  const sheetTranslateY = useRef(new Animated.Value(HIDDEN_OFFSET)).current;
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [startPoint, setStartPoint] = useState<LatLng | null>(null);
  const [endPoint, setEndPoint] = useState<LatLng | null>(null);
  const [travelMode, setTravelMode] = useState<TravelMode>("driving");
  const [isSheetVisible, setIsSheetVisible] = useState(false);

  const {
    route,
    isLoading,
    error,
    canRoute,
    clearRoute,
    refreshRoute,
    scheduleRefresh,
  } = useRoutePlanner({
    start: startPoint,
    end: endPoint,
    mode: travelMode,
  });

  const openPinModal = (pin: {
    id: string;
    title: string;
    description?: string;
    latitude: number;
    longitude: number;
  }) => {
    router.push({
      pathname: "/addPin",
      params: {
        id: pin.id,
        title: pin.title,
        description: pin.description,
        lat: pin.latitude.toString(),
        lng: pin.longitude.toString(),
      },
    });
  };

  const animateSheet = useCallback(
    (visible: boolean) => {
      Animated.spring(sheetTranslateY, {
        toValue: visible ? 0 : HIDDEN_OFFSET,
        useNativeDriver: true,
        damping: 18,
        stiffness: 180,
        mass: 0.9,
      }).start();
    },
    [sheetTranslateY],
  );

  useEffect(() => {
    animateSheet(isSheetVisible && Boolean(endPoint));
  }, [animateSheet, endPoint, isSheetVisible]);

  useEffect(() => {
    const hadEndPoint = Boolean(previousEndPointRef.current);
    const hasEndPoint = Boolean(endPoint);

    if (!hadEndPoint && hasEndPoint) {
      setIsSheetVisible(true);
    }

    if (!hasEndPoint) {
      setIsSheetVisible(false);
    }

    previousEndPointRef.current = endPoint;
  }, [endPoint]);

  useEffect(() => {
    const hasCompleteRoute = Boolean(startPoint && endPoint);

    if (hasCompleteRoute && !hadCompleteRouteRef.current) {
      scheduleRefresh("initial");
    } else if (!hasCompleteRoute) {
      clearRoute();
    }

    hadCompleteRouteRef.current = hasCompleteRoute;
  }, [clearRoute, endPoint, scheduleRefresh, startPoint]);

  const focusRoute = (coordinates: LatLng[]) => {
    if (!mapRef.current || coordinates.length < 2) {
      return;
    }

    mapRef.current.fitToCoordinates(coordinates, {
      edgePadding: {
        top: 120,
        right: 70,
        bottom: 420,
        left: 70,
      },
      animated: true,
    });
  };

  useEffect(() => {
    if (route?.coordinates?.length) {
      focusRoute(route.coordinates);
    }
  }, [route]);

  const handleMapPress = (event: MapPressEvent) => {
    if (event.nativeEvent.action === "marker-press") {
      return;
    }

    const nextCoordinate = event.nativeEvent.coordinate;
    setSelectedPinId(null);

    if (!startPoint) {
      setStartPoint(nextCoordinate);
      return;
    }

    if (!endPoint) {
      setEndPoint(nextCoordinate);
      return;
    }

    setEndPoint(nextCoordinate);
    scheduleRefresh("manual", {
      start: startPoint,
      end: nextCoordinate,
    });
  };

  const handleDragEnd = (pinType: "start" | "end", coordinate: LatLng) => {
    if (pinType === "start") {
      setStartPoint(coordinate);
      scheduleRefresh("drag", {
        start: coordinate,
        end: endPoint,
      });
      return;
    }

    setEndPoint(coordinate);
    scheduleRefresh("drag", {
      start: startPoint,
      end: coordinate,
    });
  };

  const handleReverse = () => {
    if (!startPoint || !endPoint) {
      return;
    }

    setStartPoint(endPoint);
    setEndPoint(startPoint);
    setIsSheetVisible(true);
    scheduleRefresh("reverse", {
      start: endPoint,
      end: startPoint,
    });
  };

  const handleReset = () => {
    setStartPoint(null);
    setEndPoint(null);
    setTravelMode("driving");
    setIsSheetVisible(false);
    clearRoute();
  };

  const handleOpenInGoogleMaps = async () => {
    if (!startPoint || !endPoint) {
      return;
    }

    const url = getGoogleMapsDirectionsUrl(startPoint, endPoint, travelMode);
    const canOpen = await Linking.canOpenURL(url);

    if (!canOpen) {
      Alert.alert(
        "Unable to Open Google Maps",
        "Directions URL could not be opened.",
      );
      return;
    }

    await Linking.openURL(url);
  };

  const handleShowRoute = async () => {
    const nextRoute = await refreshRoute();

    if (nextRoute?.coordinates?.length) {
      focusRoute(nextRoute.coordinates);
    }
  };

  const handleTravelModeChange = async (mode: TravelMode) => {
    setTravelMode(mode);

    if (!startPoint || !endPoint) {
      return;
    }

    const nextRoute = await refreshRoute({
      start: startPoint,
      end: endPoint,
      mode,
    });

    if (nextRoute?.coordinates?.length) {
      focusRoute(nextRoute.coordinates);
    }
  };

  const toggleSheet = () => {
    if (!endPoint) {
      return;
    }

    setIsSheetVisible((current) => !current);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={styles.map}
        initialRegion={COLOMBO_REGION}
        onPress={handleMapPress}
      >
        {route?.coordinates?.length ? (
          <Polyline
            coordinates={route.coordinates}
            strokeColor="#111827"
            strokeWidth={4}
          />
        ) : null}

        {startPoint ? (
          <Marker
            coordinate={startPoint}
            draggable
            title="Start"
            description="Drag to refine your starting point"
            pinColor="#2563eb"
            onDragEnd={(event) =>
              handleDragEnd("start", event.nativeEvent.coordinate)
            }
          />
        ) : null}

        {endPoint ? (
          <Marker
            coordinate={endPoint}
            draggable
            title="End"
            description="Drag to refine your destination"
            pinColor="#10b981"
            onDragEnd={(event) =>
              handleDragEnd("end", event.nativeEvent.coordinate)
            }
          />
        ) : null}

        {pins.map((pin) => (
          <Marker
            key={pin.id}
            coordinate={{ latitude: pin.latitude, longitude: pin.longitude }}
            title={pin.title}
            description={pin.description}
            onPress={(event) => {
              event.stopPropagation();
              setSelectedPinId(pin.id);
              openPinModal(pin);
            }}
            pinColor={selectedPinId === pin.id ? "#2563eb" : "#ef4444"}
            zIndex={selectedPinId === pin.id ? 100 : 1}
          />
        ))}
      </MapView>

      <Animated.View
        pointerEvents={endPoint && isSheetVisible ? "auto" : "none"}
        style={[
          styles.sheetWrapper,
          {
            transform: [{ translateY: sheetTranslateY }],
          },
        ]}
      >
        <RouteBottomSheet
          startPoint={startPoint}
          endPoint={endPoint}
          travelMode={travelMode}
          route={route}
          isLoading={isLoading}
          error={error}
          canRoute={canRoute}
          onShowRoute={handleShowRoute}
          onReverse={handleReverse}
          onReset={handleReset}
          onOpenInGoogleMaps={handleOpenInGoogleMaps}
          onTravelModeChange={handleTravelModeChange}
        />
      </Animated.View>

      <TouchableOpacity
        style={[
          styles.toggleButton,
          !endPoint ? styles.toggleButtonDisabled : null,
        ]}
        onPress={toggleSheet}
        activeOpacity={0.85}
        disabled={!endPoint}
      >
        <Ionicons
          name={isSheetVisible && endPoint ? "eye-off-outline" : "eye-outline"}
          size={28}
          color="white"
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  map: {
    width,
    height,
  },
  sheetWrapper: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 20,
  },
  toggleButton: {
    position: "absolute",
    top: Platform.OS === "ios" ? 58 : 36,
    right: 20,
    backgroundColor: "#111827",
    width: 52,
    height: 52,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 10,
  },
  toggleButtonDisabled: {
    opacity: 0.55,
  },
  locationBtn: {
    position: "absolute",
    top: Platform.OS === "ios" ? 60 : 40,
    right: 20,
    backgroundColor: "white",
    width: 45,
    height: 45,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    elevation: 3,
  },
});
