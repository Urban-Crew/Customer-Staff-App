import React, { Component, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppleMaps, GoogleMaps } from 'expo-maps';
import * as Location from 'expo-location';
import { MapPin, Navigation, RefreshCw } from 'lucide-react-native';
import { Text, cardStyle, radii, spacing, useTheme } from '@ub/ui';
import { useRouteDirections } from '../hooks/useStaff';

interface LatLng {
  latitude: number;
  longitude: number;
}

interface RouteMapCardProps {
  destination?: LatLng | null;
  areaText?: string;
  formattedAddress?: string;
  isTraveling: boolean;
  identityUnlocked: boolean;
}

class MapErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function pickZoom(distanceMeters?: number): number {
  if (!distanceMeters) return 14.5;
  if (distanceMeters > 15000) return 10.5;
  if (distanceMeters > 7000) return 12;
  if (distanceMeters > 3000) return 13.2;
  if (distanceMeters > 1200) return 14.3;
  return 15.5;
}

export function openExternalDirections(destination?: LatLng | null, addressQuery?: string) {
  if (destination) {
    const { latitude, longitude } = destination;
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${latitude},${longitude}&dirflg=d`
        : `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=driving`;
    Linking.openURL(url).catch(() => {});
    return;
  }
  if (addressQuery) {
    const encoded = encodeURIComponent(addressQuery);
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${encoded}&dirflg=d`
        : `https://www.google.com/maps/dir/?api=1&destination=${encoded}&travelmode=driving`;
    Linking.openURL(url).catch(() => {});
  }
}

export function RouteMapCard({
  destination,
  areaText,
  formattedAddress,
  isTraveling,
  identityUnlocked,
}: RouteMapCardProps) {
  const { colors } = useTheme();
  const [partnerLoc, setPartnerLoc] = useState<LatLng | null>(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [locating, setLocating] = useState(true);

  const fetchLocation = useCallback(async () => {
    setLocating(true);
    try {
      let { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        const req = await Location.requestForegroundPermissionsAsync();
        status = req.status;
      }
      if (status !== 'granted') {
        setHasPermission(false);
        return;
      }
      setHasPermission(true);
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setPartnerLoc({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
    } catch {
      // Fallback safely when device GPS is off
    } finally {
      setLocating(false);
    }
  }, []);

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let active = true;

    (async () => {
      await fetchLocation();
      if (!active) return;
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted' || !active) return;
      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 10000,
          distanceInterval: 30,
        },
        (pos) => {
          if (active) {
            setPartnerLoc({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            });
          }
        },
      );
    })().catch(() => {});

    return () => {
      active = false;
      subscription?.remove();
    };
  }, [fetchLocation]);

  const validDestination =
    destination && Number.isFinite(destination.latitude) && Number.isFinite(destination.longitude)
      ? destination
      : null;

  const { data: directions } = useRouteDirections(
    partnerLoc,
    validDestination,
    Boolean(partnerLoc && validDestination),
  );

  const cameraCenter = useMemo(() => {
    if (partnerLoc && validDestination) {
      return {
        coordinates: {
          latitude: (partnerLoc.latitude + validDestination.latitude) / 2,
          longitude: (partnerLoc.longitude + validDestination.longitude) / 2,
        },
        zoom: pickZoom(directions?.distanceMeters),
      };
    }
    if (validDestination) {
      return {
        coordinates: validDestination,
        zoom: 15,
      };
    }
    if (partnerLoc) {
      return {
        coordinates: partnerLoc,
        zoom: 14,
      };
    }
    return undefined;
  }, [partnerLoc, validDestination, directions?.distanceMeters]);

  const polylineCoords = useMemo(() => {
    if (directions?.polyline && directions.polyline.length >= 2) {
      return directions.polyline;
    }
    if (partnerLoc && validDestination) {
      return [partnerLoc, validDestination];
    }
    return [];
  }, [directions?.polyline, partnerLoc, validDestination]);

  const addressForNav = identityUnlocked
    ? formattedAddress || areaText
    : areaText || formattedAddress;

  const fallbackView = (
    <View style={[styles.fallbackBox, { backgroundColor: colors.surfaceSubtle }]}>
      <MapPin size={22} color={colors.primary} />
      <Text fontWeight="700" style={{ color: colors.ink, fontSize: 14 }}>
        {validDestination ? 'Route Ready for Navigation' : 'Customer Area Pinned'}
      </Text>
      <Text style={{ color: colors.inkMuted, fontSize: 12, textAlign: 'center' }}>
        {directions
          ? `${directions.durationText} (${directions.distanceText}) to customer`
          : addressForNav || 'Customer area pinned'}
      </Text>
    </View>
  );

  const renderMap = () => {
    if (!cameraCenter) {
      return (
        <View style={[styles.fallbackBox, { backgroundColor: colors.surfaceSubtle }]}>
          {locating ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <MapPin size={22} color={colors.inkMuted} />
          )}
          <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
            {locating ? 'Getting your GPS location...' : 'Enable GPS to see live route'}
          </Text>
        </View>
      );
    }

    if (Platform.OS === 'ios') {
      const markers = [
        ...(validDestination
          ? [
              {
                id: 'customer',
                coordinates: validDestination,
                title: 'Customer Location',
                tintColor: colors.error,
              },
            ]
          : []),
        ...(partnerLoc
          ? [
              {
                id: 'partner',
                coordinates: partnerLoc,
                title: 'You',
                tintColor: colors.primary,
              },
            ]
          : []),
      ];

      return (
        <AppleMaps.View
          style={styles.map}
          cameraPosition={cameraCenter}
          markers={markers}
          polylines={
            polylineCoords.length >= 2
              ? [
                  {
                    id: 'route',
                    coordinates: polylineCoords,
                    color: colors.primary,
                    width: 4,
                  },
                ]
              : []
          }
          uiSettings={{
            myLocationButtonEnabled: true,
            compassEnabled: true,
          }}
        />
      );
    }

    if (Platform.OS === 'android') {
      const markers = [
        ...(validDestination
          ? [
              {
                id: 'customer',
                coordinates: validDestination,
                title: 'Customer Location',
                snippet: areaText || 'Destination',
              },
            ]
          : []),
        ...(partnerLoc
          ? [
              {
                id: 'partner',
                coordinates: partnerLoc,
                title: 'Your Location',
              },
            ]
          : []),
      ];

      return (
        <GoogleMaps.View
          style={styles.map}
          cameraPosition={cameraCenter}
          markers={markers}
          polylines={
            polylineCoords.length >= 2
              ? [
                  {
                    id: 'route',
                    coordinates: polylineCoords,
                    color: colors.primary,
                    width: 8,
                  },
                ]
              : []
          }
          properties={{
            isMyLocationEnabled: hasPermission,
          }}
          uiSettings={{
            myLocationButtonEnabled: hasPermission,
            compassEnabled: true,
            zoomControlsEnabled: true,
          }}
        />
      );
    }

    return fallbackView;
  };

  return (
    <View
      style={[
        styles.container,
        cardStyle,
        {
          backgroundColor: colors.surface,
          borderColor: isTraveling ? colors.primary : colors.border,
        },
      ]}
    >
      <View
        style={[
          styles.mapWrapper,
          { backgroundColor: colors.surfaceSubtle, height: isTraveling ? 240 : 190 },
        ]}
      >
        <MapErrorBoundary fallback={fallbackView}>{renderMap()}</MapErrorBoundary>

        <View style={styles.overlayTop}>
          <View
            style={[
              styles.etaPill,
              { borderColor: colors.border, backgroundColor: 'rgba(255,255,255,0.96)' },
            ]}
          >
            <View
              style={[
                styles.liveDot,
                { backgroundColor: isTraveling ? colors.success : colors.accent },
              ]}
            />
            <Text fontWeight="700" style={{ color: colors.ink, fontSize: 12 }}>
              {directions
                ? `${directions.durationText} · ${directions.distanceText}`
                : isTraveling
                  ? 'On the way to customer'
                  : 'Destination pinned'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={fetchLocation}
            style={[
              styles.gpsRefreshBtn,
              { borderColor: colors.border, backgroundColor: 'rgba(255,255,255,0.96)' },
            ]}
            accessibilityLabel="Refresh GPS location"
          >
            <RefreshCw size={15} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.footer, { backgroundColor: colors.surface }]}>
        <View style={styles.addressBlock}>
          <Text
            fontWeight="700"
            style={{ color: colors.inkMuted, fontSize: 10, letterSpacing: 0.6 }}
          >
            {identityUnlocked ? 'SERVICE ADDRESS' : 'CUSTOMER AREA'}
          </Text>
          <Text
            fontWeight="600"
            style={{ color: colors.ink, fontSize: 13, marginTop: 2 }}
            numberOfLines={2}
          >
            {addressForNav || 'Customer locality'}
          </Text>
          {!identityUnlocked ? (
            <Text style={{ color: colors.inkMuted, fontSize: 11, marginTop: 2 }}>
              Exact house no. & phone unlock on arrival
            </Text>
          ) : null}
        </View>

        <TouchableOpacity
          style={[styles.directionsBtn, { backgroundColor: colors.primary }]}
          onPress={() => openExternalDirections(validDestination, addressForNav)}
          activeOpacity={0.85}
        >
          <Navigation size={15} color="#FFFFFF" />
          <Text fontWeight="700" style={{ color: '#FFFFFF', fontSize: 13 }}>
            Directions
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  mapWrapper: {
    width: '100%',
    position: 'relative',
  },
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  fallbackBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: 6,
  },
  overlayTop: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  etaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  gpsRefreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  footer: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  addressBlock: {
    flex: 1,
  },
  directionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: radii.md,
  },
});
