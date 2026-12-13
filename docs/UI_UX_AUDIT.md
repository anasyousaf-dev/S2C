# Mobile review · 13 December 2026

Compare the [previous Android welcome](evidence/mobile/before/compact-native.png) with the [new compact welcome](evidence/mobile/after/compactNight.png). At 320 dp and enlarged type the old image and copy pushed Get started below the fold. The redesigned screen keeps the primary action visible. Sign in and legal links remain scrollable. Other files under before are historical browser previews. The [new overview](evidence/mobile/overview.jpg) uses Android captures. The small floating gear belongs to Expo Go.

|Area|Finding and resolution|Evidence under evidence/mobile/after|
|---|---|---|
|Brand and sign-in|Separate icon and text were visually disconnected. Use one custom lockup, an illustrated handoff, role switch and short password hint.|welcome, roles, smallLogin, registration, error, keyboard|
|Seller|The greeting occupied the main card and active tracking required scanning the list. Shortened the greeting and placed the active job beside the booking path. Preserved filtered counts.|seller, list, empty, tabletHome, tabletNight|
|Booking|Service names gave little guidance. Added descriptions, checked states, inline format hints and an expiry recovery path. Kept COD separate from fee.|booking, customer, parcel, service, review|
|Matching|Search needs a location and current radius. Show the actual supplied radius and wait for confirmation. The earlier layout placed addresses before the route.|search, activeLarge, trackingSheet|
|Rider|Initial enlarged-text Android review put both decisions below the fold. Moved countdown and decisions to a fixed footer and removed tabs during review. The demo marker previously hid pickup. Separated markers in the schematic.|smallOffer, riderActive, travel, verifyButtons, destination, handover, delivered|
|Accounts|Separate operating balances and payouts from seller funds. Failed settlement was included in pending totals. Shared the aggregation and covered it with a test.|payments, earnings, cash, smallCash|
|Support and reliability|Improved field hints and modal dismissal, grouped identity, bank, help and privacy rows and added an inset offline message. Verified loss and recovery on the emulator.|profile, riderProfile, settings, offline, recovered|

## Review method

Applied Apple Design references on layout and safe areas, text fields, typography, accessibility, dark mode, sheets and app icons. Used the UI/UX Pro Max React Native results for visual hierarchy, legible status text and explicit action labels. Retained the established navy and teal instead of adopting a generated web palette. Applied Icon Design construction and review guidance to silhouette, optical weight, contrast and launcher reduction. The local SVG audit passed. Canva returned no brand kit. Figma and Product Design integrations were unavailable. No external design files were published.

See TESTING.md for the limits of this review. The artwork is original project material. Screen content is synthetic. Simulated locations and payment confirmations cannot validate production accuracy.

## Whole app workflow pass · 13 December 2026

The app-wide review covers seller and rider journeys rather than one home screen. The seller journey starts with a route preview and address selection sheet, continues through distinct service cards and a clear quote/review path, then surfaces active trips and finance summaries. The rider journey keeps offers focused on earnings, route and safe accept/decline actions, while assigned jobs use a connected stop list, next-action panel, and a contact sheet. Support and profile retain grouped account, privacy, saved-place and payout controls. Existing navy and teal roles, Lucide icons, accessible controls, fake addresses and the backend service boundary remain in use.

The route artwork is illustrative. The final tracking sheet whitespace defect was corrected in code. The available Android ADB daemon was blocked from opening its socket during this continuation, so this exact final fix has no new screenshot. Earlier Android evidence is retained above and in `evidence/mobile/refinement`; iOS needs a separate native review.
