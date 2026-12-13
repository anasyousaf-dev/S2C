# Build and deployment

Use npm ci and run the checks in TESTING.md. Build web with npm run build. Deploy apps/admin/dist and apps/tracking/dist on separate HTTPS origins. Rewrite client routes to index.html. Disable caching of tracking responses, avoid logging tracking tokens, set a restrictive CSP and Referrer-Policy and enforce admin authorization at the service. Set real environment values before building.

Use npm run bundle to export Android and iOS JavaScript bundles. This does not compile, sign or install a native app. From apps/mobile, after approving app IDs and linking an Expo project, use an approved EAS CLI with eas build --profile development --platform android or ios. Preview and production profiles are in eas.json. Use a development client to test native maps, safe areas, SecureStore, notifications and GPS on physical hardware. Expo Go is not a sufficient release check.

Replace temporary pk.s2c.preview identifiers, verify adaptive and iOS icon rendering, permission purpose strings and entitlements. Keep credentials with the authorized signing team. Confirm privacy policy, account deletion, background behavior, encrypted transport, accessibility, platform data declarations, screenshots and review accounts. Test staging on both stores’ internal tracks before planning submission. No hosted deployment, store build or submission has been performed.
