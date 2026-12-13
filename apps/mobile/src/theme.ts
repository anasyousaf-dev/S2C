import { light as day, dark as night, scale } from '@s2c/design-tokens';
const brand = { navy: '#0B2133', mint: '#62EAC2' };
export const light = {
  ...day,
  ...brand,
  accent: '#006B59',
  pressed: '#005246',
  tint: '#DDF6EC',
  bg: '#F0F3F4',
  secondary: '#E5ECEE',
  border: '#D9E3E0',
  text: brand.navy,
  muted: '#506369',
  field: '#76898A',
  focus: '#007A67',
};
export const dark = {
  ...night,
  ...brand,
  bg: '#07141D',
  surface: '#112630',
  secondary: '#203740',
  border: '#2D4650',
  text: '#F3FAF8',
  muted: '#B3C8CA',
  accent: brand.mint,
  tint: '#113E38',
  field: '#789899',
  focus: brand.mint,
};
export const metrics = {
  ...scale,
  radius: 24,
  controlRadius: 18,
  gutter: 20,
  reading: 640,
};

// Schematic colors are separate from operational status colors.
export const city = {
  day: {
    land: '#E4EBEB',
    block: '#D9E2E2',
    street: '#FFFFFF',
    artery: '#FFF8DC',
    edge: '#C6D5D7',
    water: '#AFD9F1',
    park: '#B5E3C5',
    route: '#006954',
  },
  night: {
    land: '#1B303B',
    block: '#233B48',
    street: '#344E5C',
    artery: '#536575',
    edge: '#122831',
    water: '#13506D',
    park: '#20514C',
    route: '#62EAC2',
  },
};
