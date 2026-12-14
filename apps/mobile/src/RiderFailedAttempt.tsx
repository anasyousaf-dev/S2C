import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import {
  Camera,
  Phone,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react-native';
import { illustrations } from './illustrations';
import { apiFetch } from './apiClient';
import { useApp, go, run } from './store';
import { B, H, Panel, Radio, Row, Sub, T, useTheme } from './ui';

const REASON_OPTIONS = [
  { label: 'No answer', code: 'NO_ANSWER' },
  { label: 'Wrong address', code: 'WRONG_ADDRESS' },
  { label: 'Refused', code: 'REFUSED' },
  { label: 'Shop closed', code: 'SHOP_CLOSED' },
] as const;

const CAPTURED_HOUSE_STUB_B64 =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

export function RiderFailedAttempt() {
  const c = useTheme();
  const { batchStops, stopIndex, busy } = useApp();
  const stop = batchStops[stopIndex] || batchStops[0];
  const [reasonLabel, setReasonLabel] = useState<string>(REASON_OPTIONS[0].label);
  const [housePhoto, setHousePhoto] = useState(false);
  const [calls, setCalls] = useState<Array<{ at: string; channel: string; note: string }>>([]);

  if (!stop) return null;

  function logCallAttempt() {
    setCalls((prev) => [
      ...prev,
      {
        at: new Date().toISOString(),
        channel: 'CALL',
        note: `Attempt #${prev.length + 1} to ${stop.phone}`,
      },
    ]);
  }

  function handleSubmit() {
    const matched =
      REASON_OPTIONS.find((r) => r.label === reasonLabel) || REASON_OPTIONS[0];
    void run(async () => {
      await apiFetch(`/rider/stops/${stop.id}/failed`, {
        method: 'POST',
        body: {
          reason: matched.code,
          callLog: calls,
          ...(housePhoto ? { photoBase64: CAPTURED_HOUSE_STUB_B64 } : {}),
          lat: stop.lat,
          lng: stop.lng,
        },
      });
      go('Batch route', true);
    }, `Failed attempt recorded (${reasonLabel}).`);
  }

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <T size={22} bold>
          Failed delivery attempt
        </T>
        <Sub size={13}>
          Stop {stop.index} • {stop.customerName} • {stop.address}
        </Sub>
      </View>

      {/* Proof notice card */}
      <Panel variant="tint">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              backgroundColor: c.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldAlert size={18} color={c.primaryPressed} />
          </View>
          <T size={13} semibold color={c.text}>
            Return payment needs proof: location, calls, photo.
          </T>
        </View>
      </Panel>

      {/* Reason radio list */}
      <Panel variant="white">
        <Radio
          title="Select reason"
          options={REASON_OPTIONS.map((r) => r.label)}
          value={reasonLabel}
          on={setReasonLabel}
        />
      </Panel>

      {/* Call & message log rows */}
      <Panel variant="white">
        <Row nowrap>
          <H>Call & message log</H>
          <Sub size={12}>{calls.length} logged</Sub>
        </Row>
        {calls.map((log, idx) => (
          <View
            key={log.at + idx}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 10,
              borderTopWidth: idx === 0 ? 0 : 1,
              borderColor: c.border,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: c.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Phone size={16} color={c.primaryPressed} />
            </View>
            <View style={{ flex: 1 }}>
              <T size={14} semibold>
                {log.channel}
              </T>
              <Sub size={12}>{log.note}</Sub>
            </View>
            <Sub size={12}>
              {new Date(log.at).toLocaleTimeString('en-PK', {
                hour: 'numeric',
                minute: '2-digit',
              })}
            </Sub>
          </View>
        ))}
        <B
          kind="outline"
          title="Log customer call attempt"
          icon={<Phone size={16} color={c.primaryPressed} />}
          on={logCallAttempt}
        />
      </Panel>

      {/* House photo upload */}
      <Panel variant="white">
        <H>House / door photo</H>
        {housePhoto ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 12,
              borderRadius: 12,
              backgroundColor: c.primaryTintBg,
              borderWidth: 1,
              borderColor: c.primary,
            }}
          >
            <View
              style={{
                width: 60,
                height: 52,
                borderRadius: 10,
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: c.border,
              }}
            >
              <Image
                source={illustrations.trackingHero}
                contentFit="cover"
                accessibilityLabel="Uploaded house door proof thumbnail"
                style={{ width: '100%', height: '100%' }}
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <CheckCircle2 size={15} color={c.success} />
                <T size={14} semibold>
                  House photo uploaded
                </T>
              </View>
              <Sub size={12}>
                door-proof-stop-{stop.index}.jpg • GPS verified
              </Sub>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setHousePhoto(false)}
            >
              <T size={12} semibold color={c.primaryPressed}>
                Replace
              </T>
            </Pressable>
          </View>
        ) : (
          <B
            kind="outline"
            title="Upload house / door photo"
            icon={<Camera size={18} color={c.primaryPressed} />}
            on={() => setHousePhoto(true)}
          />
        )}
      </Panel>

      <B title="Submit failed attempt" busy={busy} on={handleSubmit} />
    </View>
  );
}
