import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import {
  Camera,
  Phone,
  MessageCircle,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react-native';
import { illustrations } from './illustrations';
import { MOCK_FAILED_ATTEMPT_CALLS } from './mockUi';
import { useApp, go, patch, updateStopStatus } from './store';
import { B, H, Panel, Radio, Row, Sub, T, useTheme } from './ui';

const REASONS = ['No answer', 'Wrong address', 'Refused', 'Shop closed'];

export function RiderFailedAttempt() {
  const c = useTheme();
  const { batchStops, stopIndex } = useApp();
  const stop = batchStops[stopIndex] || batchStops[0];
  const [reason, setReason] = useState(REASONS[0]);
  const [housePhoto, setHousePhoto] = useState(false);
  const [errorText, setErrorText] = useState('');

  if (!stop) return null;

  function handleSubmit() {
    if (!housePhoto) {
      setErrorText(
        'Upload a house or door photo to complete the verified proof bundle.',
      );
      return;
    }
    setErrorText('');
    updateStopStatus(stopIndex, 'failed', 'Returned');
    patch({
      message: `Failed attempt recorded (${reason}). Return parcel kept for end-of-day handover.`,
    });
    go('Batch route', true);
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
          options={REASONS}
          value={reason}
          on={setReason}
        />
      </Panel>

      {/* Call & message log rows */}
      <Panel variant="white">
        <Row nowrap>
          <H>Call & message log</H>
          <Sub size={12}>3 attempts logged</Sub>
        </Row>
        <View style={{ gap: 0 }}>
          {MOCK_FAILED_ATTEMPT_CALLS.map((log, idx) => (
            <View
              key={log.id}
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
                {log.channel === 'WhatsApp' ? (
                  <MessageCircle size={16} color={c.primaryPressed} />
                ) : (
                  <Phone size={16} color={c.primaryPressed} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <T size={14} semibold>
                  {log.channel}
                </T>
                <Sub size={12}>{log.duration}</Sub>
              </View>
              <Sub size={12}>{log.time}</Sub>
            </View>
          ))}
        </View>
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
              <Sub size={12}>door-proof-stop-{stop.index}.jpg • GPS verified</Sub>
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
            on={() => {
              setHousePhoto(true);
              if (errorText) setErrorText('');
            }}
          />
        )}
        {!!errorText && (
          <T size={12} color={c.danger}>
            {errorText}
          </T>
        )}
      </Panel>

      <B title="Submit failed attempt" on={handleSubmit} />
    </View>
  );
}
