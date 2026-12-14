export const light = {
  // Core orange flat design tokens (exact Phase 1B spec values)
  primary: '#F97316',
  primaryPressed: '#EA580C',
  primarySoft: '#FFEDD5',
  primaryTintBg: '#FFF7ED',
  onPrimary: '#FFFFFF',
  bg: '#FFFFFF',
  warmSection: '#FFFBF5',
  surface: '#FFF7ED',
  card: '#FFFFFF',
  inputFill: '#F9FAFB',
  authInputFill: '#FFF7ED',
  text: '#111111',
  textSecondary: '#6B7280',
  border: '#F1E4D8',
  inputBorder: '#E5E7EB',
  blackCard: '#111111',
  blackCardMuted: '#A1A1AA',
  white: '#FFFFFF',

  // Status tokens
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',

  // Warm flat map tokens
  mapBg: '#F3EFE9',
  mapRoad: '#FFFFFF',
  mapBlock: '#E9E2D8',
  mapPark: '#DCE8D4',
  mapRiver: '#D6E6F2',

  // Semantic aliases for shared primitives
  accent: '#F97316',
  pressed: '#EA580C',
  tint: '#FFEDD5',
  onAccent: '#FFFFFF',
  secondary: '#F9FAFB',
  muted: '#6B7280',
  focus: '#F97316',
  error: '#DC2626',
  info: '#EA580C',
  infoSoft: '#FFEDD5',
  scrim: 'rgba(17, 17, 17, 0.48)',
};

export const dark = {
  ...light,
  primary: '#F97316',
  primaryPressed: '#EA580C',
  primarySoft: '#3B2010',
  primaryTintBg: '#231710',
  onPrimary: '#FFFFFF',
  bg: '#121110',
  warmSection: '#181512',
  surface: '#231710',
  card: '#1C1A18',
  inputFill: '#24211E',
  authInputFill: '#281D16',
  text: '#FAFAFA',
  textSecondary: '#A8A29E',
  border: '#302A24',
  inputBorder: '#3A342E',
  blackCard: '#0A0908',
  blackCardMuted: '#A8A29E',

  success: '#22C55E',
  successSoft: '#14532D',
  warning: '#FBBF24',
  warningSoft: '#451A03',
  danger: '#F87171',
  dangerSoft: '#450A0A',

  mapBg: '#221F1B',
  mapRoad: '#38332D',
  mapBlock: '#2B2722',
  mapPark: '#233122',
  mapRiver: '#1D2C38',

  accent: '#FB923C',
  pressed: '#F97316',
  tint: '#3B2010',
  onAccent: '#111111',
  secondary: '#24211E',
  muted: '#A8A29E',
  focus: '#FB923C',
  error: '#F87171',
  info: '#FB923C',
  infoSoft: '#3B2010',
  scrim: 'rgba(0, 0, 0, 0.64)',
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
  heroImage: 20,
  card: 16,
  input: 12,
  button: 12,
  pill: 999,
  sheetTop: 24,
} as const;

export const typography = {
  heroHeadline: 26,
  heroHeadlineLg: 28,
  screenTitle: 22,
  sectionTitle: 16,
  cardTitle: 15,
  body: 14,
  caption: 12,
  moneyHero: 30,
  moneyRow: 16,
  lineHeightMultiplier: 1.35,
} as const;

export const scale = {
  space: [4, 8, 12, 16, 20, 24, 32] as const,
  heroRadius: radius.heroImage,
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
    hero: typography.heroHeadline,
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
    /delivered|completed|settled|approved|available|paid(?! tonight)|clear|verified|resolved|online/i.test(
      status,
    )
  ) {
    return 'success';
  }
  return 'info';
}
