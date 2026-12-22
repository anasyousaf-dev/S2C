# Mobile assets

Paths below are relative to apps/mobile/assets/branding. Every listed basename has an editable SVG master and a PNG export at the same dimensions. Horizontal lockups are transparent. White serves as both the reversed logo and the one-color white version. The full logo and symbol use separate compositions.

|Basename|Pixels|Placement|
|---|---|---|
|logo/primary|2048 × 2048|Stacked two-color signature|
|symbol/parcel|2048 × 2048|Transparent standalone mark|
|wordmark/light|2400 × 800|Ink and jade horizontal signature|
|wordmark/dark|2400 × 800|White and mint on dark surfaces|
|wordmark/white|2400 × 800|White and monochrome white|
|wordmark/black|2400 × 800|Monochrome black|
|runtime/light, runtime/dark|432 × 144 each|Cached header artwork, 120 × 40 logical units|
|app-icon/ios|1024 × 1024|Opaque square iOS light and Expo fallback|
|app-icon/dark|1024 × 1024|Opaque square iOS dark|
|app-icon/foreground|1024 × 1024|Transparent centered Android foreground|
|app-icon/background|1024 × 1024|Android solid ink reference, configured by color|
|app-icon/mono|1024 × 1024|Single-color Android adaptive layer|
|splash/parcel|1536 × 1536|Transparent white and mint over ink|

These paths were drawn for S2C after six ImageGen studies. They contain no raster tracing, external fonts or third-party logos. Keep masters local to the project. Final commercial rights and trademark checks remain with the owner. Runtime art is referenced explicitly by app.config.js and src/ui.tsx.

- ../illustrations/handoff.jpg is the optimized 1200 × 800 JPEG welcome scene. Original ImageGen artwork for this project, with fictional people. No stock photos or partner marks. Keep copy outside the art.
- src/StopMarker.tsx draws 36 × 40 native SVG pins. src/Overview.tsx and src/Summary.tsx draw original route graphics. The latter is a labeled demo schematic. General controls use lucide-react-native under the package's bundled license. Typography uses installed platform fonts.
- docs/brand/concepts.png is the generated comparison board. sizes.png and adaptive-mask.png are design review evidence. None is shipped in the app. Legacy loose assets in the parent folder remain unreferenced by the redesigned native screens.

## Seller typography

[Plus Jakarta Sans](https://github.com/google/fonts/tree/main/ofl/plusjakartasans) from Google Fonts is bundled under apps/mobile/assets/fonts/PlusJakartaSans with its SIL Open Font License (OFL.txt). The four upright static files were made locally with fontTools from the variable font at weights 400, 500, 600 and 700. Expo Font loads them locally.
