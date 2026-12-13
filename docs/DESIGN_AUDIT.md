# S2C visual audit · 13 December 2026

Reviewed rendered Chrome screenshots and React Native Web interactions on macOS. The mobile review targets a seller booking a parcel and a rider deciding quickly whether to accept a job. The console prioritizes operations and the portal prioritizes the customer's arrival estimate. Apple Design Skill references below are relative to .agents/skills/apple-design/references/hig. Applied its layout, typography and accessibility principles to browser surfaces and kept web-native forms and dialogs. Android review covered code paths for touch size, switches and back handling. Native rendering still needs device review.

| Surface | Observed and changed | Reference |
| --- | --- | --- |
| Welcome | The first 390 px preview showed an unsupported hardware-back error. Limited the handler to Android. Checked the S symbol and readable white headline on navy. Launcher masks remain untested. | app-icons.md › Design, designing-for-ios.md |
| Seller Home | At 320 px the first metric layout pushed most information below the fold. Switched to two columns at typical text size, kept a single column for enlarged text and restored narrow tab labels. The 320 px currency can wrap to two lines. | layout.md › Adaptability, typography.md › Ensuring legibility |
| Booking and offer | Tested the five-step form and inspected the 390 px rider offer. Earnings and countdown lead, both decisions fit before the rider overview, and no phone number or street address appears. Fixed an already-expired fixture and removed a duplicate initial refresh. | text-fields.md › Best practices, buttons.md › Content |
| Dark profile | The inactive switch track blended into the surface. Applied the muted token and checked the new rendering. Focus and selected tab remain visible. | dark-mode.md › Dark Mode colors, accessibility.md › Vision |
| Admin | Checked the 1440 px overview, wide dark view and 320 px layout. Header initially wrapped, then fit one line after reducing narrow spacing. Checked chart labels, metric spacing, review dialogs and responsive records. | layout.md › Visual hierarchy, color.md |
| Tracking | At 320 px the zoom control covered the destination. Moved both controls below the schematic. Removed a duplicated timeline event. Checked the result with 22 px root text at 390 px. | layout.md › Adaptability, accessibility.md › Vision |

The automated contrast test computes relative luminance for normal text, muted text, accent text, filled primary actions, hero accent and error text in both themes against a 4.5 threshold. It does not prove every state conforms. The narrow schematic labels are small. Textual route and status information remain important. Expo development overlays can cover a tab in previews. Check a clean native build without tooling overlays.

## Evidence and limitations

Run npm run test:browser to regenerate screenshots under test-results. Selected review images are in docs/evidence. Browser viewport sweeps test document overflow, not every child clipping case. No physical device, native font scaling, hardware keyboard, screen reader, native permission dialog, Android system bar, iOS safe area, foldable or real map comparison is claimed. Full per-screen platform review remains open.

Two additional 360 px registration reviews showed the long fictional seller name wrapping to four lines with the booking action still visible. The rider account showed Under review with the reason and no availability switch. These cases are captured in registeredSeller.png and registeredRider.png.

Reviewed seller delivery detail at 375 × 812 in Chrome. A DOM transform-origin diagnostic came from the SVG background grid. Replaced it with an SVG rotation transform, removed an unintended area fill and rechecked the screenshot and browser console. See evidence/delivery.png.

## Interface refresh · 13 December 2026

The images in evidence/refresh supersede the initial review for changed screens. Reviewed Chrome screenshots of mobile welcome at 320 and 390 px, role choice, pickup, seller Home, rider offers, dark profile, console login, compact and wide console layouts, dark dashboard and public tracking. Desktop and phone use different content arrangements. The checks follow the installed skill's layout.md › Adaptability, branding.md, lists-and-tables.md and charting-data.md.

- Replaced the sparse first-run icon strip with original Lahore artwork and distinct entry actions. Moved the demo controls into a compact labeled header control.
- Grouped delivery counts into a single filter strip. At narrow widths the strip wraps into two rows. Kept cash figures separate and added a second column for recent work on wide screens.
- Paired the rider earnings estimate with a distinct pickup and destination and kept both decisions above the rider summary. Verified on the 390 px browser preview.
- The dashboard's chart now offers 6, 14 and 24 hour views. The second series has a dashed stroke as well as a different color. Console sign-in theme changes no longer submit the login form.
- Prioritized delivery status, ETA and COD over the full tracking history. Enlarged map labels and kept controls off the route on narrow screens. The times use Pakistan time.
- The evidence is from browser rendering. Device accessibility, keyboard and native UI testing remain open.

## Native mobile follow-up · 13 December 2026

The [mobile review](UI_UX_AUDIT.md) supersedes the earlier mobile evidence. Inspect the [Android comparison](evidence/mobile/overview.jpg) and [logo sizes](brand/sizes.png). The compact review exposed a truncated password hint, hidden offer actions and a rider marker obscuring the pickup. All three were adjusted and rechecked. The Android dashboard switches to paired columns at tablet width. On small screens with enlarged text, inactive tabs retain accessible labels and show icons only. Verify discoverability with TalkBack. The keyboard stayed clear of the focused password field. A completed job previously stayed scrolled into the history. Added a scroll reset on delivery completion after recording the full workflow. A second complete handover after that final scroll change remains unverified.

## Workflow refinement · 13 December 2026

[Android overview](evidence/mobile/refinement/overview.jpg) and [individual captures](evidence/mobile/refinement/) supersede the corresponding controls in the earlier screenshots. Reviewed Apple Design layout guidance on visual hierarchy, adaptability and safe areas, React Native touch feedback from UI/UX Pro Max and Icon Design's light and dark visual review. Reused Lucide icons and the existing mark. The branding SVG audit passed.

- Home originally exposed one active trip. Compared Home and Next after tapping the pager. Each displayed a different job, next stop and status. Recent activity now excludes active entries.
- The previous booking action was below the form. Keyboard and Edited show the accessible action above the software keyboard and preserved fictional entries after selecting a completed step.
- The first list revision duplicated the full-width status selector. Changed the selector to a compact action alongside the count and verified Clear search preserves the selected filter. See One and NightList.
- Payments and Breakdown show the same balance with ledger details collapsed and expanded. The first Android expansion surfaced an invalid whitespace node. Removed it, reopened the panel and verified the clean render.
- The gray gear on captures belongs to Expo Go. The masked active job offer stays separate from the post-assignment details. The tablet captures use an Android landscape window at desktop width.

## Full app experience pass · 13 December 2026

The seller flow now opens on a route-planning canvas with distinct pickup and destination controls and recent places presented in a bottom sheet. The booking steps expose service choices as selectable cards and keep the pickup verification inputs collapsed until needed. This gives the primary task a clearer ride-hailing rhythm: set the route, choose the trip, review the quote and complete the booking. The map is an original schematic using fictional streets; it is not live mapping or navigation.

The rider tracking flow groups pickup and delivery into a connected stop sequence, keeps the current status and next safe action prominent, and opens assigned-contact actions in a sheet. The server remains the authority for assignment and transition state. During final code review, a plain whitespace child in the contact sheet caused a React Native text-render error; it was removed. TypeScript, lint, workspace builds, native JS exports and all project tests passed afterwards. ADB could not start its local socket for a fresh screenshot in this environment, so the fix has not been visually rechecked on the emulator. No iOS rendering is claimed.
