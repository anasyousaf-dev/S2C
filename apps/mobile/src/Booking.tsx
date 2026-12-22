import { TripTypes, Stops } from './TripTools';
import { City } from './City';
import { useState, useEffect } from 'react';
import {
  Bookmark,
  Check,
  Timer,
  Banknote,
  Pencil,
  Plus,
} from 'lucide-react-native';
import PinPicker from './PinPicker';
import { MapPinCheck, ChevronDown, ChevronUp } from 'lucide-react-native';
import { View, Pressable, Keyboard, useWindowDimensions } from 'react-native';
import { currentPin } from './native';
import { money, phone, point, date } from '@s2c/shared';
import { Action, Label, s, size, space, Surface, useInk } from './sellerDesign';
import { Sheet, Form, Notice, Row, Select } from './ui';
import {
  saveDraft,
  api,
  mock,
  field,
  patch,
  useApp,
  run,
  required,
  go,
} from './store';
const groups = [
  ['Pickup address', 'Pickup pin', 'Contact person', 'Contact number'],
  ['Customer name', 'Customer phone', 'Delivery address', 'Destination pin'],
  ['Description', 'Weight', 'Declared value'],
];
export function DraftAction() {
  const { draft, editingDraft, busy } = useApp();
  const [open, setOpen] = useState(false);
  const c = useInk();
  const replace = !!draft && !editingDraft;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Save draft"
        disabled={busy}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        style={({ pressed }) => ({
          ...s.target,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.5 : 1,
        })}
      >
        <Bookmark color={c.accent} size={size.icon} />
      </Pressable>
      <Sheet
        title={replace ? 'Replace saved draft?' : 'Finish this delivery later?'}
        open={open}
        close={() => setOpen(false)}
      >
        <Label kind="caption" tone="muted">
          {replace ? 'This will replace your previous draft. ' : ''}Resume from
          Home until you sign out or restart the app. You’ll get a fresh quote
          before payment.
        </Label>
        <Action
          arrow={false}
          title={replace ? 'Replace draft' : 'Save and exit'}
          on={saveDraft}
          disabled={busy}
        />
        <Action title="Keep editing" kind="text" on={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

function OptionalNote({ label }: { label: string }) {
  const { f } = useApp();
  const [open, set] = useState(!!f[label]);
  const c = useInk();
  if (open) return <Form labels={[label]} f={f} set={field} />;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => set(true)}
      style={({ pressed }) => ({
        minHeight: size.target,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Plus size={size.icon} color={c.accent} />
      <Label strong tone="accent">
        Add {label.toLowerCase()}
      </Label>
    </Pressable>
  );
}

export function Booking() {
  const { height, fontScale } = useWindowDimensions();
  const { step, f, quote, busy, data } = useApp(),
    c = useInk(),
    pin = step ? 'Destination pin' : 'Pickup pin';
  const sections = [
    'Pickup',
    'Customer',
    'Parcel',
    'Delivery service',
    'Review & pay',
  ];

  const options = (label: string, values: string[]) => (
    <View style={{ gap: space.sm }}>
      <Label kind="heading">{label}</Label>
      <View style={s.row}>
        {values.map((v) => (
          <View style={{ flex: 1 }} key={v}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={v}
              accessibilityState={{ selected: v === f[label] }}
              style={({ pressed }) => [
                s.target,
                s.row,
                {
                  borderRadius: size.radius,
                  backgroundColor: pressed
                    ? c.line
                    : v === f[label]
                      ? c.tint
                      : c.soft,
                },
              ]}
              onPress={() => {
                if (f[label] !== v) {
                  field(label, v);
                  if (label === 'Payment' && v === 'Prepaid')
                    field('COD amount', '');
                  patch({ quote: undefined });
                }
              }}
            >
              {v === f[label] && <Check size={size.icon} color={c.accent} />}
              <Label strong tone={v === f[label] ? 'accent' : 'muted'}>
                {v}
              </Label>
            </Pressable>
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
      <View style={{ marginBottom: -space.lg }}>
        <View style={s.between}>
          <Label kind="title">{sections[step]}</Label>
          <Label kind="caption" tone="muted">
            Step {step + 1} of {sections.length}
          </Label>
        </View>
        <View style={[s.row, { gap: space.xs }]}>
          {sections.map((name, i) => {
            const completed = i < step;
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
                  selected: i === step,
                  disabled: busy || !completed,
                }}
                disabled={busy || !completed}
                onPress={() => {
                  Keyboard.dismiss();
                  patch({ step: i, error: '' });
                }}
                style={[
                  s.grow,
                  { minHeight: size.target, justifyContent: 'center' },
                ]}
              >
                {({ pressed }) => (
                  <View
                    style={{
                      height: space.xs,
                      borderRadius: size.radius,
                      backgroundColor: pressed
                        ? c.pressed
                        : i <= step
                          ? c.accent
                          : c.line,
                    }}
                  />
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
      {step < 2 && (
        <Surface>
          {step === 0 && (
            <Select
              label="Saved pickup"
              values={[
                'Primary',
                ...(data!.me.pickups || []).map((x) => x.label),
              ]}
              value={
                data!.me.pickups?.find((x) => x.address === f['Pickup address'])
                  ?.label ||
                (data!.me.profile['Pickup address'] === f['Pickup address']
                  ? 'Primary'
                  : 'Custom')
              }
              on={(label) => {
                const selected = data!.me.pickups?.find(
                  (x) => x.label === label,
                );
                field(
                  'Pickup address',
                  selected?.address || data!.me.profile['Pickup address'] || '',
                );
                field(pin, selected?.pin || data!.me.profile[pin] || '');
              }}
            />
          )}

          {form([step ? 'Delivery address' : 'Pickup address'])}
          <PinControl key={pin} pin={pin} />
        </Surface>
      )}
      {step < 2 && (
        <Surface>
          <Label kind="heading">{step ? 'Recipient' : 'Pickup contact'}</Label>
          {step === 1 && form(groups[1].slice(0, 2))}
          {!step && form(groups[0].slice(2))}
          <OptionalNote
            key={step}
            label={step ? 'Delivery instructions' : 'Pickup instructions'}
          />
        </Surface>
      )}
      {step === 2 && (
        <>
          <Surface>
            {pick('Category', [
              'Clothing',
              'Documents',
              'Accessories',
              'Other',
            ])}
            {form(groups[2])}
          </Surface>
          <Surface>
            {options('Payment', ['COD', 'Prepaid'])}
            <Label kind="caption" tone="muted">
              {f.Payment === 'COD'
                ? 'The rider collects this amount from the customer. You pay the delivery fee separately.'
                : 'The customer has paid for the parcel. The rider collects no cash.'}
            </Label>
            {f.Payment === 'COD' && form(['COD amount'])}
          </Surface>
          <OptionalNote label="Special handling" />
        </>
      )}
      {step === 3 && (
        <>
          {height / fontScale >= 800 && <City scene="route" compact />}
          <View
            style={{
              backgroundColor: c.surface,
              paddingHorizontal: space.lg,
              borderRadius: size.radius,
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
      {step === 4 && quote && (
        <Surface>
          <View style={s.between}>
            <Label strong>You pay for delivery</Label>
            <Label kind="caption" tone="muted">
              {f.Service}
            </Label>
          </View>
          <View style={s.tight}>
            <Label kind="money">{money(quote.fee)}</Label>
            <Label kind="caption" tone="muted">
              {quote.km} km · about {quote.minutes} min
            </Label>
          </View>
          <View
            style={[
              s.row,
              s.divider,
              { paddingTop: space.md, borderColor: c.line },
            ]}
          >
            <Banknote size={size.icon} color={c.navy} />
            <Label strong>
              {f.Payment === 'COD'
                ? 'Collect from customer · ' +
                  money(Math.round(+f['COD amount'] * 100))
                : 'Prepaid · No cash collection'}
            </Label>
          </View>
          <View style={s.row}>
            <Timer size={size.icon} color={c.muted} />
            <Label kind="caption" tone="muted">
              Quote valid until {date(quote.expires)}
            </Label>
          </View>
        </Surface>
      )}
      {step === 3 && quote && (
        <Row>
          <Label kind="caption" tone="muted">
            Quote valid until {date(quote.expires)}
          </Label>
          <Action
            title="Refresh estimate"
            kind="text"
            on={() =>
              run(async () =>
                patch({ quote: await api.call('pricing/quote', f) }),
              )
            }
          />
        </Row>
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
            <Surface key={i}>
              <Row>
                <Label kind="heading">{sections[i]}</Label>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Edit ' + sections[i]}
                  style={{
                    flexDirection: 'row',
                    gap: 6,
                    alignItems: 'center',
                    minWidth: 60,
                    minHeight: size.target,
                    justifyContent: 'center',
                  }}
                  disabled={busy}
                  onPress={() => patch({ step: i })}
                >
                  <Pencil color={c.accent} size={16} />
                  <Label strong tone="accent">
                    Edit
                  </Label>
                </Pressable>
              </Row>
              {[...keys, ...extra]
                .filter((k) => f[k])
                .map((k) => (
                  <View key={k} style={s.between}>
                    <Label kind="caption" tone="muted">
                      {k}
                    </Label>
                    <Label>
                      {k === 'Declared value'
                        ? money(Math.round(+f[k] * 100))
                        : k === 'Weight'
                          ? f[k] + ' kg'
                          : f[k]}
                    </Label>
                  </View>
                ))}
            </Surface>
          );
        })}
    </>
  );
}

function PinControl({ pin }: { pin: string }) {
  const { f } = useApp(),
    c = useInk(),
    [editing, edit] = useState(!point(f[pin]));
  const valid = !!point(f[pin]),
    open = editing || !valid,
    End = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ gap: space.md }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={open ? 'Pin settings' : 'Edit pin'}
        accessibilityState={{ expanded: open, disabled: !valid }}
        disabled={!valid}
        onPress={() => edit(!open)}
        style={({ pressed }) => ({
          ...s.row,
          minHeight: size.target,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <MapPinCheck size={size.icon} color={c.muted} />
        <View style={{ flex: 1 }}>
          <Label kind="caption" tone="muted">
            {valid
              ? mock
                ? 'Demo pin set'
                : 'Location pin set'
              : 'Set a location pin'}
          </Label>
        </View>
        {valid && (
          <>
            <Label kind="caption" strong tone="accent">
              {open ? 'Done' : 'Edit'}
            </Label>
            <End color={c.accent} size={size.icon} />
          </>
        )}
      </Pressable>
      <View style={{ display: open ? 'flex' : 'none', gap: space.md }}>
        <Form labels={[pin]} f={f} set={field} />
        {open && (
          <>
            <PinPicker value={f[pin]} on={(v) => field(pin, v)} />
            <Action
              kind="secondary"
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
  const { step, f, quote, busy, error, editingDraft } = useApp(),
    c = useInk(),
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
      if (step < 3)
        required(
          f,
          step === 1
            ? [
                'Delivery address',
                'Destination pin',
                'Customer name',
                'Customer phone',
              ]
            : groups[step],
        );
      if (
        step < 2 &&
        (!phone(f[step ? 'Customer phone' : 'Contact number']) ||
          !point(f[pin]))
      )
        throw Error(
          !point(f[pin])
            ? 'Set a valid location pin.'
            : 'Check the ' + (step ? 'customer phone' : 'contact number') + '.',
        );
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
        patch({
          step: 0,
          id: result.id,
          f: {},
          quote: undefined,
          editingDraft: false,
          ...(editingDraft ? { draft: undefined } : {}),
        });
        go('Home', true);
        go('Delivery');
        return;
      }
      patch({ step: step + 1 });
    });
  }

  const stale = step >= 3 && !!quote && expired;
  const feedback =
    error || (stale ? 'Quote expired. Refresh to review the new price.' : '');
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
        borderColor: c.line,
      }}
    >
      <View
        style={{
          maxWidth: size.formWidth,
          width: '100%',
          alignSelf: 'center',
          paddingHorizontal: space.lg,
          paddingVertical: space.sm,
          gap: space.sm,
        }}
      >
        {!!feedback && <Notice compact>{feedback}</Notice>}
        {!stale && step >= 3 && quote ? (
          <Row>
            <Label kind="caption" tone="muted">
              {step === 3
                ? quote.km + ' km · about ' + quote.minutes + ' min'
                : 'Delivery fee'}
            </Label>
            <Label kind="heading">{money(quote.fee)}</Label>
          </Row>
        ) : null}
        <Action
          title={label}
          busy={busy}
          arrow={step < 4}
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
