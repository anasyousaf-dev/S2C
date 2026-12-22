import Jakarta700 from '../assets/fonts/PlusJakartaSans/Jakarta700.ttf';
import Jakarta600 from '../assets/fonts/PlusJakartaSans/Jakarta600.ttf';
import Jakarta500 from '../assets/fonts/PlusJakartaSans/Jakarta500.ttf';
import Jakarta400 from '../assets/fonts/PlusJakartaSans/Jakarta400.ttf';
import { useFonts } from 'expo-font';
import React, { useState } from 'react';
import {
  Pressable,
  ActivityIndicator,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Bell,
  Banknote,
  House,
  Package,
  Wallet,
  UserRound,
  ArrowRight,
} from 'lucide-react-native';
import { Logo } from './ui';

import { go, mock, patch, startBooking, useApp } from './store';

const fonts = {
  Jakarta400,
  Jakarta500,
  Jakarta600,
  Jakarta700,
};
export function useSellerFonts() {
  return useFonts(fonts);
}
export {
  Label,
  Surface,
  sellerColors,
  useInk,
  size,
  space,
  motion,
  s,
} from './design';
import { Label, useInk, size, space, s } from './design';
export function Action({
  title,
  on,
  kind = 'primary',
  arrow = true,
  disabled = false,
  busy = false,
}: {
  title: string;
  on: () => void;
  arrow?: boolean;
  disabled?: boolean;
  busy?: boolean;
  kind?: 'primary' | 'secondary' | 'text';
}) {
  const c = useInk();
  const [focused, setFocused] = useState(false);
  const tone =
    kind === 'primary' ? 'on' : kind === 'secondary' ? 'navy' : 'accent';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      accessibilityState={{ disabled: disabled || busy, busy }}
      onPress={on}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        s.button,
        kind !== 'primary' && s.target,
        {
          paddingHorizontal: kind === 'text' ? space.sm : space.lg,
          borderWidth: size.focus,
          borderColor: focused
            ? kind === 'primary'
              ? c.on
              : c.accent
            : 'transparent',
          opacity: disabled ? 0.65 : 1,
          backgroundColor:
            kind === 'primary'
              ? pressed
                ? c.pressed
                : c.accent
              : pressed
                ? c.tint
                : kind === 'secondary'
                  ? c.soft
                  : 'transparent',
        },
      ]}
    >
      <Label strong center tone={tone}>
        {title}
      </Label>
      {busy && <ActivityIndicator color={c[tone]} />}
      {!busy && arrow && kind === 'primary' && (
        <ArrowRight aria-hidden size={size.icon} color={c.on} />
      )}
    </Pressable>
  );
}
export function DeliveryHeader() {
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 360;
  const c = useInk();
  return (
    <View
      style={[
        s.bar,
        {
          maxWidth:
            width / fontScale >= size.breakpoint ? size.max : size.formWidth,
          paddingHorizontal: width >= size.breakpoint ? space.xl : space.lg,
          flexDirection: compact ? 'column' : 'row',
          alignItems: compact ? 'stretch' : 'center',
          paddingVertical: space.sm,
          gap: space.sm,
        },
      ]}
    >
      <View style={compact ? undefined : s.grow}>
        <Label kind={compact ? 'heading' : 'title'} heading>
          Deliveries
        </Label>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New delivery"
        onPress={startBooking}
        style={({ pressed }) => [
          s.target,
          {
            borderRadius: size.radius,
            paddingHorizontal: space.md,
            backgroundColor: pressed ? c.pressed : c.accent,
          },
          __DEV__ && !compact && { marginEnd: size.target },
        ]}
      >
        <Label strong center tone="on">
          New delivery
        </Label>
      </Pressable>
    </View>
  );
}
export function HomeBar({
  unread,
  tools,
}: {
  unread: boolean;
  tools: () => void;
}) {
  const c = useInk(),
    { width } = useWindowDimensions();
  return (
    <View
      style={[
        s.bar,
        width >= size.breakpoint && { paddingHorizontal: space.xl },
      ]}
    >
      {mock ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Demo tools · Simulated GPS, dispatch and payments"
          style={s.target}
          onPress={tools}
        >
          <Logo />
        </Pressable>
      ) : (
        <Logo />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unread ? 'Notifications, unread' : 'Notifications'}
        onPress={() => go('Notifications')}
        style={[s.target, __DEV__ && { marginEnd: size.target }]}
      >
        <Bell size={size.navIcon} color={c.navy} />
        {unread && <View style={[s.dot, { backgroundColor: c.error }]} />}
      </Pressable>
    </View>
  );
}
export const destinations = ['Home', 'Deliveries', 'Payments', 'Profile'];
export const riderDestinations = [
  'Home',
  'Deliveries',
  'Earnings',
  'Cash',
  'Profile',
];
const sellerIcons = [House, Package, Wallet, UserRound];
const riderIcons = [House, Package, Wallet, Banknote, UserRound];
export function HomeNav({ top, rider }: { top: () => void; rider: boolean }) {
  const tabs = rider ? riderDestinations : destinations;
  const icons = rider ? riderIcons : sellerIcons;
  const c = useInk(),
    { page, busy } = useApp(),
    { width, fontScale } = useWindowDimensions();
  const [focused, setFocused] = useState('');
  const scaledWidth = width / fontScale;
  const twoRows = scaledWidth < (rider ? 275 : 230);
  const shortLabels = rider
    ? ['Home', 'Trips', 'Earn', 'Cash', 'Profile']
    : ['Home', 'Trips', 'Payments', 'Profile'];
  const useShortLabels = scaledWidth < (rider ? 390 : 320);
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={rider ? 'Rider navigation' : 'Seller navigation'}
      style={[
        s.nav,
        { backgroundColor: c.surface, borderColor: c.line },
        twoRows && { flexWrap: 'wrap', rowGap: space.xs },
      ]}
    >
      {tabs.map((tab, i) => {
        const current = page === tab,
          Icon = icons[i];
        return (
          <Pressable
            key={tab}
            disabled={busy}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            aria-selected={current}
            accessibilityState={{ selected: current, disabled: busy }}
            onFocus={() => setFocused(tab)}
            onBlur={() => setFocused('')}
            onPress={() => {
              if (current) return top();
              patch({ step: 0, f: {}, filter: 'All', query: '' });
              go(tab, true);
            }}
            style={({ pressed }) => [
              s.tab,
              {
                borderRadius: size.radius,
                borderWidth: size.focus,
                borderColor: focused === tab ? c.accent : 'transparent',
                paddingHorizontal: space.xs,
                paddingVertical: space.xs,
                backgroundColor: current || pressed ? c.tint : 'transparent',
              },
              twoRows && {
                flexGrow: 0,
                flexBasis: rider ? '33.333%' : '50%',
              },
            ]}
          >
            <Icon
              aria-hidden
              size={size.navIcon}
              color={current ? c.accent : c.muted}
              strokeWidth={current ? 2.4 : 1.8}
            />
            <Label
              center
              strong={current}
              kind="caption"
              tone={current ? 'accent' : 'muted'}
            >
              {useShortLabels ? shortLabels[i] : tab}
            </Label>
          </Pressable>
        );
      })}
    </View>
  );
}
