import {
  light as day,
  dark as night,
  scale,
  spacing,
  radius,
  typography,
} from '@s2c/design-tokens';

export const light = {
  ...day,
  field: day.border,
};

export const dark = {
  ...night,
  field: night.border,
};

export const metrics = {
  ...scale,
  spacing,
  radiusMap: radius,
  typography,
  radius: radius.card,
  controlRadius: radius.button,
  pillRadius: radius.pill,
  sheetRadius: radius.sheetTop,
  gutter: spacing.screenHorizontal,
  reading: 480,
};

// Flat schematic map palette.
export const city = {
  day: {
    land: '#E5E7EB',
    block: '#DCDFE4',
    street: '#FFFFFF',
    artery: '#FFFFFF',
    edge: '#D1D5DB',
    route: '#7C3AED',
    pinBg: '#7C3AED',
    pinText: '#FFFFFF',
    halo: '#EDE9FE',
  },
  night: {
    land: '#27272A',
    block: '#1F1F23',
    street: '#3F3F46',
    artery: '#52525B',
    edge: '#18181B',
    route: '#A78BFA',
    pinBg: '#7C3AED',
    pinText: '#FFFFFF',
    halo: '#2E1065',
  },
};
