import { Platform } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { point } from '@s2c/shared';
import { Sub } from './ui';
export default function PinPicker({
  value,
  on,
}: {
  value: string;
  on: (s: string) => void;
}) {
  const selected = point(value),
    center = selected || { latitude: 31.51, longitude: 74.344 };
  if (
    !(Platform.OS === 'android'
      ? process.env.EXPO_PUBLIC_ANDROID_MAP_KEY
      : process.env.EXPO_PUBLIC_IOS_MAP_KEY)
  )
    return <Sub>Map unavailable. Use a pin or your current position.</Sub>;
  return (
    <>
      <Sub>Tap the map to select a location.</Sub>
      <MapView
        provider={PROVIDER_GOOGLE}
        style={{ height: 220 }}
        initialRegion={{ ...center, latitudeDelta: 0.08, longitudeDelta: 0.08 }}
        onPress={(e) => {
          const p = e.nativeEvent.coordinate;
          on(p.latitude.toFixed(6) + ',' + p.longitude.toFixed(6));
        }}
      >
        {selected && <Marker coordinate={selected} />}
      </MapView>
    </>
  );
}
