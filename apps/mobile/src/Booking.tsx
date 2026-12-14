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
import { MOCK_LABEL_DEFAULT } from './mockUi';
import {
  B,
  Input,
  ParcelLabelPreview,
  H,
  Sub,
  T,
  Row,
  Select,
  useTheme,
} from './ui';
import { api, mock, field, patch, useApp, run, go } from './store';

export function Booking() {
  const { f, data, busy } = useApp();
  const c = useTheme();
  const [showOptions, setShowOptions] = useState(false);
  const [errors, setErrors] = useState<Fields>({});

  const paymentMethod: 'COD' | 'Prepaid' =
    f.Payment === 'Prepaid' ? 'Prepaid' : 'COD';
  const orderNo = f._orderNo || MOCK_LABEL_DEFAULT.orderNo;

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
    const cleanAmount = String(
      Number(String(f['COD amount'] || '0').replace(/[^\d.]/g, '')),
    );
    const payload: Fields = {
      'Pickup address':
        f['Pickup address'] ||
        data?.me.profile['Pickup address'] ||
        'Liberty Market, Gulberg',
      'Pickup pin':
        f['Pickup pin'] || data?.me.profile['Pickup pin'] || '31.5101,74.344',
      'Contact person': f['Contact person'] || data?.me.name || 'Store manager',
      'Contact number': f['Contact number'] || data?.me.phone || '03000000001',
      'Customer name': f['Customer name'].trim(),
      'Customer phone': f['Customer phone'].trim(),
      'Delivery address': f['Delivery address'].trim(),
      'Destination pin': f['Destination pin'] || '31.487,74.323',
      Description: f.Description || 'Parcel',
      Category: f.Category || 'Clothing',
      Weight: f.Weight || '1',
      'Declared value': cleanAmount,
      Payment: paymentMethod,
      'COD amount': paymentMethod === 'COD' ? cleanAmount : '0',
      Service: f.Service || 'Instant',
      'Payment method': f['Payment method'] || 'Weekly invoice',
    };

    void run(async () => {
      const quote = await api.call('pricing/quote', payload);
      const result = await api.call(
        'delivery/book',
        { ...payload, quote: quote.id },
        undefined,
        quote.id,
      );
      patch({ step: 0, id: result.id, f: {}, quote: undefined });
      go('Home', true);
      go('Delivery');
    }, 'Label generated and rider booked.');
  }

  return (
    <View style={{ gap: 16 }}>
      {/* Sub-header matching Reference Image 3 */}
      <Row nowrap>
        <T size={14} semibold color={c.primary}>
          S2C • Create Order
        </T>
        <Sub size={12}>Lahore, Pakistan</Sub>
      </Row>

      {/* Core fields matching Reference Image 3 */}
      <View style={{ gap: 14 }}>
        <Input
          label="Customer name"
          placeholder={MOCK_LABEL_DEFAULT.customerName}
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
          placeholder="123 Gulberg III, Lahore"
          leadingIcon={<MapPin size={18} color={c.primary} />}
          value={f['Delivery address'] || ''}
          errorText={errors['Delivery address']}
          on={(v) => setVal('Delivery address', v)}
        />
        <Input
          label="Amount"
          placeholder="PKR 2,000"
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
                    borderColor: selected ? c.primary : c.border,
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
      </View>

      {/* Expandable pickup & map-pin details */}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showOptions }}
        onPress={() => setShowOptions((v) => !v)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: 6,
        }}
      >
        <T size={13} semibold color={c.primary}>
          Pickup location & parcel options
        </T>
        {showOptions ? (
          <ChevronUp size={16} color={c.primary} />
        ) : (
          <ChevronDown size={16} color={c.primary} />
        )}
      </Pressable>

      {showOptions && (
        <View
          style={{
            gap: 12,
            padding: 14,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.card,
          }}
        >
          <Select
            label="Saved pickup"
            values={[
              'Primary',
              ...(data?.me.pickups || []).map((x) => x.label),
            ]}
            value={
              data?.me.pickups?.find((x) => x.address === f['Pickup address'])
                ?.label || 'Primary'
            }
            on={(label) => {
              const selected = data?.me.pickups?.find((x) => x.label === label);
              field(
                'Pickup address',
                selected?.address || data?.me.profile['Pickup address'] || '',
              );
              field(
                'Pickup pin',
                selected?.pin || data?.me.profile['Pickup pin'] || '',
              );
            }}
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
            icon={<LocateFixed size={16} color={c.primary} />}
            title="Use current location"
            on={() =>
              void run(async () => {
                if (mock) {
                  field('Destination pin', '31.5101,74.344');
                  return;
                }
                const coords = await currentPin();
                field(
                  'Destination pin',
                  `${coords.latitude},${coords.longitude}`,
                );
              })
            }
          />
        </View>
      )}

      {/* Live Parcel Label Preview (Reference Image 3) */}
      <View style={{ gap: 8 }}>
        <H>Parcel label</H>
        <ParcelLabelPreview
          orderNo={orderNo}
          customerName={
            f['Customer name']?.trim() || MOCK_LABEL_DEFAULT.customerName
          }
          address={
            f['Delivery address']?.trim() || MOCK_LABEL_DEFAULT.address
          }
          paymentMethod={paymentMethod}
          amountPkr={f['COD amount']?.trim() || MOCK_LABEL_DEFAULT.amountPkr}
        />
      </View>

      {/* Primary CTA */}
      <B
        title="Generate label and book rider"
        busy={busy}
        on={handleBook}
      />
    </View>
  );
}

export function BookingAction() {
  return null;
}
