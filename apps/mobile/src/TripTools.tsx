import { useState } from 'react';
import { View, Pressable, Keyboard, useWindowDimensions } from 'react-native';
import {
  ArrowRight,
  MapPin,
  Store,
  Clock3,
  ChevronRight,
  Plus,
  History,
  Zap,
  Check,
  type LucideIcon,
} from 'lucide-react-native';
import { point } from '@s2c/shared';
import { useApp, startBooking, patch, field, go, mock } from './store';
import { T, Sub, Row, Sheet, Input, B, useTheme } from './ui';
import { City } from './City';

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

export function PlanTrip() {
  const c = useTheme(),
    { me, jobs } = useApp().data!,
    { width } = useWindowDimensions();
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
      <View style={{ gap: 8 }}>
        <Row>
          <T size={15} color={c.muted}>
            Welcome, {me.name.split(' ')[0]}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <MapPin size={16} color={c.accent} />
            <T size={15} bold>
              Lahore
            </T>
          </View>
        </Row>
        <T size={27} bold>
          {me.business || 'Plan a delivery'}
        </T>
      </View>
      <View style={{ marginHorizontal: width < 360 ? -8 : 0 }}>
        <City />
        <View
          style={{
            backgroundColor: c.surface,
            marginTop: mock ? -18 : 0,
            borderRadius: 26,
            paddingHorizontal: 18,
            paddingTop: 12,
            paddingBottom: 16,
            gap: 12,
          }}
        >
          <Stops
            pickup={from.address}
            origin="Pickup"
            drop=""
            onPickup={() => set('from')}
            onDrop={() => set('to')}
          />
          <B
            title="Create delivery"
            icon={<ArrowRight color={c.onAccent} size={22} />}
            on={() => book()}
          />
        </View>
      </View>
      <Sheet open={sheet === 'from'} close={() => set(null)}>
        <T bold size={26}>
          Pick up from
        </T>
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
      <Sheet open={sheet === 'to'} close={() => set(null)}>
        <T size={26} bold>
          Where to?
        </T>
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
  const c = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {['Instant', 'Same-day'].map((name, i) => {
        const selected = name === value;
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            key={name}
            onPress={() => on(name)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              gap: 12,
              alignItems: 'center',
              padding: 16,
              backgroundColor: selected ? c.tint : c.surface,
              borderRadius: 22,
              borderWidth: 2,
              borderColor: selected ? c.accent : c.surface,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View
              style={{
                backgroundColor: selected ? c.accent : c.secondary,
                borderRadius: 16,
                padding: 12,
              }}
            >
              {i ? (
                <Clock3 size={24} color={selected ? c.onAccent : c.text} />
              ) : (
                <Zap size={24} color={selected ? c.onAccent : c.text} />
              )}
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <T bold size={19}>
                {name}
              </T>
              <Sub>{i ? 'Dispatch later today' : 'Find a rider now'}</Sub>
            </View>
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 12,
                borderWidth: selected ? 7 : 2,
                borderColor: selected ? c.accent : c.field,
                backgroundColor: c.surface,
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
