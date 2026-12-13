# Frontend architecture

- apps/mobile uses Expo Router for the root stack and Zustand for authenticated screen, tab, history and draft state. Auth, Booking, Operations and Profile compose the React Native primitives in ui.tsx. Native map and pin components resolve through platform file extensions. The browser preview uses an SVG route or textual fallback. The native module handles foreground-only location and notification responses.
- apps/admin uses React Router, Zustand, Tailwind and semantic HTML. The chart module loads separately. Records handles role-specific lists, filtering, confirmation and CSV. Dashboard aggregates the current snapshot.
- apps/tracking is a standalone React Router client. It polls only the public projection, aborts reads on unmount and skips hidden tabs.
- packages/design-tokens supplies palettes, metrics and web primitives. packages/shared exports contracts and a typed route client. The Axios adapter and the local service implement the same Call interface. The Socket.IO subscription invalidates reads on events and reconnect. Screens do not own prices or assignments.

A single snapshot simplifies parallel development. Before scaling, add per-list cursor endpoints, typed field DTOs, event revision checks, narrower store subscriptions and server-side report aggregation. The initial interface uses English, PKR, kilometres and Asia/Karachi. Extract strings to translation keys, apply I18nManager and document direction for Urdu, test bidirectional phone and money strings and avoid physical offsets for logical layout. No translated locale ships yet.
