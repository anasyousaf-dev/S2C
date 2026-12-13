# S2C design system

## Android and iOS · December 2026

The [brand guide](BRAND_GUIDELINES.md) and [manifest](ASSET_MANIFEST.md) govern mobile. apps/mobile/src/theme.ts extends the shared navy and teal semantic roles. The values here supersede earlier mobile guidance. Keep the existing web projects independent.

|Role|Light|Dark|
|---|---|---|
|Canvas / surface|#F4F7F6 / #FFFFFF|#07141D / #112630|
|Primary / secondary text|#0B2133 / #506369|#F3FAF8 / #B3C8CA|
|Action / selected background|#006B59 / #DDF6EC|#62EAC2 / #113E38|
|Field edge / focus|#76898A / #007A67|#789899 / #62EAC2|

Use navy #0B2133 for balances and availability, with white labels and mint figures. Keep status words visible. Retain the shared warning, success, error and information roles. Show PKR with tabular digits. Store and aggregate server values in minor units. Show distance in km and format timestamps with the shared Pakistan helpers. Use logical spacing for future RTL support. English is the current language. Complete message extraction and mirrored navigation require a separate localization pass.

Use system type at 16–17 for body and input, 15 supporting, 18–21 section, 28 title and 30–34 key amount. Let labels grow vertically. Prefer 4, 8, 12, 16, 20, 24, 32, 40, 48 and 64 for spacing. Controls have a 16 radius, surfaces 20. Primary actions have a 56 minimum height. Allow 48 for back, selection and link targets. Use 16–20 gutters, a 640 reading column and paired dashboard columns on wide devices. Use the new handoff scene only on welcome. Keep the logo, role choice and sign-in alternative separate from the artwork.

Use ui.tsx for labeled fields, password reveal, actions, selection sheets, badges, timeline and skeletons. Use the Expo safe-area root for fixed actions. OfferActions replaces tabs during a timed request. RiderStep keeps the next movement action reachable. Verification actions remain with evidence and code fields. Prefer simple native feedback and respect reduced motion. Use Gallery through Demo tools for component states.

## Earlier shared and web guidance

## Tokens and composition

Source values are in packages/design-tokens/index.ts. Background, surface, secondary, text, muted, border, accent, onAccent, tint, focus, pressed and status roles change together. The navy brand area retains white and mint type. Primary teal is deepened to #00766B for light controls. Status text remains explicit next to its color. Light and dark palettes are independent. Use Profile on mobile or the sun and moon control on web. Web follows system appearance at initialization.

Use system type on native, Inter where installed on web and system fallbacks. Prefer scalable sizes. Typical native sizes are 34 display, 28 title, 20 section, 18 card, 16 body and button, 15 secondary, 14 label, 13 caption and 30 financial. Use tabular figures. Space on the 4, 8, 12, 16, 20, 24, 32, 40, 48 and 64 scale. Use the 14 unit panel corner, light borders, flat surfaces and one prominent action per decision. Reserve charts for comparing operations over time.

## Components

Mobile primitives live in apps/mobile/src/ui.tsx. Use B for button states, Input and Form for visible labels, Select with Sheet for choices, Toggle for booleans, Panel for grouped information and Card and Timeline for operational records. Confirm wraps destructive actions. Open Demo tools then Gallery to inspect a subset. Native touch areas target 48 units. Safe areas frame the scrollable content and tab bar. Android uses hardware back and native controls. iOS uses keyboard avoidance. Wider layouts increase the number of columns and cap reading width.

Web uses packages/design-tokens/web.tsx and web.css with native forms, dialogs, focus rings, chart summaries, navigable tables and responsive rows. Motion is optional. Avoid animated chart transitions and only add hover transitions where reduced motion is off. Continue to test keyboard, screen reader, large text and touch behavior.

For new work, read the installed apple-design skill and relevant sections of [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/), [Material Design](https://m3.material.io/) and [WCAG](https://www.w3.org/WAI/standards-guidelines/wcag/). Test the rendered result. Platform approval is a separate process.

## Interface refresh

The previous mobile welcome and existing admin login used a rider illustration. It is an original generated illustration, not a map or a representation of an actual rider. The wide layout places the art beside the content. Mobile splits the two into a vertical reading order.

Use the navy surface for the primary operational summary, such as booking on seller Home or COD on tracking. Keep balances and status counts separate. A tappable number must open the matching list. Preserve query and filter state across detail navigation. Keep the demo indicator available in the header and explain simulated services in the tools panel. Pair route colors with text. Pair payment totals with the appropriate party and action.

## Mobile workflow refinement

Keep the safe-area header available while content scrolls. Reselecting the current tab scrolls to the top and preserves search and filter state. Use ActiveTrips for assigned work on both dashboards. Its segments indicate the current milestone, never elapsed time, route distance or an ETA. Display the server status alongside the segments. Preserve the selected delivery by ID as snapshots change. Only the application service can change stages.

BookingAction belongs below the scrolling fields inside the keyboard-aware shell. Prior steps can be revisited. Future steps stay disabled until form validation and pricing succeed. Place the fee, expiry and customer collection above checkout details. The footer repeats the fee before confirmation. Keep account totals separate from transaction rows. Show the breakdown on demand and allow the entire receipt row to open the delivery.
