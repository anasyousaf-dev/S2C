import { Linking, Pressable, View } from 'react-native';
import {
  MapPin,
  Check,
  Navigation,
  Phone,
  AlertCircle,
  PackageCheck,
} from 'lucide-react-native';
import { money } from '@s2c/shared';
import { MapPanel } from './City';
import { illustrations } from './illustrations';
import { apiFetch } from './apiClient';
import { useApp, openStop, patch, run, go } from './store';
import { B, EmptyState, H, Row, StatusPill, Sub, T, useTheme } from './ui';

export function RiderBatchRoute() {
  const c = useTheme();
  const { riderCurrent, batchStops, busy } = useApp();
  const activeBatch = riderCurrent?.activeBatch;

  if (!activeBatch || !batchStops.length) {
    return (
      <EmptyState
        illustration={illustrations.emptyWaiting}
        title="No active batch route"
        description="Go online from Home to accept your next 5–10 order Lahore zone batch."
        actionTitle="Back to home"
        onAction={() => go('Home', true)}
      />
    );
  }

  const nextStop =
    batchStops.find((s) => s.status === 'next') ||
    batchStops.find((s) => s.status === 'pending') ||
    batchStops[0];
  const allResolved = batchStops.every(
    (s) => s.status === 'delivered' || s.status === 'failed',
  );
  const needsPickup = activeBatch.status === 'ACCEPTED';

  return (
    <View style={{ gap: 16 }}>
      <Row nowrap>
        <T size={14} semibold color={c.text}>
          S2C • Rider Batch Route
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <MapPin size={14} color={c.primary} />
          <Sub size={12}>{activeBatch.zone.name}, Lahore</Sub>
        </View>
      </Row>

      {/* Rich warm flat cartographic map with orange route line & stop states */}
      <MapPanel scene="batch" stops={batchStops} />

      {/* Batch summary */}
      <View
        style={{
          gap: 4,
          paddingBottom: 12,
          borderBottomWidth: 1,
          borderColor: c.border,
        }}
      >
        <Row nowrap>
          <T size={22} bold color={c.text}>
            Batch {activeBatch.publicCode}
          </T>
          <StatusPill value={activeBatch.status} />
        </Row>
        <Sub size={14}>
          {batchStops.length} orders • {activeBatch.totalDistanceKm} km • You
          earn {money(activeBatch.riderEarningPaisa)}
        </Sub>
      </View>

      {needsPickup && (
        <B
          title="Confirm parcel pickup from seller"
          busy={busy}
          icon={<PackageCheck size={18} color={c.onPrimary} />}
          on={() =>
            void run(async () => {
              await apiFetch(`/rider/batches/${activeBatch.id}/pickup`, {
                method: 'POST',
                body: {},
              });
            }, 'Parcels picked up! Orders are now out for delivery.')
          }
        />
      )}

      {allResolved && activeBatch.status !== 'COMPLETED' && (
        <B
          title="Complete batch & credit earnings"
          busy={busy}
          on={() =>
            void run(async () => {
              await apiFetch(`/rider/batches/${activeBatch.id}/complete`, {
                method: 'POST',
                body: {},
              });
              go('Earnings', true);
            }, 'Batch completed! Earnings credited for end-of-day payout.')
          }
        />
      )}

      {/* Stops list */}
      <View style={{ gap: 10 }}>
        <H>Stops</H>
        {batchStops.map((stop, idx) => {
          const isNext = stop.status === 'next';
          const isDone = stop.status === 'delivered';
          const isFailed = stop.status === 'failed';
          return (
            <Pressable
              key={stop.id}
              accessibilityRole="button"
              accessibilityLabel={`Stop ${stop.index}, ${stop.customerName}, ${stop.status}`}
              onPress={() => openStop(idx)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 14,
                borderRadius: 14,
                backgroundColor: isNext ? c.primaryTintBg : c.card,
                borderWidth: isNext ? 1.5 : 1,
                borderColor: isNext ? c.primary : c.border,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              {isDone ? (
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 999,
                    backgroundColor: c.success,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Check size={15} color={c.white} strokeWidth={2.5} />
                </View>
              ) : isNext ? (
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 999,
                    backgroundColor: c.primarySoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MapPin size={17} color={c.primaryPressed} />
                </View>
              ) : isFailed ? (
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 999,
                    backgroundColor: c.dangerSoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <AlertCircle size={15} color={c.danger} />
                </View>
              ) : (
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 999,
                    borderWidth: 1.5,
                    borderColor: c.textSecondary,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <T size={12} semibold color={c.textSecondary}>
                    {stop.index}
                  </T>
                </View>
              )}

              <View style={{ flex: 1, gap: 2 }}>
                {isNext ? (
                  <>
                    <T size={15} semibold color={c.text}>
                      Stop {stop.index} • {stop.customerName}
                    </T>
                    <Sub size={13}>{stop.address}</Sub>
                  </>
                ) : isDone ? (
                  <T size={15} semibold color={c.text}>
                    Stop {stop.index} • Delivered
                  </T>
                ) : isFailed ? (
                  <T size={15} semibold color={c.danger}>
                    Stop {stop.index} • Failed attempt
                  </T>
                ) : (
                  <T size={15} color={c.textSecondary}>
                    Stop {stop.index} • {stop.customerName}
                  </T>
                )}
              </View>

              {isNext ? (
                <StatusPill
                  value={
                    stop.codMinor > 0
                      ? `COD ${money(stop.codMinor)}`
                      : 'Prepaid'
                  }
                  toneOverride="black"
                />
              ) : isFailed ? (
                <StatusPill value="Returned" toneOverride="danger" />
              ) : (
                <Sub size={12}>{stop.timeLabel}</Sub>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* Bottom Navigate + Call customer buttons */}
      <View style={{ flexDirection: 'row', gap: 12, paddingTop: 4 }}>
        <View style={{ flex: 1 }}>
          <B
            title="Navigate"
            icon={<Navigation size={17} color={c.onPrimary} />}
            on={() => {
              if (!nextStop) return;
              const url =
                'https://www.google.com/maps/dir/?api=1&destination=' +
                encodeURIComponent(nextStop.address + ', Lahore');
              void Linking.openURL(url).catch(() =>
                patch({ message: `Navigating to ${nextStop.address}` }),
              );
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <B
            kind="outline"
            title="Call customer"
            icon={<Phone size={17} color={c.primaryPressed} />}
            on={() => {
              if (!nextStop) return;
              void Linking.openURL(`tel:${nextStop.phone}`).catch(() =>
                patch({
                  message: `Calling ${nextStop.customerName} (${nextStop.phone})`,
                }),
              );
            }}
          />
        </View>
      </View>
    </View>
  );
}
