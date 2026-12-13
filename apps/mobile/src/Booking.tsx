import { TripTypes, Stops } from './TripTools';
import { City } from './City';
import { useState, useEffect } from 'react';
import { ArrowRight } from 'lucide-react-native';
import PinPicker from './PinPicker';
import {
  MapPin,
  UserRound,
  Package,
  Truck,
  Receipt,
  LocateFixed,
  MapPinCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react-native';
import { View, Pressable, Keyboard } from 'react-native';
import { currentPin } from './native';
import { money, phone, point, date } from '@s2c/shared';
import { B, Form, Panel, H, Sub, T, Row, Select, useTheme } from './ui';
import { api, mock, field, patch, useApp, run, required, go } from './store';
const groups = [
  ['Pickup address', 'Pickup pin', 'Contact person', 'Contact number'],
  ['Customer name', 'Customer phone', 'Delivery address', 'Destination pin'],
  ['Description', 'Weight', 'Declared value'],
];
export function Booking() {
  const { step, f, quote, busy, data } = useApp(),
    c = useTheme(),
    pin = step ? 'Destination pin' : 'Pickup pin';
  const sections = [
    'Pickup',
    'Customer',
    'Parcel',
    'Delivery service',
    'Review & pay',
  ];
  const icons = [MapPin, UserRound, Package, Truck, Receipt];
  const options = (label: string, values: string[]) => (
    <View style={{ gap: 8 }}>
      <H>{label}</H>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {values.map((v) => (
          <View style={{ flex: 1 }} key={v}>
            <B
              selected={v === f[label]}
              title={v}
              kind={v === f[label] ? 'primary' : 'outline'}
              on={() => {
                if (f[label] !== v) {
                  field(label, v);
                  patch({ quote: undefined });
                }
              }}
            />
          </View>
        ))}
      </View>
    </View>
  );
  const pick = (label: string, values: string[]) => (
    <Select
      label={label}
      values={values}
      value={f[label]}
      on={(v) => {
        field(label, v);
        patch({ quote: undefined });
      }}
    />
  );
  const form = (labels: string[]) => <Form labels={labels} f={f} set={field} />;
  return (
    <>
      <View style={{ gap: 8 }}>
        <Row>
          <H>{sections[step]}</H>
          <Sub>Step {step + 1} of 5</Sub>
        </Row>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {sections.map((name, i) => {
            const Icon = icons[i],
              completed = i < step,
              current = i === step;
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={
                  'Step ' +
                  (i + 1) +
                  ', ' +
                  name +
                  (completed ? ', completed' : '')
                }
                accessibilityState={{
                  selected: current,
                  disabled: busy || !completed,
                }}
                disabled={busy || !completed}
                onPress={() => {
                  Keyboard.dismiss();
                  patch({ step: i, error: '' });
                }}
                style={({ pressed }) => ({
                  minHeight: 48,
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 14,
                  opacity: pressed ? 0.7 : 1,
                  backgroundColor: current
                    ? c.accent
                    : completed
                      ? c.tint
                      : c.secondary,
                })}
              >
                <Icon
                  size={21}
                  color={current ? c.onAccent : completed ? c.accent : c.muted}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
      {step === 0 && (
        <Select
          label="Saved pickup"
          values={['Primary', ...(data!.me.pickups || []).map((x) => x.label)]}
          value={
            data!.me.pickups?.find((x) => x.address === f['Pickup address'])
              ?.label ||
            (data!.me.profile['Pickup address'] === f['Pickup address']
              ? 'Primary'
              : 'Custom')
          }
          on={(label) => {
            const selected = data!.me.pickups?.find((x) => x.label === label);
            field(
              'Pickup address',
              selected?.address || data!.me.profile['Pickup address'] || '',
            );
            field(pin, selected?.pin || data!.me.profile[pin] || '');
          }}
        />
      )}
      {step < 2 && (
        <>
          {form([step ? 'Delivery address' : 'Pickup address'])}
          <PinControl key={pin} pin={pin} />
          <H>{step ? 'Recipient' : 'Pickup contact'}</H>
          {step === 1 && form(groups[1].slice(0, 2))}
          {!step && form(groups[0].slice(2))}
          {form([step ? 'Delivery instructions' : 'Pickup instructions'])}
        </>
      )}
      {step === 2 && (
        <>
          {pick('Category', ['Clothing', 'Documents', 'Accessories', 'Other'])}
          <Sub>Enter weight in kg and amounts in PKR.</Sub>
          {form(groups[2])}
          {options('Payment', ['COD', 'Prepaid'])}
          {f.Payment === 'COD' && form(['COD amount'])}
          {form(['Special handling'])}
        </>
      )}
      {step === 3 && (
        <>
          <City scene="route" compact />
          <View
            style={{
              backgroundColor: c.surface,
              paddingHorizontal: 16,
              borderRadius: 22,
            }}
          >
            <Stops
              pickup={f['Pickup address']}
              drop={f['Delivery address']}
              onPickup={() => {
                if (!busy) patch({ step: 0 });
              }}
              onDrop={() => {
                if (!busy) patch({ step: 1 });
              }}
            />
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Service">
            <TripTypes
              value={f.Service}
              on={(name) => {
                if (!busy && name !== f.Service) {
                  field('Service', name);
                  patch({ quote: undefined });
                }
              }}
            />
          </View>
        </>
      )}
      {step >= 3 && quote && (
        <Panel hero>
          <T size={15} color={c.white}>
            Delivery fee · {quote.km} km · about {quote.minutes} min
          </T>
          <T size={30} color={c.mint} bold>
            {money(quote.fee)}
          </T>
          <T size={15} color={c.white}>
            Quote valid until {date(quote.expires)}
          </T>
          <T color={c.white}>
            {f.Payment === 'COD'
              ? 'Collect from customer · ' +
                money(Math.round(+f['COD amount'] * 100))
              : 'Prepaid · No cash collection'}
          </T>
        </Panel>
      )}
      {step === 3 && quote && (
        <B
          title="Refresh estimate"
          kind="link"
          on={() =>
            run(async () =>
              patch({ quote: await api.call('pricing/quote', f) }),
            )
          }
        />
      )}
      {step === 4 &&
        [...groups, ['Service', 'Payment method']].map((keys, i) => {
          const extra = [
            ['Pickup instructions'],
            ['Delivery instructions'],
            ['Category', 'Payment', 'Special handling'],
            [],
          ][i];
          return (
            <Panel key={i}>
              <Row>
                <T bold color={c.accent}>
                  {sections[i]}
                </T>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Edit ' + sections[i]}
                  style={{
                    minWidth: 48,
                    minHeight: 48,
                    justifyContent: 'center',
                  }}
                  disabled={busy}
                  onPress={() => patch({ step: i })}
                >
                  <T bold color={c.accent}>
                    Edit
                  </T>
                </Pressable>
              </Row>
              {[...keys, ...extra]
                .filter((k) => f[k])
                .map((k) => (
                  <Row key={k}>
                    <Sub>{k}</Sub>
                    <T>
                      {k === 'Declared value'
                        ? money(Math.round(+f[k] * 100))
                        : k === 'Weight'
                          ? f[k] + ' kg'
                          : f[k]}
                    </T>
                  </Row>
                ))}
            </Panel>
          );
        })}
    </>
  );
}

function PinControl({ pin }: { pin: string }) {
  const { f } = useApp(),
    c = useTheme(),
    [editing, edit] = useState(!point(f[pin]));
  const valid = !!point(f[pin]),
    open = editing || !valid,
    End = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ gap: 12 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={open ? 'Pin settings' : 'Edit pin'}
        accessibilityState={{ expanded: open, disabled: !valid }}
        disabled={!valid}
        onPress={() => edit(!open)}
        style={({ pressed }) => ({
          minHeight: 52,
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
          opacity: pressed ? 0.7 : 1,
          paddingHorizontal: 16,
          paddingVertical: 10,
          backgroundColor: c.tint,
          borderRadius: 18,
        })}
      >
        <MapPinCheck size={22} color={c.accent} />
        <View style={{ flex: 1 }}>
          <T color={c.accent} bold>
            {valid
              ? mock
                ? 'Demo pin set'
                : 'Location pin set'
              : 'Set a location pin'}
          </T>
        </View>
        {valid && (
          <>
            <T color={c.accent} size={15}>
              {open ? 'Done' : 'Edit'}
            </T>
            <End color={c.accent} size={18} />
          </>
        )}
      </Pressable>
      <View style={{ display: open ? 'flex' : 'none', gap: 12 }}>
        <Form labels={[pin]} f={f} set={field} />
        {open && (
          <>
            <PinPicker value={f[pin]} on={(v) => field(pin, v)} />
            <B
              kind="outline"
              icon={<LocateFixed size={18} color={c.accent} />}
              title="Use current location"
              on={() =>
                run(async () => {
                  if (mock) {
                    field(pin, '31.5101,74.344');
                    return;
                  }
                  const coords = await currentPin();
                  field(pin, coords.latitude + ',' + coords.longitude);
                })
              }
            />
          </>
        )}
      </View>
    </View>
  );
}

export function BookingAction() {
  const { step, f, quote, busy } = useApp(),
    c = useTheme(),
    pin = step ? 'Destination pin' : 'Pickup pin';
  const [expired, expire] = useState(false);
  useEffect(() => {
    expire(false);
    if (!quote) return;
    const timer = setTimeout(
      () => expire(true),
      Math.max(0, quote.expires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [quote]);
  function next() {
    Keyboard.dismiss();
    void run(async () => {
      if (step < 3) required(f, groups[step]);
      if (
        step < 2 &&
        (!phone(f[step ? 'Customer phone' : 'Contact number']) ||
          !point(f[pin]))
      )
        throw Error('Check the phone and latitude,longitude pin.');
      if (step === 2) {
        for (const k of [
          'Weight',
          'Declared value',
          ...(f.Payment === 'COD' ? ['COD amount'] : []),
        ])
          if (!/^\d+(\.\d{1,2})?$/.test(f[k]) || Number(f[k]) <= 0)
            throw Error('Enter a positive ' + k.toLowerCase() + '.');
      }
      if (step === 2 || (step >= 3 && !quote)) {
        patch({ quote: await api.call('pricing/quote', f), step: 3 });
        return;
      }
      if (step >= 3 && quote && quote.expires <= Date.now()) {
        patch({ quote: undefined, step: 3 });
        throw Error('Quote expired. Request a new price before paying.');
      }
      if (step === 4 && quote) {
        const result = await api.call(
          'delivery/book',
          { ...f, quote: quote.id },
          undefined,
          quote.id,
        );
        patch({ step: 0, id: result.id, f: {} });
        go('Home', true);
        go('Delivery');
        return;
      }
      patch({ step: step + 1 });
    });
  }

  const stale = step >= 3 && !!quote && expired;
  const label = stale
    ? 'Refresh quote'
    : step === 4
      ? 'Confirm booking & pay'
      : step === 3 && !quote
        ? 'Get quote'
        : 'Continue';
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderTopWidth: 1,
        borderColor: c.border,
      }}
    >
      <View
        style={{
          maxWidth: 640,
          width: '100%',
          alignSelf: 'center',
          paddingHorizontal: 16,
          paddingVertical: 12,
          gap: 8,
        }}
      >
        {stale ? (
          <View accessibilityRole="alert">
            <T color={c.error} bold>
              Quote expired. Refresh to review the new price.
            </T>
          </View>
        ) : step === 4 && quote ? (
          <Row>
            <Sub>Delivery fee</Sub>
            <T bold size={20}>
              {money(quote.fee)}
            </T>
          </Row>
        ) : null}
        <B
          title={label}
          busy={busy}
          icon={
            step < 4 ? <ArrowRight color={c.onAccent} size={20} /> : undefined
          }
          on={
            stale
              ? () =>
                  run(async () =>
                    patch({
                      step: 3,
                      quote: await api.call('pricing/quote', f),
                    }),
                  )
              : next
          }
        />
      </View>
    </View>
  );
}
