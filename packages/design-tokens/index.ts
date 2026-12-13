export const light = {
  navy: '#101C2C',
  accent: '#00766B',
  onAccent: '#FFFFFF',
  tint: '#E6F5F1',
  bg: '#F6F8FA',
  surface: '#FFFFFF',
  secondary: '#F0F3F6',
  text: '#15202B',
  muted: '#526174',
  border: '#DDE4EB',
  success: '#15733C',
  warning: '#984608',
  error: '#B91C1C',
  info: '#1D4ED8',
  focus: '#2165C9',
  pressed: '#005A52',
  white: '#FFFFFF',
  mint: '#51E0C6',
};
export const dark = {
  ...light,
  bg: '#0A1320',
  surface: '#152538',
  secondary: '#203349',
  text: '#F1F6FC',
  muted: '#B1C2D6',
  border: '#34475E',
  accent: '#50DBC2',
  onAccent: '#09221F',
  tint: '#123F40',
  success: '#72E4A4',
  warning: '#FFC37D',
  error: '#FFA7A7',
  info: '#9FBFFF',
  focus: '#85C4FF',
  pressed: '#81E8D8',
};
export const scale = {
  space: [4, 8, 12, 16, 20, 24, 32, 40, 48, 64],
  radius: 14,
  control: 48,
  icon: 22,
  elevation: 2,
  shadow: '0 3px 12px #101c2c08',
  duration: 160,
  tablet: 768,
  desktop: 1024,
  type: {
    display: 34,
    title: 28,
    section: 20,
    card: 18,
    body: 16,
    secondary: 15,
    label: 14,
    caption: 13,
    button: 16,
    amount: 30,
  },
};
export function tone(status: string) {
  return /failed|cancel|reject|suspended|expired/i.test(status)
    ? 'error'
    : /pending|search|review|return|scheduled/i.test(status)
      ? 'warning'
      : /delivered|settled|approved|available/i.test(status)
        ? 'success'
        : 'info';
}
