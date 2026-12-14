import { Platform, AppState } from 'react-native';
import { useEffect } from 'react';
import * as Location from 'expo-location';
import { apiFetch, type ApiUser } from './apiClient';
import { patch } from './store';

export async function currentPin() {
  if (!(await Location.hasServicesEnabledAsync()))
    throw Error('Turn on location services or enter the pin manually.');
  if (!(await Location.requestForegroundPermissionsAsync()).granted)
    throw Error('Location access denied. Review device permissions.');
  const { coords } = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return { latitude: coords.latitude, longitude: coords.longitude };
}

export async function setRiderOnline(online: boolean) {
  let coords: { lat?: number; lng?: number } = {};
  if (online && Platform.OS !== 'web') {
    try {
      const pin = await currentPin();
      coords = { lat: pin.latitude, lng: pin.longitude };
    } catch {
      // Optional on simulator/web
    }
  }
  await apiFetch('/rider/availability', {
    method: 'PATCH',
    body: { online, ...coords },
  });
}

export function useOperationalLocation(user?: ApiUser | null, hasActiveBatch = false) {
  const watch =
    Platform.OS !== 'web' &&
    user?.role === 'RIDER' &&
    Boolean(user.riderProfile?.approved) &&
    (Boolean(user.riderProfile?.online) || hasActiveBatch);

  useEffect(() => {
    if (!watch) return;
    let stopped = false;
    let subscription: Location.LocationSubscription | undefined;
    let posting = false;
    const onError = () => {
      if (!stopped) {
        patch({
          error:
            'Location updates unavailable. Check GPS and network before continuing.',
        });
      }
    };
    void Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 15000,
        distanceInterval: 35,
      },
      async ({ coords }) => {
        if (stopped || posting || AppState.currentState !== 'active') return;
        posting = true;
        try {
          await apiFetch('/rider/location', {
            method: 'POST',
            body: { lat: coords.latitude, lng: coords.longitude },
          });
        } catch {
          onError();
        } finally {
          posting = false;
        }
      },
      onError,
    )
      .then((s) => {
        if (stopped) s.remove();
        else subscription = s;
      })
      .catch(onError);
    return () => {
      stopped = true;
      subscription?.remove();
    };
  }, [watch]);
}

export function useNotificationNavigation(_signed: boolean) {
  void _signed;
}
