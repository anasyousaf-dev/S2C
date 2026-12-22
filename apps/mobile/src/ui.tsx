import dayLogo from '../assets/branding/runtime/light.png';
import nightLogo from '../assets/branding/runtime/dark.png';
import { dark, metrics as scale } from './theme';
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

import React, { useContext, useState, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
  StyleSheet,
  TextInput,
  type TextInputProps,
  useWindowDimensions,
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
import {
  Theme,
  useTheme,
  SellerDeliveryStyle,
  BookingStyle,
  useInk,
  Label,
  size,
  space,
  s,
} from './design';
export { Theme, useTheme };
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
  center = false,
  heading = false,
}: Children & {
  size?: number;
  bold?: boolean;
  color?: string;
  center?: boolean;
  heading?: boolean;
}) {
  const c = useTheme(),
    delivery = useContext(SellerDeliveryStyle);
  if (delivery)
    return (
      <Label
        center={center}
        heading={heading}
        kind={size >= 22 ? 'heading' : size <= 15 ? 'caption' : 'body'}
        strong={bold && size < 22}
        tone={
          color === c.muted
            ? 'muted'
            : color === c.error
              ? 'error'
              : color === c.accent
                ? 'accent'
                : 'navy'
        }
      >
        {children}
      </Label>
    );
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      style={{
        flexShrink: 1,
        fontSize: size,
        lineHeight: size * (size >= 24 ? 1.16 : 1.32),
        fontWeight: bold ? (size >= 24 ? '800' : '700') : '400',
        letterSpacing: size >= 22 ? -size * 0.04 : -size * 0.012,
        color: color || c.text,
        fontVariant: ['tabular-nums'],
        textAlign: center ? 'center' : undefined,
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
    <T size={22} bold heading>
      {children}
    </T>
  );
}
export function Notice({
  children,
  tone = 'error',
  compact = false,
}: Children & { tone?: 'error' | 'success' | 'info'; compact?: boolean }) {
  const c = useTheme();
  const color = c[tone];
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      aria-live="polite"
      style={{
        paddingHorizontal: space.lg,
        paddingVertical: compact ? space.sm : space.md,
        borderRadius: size.radius,
        borderStartWidth: 3,
        borderColor: color,
        backgroundColor: color + '16',
      }}
    >
      <Text
        style={{
          color,
          fontSize: compact ? 14 : 15,
          lineHeight: 21,
          fontWeight: '600',
        }}
      >
        {children}
      </Text>
    </View>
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
  expanded,
  busy = false,
  icon,
}: {
  title: string;
  on: () => void;
  kind?: 'primary' | 'secondary' | 'outline' | 'danger' | 'link';
  disabled?: boolean;
  selected?: boolean;
  expanded?: boolean;
  busy?: boolean;
  icon?: ReactNode;
}) {
  const c = useTheme(),
    delivery = useContext(SellerDeliveryStyle),
    ink = useInk();
  const [focus, set] = useState(false);
  if (delivery)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        aria-busy={busy || undefined}
        aria-expanded={expanded}
        aria-pressed={selected}
        accessibilityState={{
          disabled: disabled || busy,
          busy,
          selected,
          expanded,
        }}
        disabled={disabled || busy}
        onPress={on}
        onFocus={() => set(true)}
        onBlur={() => set(false)}
        style={({ pressed }) => [
          s.button,
          {
            paddingHorizontal: space.lg,
            borderColor: focus
              ? kind === 'primary'
                ? ink.on
                : ink.accent
              : kind === 'outline'
                ? ink.edge
                : 'transparent',
            borderWidth: size.focus,
            opacity: disabled || pressed ? 0.7 : 1,
            backgroundColor:
              kind === 'primary'
                ? ink.accent
                : kind === 'outline'
                  ? ink.surface
                  : kind === 'secondary'
                    ? ink.soft
                    : 'transparent',
          },
        ]}
      >
        {busy && (
          <ActivityIndicator color={kind === 'primary' ? ink.on : ink.navy} />
        )}
        <Label
          strong
          center
          tone={
            kind === 'primary'
              ? 'on'
              : kind === 'danger'
                ? 'error'
                : kind === 'link'
                  ? 'accent'
                  : 'navy'
          }
        >
          {title}
        </Label>
        {!busy && icon}
      </Pressable>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      aria-busy={busy || undefined}
      aria-expanded={expanded}
      aria-pressed={selected}
      accessibilityState={{
        disabled: disabled || busy,
        busy,
        selected,
        expanded,
      }}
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
            ? kind === 'primary'
              ? c.onAccent
              : c.focus
            : kind === 'outline'
              ? c.field
              : 'transparent',
        },
      ]}
    >
      {busy && (
        <ActivityIndicator color={kind === 'primary' ? c.onAccent : c.accent} />
      )}
      <T
        center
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
  filled = false,
  value,
  on,
  autoComplete,
  onSubmit,
  editable = true,
}: {
  label: string;
  filled?: boolean;
  value: string;
  on: (s: string) => void;
  autoComplete?: TextInputProps['autoComplete'];
  onSubmit?: () => void;
  editable?: boolean;
}) {
  const c = useTheme(),
    ink = useInk(),
    delivery = useContext(SellerDeliveryStyle) && !filled,
    filledStyle = useContext(BookingStyle) || filled;
  const [focus, set] = useState(false),
    [shown, reveal] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const password = label === 'Password';
  const [visited, touch] = useState(false);
  const tel = /Phone|phone|Contact number|Emergency/.test(label);
  const otp = /^(OTP|Code)$/.test(label);
  const pin = label.endsWith(' pin') || label === 'Pin';
  const multi = /instructions|Details|Special handling/.test(label);
  // Let long addresses wrap on native while retaining single-field Done behavior.
  const wrapAddress =
    filledStyle &&
    Platform.OS !== 'web' &&
    (label.endsWith(' address') || (filled && label === 'Address'));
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
    Weight: '0.00',
    'Declared value': '0',
    'COD amount': '0',
    'Search deliveries': 'ID, name or address',
    'Pickup pin': 'Latitude, longitude',
    'Destination pin': 'Latitude, longitude',
    Description: 'What’s in the parcel?',
  };
  const caption = filled && label === 'Bank' ? 'Bank account number' : label;
  const optional =
    label.endsWith('instructions') || label === 'Special handling';
  return (
    <View style={{ gap: 8 }}>
      {delivery ? null : filledStyle ? (
        <Label kind="caption" strong>
          {caption}
          {optional ? ' · Optional' : ''}
        </Label>
      ) : (
        <T size={15} bold>
          {label}
          {optional && (
            <Text style={{ fontWeight: '400', color: c.muted }}>
              {' '}
              · Optional
            </Text>
          )}
        </T>
      )}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: c.surface,
          borderRadius: scale.controlRadius,
          borderWidth: 1.5,
          borderColor: focus ? c.focus : issue ? c.error : c.field,
          ...(delivery && {
            backgroundColor: ink.surface,
            borderRadius: size.radius,
            borderWidth: size.focus,
            borderColor: focus ? ink.accent : ink.surface,
          }),
          ...(filledStyle && {
            backgroundColor: ink.soft,
            borderRadius: size.radius,
            borderWidth: size.focus,
            borderColor: focus ? ink.accent : issue ? ink.error : ink.edge,
          }),
        }}
      >
        {!filledStyle && Icon && (
          <View
            aria-hidden
            importantForAccessibility="no-hide-descendants"
            style={{ paddingStart: 16 }}
          >
            <Icon size={20} color={focus ? c.accent : c.muted} />
          </View>
        )}
        <TextInput
          editable={editable}
          onSubmitEditing={onSubmit}
          multiline={multi || wrapAddress}
          submitBehavior={wrapAddress ? 'blurAndSubmit' : undefined}
          textAlignVertical={multi ? 'top' : 'center'}
          autoComplete={
            autoComplete ??
            (label === 'OTP'
              ? 'one-time-code'
              : password
                ? 'password'
                : label === 'Email'
                  ? 'email'
                  : 'off')
          }
          autoCorrect={
            !(
              label === 'Search deliveries' ||
              otp ||
              password ||
              tel ||
              pin ||
              amount ||
              label === 'Email'
            )
          }

          returnKeyType={
            label === 'Search deliveries'
              ? 'search'
              : multi
                ? 'default'
                : 'done'
          }
          placeholder={
            delivery
              ? width / fontScale < 310
                ? 'Search'
                : 'Search ID, name or address'
              : filled && width / fontScale < 300
                ? undefined
                : hints[label]
          }
          accessibilityHint={
            delivery ? 'Search by ID, name or address' : undefined
          }
          placeholderTextColor={filledStyle || delivery ? ink.muted : c.muted}
          accessibilityLabel={caption}
          secureTextEntry={password && !shown}
          autoCapitalize={/Email|Password/.test(label) ? 'none' : 'sentences'}
          keyboardType={
            /Phone|phone|number|Emergency/.test(label)
              ? 'phone-pad'
              : otp
                ? 'number-pad'
                : /Weight|amount|value/.test(label)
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
            delivery && [
              s.input,
              {
                paddingHorizontal: space.md,
                backgroundColor: ink.surface,
                color: ink.navy,
                minHeight: size.target,
              },
            ],
            filledStyle && [
              s.input,
              {
                minHeight: multi ? size.noteHeight : size.target,
                paddingHorizontal: space.md,
                backgroundColor: ink.soft,
                color: ink.navy,
              },
            ],
          ]}
        />
        {amount && (
          <View style={{ paddingEnd: 16 }}>
            {filledStyle ? (
              <Label kind="caption" tone="muted">
                {label === 'Weight' ? 'kg' : 'PKR'}
              </Label>
            ) : (
              <T bold color={c.muted} size={15}>
                {label === 'Weight' ? 'kg' : 'PKR'}
              </T>
            )}
          </View>
        )}
        {editable &&
          (label === 'Search deliveries' || label === 'Drop-off address') &&
          !!value && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                label === 'Search deliveries' ? 'Clear search' : 'Clear address'
              }
              onPress={() => on('')}
              style={{
                width: 48,
                height: 48,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X aria-hidden color={c.muted} size={20} />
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
              <EyeOff aria-hidden color={c.muted} size={20} />
            ) : (
              <Eye aria-hidden color={c.muted} size={20} />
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
export function Form({
  labels,
  f,
  set,
  filled,
  editable,
  onSubmit,
  passwordAutoComplete,
}: FormProps & {
  labels: string[];
  filled?: boolean;
  editable?: boolean;
  onSubmit?: () => void;
  passwordAutoComplete?: TextInputProps['autoComplete'];
}) {
  return (
    <>
      {labels.map((l, i) => (
        <Input
          filled={filled}
          key={l}
          label={l}
          value={f[l] || ''}
          on={(v) => set(l, v)}
          editable={editable}
          onSubmit={i === labels.length - 1 ? onSubmit : undefined}
          autoComplete={l === 'Password' ? passwordAutoComplete : undefined}
        />
      ))}
    </>
  );
}
export function Select({
  compact = false,
  filled = false,
  settingIcon,
  label,
  values,
  value,
  on,
}: {
  label: string;
  values: string[];
  compact?: boolean;
  filled?: boolean;
  settingIcon?: ReactNode;
  value: string;
  on: (v: string) => void;
}) {
  const [open, show] = useState(false);
  const c = useTheme(),
    delivery = useContext(SellerDeliveryStyle),
    booking = useContext(BookingStyle),
    ink = useInk();
  return (
    <>
      {settingIcon ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label + ', ' + (value || 'Choose')}
          aria-expanded={open}
          accessibilityState={{ expanded: open }}
          onPress={() => show(true)}
          style={({ pressed }) => [
            s.item,
            { minHeight: size.button, opacity: pressed ? 0.65 : 1 },
          ]}
        >
          {settingIcon}
          <View style={s.grow}>
            <View style={s.between}>
              <Label strong>{label}</Label>
              <Label tone="muted">{value}</Label>
            </View>
          </View>
          <ChevronDown size={size.icon} color={ink.muted} />
        </Pressable>
      ) : delivery && compact ? (
        <Pressable
          accessibilityRole="button"
          aria-expanded={open}
          accessibilityState={{ expanded: open }}
          onPress={() => show(true)}
          style={({ pressed }) => [
            s.row,
            { minHeight: size.target, opacity: pressed ? 0.65 : 1 },
          ]}
        >
          <Label kind="caption" strong tone="body">
            {label + ' · ' + (value || 'Choose')}
          </Label>
          <ChevronDown aria-hidden size={space.lg} color={ink.muted} />
        </Pressable>
      ) : booking || filled ? (
        <View style={s.tight}>
          <Label kind="caption" strong>
            {label}
          </Label>
          <Pressable
            accessibilityRole="combobox"
            accessibilityLabel={label}
            accessibilityValue={{ text: value || 'Choose' }}
            aria-expanded={open}
            accessibilityState={{ expanded: open }}
            onPress={() => show(true)}
            style={({ pressed }) => [
              s.row,
              {
                backgroundColor: pressed ? ink.line : ink.soft,
                borderWidth: 1,
                borderColor: ink.edge,
                paddingHorizontal: space.lg,
                minHeight: size.button,
                borderRadius: size.radius,
                paddingVertical: space.sm,
              },
            ]}
          >
            <View style={s.grow}>
              <Label>{value || 'Choose'}</Label>
            </View>
            <ChevronDown aria-hidden size={size.icon} color={ink.muted} />
          </Pressable>
        </View>
      ) : (
        <B
          icon={<ChevronDown size={18} color={c.accent} />}
          kind={compact ? 'link' : 'outline'}
          expanded={open}
          title={label + ' · ' + (value || 'Choose')}
          on={() => show(true)}
        />
      )}
      <Sheet open={open} close={() => show(false)} title={label}>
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
            {booking || delivery ? (
              <Label
                strong={value === x}
                tone={value === x ? 'accent' : 'navy'}
              >
                {x}
              </Label>
            ) : (
              <T bold={value === x} color={value === x ? c.accent : c.text}>
                {x}
              </T>
            )}
            {value === x && <Tick size={20} color={c.accent} />}
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}
export function Sheet({
  title,
  children,
  open,
  close,
}: Children & { title: string; open: boolean; close: () => void }) {
  const c = useTheme();
  const booking = useContext(BookingStyle),
    delivery = useContext(SellerDeliveryStyle);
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
        <View
          importantForAccessibility="no"
          aria-hidden
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onResponderRelease={close}
        />
        <View
          onAccessibilityEscape={close}
          style={{
            maxHeight: '90%',
            width: '100%',
            maxWidth: 640,
            alignSelf: 'center',
            backgroundColor: c.surface,
            borderTopLeftRadius: booking || delivery ? size.radius : 28,
            borderTopRightRadius: booking || delivery ? size.radius : 28,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingStart: 20,
              paddingEnd: 12,
              paddingVertical: 10,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderColor: c.border,
            }}
          >
            <View style={{ flex: 1 }}>
              {booking || delivery ? (
                <Label kind="heading">{title}</Label>
              ) : (
                <H>{title}</H>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={close}
              style={({ pressed }) => ({
                height: 48,
                width: 48,
                justifyContent: 'center',
                alignItems: 'center',
                borderRadius: 24,
                backgroundColor: pressed ? c.tint : c.secondary,
              })}
            >
              <X aria-hidden size={21} color={c.text} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{
              padding: 20,
              paddingBottom: Math.max(24, insets.bottom + 12),
              gap: 12,
            }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Toggle({
  title,
  settingIcon,
  value,
  on,
}: {
  title: string;
  settingIcon?: ReactNode;
  value: boolean;
  on: (v: boolean) => void;
}) {
  const c = useTheme();
  const ink = useInk();
  const control = (
    <Switch
      thumbColor={Platform.OS === 'android' ? c.white : undefined}
      hitSlop={settingIcon ? space.md : 10}
      accessibilityLabel={title}
      value={value}
      onValueChange={on}
      trackColor={
        settingIcon
          ? { false: ink.muted, true: ink.accent }
          : { false: c.muted, true: c.accent }
      }
    />
  );
  if (settingIcon)
    return (
      <View
        style={[
          s.item,
          s.divider,
          { minHeight: size.button, borderColor: ink.line },
        ]}
      >
        {settingIcon}
        <View style={s.grow}>
          <Label strong>{title}</Label>
        </View>
        {control}
      </View>
    );
  return (
    <Row>
      <T bold>{title}</T>
      {control}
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
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: c.tint,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Package color={c.accent} size={22} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <T bold size={19}>
              {j.fields['Customer name']}
            </T>
            <View
              style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}
            >
              <Sub>{j.fields['Delivery address']}</Sub>
            </View>
          </View>
          <View
            style={{
              paddingVertical: 10,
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
      {j.history
        .slice()
        .reverse()
        .map((h, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', gap: 4 }}>
              <CheckCircle2 size={22} color={i === 0 ? c.accent : c.muted} />
              {i < j.history.length - 1 && (
                <View
                  style={{ width: 2, flex: 1, backgroundColor: c.border }}
                />
              )}
            </View>
            <View
              style={{
                flex: 1,
                gap: 4,
                paddingBottom: i < j.history.length - 1 ? 10 : 0,
              }}
            >
              <T bold={i === 0}>{h.status}</T>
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
export function Skeleton({ label = 'Loading…' }: { label?: string }) {
  const c = useTheme();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      aria-busy
      accessibilityState={{ busy: true }}
      style={styles.stack}
    >
      <Sub>{label}</Sub>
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
