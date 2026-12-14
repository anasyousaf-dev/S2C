const androidGoogleMapsApiKey = process.env.EXPO_PUBLIC_ANDROID_MAP_KEY;
const iosGoogleMapsApiKey = process.env.EXPO_PUBLIC_IOS_MAP_KEY;
module.exports = {
  name: 'S2C',
  slug: 's2c-lahore',
  scheme: 's2c',
  version: '1.0.0',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  icon: './assets/branding/app-icon/ios.png',
  ios: {
    icon: {
      light: './assets/branding/app-icon/ios.png',
      dark: './assets/branding/app-icon/dark.png',
    },
    bundleIdentifier: 'pk.s2c.preview',
    supportsTablet: true,
  },
  android: {
    package: 'pk.s2c.preview',
    adaptiveIcon: {
      foregroundImage: './assets/branding/app-icon/foreground.png',
      monochromeImage: './assets/branding/app-icon/mono.png',
      backgroundColor: '#7C3AED',
    },
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-image',
    'expo-notifications',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Use your location for a pickup pin or while available for deliveries.',
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#7C3AED',
        image: './assets/branding/splash/parcel.png',
        imageWidth: 192,
      },
    ],
    ...(androidGoogleMapsApiKey || iosGoogleMapsApiKey
      ? [
          [
            'react-native-maps',
            { androidGoogleMapsApiKey, iosGoogleMapsApiKey },
          ],
        ]
      : []),
  ],
  web: { bundler: 'metro', favicon: './assets/branding/app-icon/ios.png' },
};
