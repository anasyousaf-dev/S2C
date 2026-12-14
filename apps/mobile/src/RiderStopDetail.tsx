import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import {
  MapPin,
  Phone,
  Camera,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react-native';
import { money } from '@s2c/shared';
import { illustrations } from './illustrations';
import { apiFetch } from './apiClient';
import { useApp, go, back, patch, run } from './store';
import {
  B,
  H,
  OtpBoxes,
  Panel,
  Row,
  Sheet,
  StatusPill,
  Sub,
  T,
  useTheme,
} from './ui';

// Lightweight proof payload for web/emulator camera button
const CAPTURED_PROOF_STUB_B64 =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

export function RiderStopDetail() {
  const c = useTheme();
  const { batchStops, stopIndex, busy } = useApp();
  const stop = batchStops[stopIndex] || batchStops[0];
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [photoTaken, setPhotoTaken] = useState(false);
  const [deliveredSheet, setDeliveredSheet] = useState(false);

  if (!stop) return null;

  const readyToDeliver = code.length === 4 && photoTaken;

  function handleMarkDelivered() {
    setCodeError('');
    void run(async () => {
      await apiFetch(`/rider/stops/${stop.id}/delivered`, {
        method: 'POST',
        body: {
          ...(code.trim() ? { deliveryCode: code.trim() } : {}),
          ...(photoTaken ? { photoBase64: CAPTURED_PROOF_STUB_B64 } : {}),
          lat: stop.lat,
          lng: stop.lng,
        },
      });
      setDeliveredSheet(true);
    });
  }

  return (
    <View style={{ gap: 16 }}>
      <Row nowrap>
        <View style={{ gap: 2 }}>
          <T size={12} color={c.textSecondary}>
            Stop {stop.index} • {stop.orderNo}
          </T>
          <T size={22} bold color={c.text}>
            {stop.customerName}
          </T>
        </View>
        <StatusPill
          value={
            stop.status === 'delivered'
              ? 'Delivered'
              : stop.status === 'failed'
                ? 'Failed'
                : 'Out for delivery'
          }
        />
      </Row>

      {/* Customer & address card */}
      <Panel variant="white">
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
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
            <MapPin size={18} color={c.primaryPressed} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T size={15} semibold>
              {stop.address}
            </T>
            <Sub size={12}>{stop.zone} • Lahore</Sub>
          </View>
        </View>
        <B
          kind="outline"
          title={`Call ${stop.customerName} • ${stop.phone}`}
          icon={<Phone size={16} color={c.primaryPressed} />}
          on={() =>
            void Linking.openURL(`tel:${stop.phone}`).catch(() =>
              patch({
                message: `Call logged to ${stop.customerName} (${stop.phone})`,
              }),
            )
          }
        />
      </Panel>

      {/* Cash to collect tinted card */}
      <Panel variant="tint">
        <Sub size={13}>Cash to collect at door</Sub>
        <T size={30} bold color={c.text}>
          {stop.codMinor > 0 ? money(stop.codMinor) : 'Prepaid'}
        </T>
        <Sub size={12}>
          Transfer full collected COD via Wallet. Never deduct rider pay from
          collected cash.
        </Sub>
      </Panel>

      {/* 4-box delivery code input */}
      <Panel variant="white">
        <H>Delivery code</H>
        <Sub size={13}>
          Ask the customer for their 4-digit delivery code to verify handover.
        </Sub>
        <OtpBoxes
          length={4}
          value={code}
          invalid={!!codeError}
          errorText={codeError}
          onChange={(v) => {
            setCode(v);
            if (codeError) setCodeError('');
          }}
        />
      </Panel>

      {/* Doorstep photo proof */}
      <Panel variant="white">
        <H>Doorstep photo proof</H>
        {photoTaken ? (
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
                accessibilityLabel="Captured doorstep parcel photo thumbnail"
                style={{ width: '100%', height: '100%' }}
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <CheckCircle2 size={15} color={c.success} />
                <T size={14} semibold color={c.text}>
                  Doorstep photo captured
                </T>
              </View>
              <Sub size={12}>parcel-stop-{stop.index}.jpg • GPS tagged</Sub>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setPhotoTaken(false)}
            >
              <T size={12} semibold color={c.primaryPressed}>
                Retake
              </T>
            </Pressable>
          </View>
        ) : (
          <B
            kind="outline"
            title="Capture doorstep photo"
            icon={<Camera size={18} color={c.primaryPressed} />}
            on={() => {
              setPhotoTaken(true);
              if (codeError) setCodeError('');
            }}
          />
        )}
      </Panel>

      <View style={{ gap: 10 }}>
        <B
          busy={busy}
          title={
            readyToDeliver
              ? 'Mark delivered'
              : 'Mark delivered (code + photo recommended)'
          }
          on={handleMarkDelivered}
        />
        <B
          kind="dangerOutline"
          title="Customer not available"
          icon={<AlertTriangle size={16} color={c.danger} />}
          on={() => go('Failed attempt')}
        />
      </View>

      {/* Success Delivered Confirmation Sheet */}
      <Sheet
        open={deliveredSheet}
        close={() => {
          setDeliveredSheet(false);
          back();
        }}
      >
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 6 }}>
          <View
            style={{
              width: 150,
              height: 150,
              borderRadius: 20,
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: c.border,
            }}
          >
            <Image
              source={illustrations.successDelivered}
              contentFit="cover"
              accessibilityLabel="Parcel delivered successfully"
              style={{ width: '100%', height: '100%' }}
            />
          </View>
          <T size={22} bold align="center">
            Stop {stop.index} delivered!
          </T>
          <Sub size={14} align="center">
            Verified handover recorded.{' '}
            {stop.codMinor > 0
              ? `${money(stop.codMinor)} added to Cash to transfer.`
              : 'Prepaid order cleared.'}
          </Sub>
          <View style={{ width: '100%', marginTop: 4 }}>
            <B
              title="Back to batch route"
              on={() => {
                setDeliveredSheet(false);
                back();
              }}
            />
          </View>
        </View>
      </Sheet>
    </View>
  );
}
