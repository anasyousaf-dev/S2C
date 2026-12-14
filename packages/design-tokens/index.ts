export const light = {
  // Core flat purple design tokens (exact spec values)
  bg: '#FFFFFF',
  card: '#FFFFFF',
  surface: '#F5F3FF',
  inputFill: '#F4F4F5',
  primary: '#7C3AED',
  primaryPressed: '#6D28D9',
  primarySoft: '#EDE9FE',
  onPrimary: '#FFFFFF',
  text: '#111111',
  textSecondary: '#6B7280',
  border: '#E5E7EB',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  blackCard: '#111111',
  white: '#FFFFFF',

  // Semantic aliases for shared primitives
  accent: '#7C3AED',
  pressed: '#6D28D9',
  tint: '#EDE9FE',
  onAccent: '#FFFFFF',
  secondary: '#F4F4F5',
  muted: '#6B7280',
  focus: '#7C3AED',
  error: '#DC2626',
  info: '#7C3AED',
  infoSoft: '#EDE9FE',
};

export const dark = {
  ...light,
  bg: '#111113',
  card: '#18181B',
  surface: '#1E1B2E',
  inputFill: '#27272A',
  primary: '#7C3AED',
  primaryPressed: '#6D28D9',
  primarySoft: '#2E1065',
  onPrimary: '#FFFFFF',
  text: '#FAFAFA',
  textSecondary: '#A1A1AA',
  border: '#27272A',
  success: '#22C55E',
  successSoft: '#14532D',
  warning: '#FBBF24',
  warningSoft: '#451A03',
  danger: '#F87171',
  dangerSoft: '#450A0A',
  blackCard: '#09090B',

  accent: '#A78BFA',
  pressed: '#8B5CF6',
  tint: '#2E1065',
  onAccent: '#111113',
  secondary: '#27272A',
  muted: '#A1A1AA',
  focus: '#A78BFA',
  error: '#F87171',
  info: '#A78BFA',
  infoSoft: '#2E1065',
};

export type Palette = typeof light;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  screenHorizontal: 20,
  cardPadding: 16,
  cardGap: 12,
  sectionGap: 24,
} as const;

export const radius = {
  card: 16,
  input: 12,
  button: 12,
  pill: 999,
  sheetTop: 24,
} as const;

export const typography = {
  screenTitle: 22,
  sectionTitle: 16,
  cardTitle: 15,
  body: 14,
  caption: 12,
  moneyHero: 28,
  moneyRow: 16,
  lineHeightMultiplier: 1.35,
} as const;

export const scale = {
  space: [4, 8, 12, 16, 20, 24, 32] as const,
  radius: radius.card,
  controlRadius: radius.button,
  pillRadius: radius.pill,
  sheetRadius: radius.sheetTop,
  control: 48,
  icon: 20,
  duration: 150,
  tablet: 768,
  desktop: 1024,
  type: {
    screenTitle: typography.screenTitle,
    title: typography.screenTitle,
    section: typography.sectionTitle,
    card: typography.cardTitle,
    body: typography.body,
    secondary: typography.body,
    label: typography.body,
    caption: typography.caption,
    button: typography.body,
    amount: typography.moneyHero,
    amountRow: typography.moneyRow,
  },
};

export type StatusTone = 'danger' | 'warning' | 'success' | 'info';

export function tone(status: string): StatusTone {
  if (/failed|cancel|reject|suspended|expired|return|due|open/i.test(status)) {
    return 'danger';
  }
  if (/pending|search|review|scheduled|delayed|investigating/i.test(status)) {
    return 'warning';
  }
  if (
    /delivered|completed|settled|approved|available|paid(?! tonight)|clear|verified|resolved/i.test(
      status,
    )
  ) {
    return 'success';
  }
  return 'info';
}
