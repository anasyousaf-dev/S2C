import dayLogo from '../assets/branding/runtime/light.png';
import nightLogo from '../assets/branding/runtime/dark.png';
import { light, dark, metrics as scale } from './theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { phone, point } from '@s2c/shared';
import {
  Search,
  Phone,
  LockKeyhole,
  Mail,
  MapPin,
  UserRound,
  Building2,
  AlignLeft,
  Weight,
  Landmark,
  Wallet,
  IdCard,
  Motorbike,
  Check as Tick,
  KeyRound,
  X,
} from 'lucide-react-native';

import React, { createContext, useContext, useState, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  AccessibilityInfo,
  Modal,
  ScrollView,
  Switch,
} from 'react-native';
import { tone } from '@s2c/design-tokens';
import { Fields, Job, money, date } from '@s2c/shared';
import { Image } from 'expo-image';
import {
  ChevronRight,
  Package,
  CheckCircle2,
  Eye,
  EyeOff,
  ChevronDown,
} from 'lucide-react-native';
export const Theme = createContext(light);
export const useTheme = () => useContext(Theme);
export const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  stack: { gap: 16 },
  tile: {
    padding: 16,
    gap: 12,
    borderWidth: 0,
    borderRadius: scale.radius,
  },
  control: {
    minHeight: scale.control,
    borderRadius: scale.controlRadius,
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
});
type Children = { children: ReactNode };
export function T({
  children,
  size = scale.type.body,
  bold = false,
  color,
}: Children & { size?: number; bold?: boolean; color?: string }) {
  const c = useTheme();
  return (
    <Text
      style={{
        flexShrink: 1,
        fontSize: size,
        lineHeight: size * (size >= 24 ? 1.16 : 1.32),
        fontWeight: bold ? (size >= 24 ? '800' : '700') : '400',
        letterSpacing: size >= 22 ? -size * 0.04 : -size * 0.012,
        color: color || c.text,
        fontVariant: ['tabular-nums'],
      }}
    >
      {children}
    </Text>
  );
}
export function Sub({ children }: Children) {
  return (
    <T size={15} color={useTheme().muted}>
      {children}
    </T>
  );
}
export function H({ children }: Children) {
  return (
    <T size={22} bold>
      {children}
    </T>
  );
}
export function Row({ children }: Children) {
  return (
    <View style={[styles.row, { justifyContent: 'space-between' }]}>
      {children}
    </View>
  );
}
export function Panel({
  children,
  hero = false,
}: Children & { hero?: boolean }) {
  const c = useTheme();
  return (
    <View
      style={[
        styles.tile,
        {
          backgroundColor: hero ? c.navy : c.surface,
          borderColor: hero ? c.navy : c.border,
        },
      ]}
    >
      {children}
    </View>
  );
}
export function Logo() {
  return (
    <Image
      accessible
      accessibilityLabel="S2C"
      source={useTheme() === dark ? nightLogo : dayLogo}
      contentFit="contain"
      style={{ height: 40, width: 120 }}
    />
  );
}
export function Badge({ value }: { value: string }) {
  const c = useTheme(),
    color = c[tone(value)];
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 16,
        backgroundColor: color + '16',
      }}
    >
      <T bold size={14} color={color}>
        {value}
      </T>
    </View>
  );
}
export function B({
  title,
  on,
  kind = 'primary',
  disabled = false,
  selected,
  busy = false,
  icon,
}: {
  title: string;
  on: () => void;
  kind?: 'primary' | 'secondary' | 'outline' | 'danger' | 'link';
  disabled?: boolean;
  selected?: boolean;
  busy?: boolean;
  icon?: ReactNode;
}) {
  const c = useTheme();
  const [focus, set] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || busy, busy, selected }}
      onFocus={() => set(true)}
      onBlur={() => set(false)}
      disabled={disabled || busy}
      onPress={on}
      style={({ pressed }) => [
        styles.control,
        {
          borderRadius: kind === 'link' ? 16 : 30,
          opacity: disabled ? 0.55 : pressed && kind !== 'primary' ? 0.72 : 1,
          minHeight: kind === 'link' ? 48 : 58,
          paddingVertical: kind === 'link' ? 6 : 12,
          backgroundColor:
            kind === 'primary'
              ? pressed
                ? c.pressed
                : c.accent
              : kind === 'secondary'
                ? c.tint
                : kind === 'outline'
                  ? c.surface
                  : 'transparent',
          borderWidth: 1.5,
          borderColor: focus
            ? c.focus
            : kind === 'outline'
              ? c.border
              : 'transparent',
        },
      ]}
    >
      {busy && <ActivityIndicator color={c.onAccent} />}
      <T
        size={kind === 'link' ? 15 : 17}
        bold
        color={
          kind === 'primary'
            ? c.onAccent
            : kind === 'danger'
              ? c.error
              : c.accent
        }
      >
        {title}
      </T>
      {!busy && icon}
    </Pressable>
  );
}
export function Input({
  label,
  value,
  on,
}: {
  label: string;
  value: string;
  on: (s: string) => void;
}) {
  const c = useTheme();
  const [focus, set] = useState(false),
    [shown, reveal] = useState(false);
  const password = label === 'Password';
  const [visited, touch] = useState(false);
  const tel = /Phone|phone|Contact number|Emergency/.test(label);
  const otp = /^(OTP|Code)$/.test(label);
  const pin = label.endsWith(' pin') || label === 'Pin';
  const multi = /instructions|Details|Special handling/.test(label);
  const icons: Record<string, typeof Search> = {
    Name: UserRound,
    'Customer name': UserRound,
    'Contact person': UserRound,
    Address: MapPin,
    'Drop-off address': MapPin,
    'Pickup address': MapPin,
    'Delivery address': MapPin,
    Business: Building2,
    Description: Package,
    Weight,
    Bank: Landmark,
    CNIC: IdCard,
    Motorcycle: Motorbike,
    'Payout details': Wallet,
  };

  const amount = /^(Weight|Declared value|COD amount)$/.test(label);
  const Icon = tel
    ? Phone
    : password
      ? LockKeyhole
      : otp
        ? KeyRound
        : label === 'Email'
          ? Mail
          : pin
            ? MapPin
            : label === 'Search deliveries'
              ? Search
              : multi
                ? AlignLeft
                : amount && label !== 'Weight'
                  ? Wallet
                  : icons[label];
  const issue =
    visited && !focus && value
      ? tel && !phone(value)
        ? 'Enter a valid phone number.'
        : pin && !point(value)
          ? 'Enter latitude, longitude.'
          : amount && (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value) <= 0)
            ? 'Enter a positive number with up to two decimals.'
            : password && value.length < 8
              ? 'Use at least 8 characters.'
              : label === 'Email' && !/^\S+@\S+\.\S+$/.test(value)
                ? 'Check the email address.'
                : ''
      : '';

  const hints: Fields = {
    Phone: '03XX XXXXXXX',
    'Customer phone': '03XX XXXXXXX',
    'Contact number': '03XX XXXXXXX',
    Email: 'name@example.com',
    OTP: '6-digit code',
    Password: '8+ characters',
    'Drop-off address': 'Street, building and area',
    Details: 'Tell us what happened',
    'Pickup address': 'Street, building and area',
    'Delivery address': 'Street, building and area',
    'Pickup instructions': 'Floor, gate or landmark',
    'Delivery instructions': 'Floor, gate or landmark',
    Weight: 'kg',
    'Declared value': 'PKR',
    'COD amount': 'PKR',
    'Search deliveries': 'ID, name or address',
    'Pickup pin': 'Latitude, longitude',
    'Destination pin': 'Latitude, longitude',
    Description: 'What’s in the parcel?',
  };
  const optional =
    label.endsWith('instructions') || label === 'Special handling';
  return (
    <View style={{ gap: 8 }}>
      <T size={15} bold>
        {label}
        {optional && (
          <Text style={{ fontWeight: '400', color: c.muted }}> · Optional</Text>
        )}
      </T>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: c.surface,
          borderRadius: scale.controlRadius,
          borderWidth: 1.5,
          borderColor: focus ? c.focus : issue ? c.error : c.border,
        }}
      >
        {Icon && (
          <View style={{ paddingStart: 16 }}>
            <Icon size={20} color={focus ? c.accent : c.muted} />
          </View>
        )}
        <TextInput
          multiline={multi}
          textAlignVertical={multi ? 'top' : 'center'}
          autoComplete={
            otp
              ? 'one-time-code'
              : password
                ? 'password'
                : label === 'Email'
                  ? 'email'
                  : 'off'
          }
          autoCorrect={
            !(otp || password || tel || pin || amount || label === 'Email')
          }

          placeholder={hints[label]}
          placeholderTextColor={c.muted}
          accessibilityLabel={label}
          secureTextEntry={password && !shown}
          autoCapitalize={/Email|Password/.test(label) ? 'none' : 'sentences'}
          keyboardType={
            /Phone|phone|number|Emergency/.test(label)
              ? 'phone-pad'
              : /Weight|amount|value|OTP|Code/.test(label)
                ? 'decimal-pad'
                : label === 'Email'
                  ? 'email-address'
                  : 'default'
          }
          value={value}
          onChangeText={on}
          onFocus={() => set(true)}
          onBlur={() => {
            set(false);
            touch(true);
          }}
          style={[
            styles.control,
            {
              flex: 1,
              minHeight: multi ? 88 : otp ? 68 : 54,
              fontSize: otp ? 26 : 17,
              letterSpacing: otp ? 6 : 0,
              color: c.text,
              backgroundColor: c.surface,
            },
          ]}
        />
        {label === 'Search deliveries' && !!value && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => on('')}
            style={{
              width: 48,
              height: 48,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X color={c.muted} size={20} />
          </Pressable>
        )}
        {password && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Hide password' : 'Show password'}
            onPress={() => reveal(!shown)}
            style={{
              minWidth: 48,
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {shown ? (
              <EyeOff color={c.muted} size={20} />
            ) : (
              <Eye color={c.muted} size={20} />
            )}
          </Pressable>
        )}
      </View>
      {issue ? (
        <View accessibilityRole="alert">
          <T size={14} color={c.error}>
            {issue}
          </T>
        </View>
      ) : null}
    </View>
  );
}
export type FormProps = { f: Fields; set: (k: string, v: string) => void };
export function Form({ labels, f, set }: FormProps & { labels: string[] }) {
  return (
    <>
      {labels.map((l) => (
        <Input key={l} label={l} value={f[l] || ''} on={(v) => set(l, v)} />
      ))}
    </>
  );
}
export function Select({
  compact = false,
  label,
  values,
  value,
  on,
}: {
  label: string;
  values: string[];
  compact?: boolean;
  value: string;
  on: (v: string) => void;
}) {
  const [open, show] = useState(false);
  const c = useTheme();
  return (
    <>
      <B
        icon={<ChevronDown size={18} color={c.accent} />}
        kind={compact ? 'link' : 'outline'}
        title={label + ' · ' + (value || 'Choose')}
        on={() => show(true)}
      />
      <Sheet open={open} close={() => show(false)}>
        <H>{label}</H>
        {values.map((x) => (
          <Pressable
            key={x}
            accessibilityRole="button"
            accessibilityState={{ selected: value === x }}
            onPress={() => {
              on(x);
              show(false);
            }}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              justifyContent: 'space-between',
              minHeight: 52,
              paddingHorizontal: 16,
              borderRadius: 16,
              backgroundColor: value === x || pressed ? c.tint : c.surface,
            })}
          >
            <T bold={value === x} color={value === x ? c.accent : c.text}>
              {x}
            </T>
            {value === x && <Tick size={20} color={c.accent} />}
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}
export function Sheet({
  children,
  open,
  close,
}: Children & { open: boolean; close: () => void }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const [reduce, setReduce] = useState(true);
  React.useEffect(() => {
    if (!open) return;
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (active) setReduce(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduce,
    );
    return () => {
      active = false;
      sub.remove();
    };
  }, [open]);
  return (
    <Modal
      animationType={reduce ? 'none' : 'fade'}
      transparent
      visible={open}
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        accessibilityViewIsModal
        style={{
          flex: 1,
          backgroundColor: c.navy + '88',
          justifyContent: 'flex-end',
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          style={StyleSheet.absoluteFill}
          onPress={close}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{
            flexGrow: 0,
            maxHeight: '85%',
            width: '100%',
            maxWidth: 640,
            alignSelf: 'center',
            backgroundColor: c.surface,
            borderTopLeftRadius: 30,
            borderTopRightRadius: 30,
          }}
          contentContainerStyle={{
            padding: 24,
            paddingBottom: Math.max(24, insets.bottom + 12),
            gap: 12,
          }}
        >
          <View
            style={{
              backgroundColor: c.field,
              height: 4,
              width: 40,
              borderRadius: 4,
              alignSelf: 'center',
            }}
          />
          {children}
          <B kind="secondary" title="Close" on={close} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Toggle({
  title,
  value,
  on,
}: {
  title: string;
  value: boolean;
  on: (v: boolean) => void;
}) {
  const c = useTheme();
  return (
    <Row>
      <T bold>{title}</T>
      <Switch
        thumbColor={Platform.OS === 'android' ? c.white : undefined}
        hitSlop={10}
        accessibilityLabel={title}
        value={value}
        onValueChange={on}
        trackColor={{ false: useTheme().muted, true: useTheme().accent }}
      />
    </Row>
  );
}
export function Card({ j, on }: { j: Job; on: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={on}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <Panel>
        <Row>
          <Badge value={j.status} />
          <T size={14} color={c.muted}>
            {j.id}
          </T>
        </Row>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <T bold size={20}>
              {j.fields['Customer name']}
            </T>
            <View
              style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}
            >
              <MapPin size={16} color={c.accent} />
              <Sub>{j.fields['Delivery address']}</Sub>
            </View>
          </View>
          <View
            style={{
              padding: 10,
              backgroundColor: c.secondary,
              borderRadius: 24,
            }}
          >
            <ChevronRight size={18} color={c.text} />
          </View>
        </View>
        <T size={14} color={c.muted}>
          {date(j.created)} · {j.fields.Service}
        </T>
        <View
          style={{
            borderTopColor: c.border,
            borderTopWidth: 1,
            paddingTop: 12,
          }}
        >
          <Row>
            <T bold>{j.cod ? 'COD ' + money(j.cod) : 'Prepaid'}</T>
            <Sub>Fee {money(j.quote.fee)}</Sub>
          </Row>
        </View>
      </Panel>
    </Pressable>
  );
}
export function Timeline({ j }: { j: Job }) {
  const c = useTheme();
  return (
    <Panel>
      <H>Delivery timeline</H>
      {j.history.map((h, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <CheckCircle2
              size={22}
              color={i === j.history.length - 1 ? c.accent : c.muted}
            />
            {i < j.history.length - 1 && (
              <View style={{ width: 2, flex: 1, backgroundColor: c.border }} />
            )}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <T bold={i === j.history.length - 1}>{h.status}</T>
            <Sub>{date(h.at)}</Sub>
          </View>
        </View>
      ))}
    </Panel>
  );
}
export function Check({
  title,
  checked,
  on,
}: {
  title: string;
  checked: boolean;
  on: (next: boolean) => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={title}
      accessibilityState={{ checked }}
      style={[styles.row, { minHeight: 48 }]}
      onPress={() => on(!checked)}
    >
      <View
        style={{
          borderRadius: 6,
          borderWidth: 2,
          borderColor: c.accent,
          width: 26,
          height: 26,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: checked ? c.accent : c.surface,
        }}
      >
        {checked && <CheckCircle2 size={18} color={c.onAccent} />}
      </View>
      <T>{title}</T>
    </Pressable>
  );
}
export function Skeleton() {
  const c = useTheme();
  return (
    <View accessible accessibilityLabel="Loading" style={styles.stack}>
      {[85, 60, 75].map((n) => (
        <View
          key={n}
          style={{
            height: 18,
            width: (n + '%') as `${number}%`,
            borderRadius: 5,
            backgroundColor: c.border,
          }}
        />
      ))}
    </View>
  );
}
export function Radio({
  title,
  options,
  value,
  on,
}: {
  title: string;
  options: string[];
  value: string;
  on: (s: string) => void;
}) {
  const c = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={title}>
      <T bold>{title}</T>
      {options.map((v) => (
        <Pressable
          key={v}
          accessibilityRole="radio"
          accessibilityLabel={v}
          accessibilityState={{ checked: v === value }}
          onPress={() => on(v)}
          style={[styles.row, { minHeight: 48 }]}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderWidth: v === value ? 7 : 2,
              borderColor: v === value ? c.accent : c.muted,
              borderRadius: 11,
            }}
          />
          <T>{v}</T>
        </Pressable>
      ))}
    </View>
  );
}
