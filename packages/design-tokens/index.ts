export const light = {
  // S2C brand palette shared by mobile and web
  primary: '#006B59',
  primaryPressed: '#005246',
  primarySoft: '#DDF6EC',
  primaryTintBg: '#E9F5F1',
  onPrimary: '#FFFFFF',
  bg: '#F0F3F6',
  warmSection: '#F4F7F6',
  surface: '#E9F5F1',
  card: '#FFFFFF',
  inputFill: '#F7FAF9',
  authInputFill: '#F0F6F4',
  text: '#102A43',
  textSecondary: '#506369',
  border: '#D9E3E0',
  inputBorder: '#76898A',
  blackCard: '#0B2133',
  blackCardMuted: '#B3C8CA',
  white: '#FFFFFF',

  // Status tokens
  success: '#166B48',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#B42332',
  dangerSoft: '#FEE2E2',

  // Warm flat map tokens
  mapBg: '#F3EFE9',
  mapRoad: '#FFFFFF',
  mapBlock: '#E9E2D8',
  mapPark: '#DCE8D4',
  mapRiver: '#D6E6F2',

  // Semantic aliases for shared primitives
  accent: '#006B59',
  pressed: '#005246',
  tint: '#DDF6EC',
  onAccent: '#FFFFFF',
  secondary: '#E5ECEE',
  muted: '#506369',
  focus: '#007A67',
  error: '#B42332',
  info: '#165879',
  infoSoft: '#E4F0F6',
  scrim: 'rgba(17, 17, 17, 0.48)',
};

export const dark = {
  ...light,
  primary: '#62EAC2',
  primaryPressed: '#50D9BC',
  primarySoft: '#123C35',
  primaryTintBg: '#102C2A',
  onPrimary: '#082A24',
  bg: '#0D1722',
  warmSection: '#111E2B',
  surface: '#132C32',
  card: '#152331',
  inputFill: '#1D2E3E',
  authInputFill: '#1D2E3E',
  text: '#F0F5FA',
  textSecondary: '#B3C8CA',
  border: '#2B4052',
  inputBorder: '#8298AB',
  blackCard: '#07141D',
  blackCardMuted: '#B3C8CA',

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

  accent: '#62EAC2',
  pressed: '#50D9BC',
  tint: '#123C35',
  onAccent: '#082A24',
  secondary: '#1D2E3E',
  muted: '#B3C8CA',
  focus: '#62EAC2',
  error: '#F87171',
  info: '#91D5F4',
  infoSoft: '#173747',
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
