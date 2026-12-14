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
  field: day.inputBorder,
};

export const dark = {
  ...night,
  field: night.inputBorder,
};

export const metrics = {
  ...scale,
  spacing,
  radiusMap: radius,
  typography,
  heroRadius: radius.heroImage,
  radius: radius.card,
  controlRadius: radius.button,
  pillRadius: radius.pill,
  sheetRadius: radius.sheetTop,
  gutter: spacing.screenHorizontal,
  reading: 480,
};

// Warm flat cartographic map palette derived directly from design tokens.
export const city = {
  day: {
    land: day.mapBg,
    block: day.mapBlock,
    street: day.mapRoad,
    park: day.mapPark,
    river: day.mapRiver,
    route: day.primary,
    pinBg: day.primary,
    pinText: day.onPrimary,
    doneBg: day.success,
    doneText: day.white,
    halo: day.primarySoft,
    upcomingBg: day.card,
  },
  night: {
    land: night.mapBg,
    block: night.mapBlock,
    street: night.mapRoad,
    park: night.mapPark,
    river: night.mapRiver,
    route: night.primary,
    pinBg: night.primary,
    pinText: night.onPrimary,
    doneBg: night.success,
    doneText: night.white,
    halo: night.primarySoft,
    upcomingBg: night.card,
  },
};
