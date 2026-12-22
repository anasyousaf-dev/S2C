import { useState } from 'react';
import { View, Pressable, Keyboard } from 'react-native';
import {
  Maximize2,
  Minimize2,
  MapPin,
  Store,
  Clock3,
  ChevronRight,
  Plus,
  History,
  Bookmark,
  Zap,
  Check,
  type LucideIcon,
} from 'lucide-react-native';
import { point } from '@s2c/shared';
import {
  resumeDraft,
  useApp,
  startBooking,
  patch,
  field,
  go,
  mock,
} from './store';
import { T, Sub, Sheet, Input, B, useTheme } from './ui';
import { MapArt } from './City';
import { Label, Action, s, space, size, useInk } from './sellerDesign';
import { dark } from './theme';

export function ActionLine({
  icon: Icon,
  title,
  detail,
  on,
  selected = false,
}: {
  icon: LucideIcon;
  title: string;
  detail?: string;
  on: () => void;
  selected?: boolean;
}) {
  const c = useTheme(),
    End = selected ? Check : ChevronRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={on}
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        gap: 12,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View
        style={{
          backgroundColor: selected ? c.tint : c.secondary,
          padding: 10,
          borderRadius: 24,
        }}
      >
        <Icon size={20} color={selected ? c.accent : c.text} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T size={17} bold>
          {title}
        </T>
        {!!detail && <Sub>{detail}</Sub>}
      </View>
      <End size={20} color={selected ? c.accent : c.muted} />
    </Pressable>
  );
}

export function Stops({
  pickup,
  drop,
  origin,
  destination,
  onPickup,
  onDrop,
}: {
  pickup: string;
  drop: string;
  origin?: string;
  destination?: string;
  onPickup?: () => void;
  onDrop?: () => void;
}) {
  const c = useTheme();
  return (
    <View style={{ gap: 0 }}>
      {[pickup, drop].map((address, i) => {
        const on = i ? onDrop : onPickup,
          detail = i ? destination : origin;
        return (
          <Pressable
            key={i}
            disabled={!on}
            accessible={!!on}
            accessibilityRole={on ? 'button' : undefined}
            onPress={on}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              minHeight: 56,
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <View
              style={{
                alignSelf: 'stretch',
                width: 20,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View
                style={{
                  borderStartWidth: 2,
                  borderColor: c.field,
                  position: 'absolute',
                  height: '50%',
                  ...(i ? { top: 0 } : { bottom: 0 }),
                }}
              />
              <View
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: i ? 4 : 10,
                  backgroundColor: c.surface,
                  borderWidth: 5,
                  borderColor: i ? c.text : c.accent,
                }}
              />
            </View>
            <View
              style={{
                flex: 1,
                gap: 2,
                borderBottomWidth: i ? 0 : 1,
                borderColor: c.border,
                paddingVertical: 10,
              }}
            >
              {!!detail && (
                <T size={14} color={c.muted}>
                  {detail}
                </T>
              )}
              <T size={17} bold color={!address ? c.accent : c.text}>
                {address || (i ? 'Where to?' : 'Choose pickup')}
              </T>
            </View>
            {!!on && <ChevronRight size={20} color={c.muted} />}
          </Pressable>
        );
      })}
    </View>
  );
}

export function HomeMap({ scene }: { scene: 'pickup' | 'rider' }) {
  const c = useInk(),
    night = useTheme() === dark;
  const [expanded, expand] = useState(false);
  const Zoom = expanded ? Minimize2 : Maximize2;
  if (!mock) return null;
  return (
    <View
      style={[
        s.map,
        { height: expanded ? size.expanded : size.map, flexShrink: 0 },
      ]}
    >
      <View
        style={{
          height: size.expanded,
          top: expanded ? 0 : (size.map - size.expanded) / 2,
        }}
      >
        <MapArt
          centerPickup={scene === 'pickup'}
          scene={scene}
          night={night}
          progress={-1}
        />
      </View>
      <View style={s.mapTools}>
        <View
          style={[
            s.chip,
            {
              backgroundColor: c.surface,
              alignSelf: 'center',
              maxWidth: '36%',
            },
          ]}
        >
          <Label kind="caption">Demo map</Label>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Collapse map' : 'Expand map'}
          accessibilityState={{ expanded }}
          style={[s.mapButton, { backgroundColor: c.surface }]}
          onPress={() => expand(!expanded)}
        >
          <Zoom size={size.icon} color={c.navy} />
        </Pressable>
      </View>
    </View>
  );
}

export function PlanTrip() {
  const { me, jobs } = useApp().data!;
  const c = useInk();
  const draft = useApp((state) => state.draft);
  const [discard, confirmDiscard] = useState(false);
  const [sheet, set] = useState<'from' | 'to' | null>(null),
    [text, write] = useState(''),
    [saved, choose] = useState('');
  const locations = [
    {
      label: 'Primary',
      address: me.profile['Pickup address'] || '',
      pin: me.profile['Pickup pin'] || '',
    },
    ...(me.pickups || []),
  ];
  const from = locations.find((p) => p.label === saved) || locations[0];
  const recent = Array.from(
    new Map(
      jobs
        .filter((j) => !!j.fields['Delivery address'])
        .slice(0, 30)
        .reverse()
        .map((j) => [
          j.fields['Delivery address'],
          j.fields['Destination pin'],
        ]),
    ).entries(),
  )
    .reverse()
    .filter(([address]) =>
      address.toLowerCase().includes(text.trim().toLowerCase()),
    )
    .slice(0, 4);
  function book(address = '', pin = '') {
    Keyboard.dismiss();
    set(null);
    startBooking();
    field('Pickup address', from.address);
    field('Pickup pin', from.pin);
    if (address) {
      field('Delivery address', address);
      if (point(pin)) field('Destination pin', pin);
      else if (!mock) field('Destination pin', '');
    }
  }
  return (
    <>
      <View style={s.tight}>
        <View style={s.between}>
          <Label strong>Welcome, {me.name.split(' ')[0]}</Label>
          <View style={[s.row, { paddingEnd: space.md }]}>
            <MapPin size={space.lg} color={c.muted} />
            <Label kind="caption" tone="muted">
              Lahore
            </Label>
          </View>
        </View>
        <Label kind="title">{me.business || 'Plan a delivery'}</Label>
      </View>
      {draft && draft.owner === me.id && (
        <View style={s.between}>
          <Pressable
            accessibilityRole="button"
            style={[s.row, s.grow, { minHeight: size.target }]}
            onPress={resumeDraft}
          >
            <Bookmark size={size.icon} color={c.navy} />
            <View style={s.grow}>
              <Label strong>Resume delivery</Label>
              <Label kind="caption" tone="muted">
                Step {draft.step + 1} of 5 ·{' '}
                {draft.fields['Delivery address'] ||
                  draft.fields['Pickup address'] ||
                  'Saved draft'}
              </Label>
            </View>
          </Pressable>
          <Action kind="text" title="Discard" on={() => confirmDiscard(true)} />
          <Sheet
            title="Discard this draft?"
            open={discard}
            close={() => confirmDiscard(false)}
          >
            <Sub>Your saved delivery details will be removed.</Sub>
            <B
              kind="danger"
              title="Discard draft"
              on={() => {
                confirmDiscard(false);
                patch({ draft: undefined });
              }}
            />
            <B
              title="Keep draft"
              kind="secondary"
              on={() => confirmDiscard(false)}
            />
          </Sheet>
        </View>
      )}
      <View
        style={[
          s.shadow,
          { backgroundColor: c.surface, borderRadius: size.radius },
        ]}
      >
        <HomeMap scene="pickup" />
        <View style={s.route}>
          <View>
            <View style={[s.rail, { backgroundColor: c.line }]} />
            {['Pickup', 'Where to?'].map((label, i) => {
              const Icon = i ? MapPin : Store;
              return (
                <Pressable
                  key={label}
                  accessibilityRole="button"
                  onPress={() => {
                    if (i) write('');
                    set(i ? 'to' : 'from');
                  }}
                  style={({ pressed }) => [
                    s.stop,
                    pressed && { backgroundColor: c.soft },
                  ]}
                >
                  <View style={{ backgroundColor: c.surface }}>
                    <Icon size={size.icon} color={c.navy} />
                  </View>
                  <View style={s.grow}>
                    {!i && (
                      <Label kind="caption" tone="muted">
                        {label}
                      </Label>
                    )}
                    <Label strong>
                      {i ? label : from.address || 'Choose pickup'}
                    </Label>
                  </View>
                  <ChevronRight size={size.icon} color={c.muted} />
                </Pressable>
              );
            })}
          </View>
          <Action title="Create delivery" on={() => book()} />
        </View>
      </View>
      <Sheet
        open={sheet === 'from'}
        close={() => set(null)}
        title="Pick up from"
      >
        {locations.map((p) => (
          <ActionLine
            key={p.label}
            title={p.label}
            detail={p.address}
            icon={Store}
            selected={from === p}
            on={() => {
              choose(p.label);
              set(null);
            }}
          />
        ))}
        <ActionLine
          title="Add a pickup"
          icon={Plus}
          on={() => {
            set(null);
            patch({ f: {} });
            go('Saved pickups');
          }}
        />
      </Sheet>
      <Sheet open={sheet === 'to'} close={() => set(null)} title="Where to?">
        <Input label="Drop-off address" value={text} on={write} />
        {!!text.trim() && (
          <B title="Use this address" on={() => book(text.trim())} />
        )}
        {recent.length > 0 && <Sub>Recent destinations</Sub>}
        {recent.map(([address, pin]) => (
          <ActionLine
            key={address}
            title={address}
            icon={History}
            on={() => book(address, pin)}
          />
        ))}
        {!recent.length && !text && (
          <Sub>Enter the street and area in Lahore.</Sub>
        )}
      </Sheet>
    </>
  );
}

export function TripTypes({
  value,
  on,
}: {
  value: string;
  on: (v: string) => void;
}) {
  const c = useInk();
  return (
    <View style={s.stack}>
      {['Instant', 'Same-day'].map((name, i) => {
        const selected = name === value,
          Icon = i ? Clock3 : Zap;
        return (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => on(name)}
            style={({ pressed }) => [
              s.row,
              s.card,
              { backgroundColor: pressed ? c.line : c.surface },
            ]}
          >
            <Icon size={size.navIcon} color={selected ? c.accent : c.muted} />
            <View style={s.grow}>
              <Label strong>{name}</Label>
              <Label kind="caption" tone="muted">
                {i ? 'Dispatch later today' : 'Find a rider now'}
              </Label>
            </View>
            <View
              style={[
                s.target,
                {
                  borderRadius: size.radius,
                  backgroundColor: selected ? c.tint : c.soft,
                },
              ]}
            >
              {selected ? (
                <Check color={c.accent} size={size.icon} />
              ) : (
                <View
                  style={{
                    width: size.icon,
                    height: size.icon,
                    borderRadius: size.radius,
                    borderColor: c.edge,
                    borderWidth: size.focus,
                  }}
                />
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
