import lightLogo from '../assets/branding/runtime/light.png';
import darkLogo from '../assets/branding/runtime/dark.png';
import React, {
  createContext,
  useContext,
  useState,
  useRef,
  ReactNode,
} from 'react';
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
} from 'react-native';
import { Image, type ImageProps } from 'expo-image';
import Svg, { Rect, Path, G, Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tone } from '@s2c/design-tokens';
import { Fields, Job, money, date, phone, point } from '@s2c/shared';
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
  ChevronRight,
  Package,
  CheckCircle2,
  Eye,
  EyeOff,
  ChevronDown,
  AlertCircle,
  Inbox,
  type LucideIcon,
} from 'lucide-react-native';
import { dark, light, metrics as scale } from './theme';

export const Theme = createContext(light);
export const useTheme = () => useContext(Theme);

export const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  stack: { gap: 12 },
  tile: {
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderRadius: scale.radius,
    overflow: 'hidden',
  },
  control: {
    minHeight: scale.control,
    borderRadius: scale.controlRadius,
    paddingHorizontal: 14,
    paddingVertical: 10,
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
  semibold = false,
  color,
  align,
  heading = false,
}: Children & {
  heading?: boolean;
  size?: number;
  bold?: boolean;
  semibold?: boolean;
  color?: string;
  align?: 'left' | 'center' | 'right';
}) {
  const c = useTheme();
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      style={{
        flexShrink: 1,
        fontSize: size,
        lineHeight: Math.round(size * 1.35),
        fontWeight: bold ? '700' : semibold ? '600' : '400',
        letterSpacing: size >= 22 ? -0.4 : 0,
        color: color || c.text,
        textAlign: align,
        fontVariant: ['tabular-nums'],
      }}
    >
      {children}
    </Text>
  );
}

export function Sub({
  children,
  size = 13,
  align,
}: Children & { size?: number; align?: 'left' | 'center' | 'right' }) {
  return (
    <T size={size} color={useTheme().textSecondary} align={align}>
      {children}
    </T>
  );
}

export function H({ children }: Children) {
  return (
    <T size={16} semibold>
      {children}
    </T>
  );
}

export function Row({
  children,
  nowrap = false,
}: Children & { nowrap?: boolean }) {
  return (
    <View
      style={[
        styles.row,
        {
          justifyContent: 'space-between',
          flexWrap: nowrap ? 'nowrap' : 'wrap',
        },
      ]}
    >
      {children}
    </View>
  );
}

function HeroDotPattern({ color }: { color: string }) {
  const dots: [number, number][] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      dots.push([col * 16 + 8, row * 16 + 8]);
    }
  }
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', top: 10, right: 12, opacity: 0.24 }}
    >
      <Svg width={84} height={66} viewBox="0 0 84 66">
        {dots.map(([cx, cy], idx) => (
          <Circle key={idx} cx={cx} cy={cy} r={2.4} fill={color} />
        ))}
      </Svg>
    </View>
  );
}

export function Panel({
  children,
  hero = false,
  variant,
  dashed = false,
  pattern = false,
  padding = 16,
}: Children & {
  hero?: boolean;
  variant?: 'white' | 'tint' | 'warm' | 'primary' | 'black';
  dashed?: boolean;
  pattern?: boolean;
  padding?: number;
}) {
  const c = useTheme();
  const mode = variant || (hero ? 'primary' : 'white');
  const backgroundColor =
    mode === 'primary'
      ? c.primary
      : mode === 'black'
        ? c.blackCard
        : mode === 'tint'
          ? c.primaryTintBg
          : mode === 'warm'
            ? c.warmSection
            : c.card;
  const borderColor =
    mode === 'primary'
      ? c.primary
      : mode === 'black'
        ? c.blackCard
        : dashed
          ? c.primary
          : c.border;
  return (
    <View
      style={[
        styles.tile,
        {
          padding,
          backgroundColor,
          borderColor,
          borderStyle: dashed ? 'dashed' : 'solid',
        },
      ]}
    >
      {pattern && (
        <HeroDotPattern
          color={mode === 'primary' ? c.onPrimary : c.primarySoft}
        />
      )}
      {children}
    </View>
  );
}

export function HeroBanner({
  source,
  height = 180,
  alt,
  radius = scale.heroRadius,
}: {
  source: ImageProps['source'];
  height?: number;
  alt: string;
  radius?: number;
}) {
  const c = useTheme();
  return (
    <View
      style={{
        borderRadius: radius,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.primaryTintBg,
      }}
    >
      <Image
        source={source}
        contentFit="cover"
        accessibilityLabel={alt}
        style={{ width: '100%', height }}
      />
    </View>
  );
}

export function BrandMark({ size = 32 }: { size?: number }) {
  const c = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        backgroundColor: c.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg
        width={Math.round(size * 0.68)}
        height={Math.round(size * 0.68)}
        viewBox="0 0 100 100"
      >
        <G transform="translate(4 4) scale(0.92)">
          <Path
            fill={c.onPrimary}
            d="M50 2L74 15L28 36C19 40 20 53 31 54L66 57L18 80L6 73V27Z"
          />
          <Path
            fill={c.primarySoft}
            transform="rotate(180 50 50)"
            d="M50 2L74 15L28 36C19 40 20 53 31 54L66 57L18 80L6 73V27Z"
          />
        </G>
      </Svg>
    </View>
  );
}

export function Logo({ subtitle = true }: { subtitle?: boolean }) {
  const c = useTheme();
  return (
    <View style={{ alignItems: 'flex-start', gap: 2 }}>
      <Image
        accessible
        accessibilityLabel="S2C"
        source={c === dark ? darkLogo : lightLogo}
        contentFit="contain"
        style={{ width: 120, height: 40 }}
      />
      {subtitle && <Sub size={12}>Lahore, Pakistan</Sub>}
    </View>
  );
}

export function StatusPill({
  value,
  toneOverride,
}: {
  value: string;
  toneOverride?:
    'success' | 'warning' | 'danger' | 'info' | 'black' | 'onPrimary';
}) {
  const c = useTheme();
  const resolved = toneOverride || tone(value);
  const bg =
    resolved === 'black'
      ? c.blackCard
      : resolved === 'onPrimary'
        ? c.onPrimary
        : resolved === 'success'
          ? c.successSoft
          : resolved === 'warning'
            ? c.warningSoft
            : resolved === 'danger'
              ? c.dangerSoft
              : c.primarySoft;
  const fg =
    resolved === 'black'
      ? c.white
      : resolved === 'onPrimary'
        ? c.primaryPressed
        : resolved === 'success'
          ? c.success
          : resolved === 'warning'
            ? c.warning
            : resolved === 'danger'
              ? c.danger
              : c.primaryPressed;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: scale.pillRadius,
        backgroundColor: bg,
      }}
    >
      <T semibold size={12} color={fg}>
        {value}
      </T>
    </View>
  );
}

export const Badge = StatusPill;

export function ProgressBar({
  ratio,
  dots,
  completedDots = 0,
}: {
  ratio: number;
  dots?: number;
  completedDots?: number;
}) {
  const c = useTheme();
  const clamped = Math.max(0, Math.min(1, ratio));
  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          height: 8,
          width: '100%',
          borderRadius: scale.pillRadius,
          backgroundColor: c.primarySoft,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            height: '100%',
            width: `${Math.round(clamped * 100)}%`,
            borderRadius: scale.pillRadius,
            backgroundColor: c.primary,
          }}
        />
      </View>
      {typeof dots === 'number' && dots > 0 && (
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          {Array.from({ length: dots }).map((_, idx) => {
            const done = idx < completedDots;
            const current = idx === completedDots;
            return (
              <View
                key={idx}
                style={{
                  width: current ? 10 : 8,
                  height: current ? 10 : 8,
                  borderRadius: 999,
                  backgroundColor: done
                    ? c.primary
                    : current
                      ? c.card
                      : c.border,
                  borderWidth: current ? 2 : 0,
                  borderColor: current ? c.primary : 'transparent',
                }}
              />
            );
          })}
        </View>
      )}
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
  iconPosition = 'left',
}: {
  title: string;
  on: () => void;
  kind?:
    'primary' | 'secondary' | 'outline' | 'danger' | 'dangerOutline' | 'link';
  disabled?: boolean;
  selected?: boolean;
  busy?: boolean;
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
}) {
  const c = useTheme();
  const [focus, set] = useState(false);
  const isDisabled = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      aria-busy={busy || undefined}
      aria-pressed={selected}
      accessibilityState={{ disabled: isDisabled, busy, selected }}
      onFocus={() => set(true)}
      onBlur={() => set(false)}
      disabled={isDisabled}
      onPress={on}
      style={({ pressed }) => [
        styles.control,
        {
          borderRadius: scale.controlRadius,
          opacity:
            isDisabled && kind !== 'primary'
              ? 0.5
              : pressed && kind !== 'primary'
                ? 0.78
                : 1,
          minHeight: 48,
          paddingVertical: kind === 'link' ? 6 : 12,
          paddingHorizontal: kind === 'link' ? 8 : 16,
          backgroundColor:
            kind === 'primary'
              ? isDisabled
                ? c.primarySoft
                : pressed
                  ? c.primaryPressed
                  : c.primary
              : kind === 'secondary'
                ? c.primarySoft
                : kind === 'outline' || kind === 'dangerOutline'
                  ? c.card
                  : 'transparent',
          borderWidth: focus ? 2 : 1,
          borderColor: focus
            ? kind === 'primary' && !isDisabled
              ? c.onPrimary
              : c.focus
            : kind === 'dangerOutline'
              ? c.danger
              : kind === 'outline'
                ? c.inputBorder
                : 'transparent',
        },
      ]}
    >
      {busy && <ActivityIndicator color={c.primaryPressed} size="small" />}
      {!busy && icon && iconPosition === 'left' && icon}
      <T
        size={14}
        semibold
        align="center"
        color={
          kind === 'primary'
            ? isDisabled
              ? c.primaryPressed
              : c.onPrimary
            : kind === 'danger' || kind === 'dangerOutline'
              ? c.danger
              : kind === 'outline'
                ? c.text
                : c.primaryPressed
        }
      >
        {title}
      </T>
      {!busy && icon && iconPosition === 'right' && icon}
    </Pressable>
  );
}

export const Button = B;

export function ListRow({
  icon: Icon,
  title,
  subtitle,
  right,
  onPress,
  danger = false,
  selected = false,
}: {
  icon?: LucideIcon;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
  selected?: boolean;
}) {
  const c = useTheme();
  const content = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 52,
        paddingVertical: 10,
        paddingHorizontal: selected ? 12 : 0,
        borderRadius: selected ? 12 : 0,
        backgroundColor: selected ? c.primarySoft : 'transparent',
      }}
    >
      {Icon && (
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            backgroundColor: danger ? c.dangerSoft : c.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon size={19} color={danger ? c.danger : c.primaryPressed} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <T size={15} semibold color={danger ? c.danger : c.text}>
          {title}
        </T>
        {!!subtitle && (
          <T size={12} color={c.textSecondary}>
            {subtitle}
          </T>
        )}
      </View>
      {right}
      {onPress && !right && (
        <ChevronRight size={18} color={danger ? c.danger : c.textSecondary} />
      )}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1 })}
    >
      {content}
    </Pressable>
  );
}

export function Input({
  label,
  value,
  on,
  placeholder,
  errorText,
  leadingIcon,
  variant = 'default',
  onSubmit,
  autoComplete,
}: {
  onSubmit?: () => void;
  autoComplete?: React.ComponentProps<typeof TextInput>['autoComplete'];
  label: string;
  value: string;
  on: (s: string) => void;
  placeholder?: string;
  errorText?: string;
  leadingIcon?: ReactNode;
  variant?: 'default' | 'auth';
}) {
  const c = useTheme();
  const [focus, set] = useState(false);
  const [shown, reveal] = useState(false);
  const [visited, touch] = useState(false);
  const password = label === 'Password';
  const tel = /Phone|phone|Contact number|Emergency/.test(label);
  const otp = /^(OTP|Code)$/.test(label);
  const pin = label.endsWith(' pin') || label === 'Pin';
  const multi = /instructions|Details|Special handling/.test(label);
  const amount = /^(Weight|Declared value|COD amount|Amount)$/.test(label);

  const icons: Record<string, typeof Search> = {
    Name: UserRound,
    'Customer name': UserRound,
    'Contact person': UserRound,
    Address: MapPin,
    'Drop-off address': MapPin,
    'Pickup address': MapPin,
    'Delivery address': MapPin,
    Business: Building2,
    'Business name': Building2,
    Description: Package,
    Weight,
    Bank: Landmark,
    CNIC: IdCard,
    Motorcycle: Motorbike,
    'Payout details': Wallet,
  };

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
            : label === 'Search deliveries' || label === 'Search orders'
              ? Search
              : multi
                ? AlignLeft
                : amount && label !== 'Weight'
                  ? Wallet
                  : icons[label];

  const autoIssue =
    visited && !focus && value
      ? tel && !phone(value)
        ? 'Enter a valid Pakistani mobile number (03XX XXXXXXX).'
        : pin && !point(value)
          ? 'Enter latitude, longitude.'
          : amount &&
              (!/^\d+(\.\d{1,2})?$/.test(value.replace(/,/g, '')) ||
                Number(value.replace(/,/g, '')) <= 0)
            ? 'Enter an amount greater than 0.'
            : password && value.length < 8
              ? 'Use at least 8 characters.'
              : label === 'Email' && !/^\S+@\S+\.\S+$/.test(value)
                ? 'Check the email address.'
                : ''
      : '';
  const issue = errorText || autoIssue;

  const hints: Fields = {
    Name: 'Full name',
    'Customer name': 'Ayesha Khan',
    Phone: '0300 1234567',
    'Customer phone': '0300 1234567',
    'Contact number': '0300 1234567',
    Email: 'name@example.com',
    OTP: '6-digit code',
    Password: '8+ characters',
    Address: '123 Gulberg III, Lahore',
    'Drop-off address': 'Street, building and area',
    Details: 'Tell us what happened',
    'Pickup address': 'Street, building and area',
    'Delivery address': '123 Gulberg III, Lahore',
    'Pickup instructions': 'Floor, gate or landmark',
    'Delivery instructions': 'Floor, gate or landmark',
    Weight: 'kg',
    Amount: '2000',
    'Declared value': 'PKR',
    'COD amount': '2000',
    'Search deliveries': 'Order ID, name or address',
    'Search orders': 'Order ID, name or address',
    'Pickup pin': 'Latitude, longitude',
    'Destination pin': 'Latitude, longitude',
    Description: 'What is in the parcel?',
  };
  const optional =
    label.endsWith('instructions') || label === 'Special handling';

  const baseFill = variant === 'auth' ? c.authInputFill : c.inputFill;

  return (
    <View style={{ gap: 6 }}>
      <T size={14} semibold color={c.text}>
        {label}
        {optional && (
          <Text style={{ fontWeight: '400', color: c.textSecondary }}>
            {' '}
            · Optional
          </Text>
        )}
      </T>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: focus ? c.card : baseFill,
          borderRadius: scale.controlRadius,
          borderWidth: 1,
          borderColor: issue ? c.danger : focus ? c.primary : c.inputBorder,
        }}
      >
        {leadingIcon ? (
          <View style={{ paddingStart: 12 }}>{leadingIcon}</View>
        ) : Icon ? (
          <View style={{ paddingStart: 12 }}>
            <Icon
              size={18}
              color={
                issue
                  ? c.danger
                  : focus || label === 'Address' || label === 'Delivery address'
                    ? c.primary
                    : c.textSecondary
              }
            />
          </View>
        ) : null}
        <TextInput
          multiline={multi}
          onSubmitEditing={onSubmit}
          returnKeyType={onSubmit ? 'go' : undefined}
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
            !(otp || password || tel || pin || amount || label === 'Email')
          }
          placeholder={placeholder ?? hints[label]}
          placeholderTextColor={c.textSecondary}
          accessibilityLabel={label}
          secureTextEntry={password && !shown}
          autoCapitalize={/Email|Password/.test(label) ? 'none' : 'sentences'}
          keyboardType={
            /Phone|phone|number|Emergency/.test(label)
              ? 'phone-pad'
              : /Weight|amount|Amount|value|OTP|Code/.test(label)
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
              minWidth: 0,
              minHeight: multi ? 84 : 48,
              fontSize: 14,
              color: c.text,
              backgroundColor: 'transparent',
            },
          ]}
        />
        {(label === 'Search deliveries' || label === 'Search orders') &&
          !!value && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => on('')}
              style={{
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X color={c.textSecondary} size={18} />
            </Pressable>
          )}
        {password && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Hide password' : 'Show password'}
            onPress={() => reveal(!shown)}
            style={{
              minWidth: 44,
              minHeight: 44,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {shown ? (
              <EyeOff color={c.textSecondary} size={18} />
            ) : (
              <Eye color={c.textSecondary} size={18} />
            )}
          </Pressable>
        )}
      </View>
      {issue ? (
        <View accessibilityRole="alert">
          <T size={12} color={c.danger}>
            {issue}
          </T>
        </View>
      ) : null}
    </View>
  );
}

export function OtpBoxes({
  length = 6,
  value,
  onChange,
  invalid = false,
  errorText,
}: {
  length?: number;
  value: string;
  onChange: (code: string) => void;
  invalid?: boolean;
  errorText?: string;
}) {
  const c = useTheme();
  const [focusedIdx, setFocusedIdx] = useState<number>(-1);
  const refs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] || '');

  function handleChange(index: number, raw: string) {
    const clean = raw.replace(/\D/g, '');
    if (clean.length > 1) {
      const next = clean.slice(0, length);
      onChange(next);
      const focusIdx = Math.min(next.length, length - 1);
      refs.current[focusIdx]?.focus();
      return;
    }
    const chars = digits.slice();
    chars[index] = clean;
    const joined = chars.join('');
    onChange(joined);
    if (clean && index < length - 1) {
      refs.current[index + 1]?.focus();
    }
  }

  return (
    <View style={{ gap: 8, width: '100%' }}>
      <View
        style={{
          flexDirection: 'row',
          gap: length >= 6 ? 6 : 10,
          width: '100%',
        }}
      >
        {digits.map((digit, i) => {
          const isFocused = focusedIdx === i;
          return (
            <TextInput
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              accessibilityLabel={`Code digit ${i + 1}`}
              keyboardType="number-pad"
              maxLength={length}
              value={digit}
              onFocus={() => setFocusedIdx(i)}
              onBlur={() => setFocusedIdx(-1)}
              onChangeText={(txt) => handleChange(i, txt)}
              onKeyPress={({ nativeEvent }) => {
                if (nativeEvent.key === 'Backspace' && !digit && i > 0) {
                  refs.current[i - 1]?.focus();
                }
              }}
              style={{
                flex: 1,
                minWidth: 0,
                height: 52,
                paddingHorizontal: 0,
                borderRadius: scale.controlRadius,
                borderWidth: isFocused || invalid ? 1.5 : 1,
                borderColor: invalid
                  ? c.danger
                  : isFocused || digit
                    ? c.primary
                    : c.inputBorder,
                backgroundColor: isFocused
                  ? c.card
                  : digit
                    ? c.primaryTintBg
                    : c.authInputFill,
                textAlign: 'center',
                fontSize: 20,
                fontWeight: '700',
                color: c.text,
              }}
            />
          );
        })}
      </View>
      {errorText ? (
        <View accessibilityRole="alert">
          <T size={12} color={c.danger}>
            {errorText}
          </T>
        </View>
      ) : null}
    </View>
  );
}

export function ParcelLabelPreview({
  orderNo,
  customerName,
  address,
  paymentMethod,
  amountPkr,
}: {
  orderNo: string;
  customerName: string;
  address: string;
  paymentMethod: 'COD' | 'Prepaid';
  amountPkr: string;
}) {
  const c = useTheme();
  const cleanNum = Number(String(amountPkr || '').replace(/[^\d.]/g, ''));
  const formattedCod =
    Number.isFinite(cleanNum) && cleanNum > 0
      ? money(Math.round(cleanNum * 100))
      : 'PKR 0';
  const bars = [
    2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 1, 2, 1, 2, 3, 1, 2,
    1, 1, 2,
  ];
  let cursor = 0;

  return (
    <Panel variant="tint" dashed>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
        }}
      >
        <T size={16} bold color={c.primaryPressed}>
          S2C
        </T>
        <View style={{ flex: 1, alignItems: 'center', marginEnd: 28 }}>
          <Svg width={132} height={36} viewBox="0 0 132 36">
            {bars.map((w, idx) => {
              const x = cursor;
              cursor += w * 2.2 + 1.8;
              return (
                <Rect
                  key={idx}
                  x={x}
                  y={0}
                  width={w * 1.8}
                  height={36}
                  fill={c.text}
                />
              );
            })}
          </Svg>
        </View>
      </View>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <T size={13} semibold color={c.text}>
          Order {orderNo}
        </T>
        <T size={15} bold color={c.text}>
          {customerName.trim() || 'Customer name'}
        </T>
        <T size={12} color={c.textSecondary} align="center">
          {address.trim() || 'Lahore delivery address'}
        </T>
        <View style={{ marginTop: 4 }}>
          {paymentMethod === 'COD' ? (
            <StatusPill value={`COD ${formattedCod}`} toneOverride="black" />
          ) : (
            <StatusPill value="PREPAID" toneOverride="success" />
          )}
        </View>
      </View>
    </Panel>
  );
}

export function LoadingState({ rows = 3 }: { rows?: number }) {
  const c = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      aria-busy
      accessibilityState={{ busy: true }}
      accessibilityLabel="Loading"
      style={{
        gap: 12,
        padding: 16,
        borderRadius: scale.radius,
        backgroundColor: c.card,
        borderWidth: 1,
        borderColor: c.border,
      }}
    >
      <Sub>Loading…</Sub>
      {Array.from({ length: rows }).map((_, i) => (
        <View
          key={i}
          style={{
            height: 16,
            width: `${88 - (i % 3) * 14}%` as `${number}%`,
            borderRadius: 8,
            backgroundColor: c.primaryTintBg,
          }}
        />
      ))}
    </View>
  );
}

export const LoadingSkeleton = LoadingState;
export const Skeleton = LoadingState;

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  illustration,
  actionTitle,
  onAction,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  illustration?: ImageProps['source'];
  actionTitle?: string;
  onAction?: () => void;
}) {
  const c = useTheme();
  return (
    <View
      style={{
        padding: 24,
        alignItems: 'center',
        gap: 12,
        borderRadius: scale.radius,
        backgroundColor: c.warmSection,
        borderWidth: 1,
        borderColor: c.border,
      }}
    >
      {illustration ? (
        <View
          style={{
            width: 148,
            height: 120,
            borderRadius: 16,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.primaryTintBg,
          }}
        >
          <Image
            source={illustration}
            contentFit="cover"
            accessibilityLabel={title}
            style={{ width: '100%', height: '100%' }}
          />
        </View>
      ) : (
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            backgroundColor: c.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon size={22} color={c.primaryPressed} />
        </View>
      )}
      <T size={16} semibold align="center">
        {title}
      </T>
      {!!description && (
        <T size={13} color={c.textSecondary} align="center">
          {description}
        </T>
      )}
      {!!actionTitle && onAction && (
        <View style={{ marginTop: 4, width: '100%', maxWidth: 240 }}>
          <B title={actionTitle} on={onAction} />
        </View>
      )}
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const c = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={{
        padding: 24,
        alignItems: 'center',
        gap: 10,
        borderRadius: scale.radius,
        backgroundColor: c.card,
        borderWidth: 1,
        borderColor: c.danger,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 999,
          backgroundColor: c.dangerSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <AlertCircle size={22} color={c.danger} />
      </View>
      <T size={15} semibold align="center">
        Unable to load
      </T>
      <T size={13} color={c.textSecondary} align="center">
        {message}
      </T>
      {onRetry && <B title="Retry" on={onRetry} />}
    </View>
  );
}

export type FormProps = { f: Fields; set: (k: string, v: string) => void };
export function Form({
  labels,
  f,
  set,
  errors,
  variant = 'default',
}: FormProps & {
  labels: string[];
  errors?: Fields;
  variant?: 'default' | 'auth';
}) {
  return (
    <>
      {labels.map((l) => (
        <Input
          key={l}
          label={l}
          variant={variant}
          value={f[l] || ''}
          errorText={errors?.[l]}
          on={(v) => set(l, v)}
        />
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
        icon={<ChevronDown size={16} color={c.primaryPressed} />}
        iconPosition="right"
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
              minHeight: 48,
              paddingHorizontal: 14,
              borderRadius: scale.controlRadius,
              backgroundColor:
                value === x || pressed ? c.primaryTintBg : c.card,
              borderWidth: 1,
              borderColor: value === x ? c.primary : c.border,
            })}
          >
            <T
              semibold={value === x}
              color={value === x ? c.primaryPressed : c.text}
            >
              {x}
            </T>
            {value === x && <Tick size={18} color={c.primary} />}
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
          backgroundColor: c.scrim,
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
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{
            flexGrow: 0,
            maxHeight: '85%',
            width: '100%',
            maxWidth: 480,
            alignSelf: 'center',
            backgroundColor: c.card,
            borderTopLeftRadius: scale.sheetRadius,
            borderTopRightRadius: scale.sheetRadius,
            borderTopWidth: 1,
            borderColor: c.border,
            shadowColor: c.blackCard,
            shadowOpacity: 0.08,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: -4 },
            elevation: 6,
          }}
          contentContainerStyle={{
            padding: 20,
            paddingBottom: Math.max(24, insets.bottom + 12),
            gap: 12,
          }}
        >
          <View
            style={{
              backgroundColor: c.border,
              height: 4,
              width: 36,
              borderRadius: 999,
              alignSelf: 'center',
            }}
          />
          <B kind="outline" title="Close" on={close} />
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// Keep the switch thumb distinct from its track in both themes.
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
    <Row nowrap>
      <T semibold size={15}>
        {title}
      </T>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={title}
        accessibilityState={{ checked: value }}
        aria-checked={value}
        hitSlop={10}
        onPress={() => on(!value)}
        style={{
          width: 50,
          height: 28,
          borderRadius: 999,
          padding: 3,
          backgroundColor: value ? c.primary : c.inputBorder,
          justifyContent: 'center',
          alignItems: value ? 'flex-end' : 'flex-start',
        }}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 999,
            backgroundColor: value ? c.onPrimary : c.white,
          }}
        />
      </Pressable>
    </Row>
  );
}

export function Card({ j, on }: { j: Job; on: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={on}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      <Panel variant="white">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: c.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Package size={20} color={c.primaryPressed} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Row nowrap>
              <T semibold size={15}>
                {j.id}
              </T>
              <StatusPill value={j.status} />
            </Row>
            <T size={13} color={c.textSecondary}>
              {j.fields['Customer name']} • {j.fields['Delivery address']}
            </T>
          </View>
        </View>
        <View
          style={{
            borderTopColor: c.border,
            borderTopWidth: 1,
            paddingTop: 10,
          }}
        >
          <Row nowrap>
            <T size={12} color={c.textSecondary}>
              {j.quote.km} km • {date(j.created)}
            </T>
            <T semibold size={15} color={c.text}>
              {j.cod ? 'COD ' + money(j.cod) : 'Prepaid'}
            </T>
          </Row>
        </View>
      </Panel>
    </Pressable>
  );
}

export function Timeline({ j }: { j: Job }) {
  const c = useTheme();
  const milestones = [
    { label: 'Created', matched: true },
    {
      label: 'Rider assigned',
      matched: j.history.some((h) =>
        [
          'Rider assigned',
          'Travelling to pickup',
          'Arrived at pickup',
          'Parcel collected',
          'Out for delivery',
          'Arrived at destination',
          'Delivered',
          'Returning to seller',
          'Returned',
        ].includes(h.status),
      ),
    },
    {
      label: 'Picked up',
      matched: j.history.some((h) =>
        [
          'Parcel collected',
          'Out for delivery',
          'Arrived at destination',
          'Delivered',
          'Returning to seller',
          'Returned',
        ].includes(h.status),
      ),
    },
    {
      label:
        j.status === 'Returned' || j.status === 'Failed delivery'
          ? 'Returned'
          : 'Delivered',
      matched: ['Delivered', 'Returned', 'Failed delivery'].includes(j.status),
    },
  ];

  return (
    <Panel variant="white">
      <H>Order timeline</H>
      <View style={{ gap: 0 }}>
        {milestones.map((m, idx) => {
          const hist = j.history[idx];
          return (
            <View key={m.label} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ alignItems: 'center', width: 22 }}>
                <View
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 999,
                    backgroundColor: m.matched ? c.primary : c.card,
                    borderWidth: 2,
                    borderColor: m.matched ? c.primary : c.border,
                    marginTop: 3,
                  }}
                />
                {idx < milestones.length - 1 && (
                  <View
                    style={{
                      width: 2,
                      flex: 1,
                      minHeight: 22,
                      backgroundColor: m.matched ? c.primarySoft : c.border,
                    }}
                  />
                )}
              </View>
              <View style={{ flex: 1, paddingBottom: 14, gap: 2 }}>
                <T
                  size={14}
                  semibold={m.matched}
                  color={m.matched ? c.text : c.textSecondary}
                >
                  {m.label}
                </T>
                {hist && (
                  <T size={12} color={c.textSecondary}>
                    {date(hist.at)}
                  </T>
                )}
              </View>
            </View>
          );
        })}
      </View>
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
      style={[styles.row, { minHeight: 44 }]}
      onPress={() => on(!checked)}
    >
      <View
        style={{
          borderRadius: 6,
          borderWidth: 1.5,
          borderColor: checked ? c.primary : c.inputBorder,
          width: 22,
          height: 22,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: checked ? c.primary : c.card,
        }}
      >
        {checked && <CheckCircle2 size={14} color={c.onPrimary} />}
      </View>
      <T size={14}>{title}</T>
    </Pressable>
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
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={title}
      style={{ gap: 8 }}
    >
      <T semibold size={14}>
        {title}
      </T>
      {options.map((v) => {
        const selected = v === value;
        return (
          <Pressable
            key={v}
            accessibilityRole="radio"
            accessibilityLabel={v}
            accessibilityState={{ checked: selected }}
            onPress={() => on(v)}
            style={[
              styles.row,
              {
                minHeight: 48,
                paddingHorizontal: 14,
                borderRadius: scale.controlRadius,
                borderWidth: selected ? 1.5 : 1,
                borderColor: selected ? c.primary : c.border,
                backgroundColor: selected ? c.primaryTintBg : c.card,
              },
            ]}
          >
            <View
              style={{
                width: 20,
                height: 20,
                borderWidth: selected ? 6 : 1.5,
                borderColor: selected ? c.primary : c.inputBorder,
                borderRadius: 999,
                backgroundColor: c.card,
              }}
            />
            <T semibold={selected} size={14}>
              {v}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
