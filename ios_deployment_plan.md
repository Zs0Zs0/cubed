# CUBED v2.0 — iOS Deployment Plan

This plan outlines how to package, test, sign, and distribute **CUBED v2.0** on iOS using **Capacitor** (wrapping the static Vite bundle inside a native `WKWebView` with WebGL2).

---

## Current iOS Readiness in the Codebase

- **Static bundle:** [`vite.config.ts`](./vite.config.ts) builds to `dist/` with `base: './'`.
- **Viewport & Safe Areas:** [`index.html`](./index.html) configures `viewport-fit=cover` and disables page-level zoom, while [`src/styles.css`](./src/styles.css) applies `env(safe-area-inset-*)` padding to `.hud-shell` and `.editor-shell`.
- **Touch Controls & Scaling:** [`src/render/CubeRenderer.ts`](./src/render/CubeRenderer.ts) sets `touchAction = 'none'`, supports 1-finger orbit, tap picking, and 2-finger pinch zoom, and caps pixel ratio at `Math.min(window.devicePixelRatio, 2)`.
- **Audio & Worker Fallback:** [`src/audio/synth.ts`](./src/audio/synth.ts) resumes `AudioContext` on user tap, and [`src/ui/EditorController.ts`](./src/ui/EditorController.ts) falls back cleanly if [`src/ui/solverWorker.ts`](./src/ui/solverWorker.ts) cannot spawn.

---

## Phase 1 — Capacitor Integration & iOS Polish (Linux/WSL or macOS)

1. **Add Capacitor & Config:**
   - Install `@capacitor/core`, `@capacitor/cli`, and `@capacitor/ios`.
   - Create `capacitor.config.ts` with `appId` (e.g., `com.zs0zs0.cubed`), `appName: "CUBED"`, `webDir: "dist"`, and `ios: { contentInset: 'never' }` (since `src/styles.css` already handles `env(safe-area-inset-*)`).
   - Add convenience npm scripts in [`package.json`](./package.json) (e.g., `"ios:sync": "npm run build && npx cap sync ios"`).

2. **Share Links & Deep Linking ([`src/ui/EditorController.ts`](./src/ui/EditorController.ts), [`src/main.ts`](./src/main.ts)):**
   - Inside Capacitor `WKWebView`, `window.location.href` resolves to `capacitor://localhost/`, so the Editor's "Shareable URL" field would otherwise copy a non-clickable `capacitor://` URL.
   - Use a configured public web base URL (if hosting a web mirror) or share the `cubed2:...` code via `@capacitor/share` (native iOS Share Sheet).
   - Optionally register a custom URL scheme (`cubed://?level=cubed2:...`) via `@capacitor/app` (`appUrlOpen` listener in [`src/main.ts`](./src/main.ts)) so shared links open directly in the iOS app.

3. **iOS UX & Performance Checks:**
   - **Touch-only Erase:** Right-click erase is desktop-only; `Erase` + `Drag-Paint` in [`src/ui/EditorController.ts`](./src/ui/EditorController.ts) cover touch editing (optionally add long-press erase).
   - **Optional Native Polish:** Add `@capacitor/haptics` cues on slice rotations, detonations, crate pushes, and level clears, plus `@capacitor/status-bar` dark styling.
   - **10×10 Thermals & FPS:** Keep `devicePixelRatio` capped at `2` and profile Chapters 4–5 (including Levels 52–56) on real iPhone hardware.

---

## Phase 2 — Native Xcode Project & Assets (Requires macOS + Xcode)

> Compiling and signing an iOS binary requires Xcode on macOS (either a local Mac or a `macos-*` GitHub Actions runner).

1. **Generate the iOS Project:**
   ```bash
   npm run build
   npx cap add ios
   npx cap sync ios
   ```

2. **App Icon & Splash Screen:**
   - Provide a `1024×1024` app icon and splash artwork matching the `#090d16` dark space theme.
   - Generate the iOS Asset Catalog using `@capacitor/assets` or directly inside Xcode.

3. **`Info.plist` & Build Settings (`ios/App/App/Info.plist`):**
   - Set **Bundle Identifier**, **Display Name** (`CUBED`), **Version** (`2.0.0`), and **Build Number**.
   - Add `<key>ITSAppUsesNonExemptEncryption</key><false/>` (CUBED uses no custom encryption, avoiding manual export-compliance prompts on TestFlight uploads).
   - Verify supported orientations (Portrait and Landscape both work with the responsive HUD).

---

## Phase 3 — Device Testing, TestFlight & App Store Release

1. **Option A — Free Personal Device Sideload (No Apple Developer Program fee):**
   - Run `npx cap open ios` in Xcode on macOS.
   - Select your Personal Team under **Signing & Capabilities**, connect an iPhone via USB, and click **Run** (builds stay signed for 7 days).

2. **Option B — TestFlight & App Store ($99/year Apple Developer Program):**
   - Create an App Store Connect app record matching your Bundle ID.
   - **Manual Release:** In Xcode, run `Product → Archive` → `Distribute App → App Store Connect`.
   - **CI/CD Automation:** Add a GitHub Actions workflow on `macos-latest` that runs `npm ci && npm test && npm run build && npx cap sync ios`, signs with your App Store Connect API key + Distribution certificate/provisioning profile (stored in GitHub Encrypted Secrets), and uploads the `.ipa` to TestFlight.

3. **App Store Review Checklist:**
   - **App Privacy:** Declare *Data Not Collected* (campaign progress and custom levels remain local in `localStorage`).
   - **Privacy Policy URL:** Required by Apple even when no user data is collected.
   - **Screenshots:** Required iPhone 6.7"/6.5" screenshots (plus iPad if universal, or restrict `TARGETED_DEVICE_FAMILY` to iPhone initially).
   - **Age Rating:** `4+`.
