# Development progress · 13 December 2026

This is a functioning local frontend with simulated workflows. Commercial release is still open. The initial directory was empty. Git was initialized on main without a remote. No backend implementation or publication.

## Implemented and checked locally

- [x] npm workspaces, Expo SDK 58, React/Vite, shared contracts and tokens, environment examples, lockfile, CI configuration and AGENTS.md.
- [x] Installed the project-local Apple Design Skill after checking the documented Codex command and CLI entry points. Reviewed HIG, cross-platform, token and web references.
- [x] Identity assets, light and dark appearances, development gallery, responsive web and React Native components.
- [x] Seller and rider registration, demo OTP and reset, sign-in, role-specific navigation and profile controls.
- [x] Seller booking, simulated quote and payment, dispatch search and assignment, delivery tracking, history and receipts.
- [x] Rider availability, offers, countdown, successful and conflicting acceptance, pickup evidence samples, COD verification, failed deliveries, returns, earnings and deposits.
- [x] Local admin operations, configurable prices and assignment, record review, finance actions, reports and CSV.
- [x] Public sample tracking with timeline, mock route, errors and reporting.
- [x] Scoped Axios client, event invalidation, foreground location, push token and response hooks, proposed backend documentation.
- [x] Local lint, TypeScript, 13 service and contrast tests, 14 browser tests, both Vite builds, Expo dependency check, 20 Expo Doctor checks and Android/iOS JS bundle export. See TESTING.md and DESIGN_AUDIT.md. CI has not run on GitHub.

## Remaining work in priority order

- [ ] Agree on production DTOs, scoped pagination, idempotency, token refresh, session recovery, push payloads and atomic assignment with the backend developer. Live API, Socket.IO, real payment and cross-client synchronization have not been tested.
- [ ] Complete secure document and evidence uploads. Samples only are enabled. Implement real verification decisions, bank tokenization, provider payment selection, refunds and settlement exception policy after agreement. The current UI uses a primary pickup, named locations, one masked payout record and a per-delivery fee.
- [ ] Configure restricted map keys, road routes and server ETA. Web routes are illustrative. The live console still needs actual rider and delivery coordinates, dispatch telemetry and map filtering. Validate device alerts, permission denial, push deduplication, GPS lifecycle, background requirements and cold starts on physical devices.
- [ ] Expand role permissions, detailed document review, investigation evidence, audit diffs, reporting periods and financial exports against real schemas. Define emergency escalation and approved privacy, terms and account-deletion processes. No legal sign-off.
- [ ] Broaden component gallery, localization, recovery from interrupted forms and per-screen accessibility audits. Exercise deep links, high-volume lists, keyboard and screen reader use, device performance, tablets, foldables and both platforms. Resolve upstream advisories before release. No native UI tests, actual store builds or store approvals.

## UI refresh

- [x] Updated welcome and role selection, seller overview and filtered delivery navigation, booking review and editing, rider decisions, grouped profile preferences, admin login and operations, and public tracking.
- [x] Checked mobile and desktop browser screenshots, including dark mode. See docs/evidence/refresh and DESIGN_AUDIT.md.

## Native redesign
- [x] Inspected existing mobile flows and preserved initial renders. Project-local skills installed and reviewed.

### Mobile implementation and verification · 13 December 2026

- [x] Completed original brand exploration, SVG and PNG masters, splash configuration, welcome illustration and semantic mobile controls.
- [x] Updated authentication, seller booking, tracking, rider requests, verified workflow actions, payment and COD presentations, profiles and connectivity feedback.
- [x] Ran Android emulator QA, corrected compact controls and marker overlap, reviewed both tablet themes and saved evidence. See UI_UX_AUDIT.md and TESTING.md for checks and limitations.
- [ ] Verify iOS, signed native launch, real-device accessibility, live map and notification services, resizing and production integration. Resolve release identifiers and legal approvals before publishing.

### Workflow refinement · 13 December 2026

- [x] Added active trip paging, persistent headers and booking actions, direct step editing, quick filters, compact financial summaries and receipt navigation. No service contract or backend changes.
- [x] Verified TypeScript, lint, 15 project tests, 10 mobile preview tests, 20 Expo Doctor checks, root workspace build and both native bundle exports. Reviewed Android screenshots in evidence/mobile/refinement.
- [ ] Repeat on physical devices and iOS, including screen readers, live resizing and production provider maps. See TESTING.md.

### Full app experience pass · 13 December 2026

- [x] Continued the end-to-end seller and rider refinement across first run, trip planning, booking, active delivery, earnings, support and profile. The seller entry now starts from an illustrated city map and pickup/dropoff choices, location selection uses a bottom sheet, service options are explicit cards, and pickup verification stays in a compact collapsible section. Rider tracking uses a clear stop sequence, route actions and a contact sheet for assigned jobs. No production service, backend or admin/tracking web code was changed.
- [x] Fixed a raw whitespace text node in the tracking contact sheet. TypeScript, lint, both Vite builds, Android/iOS Expo bundle export and all 15 project tests passed in the final code state. Tests were invoked with `node --import tsx --test` because the sandbox denied the IPC socket used by the `npm test` wrapper.
- [ ] Re-capture the changed tracking screen on Android and review a native iOS render. ADB could not start its local daemon socket in this execution environment; the attempted Expo Doctor check also stalled before producing a result. Earlier Android screenshots and the previous 20-check Expo Doctor run are recorded above and in UI_UX_AUDIT.md, but do not verify this final tracking-sheet correction.

### Mobile navigation and delivery review · 13 December 2026

Sellers can reuse both stops from a completed delivery. The shortcut starts a fresh booking with the seller’s default contact and copies only addresses and pins. Riders see the current stop above the route. Both roles can search by pickup, sort deliveries, filter unread notices and dismiss long sheets from the fixed header. The sort choice lasts for the session. The latest event leads the timeline.

See [Android journeys](evidence/mobile/polish/journeys.jpg), [phone sizes](evidence/mobile/polish/phones.jpg) and [tablet layouts](evidence/mobile/polish/tablets.jpg). The phone board predates the final reduction in spacing for single active trips. The tablet board shows the corrected two-column layout after resizing.

TypeScript, lint, 15 project tests, both workspace web builds, 20 Expo Doctor checks, 10 mobile preview cases and both Hermes exports passed. On the Android 14 Expo Go emulator, reviewed fictional data at 320, 393, 430, 800 and 1200 dp in both themes. Replayed sorting and route reuse through the blank recipient form, rider acceptance, contact access and tracking details. The contact sheet opened cleanly. A welcome screen flex style conflict during browser resizing was corrected and the preview run repeated. The browser run excludes admin, public tracking and the mixed enlarged-text case.

Next review native iOS when simctl is available, physical screen readers, enlarged text, connectivity loss during booking and live service integration. This pass used demo data. Maps in these captures are schematic.

### Booking and cash collection · 13 December 2026

The bookmark in New Delivery saves one seller draft in memory. Closing the process or signing out clears it. Resume restores entered fields and returns at most to service selection so that payment always requires a new quote. Back still navigates between steps. Save explicitly to retain changes. Replacing or discarding an existing draft requires confirmation.

The checkout separates delivery fees from customer cash, shows units beside amounts and keeps errors above Continue. Optional notes expand on demand. Short screens omit the illustrative service map. Rider offers and handover use a shared cash reminder, and the offer timer stops at expiry.

[Booking captures](evidence/mobile/polish/booking.jpg) and [service layouts](evidence/mobile/polish/service.jpg) show Android Expo Go with fictional records. Checked missing input, saving and resuming the customer and service steps, requesting a fresh price, replacing a draft and discarding it. Reviewed the service screen across phone, tablet and landscape sizes in both themes. TypeScript, lint, 15 project tests, both workspace builds, 20 Expo Doctor checks and Android and iOS exports passed. Ten mobile browser cases passed during the pass. The final short-screen changes were checked on Android, with TypeScript, lint and exports repeated.

Native iOS remains unavailable. Repeat the rider cash reminder at handover on a device, test large accessibility sizes with the keyboard open and exercise expiry against staging. The browser cases cover offer decisions and seller booking, while native evidence in this section covers the seller flow.

## Seller Home review · 14 December 2026

[Android comparisons and original captures](evidence/mobile/seller-home/README.md) cover Seller Home with fictional data. White cards sit on #F0F3F6. The dark page and surface remain #0D1722 and #152331. Page-level press feedback uses the stronger separator colour. The four seller tabs share navigation. The Deliveries header opens the existing booking flow without covering list rows. The demo map is 112 units high when collapsed. No live map was introduced.

TypeScript, lint, 15 project tests, workspace builds, 20 Expo Doctor checks, both platform exports and 10 mobile browser tests passed. In the Android production JS export the mock getter resolves to false. The Expo Go gear in development captures is separate from the app's demo control.

Native checks used an Android 14 emulator. At maximum text size or in short landscape windows, scroll to reach lower actions. Native iOS and signed release UI remain unverified. Repeat on iOS when available. Await Seller Home approval before Rider Home work.

## Rider Home review · 14 December 2026

[Android comparison gallery](evidence/mobile/rider-home/README.md) covers Rider Home on Android 14 in Expo Go. Both roles reuse the home header, typography, map controls and navigation component. Riders retain the five existing destinations. Availability comes first on short screens and at large font scales. The selected tab gets extra width at high font scales. Recent activity keeps its three-record limit and the existing fields. Earnings, outstanding COD and capacity still use the same calculations.

On Android, checked the rider availability switch, incoming offer, acceptance and confirmed assignment in the built-in demo. Used a separate local preview with fictional job lists for the empty and two-active views. No production assignment or backend change. Browser inspection covered 320, 800 and 1440 widths in both themes. TypeScript, lint, 15 project tests, builds, 20 Expo Doctor checks, 10 mobile browser tests and both mobile exports passed.

Native iOS remains unverified because simctl is unavailable. A signed release was not tested. Repeat on iOS and wait for approval before starting another screen.

## Seller booking review · 14 December 2026

[Booking screenshots and comparisons](evidence/mobile/booking/README.md) cover pickup, customer, parcel, delivery service and review. The progress bar keeps 48-unit tap areas for returning to completed steps. Saved pickup and category use a labelled field that opens the existing selection sheet. The shared typography and surface styles live in design.tsx. BookingStyle scopes field styling to the booking screen. The fee and customer cash appear separately.

Android 14 Expo Go captures use a 430 × 930 emulator with fictional data. Additional 360 × 640 captures show pickup and customer at 200% text size. Browser checks cover light and dark phone, tablet and desktop layouts, landscape, validation, the pickup menu and draft dialog. The browser suite exercised saved address and pin reuse, editing completed steps and demo confirmation. TypeScript, lint, builds, 15 project tests, 10 browser tests and 20 Expo Doctor checks passed. The native iOS simulator and signed release UI remain unverified. Await approval before further redesign.

## Seller Deliveries and delivery details · 14 December 2026

[Delivery comparison gallery](evidence/mobile/deliveries/README.md) shows the Android 14 emulator and separate Expo Web captures with fictional records. Seller filters wrap at large text sizes and sit beside results in short landscape windows. Tablet lists use a two-column grid. Delivery details group route, rider, receipt and timeline information. The existing service calls, eligibility, contact restrictions, search, ordering and pagination remain in place.

Many workspace dependency files were offloaded. Checks ran in an isolated local copy with matching app sources and the locked npm dependencies. TypeScript, lint, 15 tests, workspace builds, 20 Expo Doctor checks, Android and iOS exports and 10 mobile browser cases passed. Also checked the mock call guard, sorting, status selection, filter retention, more results, tracking details and route reuse. At 200% scale the emulator first truncated the search hint. A shorter hint now fits.

Native iOS is unverified because simctl is unavailable. Live GPS, calling and signed release behavior were not tested. Wait for approval before redesigning another screen.

## Seller Payments · 14 December 2026

[Payments comparison gallery](evidence/mobile/payments/README.md) contains nine Android 14 emulator pairs and fourteen Expo Web pairs with fictional data. The seller summary groups pending and settled COD. The expanded breakdown highlights failed settlements when amounts are visible. Transactions keep fee payment and COD status separate. Wider screens show summary and transactions side by side. Financial calculations, service calls and bank workflows are unchanged.

Reviewed phone and tablet layouts, landscape, dark mode and 200% Android text. Browser checks covered masking, failed settlement filtering, receipts, bank navigation and pagination. Because local dependencies were offloaded, validation used a separate workspace with matching mobile sources and locked dependencies. TypeScript, lint, 15 project tests, 10 mobile browser tests, workspace builds, Android and iOS exports and 20 Expo Doctor checks passed.

Native iOS was unavailable because simctl is missing. Signed releases, live transfers and bank changes were not tested. Await seller review before continuing.

## Seller Profile · 14 December 2026

[Profile gallery](evidence/mobile/profile/README.md) includes eight Android 14 Expo Go comparisons and eleven browser comparisons with fictional accounts. The compact seller identity summary keeps account status and pickup address visible. Settings use grouped rows and a two-column layout on wide screens. The existing navigation, permissions, service calls and deletion confirmation are preserved.

An Android rendering warning from whitespace in JSX was fixed before recapturing the screen. Reviewed 360 × 640 at 200% text, landscape, tablet, dark mode and bottom spacing. Browser checks exercised all seven links, appearance selection, the mock notification switch, logout, the deletion prompt without confirming and rider profile separation. TypeScript, lint, 15 project tests, 10 mobile browser tests, workspace builds, Android and iOS exports and 20 Expo Doctor checks passed in an isolated workspace with matching mobile sources and locked dependencies because local dependencies were offloaded.

Native iOS remains unverified because simctl is unavailable. Signed builds and live notification delivery were not tested. Await approval before changing another screen.

## Seller account forms · 14 December 2026

[Account form gallery](evidence/mobile/account/README.md) contains 21 Android 14 Expo Go and 34 Expo Web comparisons. Edit profile groups contact fields and primary pickup. Saved pickups explains how labels determine updates. Bank details shows the existing masked account and identifies the account number field. The first two forms use two columns where space permits. The bank form stays narrow. Existing service requests, validation, confirmations, data and rider fields are unchanged.

On the 360 × 640 emulator at 200% text, the original address lost its first characters. The new field wraps the full sample address, visible in the [scrolled capture](evidence/mobile/account/after/LargeAddress.png). Checked compact and large phones, dark mode, tablet portrait and landscape, and phone landscape. Browser checks used fictional data to exercise keyboard order, profile save, pickup save, edit prefill, confirmed removal, bank validation and account masking. Also verified rider vehicle and bank fields. TypeScript, lint, 15 project tests, 10 browser cases, builds, both mobile exports and 20 Expo Doctor checks passed in a separate workspace with matching mobile sources and locked dependencies after local dependencies were offloaded.

Native iOS was unavailable because simctl is missing. Android used the map fallback without a configured key. Live map selection, signed releases and real financial operations were not tested. Await approval before continuing beyond these three forms.

## Mobile usability and accessibility review

Sign-in submits from the password keyboard action, supports password-manager hints, and stacks the role controls at large text sizes. Shared forms keep their scroll position when an error clears. Filled fields have visible boundaries, and selection sheets open with keyboard focus on Close in Expo Web. The app shows distinct feedback for device connectivity loss, interrupted updates and loading.

The Android review exposed a stray text node on the rider's assigned-delivery screen. Removing it eliminates a React Native rendering warning on arrival at the screen.

See [verification and remaining device coverage](TESTING.md#mobile-usability-and-accessibility-review).

### Expo SDK 58 patch update

Updated Expo to 58.1.4, Expo Notifications to 58.1.12, Expo Router to 58.1.1, and React Native Worklets to 0.13.3. Expo Doctor passes all 20 checks after a clean workspace install. The [patch verification](TESTING.md#expo-sdk-58-patch-verification) includes WebKit coverage and the current iPhone and iPad simulator blocker.

### App-wide usability and compact layouts

Seller and rider navigation keeps every destination labelled at large text sizes, with a two-row layout when the controls need room. Shared controls now have clearer focus, picked states and boundaries. Feedback for errors, successful actions and interrupted updates uses a consistent treatment.

The compact seller Deliveries header puts New delivery on its own row to keep the title intact. Rider quick filters wrap onto additional rows. The booking toolbar uses a shorter title when its actions need more room. See the [app-wide layout checks](TESTING.md#app-wide-layout-and-compact-regressions).
