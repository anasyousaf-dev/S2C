# Test procedure

From a clean checkout install dependencies with npm ci. Use npm run check for TypeScript, npm run lint for ESLint, npm test for the Node/tsx suite and npm run build for both Vite production builds. Run npm run doctor and from apps/mobile run npx expo install --check. Run npm run bundle for Android and iOS Metro/Hermes export.

Use the [integrated frontend setup](#integrated-frontend-worktree) for the current browser suite. Earlier demo-only coverage is recorded below.

## Cases

- Tests in workflows.test.ts use an injectable service clock for expiry, rejection, confirmation, simulated conflicting acceptance, eligibility, batch and radius changes, reconnection reads, delivery verification, COD and duplicate handling. They cover account registration, OTP, roles, logout, quote, booking failure and success, same-day scheduling, settlement, preference persistence, formatting, public projection and selected contrast pairs.
- Browser tests cover both registration flows, OTP, sample attachments, the pending approval gate, pickup reuse, public support and expiry, admin deposit verification and configuration, seller booking and match, rider acceptance and rejection, empty search, dark theme, logout, enlarged tracking text and an offline navigation followed by fresh online navigation. The last case does not exercise a live API outage.
- To check simulated failures choose Demo tools before the action. Select Network failure and restore Success. Choose Expired quote and return to the service step for a fresh quote. Choose Concurrent acceptance, go online and accept. No job should be granted. For approval simulation sign in as a newly registered rider and use Simulate verification.
- For physical QA test each role on Android and iOS development builds, a low-memory Android, tablet, foldable, rotation, keyboard open, notches, large text, VoiceOver, TalkBack, reduced motion, permission changes, poor connectivity, foreground and background delivery and notification expiry. Test long business names, long routes, large COD balances and large lists against staging. Review every privileged admin action with the backend developer.

npm audit reported seven moderate transitive findings through css-what under react-native-svg and minimatch under Expo fingerprinting. Recheck compatible upstream releases before shipping. No forced downgrades were applied. This is not a penetration test or store certification.

The UI refresh adds tests for seller metric navigation and filter retention, console theme and chart controls, password visibility, responsive welcome layouts, and keyboard and resize behavior of the console drawer. Booking now exercises editing customer details from review. The updated browser suite passed 14 cases locally.

## Android mobile redesign · 13 December 2026

- Local Android 14 ARM64 AVD S2CReview, Expo Go 58.0.7, Metro and adb. Only development fixtures were used. The APK passed ZIP integrity testing. Use npm run mobile and an Expo client matching the SDK. Development mode defaults to mock unless explicitly disabled. Keep production pointed at an approved API. Local demo states are independent across installations.
- Inspected native renders at approximately 393 dp (1080 × 2340 at 440 dpi), 320 dp (640 × 1280 at 320 dpi with font scale 1.3), 430 dp (860 × 1860 at 320 dpi) and tablet 1152 dp (1440 × 1800 at 200 dpi). Light standard and large phones, dark compact and both tablet themes. These are emulator overrides on one AVD. The device manager failed to find the SDK package so a local configuration was used. Rapid density, size and font changes while running triggered an Expo Go EventEmitter startup error once. A clean launch recovered. Stop the client before changing emulator geometry. Recheck live resizing, rotation and foldables in development builds.
- Tested Android sign-in, empty submission, keyboard, both roles, saved primary pickup, sample booking, quote, review, rider search and assignment, timeline, empty search, preferences, payments, earnings and cash. Accepted a timed request then progressed through arrival, sample evidence, pickup code, collection, transit, arrival, COD confirmation, customer code and Delivered. ADB Wi-Fi and mobile data toggles verified the offline banner and recovery. A local mock cannot prove real socket recovery. See evidence/mobile/after for selected checkpoints across iterations.
- npm run check and npm run lint passed. npm test passed 15 tests including COD state separation and mobile text contrast. npm run doctor passed 20 checks and expo install --check reported current dependencies. npm run bundle exported iOS and Android Hermes bundles. npm run build passed in an isolated copy of the existing Vite workspaces with root tsconfig and dependencies. This command builds the existing web projects only.
- Supplemental Playwright run of tests/browser.spec.ts against the existing Expo preview at localhost port 8081, one worker, excluding admin, tracking and the mixed enlarged-browser case. Eight tests passed including both registrations, long seller data, OTP, role selection, password visibility, booking edits, saved pickup reuse, filters and rider acceptance and decline. Native evidence is separate. No web app changes were needed.

### Still required before release

No working iOS simulator or physical devices were available. Verify iPhone, iPad, budget Android devices, real launch icons and splash, hardware keyboard traversal, TalkBack and VoiceOver, large balances, slow services, live rotation and all reduced-motion behavior. Expo Go displays its own startup UI. The captured schematic uses mock GPS. Use configured native development builds for provider maps, marker rendering, real location denials, push delivery and notification routing. Test secure uploads, token restoration, remote OTP, assignment races, payment, deposits, settlement and deletion against an approved staging service. Do not submit real documents in demo. Signed binaries, background delivery and store review remain outside this evidence.

app.config.js keeps pk.s2c.preview for both platforms, the foreground location explanation and optional platform map configuration. eas.json retains internal development client and preview profiles plus production auto-increment. Confirm final identifiers, EAS project ownership, signing, restricted platform keys, push credentials, production endpoints, account deletion and retention behavior, approved terms and privacy text, permission disclosures, store privacy forms and listing assets before submission. No cloud build or publication was initiated.

### Mobile workflow refinement · 13 December 2026

Reviewed the native Android 14 Expo Go app on the S2CReview AVD with 320 dp dark at 130% font scale, 393 dp dark, 430 dp light and 1200 × 820 dp landscape in both themes. Used fictional seller and rider accounts for quick filters, active job paging, booking with the software keyboard, step editing, payment breakdown, earnings, cash, timed request and acceptance. The first launch after changing to landscape returned to the launcher. Reopening the Expo link worked. Treat live resizing as unverified. No iOS simulator was available. No additional web UI was built. Provider maps and production integrations still require device and staging checks.

The mobile preview suite includes two new scenarios in tests/browser.spec.ts covering trip paging, search with quick filters, finance expansion and step editing. Run the mobile cases with one worker and exclude admin, tracking and the mixed enlarged browser case when only Metro is available. Native captures remain separate in evidence/mobile/refinement. As before, the root build ran on isolated copies of the existing web workspaces to avoid changing their output folders.

### Final full app pass · 13 December 2026

On the final code state, `npm run check`, `npm run lint`, `npm run build` and `npm run bundle` passed. `npm run bundle` exported Android and iOS Hermes bundles. All 15 project tests passed with `node --import tsx --test tests/*.test.ts`; `npm test` itself could not start because its `tsx` IPC socket was denied by the environment. Playwright could not start the local web server (`listen EPERM` on port 5173). `npm run doctor` produced no result before being interrupted. ADB likewise could not open its local daemon socket, so no fresh emulator capture was possible. Previous Android workflow screenshots and the earlier 20-check Expo Doctor result remain valid for the earlier code state, not as verification of the last tracking contact-sheet edit.

## Integrated frontend worktree

The live API clients from upstream remain the source of truth for orders, batches, wallet balances and tracking. The three frontends share navy and teal appearance tokens. Mobile applies the compact layout and keyboard improvements to the upstream screens.

Run the integrated Playwright suite with a separate local PostgreSQL database. The API integration suite truncates its own test tables, so use separate database names for browser and API runs.

```sh
export TEST_DATABASE_URL=postgresql://USER@127.0.0.1:5432/s2c_test_integration_ui
DATABASE_URL="$TEST_DATABASE_URL" npm run migrate:deploy -w api
npm run test:browser
```

The browser harness starts a loopback-only API with test-mode providers and seeds the fixture administrator. It requires its own API and frontend ports so stale development servers cannot satisfy readiness checks. The suite covers authenticated seller and rider screens, compact filter controls, booking that persists through public-tracker reload, admin appearance, and invalid tracking links. Screenshot captures are in Playwright's ignored `test-results` directory.

Native iOS review requires a Mac with full Xcode and an installed iOS Simulator runtime.

Verification on the integration branch passed all five browser scenarios, 15 unit tests, seven API integration tests and both Prisma migrations on PostgreSQL 16. TypeScript, lint, workspace builds, Android and iOS bundle exports and all 20 Expo Doctor checks passed. The browser order scenario checks the server response, COD amount in paisa and the public tracking result after reload.

An Android 14 Expo Go smoke test confirmed seller sign-in against the loopback API and the wrapped order filters at 320 dp. Production payment and messaging providers were outside the local fixture run.
