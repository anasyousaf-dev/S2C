import { Platform, AppState } from 'react-native';
import { useEffect } from 'react';
import * as Location from 'expo-location';
import { api, mock, patch, get, refresh, go, openJob } from './store';
import { active, Snapshot } from '@s2c/shared';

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
export async function availability(online: boolean) {
  if (online && !mock) await api.call('rider/location', await currentPin());
  await api.call('rider/availability', { online: String(online) });
}
export function useOperationalLocation(data?: Snapshot) {
  const watch =
    !mock &&
    data?.me.role === 'Rider' &&
    data.me.status === 'Approved' &&
    (data.me.online || data.jobs.some(active));
  useEffect(() => {
    if (!watch) return;
    let stopped = false,
      subscription: Location.LocationSubscription | undefined,
      posting = false;
    const onError = () => {
      if (!stopped)
        patch({
          error:
            'Location updates unavailable. Check GPS and network before continuing.',
        });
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
          await api.call('rider/location', {
            latitude: coords.latitude,
            longitude: coords.longitude,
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
export function useNotificationNavigation(signed: boolean) {
  useEffect(() => {
    if (!signed || mock || Platform.OS === 'web') return;
    let stopped = false,
      remove = () => {};
    void import('expo-notifications')
      .then((n) => {
        if (stopped) return;
        const seen = new Set<string>();
        const handle = async (
          r: import('expo-notifications').NotificationResponse,
        ) => {
          const request = r.notification.request;
          if (seen.has(request.identifier)) return;
          seen.add(request.identifier);
          try {
            await refresh();
            if (stopped || !get().data) return;
            const id = request.content.data?.jobId;
            go('Home', true);
            if (
              typeof id === 'string' &&
              get().data?.jobs.some((j) => j.id === id)
            )
              openJob(id);
            n.clearLastNotificationResponse();
          } catch {
            if (!stopped)
              patch({ error: 'Unable to refresh notification. Try again.' });
          }
        };
        const sub = n.addNotificationResponseReceivedListener(handle);
        const last = n.getLastNotificationResponse();
        if (last) void handle(last);
        remove = () => sub.remove();
      })
      .catch(() => patch({ error: 'Push notifications unavailable.' }));
    return () => {
      stopped = true;
      remove();
    };
  }, [signed]);
}
