# Spec: M1 — Foundation

> **Estado (2026-05-23):** ✅ Implementado salvo **R10 completo** (T12 diferido; subset de iconos para mapa en M2).
> Tracker detallado: [`../../PROGRESS.md`](../../PROGRESS.md) · tasks: [`../../tasks.md`](../../tasks.md)

## Scope

Establish the complete technical foundation for the Lolo app:
install missing dependencies, configure native plugins, fix the Expo Router root,
set up the Lolo design system (tokens + fonts + ThemeProvider), create the brand
components, add UI primitives, and wire up the HTTP client layer.

No new screens. No business logic. The acceptance bar is: **the app boots, auth
flow works, and the design system renders correctly on device/simulator**.

---

## Requirements

### R1 — Expo Router root fix

**Problem:** `app.json` has `expo-router` without a `root` option, but all routes
live in `src/app/`. Expo Router defaults to `./app` at project root, which does
not exist. The app will not resolve routes correctly without this fix.

**Acceptance criteria:**
- `app.json` configures `expo-router` plugin with `"root": "./src/app"`.
- `expo start` boots without "No routes found" or 404 errors.
- Auth flow (login → home) navigates correctly after the fix.

---

### R2 — Missing dependencies installed

Install all packages required by milestones M2-M4 that are not yet in `package.json`,
so the dependency graph is resolved once and does not interrupt future milestones.

**Packages to add:**

| Package | Purpose |
|---------|---------|
| `axios` | HTTP client (MI-FORMA-DE-TRABAJAR §5) |
| `react-native-maps` | Map screen (M2) |
| `expo-camera` | Camera screen (M2) |
| `expo-location` | GPS + geocoding (M2) |
| `expo-image-picker` | Gallery access (M4) |
| `expo-image-manipulator` | Photo compression (M2) |
| `socket.io-client` | WebSocket (M3) |
| `react-native-mmkv` | Fast local storage cache (M2) |
| `react-hook-form` | Report form (M3) |
| `zod` | Schema validation (M3) |
| `@hookform/resolvers` | RHF + Zod bridge (M3) |
| `react-native-svg` | SVG icon system (M1) |
| `moti` | Micro-animations (M2) |
| `expo-notifications` | Push notifications (M4) |
| `@expo-google-fonts/nunito` | Brand typography |
| `react-native-normalize` | Responsive sizing (MI-FORMA-DE-TRABAJAR §8) |
| `@react-native-async-storage/async-storage` | Already used; verify it is in deps |

**Acceptance criteria:**
- All packages above are in `package.json` `dependencies`.
- `npm install` / `npx expo install` completes without peer conflict errors.
- TypeScript resolves all package types without errors (`npx tsc --noEmit`).

---

### R3 — `app.json` native plugin configuration

**Acceptance criteria:**
- `expo-camera` plugin added with Spanish `cameraPermission` copy.
- `expo-location` plugin added with Spanish `locationAlwaysAndWhenInUsePermission` copy.
- `expo-image-picker` plugin added with Spanish `photosPermission` copy.
- `expo-notifications` plugin added with notification icon and accent color `#E08A2E`.
- `android.permissions` includes `CAMERA`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`.
- `ios.infoPlist` includes `NSCameraUsageDescription`, `NSLocationWhenInUseUsageDescription`, `NSPhotoLibraryUsageDescription` — all in Spanish.
- `userInterfaceStyle` set to `"light"` (dark mode deferred to v2).
- Splash screen `backgroundColor` updated from `#208AEF` to `#FFF4E0` (Lolo cream).
- `scheme` confirmed as `"lolo"`.

---

### R4 — `eas.json` build configuration

**Acceptance criteria:**
- `eas.json` exists at project root with three build profiles: `development`, `preview`, `production`.
- `preview` profile: internal distribution, Android APK.
- `production` profile: `autoIncrement: true`.
- `submit` section present with empty `production` entry.

---

### R5 — Design tokens

**File:** `src/theme/tokens.ts`

**Acceptance criteria:**
- Exports a `tokens` const with the Lolo caramel palette (exact values from `Lolo-Expo-Frontend.md §4`):
  - `color`: bg, surface, surfaceAlt, surfaceDeep, text, textSoft, textOnDark, primary, primaryDeep, primarySoft, accent, danger, success, pastelPink, pastelMint, pastelSky, border, borderSoft.
  - `radius`: sm (14), md (18), lg (24), pill (999).
  - `spacing`: xs (4), sm (8), md (14), lg (20), xl (28).
  - `shadow.sm` and `shadow.md` with caramel shadow color.
  - `font`: head (`Nunito_900Black`), body (`Nunito_700Bold`), soft (`Nunito_600SemiBold`).
- Exports `Theme` type (`typeof tokens`).
- The existing `src/constants/theme.ts` is **not deleted** yet — it is still referenced by existing components. It will be migrated screen-by-screen in M2-M4.

---

### R6 — ThemeProvider + `useTheme` hook

**Files:** `src/theme/ThemeProvider.tsx`, `src/hooks/use-theme.ts` (replace existing)

**Acceptance criteria:**
- `ThemeProvider` provides `tokens` via React context.
- `useTheme()` hook returns the full `tokens` object, typed as `Theme`.
- `ThemeProvider` is mounted in `src/app/_layout.tsx` wrapping the full app tree (inside `ReduxProvider`, outside `Stack`).
- Existing `src/hooks/use-theme.ts` is replaced with the new context-based implementation. No other files break.

---

### R7 — Nunito fonts loaded at boot

**Acceptance criteria:**
- `src/app/_layout.tsx` loads `Nunito_600SemiBold`, `Nunito_700Bold`, `Nunito_900Black` via `useFonts` from `@expo-google-fonts/nunito`.
- Splash screen stays visible (`SplashScreen.preventAutoHideAsync` / `hideAsync`) until fonts resolve.
- Font load failure does not crash the app — falls back to system font silently.

---

### R8 — Brand components

**Files:** `src/brand/LoloMark.tsx`, `src/brand/LoloLogo.tsx`

#### R8.1 `LoloMark`
- SVG paw-print circle rendered with `react-native-svg`.
- Props: `size?: number` (default 40), `ring?: boolean` (default true), `dark?: boolean` (default false).
- Exact SVG paths from `Lolo-Expo-Frontend.md §5.1`.
- No external image assets — pure SVG primitives.

#### R8.2 `LoloLogo`
- Renders `LoloMark` + wordmark "lolo" in `Nunito_900Black`.
- Props: `size?: number` (default 56).
- Used in the login screen header (replaces placeholder title).

**Acceptance criteria:**
- Both components render on device/simulator without warnings.
- `LoloLogo` appears correctly in `src/app/(auth)/login.tsx` header.

---

### R9 — UI primitives

**Files:** `src/components/ui/Button.tsx`, `src/components/ui/Pill.tsx`, `src/components/ui/Avatar.tsx`

#### R9.1 `Button`
- Props: `label: string`, `onPress: () => void`, `variant: 'primary' | 'danger' | 'success' | 'ghost'`, `loading?: boolean`, `disabled?: boolean`, `size?: 'sm' | 'md' | 'lg'`.
- Uses `tokens` for colors, radius, spacing.
- `loading` shows `ActivityIndicator` instead of label, disables press.
- All sizes use `normalize()` for dimensions.

#### R9.2 `Pill`
- Small badge component: `label: string`, `color?: string`, `textColor?: string`.
- Defaults to `tokens.color.primarySoft` / `tokens.color.primary`.
- Used for tags, status badges (urgency, species).

#### R9.3 `Avatar`
- Circular image or initials fallback: `uri?: string`, `name?: string`, `size?: number`.
- Uses `expo-image` for network avatars.
- Initials fallback: first letter of `name`, centered on `tokens.color.surfaceAlt` circle.

**Acceptance criteria:**
- All three components render with no TypeScript errors.
- `Button` variants display correct colors from `tokens`.
- Storybook/visual test: not required in M1; manual review on simulator is sufficient.

---

### R10 — SVG Icon system ⏭️ PARCIAL (diferido T12)

**File:** `src/components/ui/Icon.tsx`

- Props: `name: IconName`, `size?: number` (default 20), `color?: string` (default `tokens.color.text`), `sw?: number` (strokeWidth, default 2).
- `IconName` is a union type of all supported icon names.
- M1 must implement at minimum: `paw`, `hand`, `location`, `camera`, `send`, `close`, `check`, `arrowLeft`, `bell`, `flag`, `chat`, `plus`, `eye`, `heart`.
- No external icon library — all paths are hand-coded SVG `<Path>` / `<Circle>` inside the component.
- Exact paths from `Lolo-Expo-Frontend.md §5.4`.

**Acceptance criteria:**
- All listed icons render without distortion at sizes 16, 20, 24.
- Unknown `name` renders nothing (no crash).
- TypeScript autocomplete works for `IconName`.

---

### R11 — HTTP client

**Files:** `src/services/httpClient.ts`, `src/services/constants.ts`, `src/services/api/index.ts`

#### R11.1 `constants.ts`
- Exports `BASE_URL_API: string` — reads from `process.env.EXPO_PUBLIC_API_URL` with a localhost fallback.
- Exports `REQUEST_TIMEOUT = 15000`.

#### R11.2 `httpClient.ts`
- Single Axios instance with `baseURL` and `timeout` from constants.
- **Request interceptor:** reads token via `getData(STORAGE_KEYS.userToken)` and injects `Authorization: Bearer <token>` header.
- **Response interceptor:** handles:
  - `401` → dispatches Redux `logout()` action + clears storage.
  - Network/timeout error → normalizes to a Spanish error message.
- Exported as `httpClient` (default export).

#### R11.3 `api/index.ts`
- Exports `api` aggregator object (initially empty: `export const api = {} as const`).
- Will be extended per domain in M2-M4.

**Acceptance criteria:**
- `httpClient` is importable throughout the app without circular deps.
- The `401` interceptor calls `store.dispatch(logout())` — requires importing `store` directly (not via hook, since this is outside React).
- `npx tsc --noEmit` passes.

---

### R12 — Folder structure scaffolded

Create empty-but-correct folder structure so M2-M4 workers can target precise paths without mkdir churn.

**Folders to create (with `.gitkeep` where empty):**

```
src/
  brand/                  # R8
  theme/                  # R5, R6
  services/
    api/                  # R11
  features/
    map/
    camera/
    report/
    case/
    ai/
  realtime/               # M3
  types/                  # shared types
```

**Acceptance criteria:**
- All folders above exist in the repo.
- No existing files are moved or deleted.

---

## Out of scope for M1

- Any screen beyond fixing the login screen header (R8.2).
- API call implementations in `services/api/` (beyond the empty aggregator).
- Redux slices beyond `authSlice` (locationSlice, liveSlice deferred to M2/M3).
- WebSocket, push notifications, maps, camera — all M2+.
- Migration of `src/constants/theme.ts` consumers.

---

## File change map

| File | Action | Note |
|------|--------|------|
| `app.json` | MODIFY | R1 (router root), R3 (plugins), splash color, userInterfaceStyle |
| `eas.json` | CREATE | R4 |
| `package.json` | MODIFY | R2 — add ~17 packages |
| `src/app/_layout.tsx` | MODIFY | R6 (ThemeProvider), R7 (fonts), splash hide |
| `src/theme/tokens.ts` | CREATE | R5 |
| `src/theme/ThemeProvider.tsx` | CREATE | R6 |
| `src/hooks/use-theme.ts` | REPLACE | R6 — context-based |
| `src/brand/LoloMark.tsx` | CREATE | R8.1 |
| `src/brand/LoloLogo.tsx` | CREATE | R8.2 |
| `src/app/(auth)/login.tsx` | MODIFY | R8.2 — add LoloLogo to header |
| `src/components/ui/Button.tsx` | CREATE | R9.1 |
| `src/components/ui/Pill.tsx` | CREATE | R9.2 |
| `src/components/ui/Avatar.tsx` | CREATE | R9.3 |
| `src/components/ui/Icon.tsx` | CREATE | R10 |
| `src/services/constants.ts` | CREATE | R11.1 |
| `src/services/httpClient.ts` | CREATE | R11.2 |
| `src/services/api/index.ts` | CREATE | R11.3 |
| `src/features/`, `src/realtime/`, `src/types/`, `src/brand/` | CREATE dirs | R12 |

---

## QA checklist for M1

- [x] `expo start` boots without route errors.
- [x] Login → home flow works end to end (home = mapa M2).
- [x] Nunito fonts render in `LoloLogo` wordmark.
- [x] `LoloMark` (paw SVG) renders at sizes 32, 40, 56 without distortion.
- [x] All `Button` variants render with correct colors.
- [ ] `Icon` renders `paw`, `hand`, `location`, `camera` at size 20. _(parcial: subset mapa)_
- [x] `npx tsc --noEmit` exits 0.
- [x] `expo lint` exits 0.
- [ ] No `console.error` in Metro output on cold start.
