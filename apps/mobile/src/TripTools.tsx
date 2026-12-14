import { View, Pressable } from 'react-native';
import {
  Clock3,
  ChevronRight,
  Zap,
  Check,
  type LucideIcon,
} from 'lucide-react-native';
import { T, Sub, useTheme } from './ui';

export function ActionLine({
  icon: Icon,
  title,
  detail,
  on,
  selected = false,
  danger = false,
}: {
  icon: LucideIcon;
  title: string;
  detail?: string;
  on: () => void;
  selected?: boolean;
  danger?: boolean;
}) {
  const c = useTheme();
  const End = selected ? Check : ChevronRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={on}
      style={({ pressed }) => ({
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        gap: 12,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <View
        style={{
          backgroundColor: danger ? c.dangerSoft : c.primarySoft,
          width: 38,
          height: 38,
          borderRadius: 10,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={18} color={danger ? c.danger : c.primaryPressed} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T size={15} semibold color={danger ? c.danger : c.text}>
          {title}
        </T>
        {!!detail && <Sub size={12}>{detail}</Sub>}
      </View>
      <End
        size={18}
        color={danger ? c.danger : selected ? c.primary : c.textSecondary}
      />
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
        const on = i ? onDrop : onPickup;
        const detail = i ? destination : origin;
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
              minHeight: 52,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View
              style={{
                alignSelf: 'stretch',
                width: 18,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View
                style={{
                  borderStartWidth: 2,
                  borderColor: c.primarySoft,
                  position: 'absolute',
                  height: '50%',
                  ...(i ? { top: 0 } : { bottom: 0 }),
                }}
              />
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 999,
                  backgroundColor: i ? c.primary : c.card,
                  borderWidth: 3,
                  borderColor: c.primary,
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
                <T size={12} color={c.textSecondary}>
                  {detail}
                </T>
              )}
              <T size={14} semibold color={!address ? c.primaryPressed : c.text}>
                {address || (i ? 'Delivery address' : 'Pickup address')}
              </T>
            </View>
            {!!on && <ChevronRight size={18} color={c.textSecondary} />}
          </Pressable>
        );
      })}
    </View>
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
    <View style={{ gap: 10 }}>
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
              padding: 14,
              backgroundColor: selected ? c.primaryTintBg : c.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: selected ? c.primary : c.border,
              opacity: pressed ? 0.78 : 1,
            })}
          >
            <View
              style={{
                backgroundColor: selected ? c.primary : c.primarySoft,
                borderRadius: 12,
                width: 40,
                height: 40,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {i ? (
                <Clock3
                  size={20}
                  color={selected ? c.onPrimary : c.primaryPressed}
                />
              ) : (
                <Zap
                  size={20}
                  color={selected ? c.onPrimary : c.primaryPressed}
                />
              )}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T semibold size={15}>
                {name}
              </T>
              <Sub size={12}>
                {i ? 'Same-day batch window' : 'Next zone batch'}
              </Sub>
            </View>
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 999,
                borderWidth: selected ? 6 : 1.5,
                borderColor: selected ? c.primary : c.inputBorder,
                backgroundColor: c.card,
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
