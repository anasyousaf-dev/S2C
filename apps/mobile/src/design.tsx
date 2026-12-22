import React, { type ReactNode, createContext, useContext } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dark, light } from './theme';
export const Theme = createContext(light);
export const useTheme = () => useContext(Theme);
export const SellerDeliveryStyle = createContext(false);
export const BookingStyle = createContext(false);
const day = {
  navy: '#102A43',
  accent: '#007A68',
  pressed: '#005F51',
  tint: '#E5F5F0',
  bg: '#F0F3F6',
  surface: '#FFFFFF',
  soft: '#EDF1F5',
  body: '#263B50',
  muted: '#526477',
  line: '#E2E8EF',
  edge: '#718397',
  success: '#18794E',
  warning: '#925400',
  error: '#B42332',
  on: '#FFFFFF',
};
const night: typeof day = {
  navy: '#F0F5FA',
  accent: '#50D9BC',
  pressed: '#38BFA3',
  tint: '#123C35',
  bg: '#0D1722',
  surface: '#152331',
  soft: '#1D2E3E',
  body: '#E1EAF2',
  muted: '#ADBDCD',
  line: '#2B4052',
  edge: '#8298AB',
  success: '#70D6A3',
  warning: '#F1BD68',
  error: '#FF909C',
  on: '#082A24',
};
export const sellerColors = (isDark: boolean) => (isDark ? night : day);
export const useInk = () => sellerColors(useTheme() === dark);
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const size = {
  radius: 16,
  icon: 20,
  navIcon: 24,
  target: 48,
  button: 56,
  row: 64,
  compactHeight: 480,
  formWidth: 640,
  noteHeight: 88,
  offerWidth: 540,
  map: 112,
  expanded: 240,
  max: 1104,
  breakpoint: 740,
  focus: 2,
};
export const motion = { press: 150, change: 150, content: 200, sheet: 250 };
const type = StyleSheet.create({
  title: {
    fontFamily: 'Jakarta700',
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.8,
  },
  money: {
    fontFamily: 'Jakarta700',
    fontSize: 24,
    lineHeight: 32,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
  },
  heading: {
    fontFamily: 'Jakarta700',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  body: { fontFamily: 'Jakarta400', fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: 'Jakarta500', fontSize: 13, lineHeight: 20 },
});
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    flexWrap: 'wrap',
  },
  grow: { flex: 1, minWidth: 0 },
  tight: { gap: space.xs },
  stack: { gap: space.md },
  group: { gap: space.xl },
  cols: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  column: { width: '48%' },
  card: { borderRadius: size.radius, padding: space.lg, gap: space.md },
  shadow: {
    shadowColor: day.navy,
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 2,
  },
  bar: {
    flexDirection: 'row',
    minHeight: size.button,
    alignItems: 'center',
    justifyContent: 'space-between',
    maxWidth: size.max,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: space.lg,
  },
  target: {
    minWidth: size.target,
    minHeight: size.target,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nav: {
    flexDirection: 'row',
    minHeight: size.row,
    justifyContent: 'center',
    paddingVertical: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    maxWidth: 184,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    minHeight: size.target,
  },
  dot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: size.radius,
    top: 8,
    right: 8,
  },
  button: {
    borderRadius: size.radius,
    paddingHorizontal: space.xl,
    minHeight: size.button,
    paddingVertical: space.md,
    justifyContent: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  input: {
    borderRadius: size.radius,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    minHeight: size.button,
    ...type.body,
  },
  item: {
    minHeight: size.row,
    paddingVertical: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
  chip: {
    borderRadius: size.radius,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    alignSelf: 'flex-start',
  },
  dialog: {
    borderTopLeftRadius: size.radius,
    borderTopRightRadius: size.radius,
    padding: space.xl,
    gap: space.lg,
  },
  snack: {
    minHeight: size.button,
    padding: space.lg,
    borderRadius: size.radius,
    backgroundColor: day.navy,
  },
  map: {
    overflow: 'hidden',
    borderTopLeftRadius: size.radius,
    borderTopRightRadius: size.radius,
  },
  mapTools: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
  },
  mapButton: {
    width: size.target,
    height: size.target,
    borderRadius: size.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  route: {
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
    paddingTop: space.xs,
    gap: space.xs,
  },
  rail: { position: 'absolute', top: '25%', bottom: '25%', start: 9, width: 2 },
  stop: {
    minHeight: size.button,
    flexDirection: 'row',
    gap: space.md,
    alignItems: 'center',
  },
  track: { height: 4, flex: 1, borderRadius: size.radius },
  stat: {
    flexGrow: 1,
    minHeight: size.target,
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.xs,
  },
  split: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  inset: { paddingHorizontal: space.lg },
});
export function Label({
  children,
  tone = 'navy',
  kind = 'body',
  strong = false,
  center = false,
  heading = false,
}: {
  children: ReactNode;
  tone?: keyof typeof day;
  kind?: keyof typeof type;
  strong?: boolean;
  center?: boolean;
  heading?: boolean;
}) {
  const c = useInk();
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      style={[
        type[kind],
        { color: c[tone], flexShrink: 1 },
        center && { textAlign: 'center' },
        strong && { fontFamily: 'Jakarta600' },
      ]}
    >
      {children}
    </Text>
  );
}
export function Surface({
  children,
  elevated = false,
}: {
  children: ReactNode;
  elevated?: boolean;
}) {
  const c = useInk();
  return (
    <View
      style={[s.card, { backgroundColor: c.surface }, elevated && s.shadow]}
    >
      {children}
    </View>
  );
}
