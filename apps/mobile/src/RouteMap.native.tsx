import { StopMarker } from './StopMarker';
import React, { useState, useRef, useEffect } from 'react';
import { Platform } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { Job, point, Point } from '@s2c/shared';
import { B, Sub, useTheme } from './ui';
import Summary from './Summary';
export default function RouteMap({ j }: { j: Job }) {
  const ref = useRef<MapView>(null),
    c = useTheme(),
    [ready, set] = useState(false),
    [failed, fail] = useState(false);
  useEffect(() => {
    if (!ready) {
      const id = setTimeout(() => fail(true), 10000);
      return () => clearTimeout(id);
    }
  }, [ready]);
  const pickup = point(j.fields['Pickup pin']),
    destination = point(j.fields['Destination pin']);
  if (!pickup || !destination) return <Summary j={j} />;
  const pins: Point[] = [pickup, destination];
  if (j.rider && j.location && j.updated && Date.now() - j.updated < 90000)
    pins.push(j.location);
  if (
    failed ||
    !(Platform.OS === 'android'
      ? process.env.EXPO_PUBLIC_ANDROID_MAP_KEY
      : process.env.EXPO_PUBLIC_IOS_MAP_KEY)
  )
    return <Summary j={j} />;
  const center = () =>
    ref.current?.fitToCoordinates(pins, {
      edgePadding: { top: 50, left: 50, right: 50, bottom: 50 },
      animated: false,
    });
  return (
    <>
      <MapView
        ref={ref}
        provider={PROVIDER_GOOGLE}
        style={{ height: 300 }}
        onMapReady={() => {
          set(true);
          center();
        }}
      >
        {pins.map((p, i) => (
          <Marker
            key={i}
            coordinate={p}
            title={['Pickup', 'Destination', 'Rider'][i]}
            tracksViewChanges={false}
          >
            <StopMarker index={i} />
          </Marker>
        ))}
        <Polyline
          coordinates={pins.slice(0, 2)}
          strokeColor={c.accent}
          strokeWidth={3}
          lineDashPattern={[6, 6]}
        />
      </MapView>
      <Sub>Direct line only · Road route unavailable</Sub>
      <B title="Recenter" kind="outline" on={center} />
    </>
  );
}
