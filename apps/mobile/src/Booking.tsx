import { useState } from 'react';
import { View, Pressable, Keyboard } from 'react-native';
import {
  MapPin,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  LocateFixed,
} from 'lucide-react-native';
import { phone, type Fields } from '@s2c/shared';
import PinPicker from './PinPicker';
import { currentPin } from './native';
import { apiFetch, type ApiSellerOrder } from './apiClient';
import {
  B,
  Input,
  ParcelLabelPreview,
  H,
  Sub,
  T,
  Row,
  Select,
  Panel,
  useTheme,
} from './ui';
import { field, patch, useApp, run, go } from './store';

export function Booking() {
  const { f, user, zones, busy } = useApp();
  const c = useTheme();
  const [showOptions, setShowOptions] = useState(false);
  const [errors, setErrors] = useState<Fields>({});
  const approved = Boolean(user?.sellerProfile?.approved);

  const paymentMethod: 'COD' | 'Prepaid' =
    f.Payment === 'Prepaid' ? 'Prepaid' : 'COD';

  function setVal(key: string, val: string) {
    field(key, val);
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function validate(): boolean {
    const errs: Fields = {};
    if (!f['Customer name']?.trim()) {
      errs['Customer name'] = 'Enter customer name.';
    }
    if (!f['Customer phone']?.trim()) {
      errs['Customer phone'] = 'Enter customer phone number.';
    } else if (!phone(f['Customer phone'])) {
      errs['Customer phone'] =
        'Use a valid Pakistani number (03XX XXXXXXX).';
    }
    if (!f['Delivery address']?.trim()) {
      errs['Delivery address'] = 'Delivery address is required.';
    }
    const numericAmount = Number(
      String(f['COD amount'] || '').replace(/[^\d.]/g, ''),
    );
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      errs['COD amount'] = 'Amount must be greater than 0.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleBook() {
    Keyboard.dismiss();
    if (!validate()) return;

    const rupees = Math.round(
      Number(String(f['COD amount'] || '0').replace(/[^\d.]/g, '')),
    );
    const amountPaisa = rupees * 100;
    const pinParts = String(f['Destination pin'] || '')
      .split(',')
      .map((n) => Number(n.trim()));
    const lat = Number.isFinite(pinParts[0])
      ? pinParts[0]
      : user?.sellerProfile?.pickupLat ?? 31.5101;
    const lng = Number.isFinite(pinParts[1])
      ? pinParts[1]
      : user?.sellerProfile?.pickupLng ?? 74.344;
    const selectedZone = zones.find((z) => z.name === f.Zone);

    void run(async () => {
      const result = await apiFetch<{
        order: ApiSellerOrder;
        formedBatch: { publicCode: string } | null;
      }>('/orders', {
        method: 'POST',
        body: {
          customerName: f['Customer name'].trim(),
          customerPhone: f['Customer phone'].trim(),
          address: f['Delivery address'].trim(),
          lat,
          lng,
          zoneId: selectedZone?.id || user?.sellerProfile?.zoneId || undefined,
          amountPaisa,
          paymentType: paymentMethod === 'Prepaid' ? 'PREPAID' : 'COD',
          notes: f.Description?.trim() || undefined,
        },
      });
      patch({
        step: 0,
        id: result.order.id,
        f: {},
      });
      go('Home', true);
      go('Delivery');
    }, 'Parcel label generated and order saved.');
  }

  return (
    <View style={{ gap: 18 }}>
      <Row nowrap>
        <T size={14} semibold color={c.primaryPressed}>
          S2C • Create Order
        </T>
        <Sub size={12}>Lahore, Pakistan</Sub>
      </Row>

      <Panel variant="white">
        <Input
          label="Customer name"
          placeholder="Customer full name"
          value={f['Customer name'] || ''}
          errorText={errors['Customer name']}
          on={(v) => setVal('Customer name', v)}
        />
        <Input
          label="Phone"
          placeholder="0300 1234567"
          value={f['Customer phone'] || ''}
          errorText={errors['Customer phone']}
          on={(v) => setVal('Customer phone', v)}
        />
        <Input
          label="Address"
          placeholder="House / Street / Block, Lahore"
          leadingIcon={<MapPin size={18} color={c.primary} />}
          value={f['Delivery address'] || ''}
          errorText={errors['Delivery address']}
          on={(v) => setVal('Delivery address', v)}
        />
        <Input
          label="Amount"
          placeholder="2000"
          value={f['COD amount'] || ''}
          errorText={errors['COD amount']}
          on={(v) => setVal('COD amount', v)}
        />

        {/* Payment method pill toggle */}
        <View style={{ gap: 8 }}>
          <T size={14} semibold color={c.text}>
            Payment method
          </T>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {(['COD', 'Prepaid'] as const).map((method) => {
              const selected = paymentMethod === method;
              return (
                <Pressable
                  key={method}
                  accessibilityRole="radio"
                  accessibilityLabel={method}
                  accessibilityState={{ checked: selected }}
                  onPress={() => setVal('Payment', method)}
                  style={({ pressed }) => ({
                    flex: 1,
                    minHeight: 44,
                    borderRadius: 999,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    backgroundColor: selected ? c.primary : c.inputFill,
                    borderWidth: 1,
                    borderColor: selected ? c.primary : c.inputBorder,
                    opacity: pressed ? 0.85 : 1,
                  })}
                >
                  {selected && (
                    <CheckCircle2 size={16} color={c.onPrimary} />
                  )}
                  <T
                    size={14}
                    semibold
                    color={selected ? c.onPrimary : c.textSecondary}
                  >
                    {method}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Panel>

      {/* Expandable pickup & parcel options */}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showOptions }}
        onPress={() => setShowOptions((v) => !v)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 14,
          paddingVertical: 12,
          borderRadius: 12,
          backgroundColor: c.warmSection,
          borderWidth: 1,
          borderColor: c.border,
        }}
      >
        <T size={13} semibold color={c.primaryPressed}>
          Pickup location & parcel options
        </T>
        {showOptions ? (
          <ChevronUp size={16} color={c.primaryPressed} />
        ) : (
          <ChevronDown size={16} color={c.primaryPressed} />
        )}
      </Pressable>

      {showOptions && (
        <Panel variant="white">
          {zones.length > 0 && (
            <Select
              label="Delivery zone"
              values={zones.map((z) => z.name)}
              value={f.Zone || user?.sellerProfile?.zone?.name || zones[0].name}
              on={(v) => field('Zone', v)}
            />
          )}
          <Input
            label="Parcel note"
            placeholder="Optional handling note"
            value={f.Description || ''}
            on={(v) => field('Description', v)}
          />
          <Input
            label="Destination pin"
            value={f['Destination pin'] || ''}
            on={(v) => field('Destination pin', v)}
          />
          <PinPicker
            value={f['Destination pin'] || ''}
            on={(v) => field('Destination pin', v)}
          />
          <B
            kind="outline"
            icon={<LocateFixed size={16} color={c.primaryPressed} />}
            title="Use current location"
            on={() =>
              void run(async () => {
                const coords = await currentPin();
                field(
                  'Destination pin',
                  `${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)}`,
                );
              })
            }
          />
        </Panel>
      )}

      {/* Live Parcel Label Preview */}
      <View style={{ gap: 8 }}>
        <H>Parcel label</H>
        <ParcelLabelPreview
          orderNo="S2C-NEW"
          customerName={f['Customer name']?.trim() || 'Customer name'}
          address={f['Delivery address']?.trim() || 'Lahore delivery address'}
          paymentMethod={paymentMethod}
          amountPkr={f['COD amount']?.trim() || '0'}
        />
      </View>

      <B
        title={
          approved
            ? 'Generate label and book rider'
            : 'Waiting for admin approval'
        }
        disabled={!approved}
        busy={busy}
        on={handleBook}
      />
    </View>
  );
}

export function BookingAction() {
  return null;
}
