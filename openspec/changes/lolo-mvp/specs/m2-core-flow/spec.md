# Spec: M2 — Core Flow

> **Estado (2026-05-23):** 🟡 Parcial — mapa base ✅, cámara ⬜, reporte ⬜, API ⬜.
> Tracker: [`../../PROGRESS.md`](../../PROGRESS.md) · tasks: [`../../tasks.md`](../../tasks.md)

## Scope

Complete the primary rescue flow: map → camera → report a sighting → case detail.

After M2 a user can:
1. Open the app and see real rescue cases on a map centered on Barranquilla.
2. Tap `+`, take a photo with embedded GPS, and fill in the sighting report form.
3. Submit the report and see it appear as a pin on the map.
4. Tap any pin, read the full case detail with timeline, and claim "Voy por él."

No WebSocket. No AI. No push notifications. Those are M3/M4.

---

## Architecture note — two parallel map implementations (BUG)

During M2 ad-hoc work, two parallel implementations were created and never merged:

| File | State | Description |
|------|-------|-------------|
| `src/app/(main)/home.tsx` | **Active** (Expo Router renders this) | Uses `MapBottomSheet` + `PinDrop`. Has TypeScript errors and lint warnings. |
| `src/features/map/MapScreen.tsx` | **Dead code** (never imported) | Uses `MapFab` + `MapHeader` + `MapSelectedCard` + `MapPinMarker`. Correct types. |

**Decision for M2:** consolidate into a single `home.tsx` that delegates to `MapScreen`.
`home.tsx` becomes a thin shell that renders `<MapScreen />`. All map logic lives in
`src/features/map/`. This mirrors the `features/` architecture from M1 design.

See R1 for the consolidation task.

---

## Requirements

### R1 — Consolidate map screen (BUG FIX — critical)

**Problem:** `home.tsx` contains ~200 lines of inline map logic with hardcoded mock data,
TypeScript errors (`lat`/`lng`/`timeline` fields don't exist on `RescueCase`),
and lint warnings (unused imports: `Image`, `BARRANQUILLA_DEFAULT`).
Meanwhile `MapScreen.tsx` exists with correct architecture but is dead code.

**Decision:**
- `home.tsx` becomes a thin Expo Router screen that renders `<MapScreen />`.
- All map logic stays in `src/features/map/MapScreen.tsx`.
- `PinDrop.tsx` and `MapBottomSheet.tsx` are kept as internal implementation details
  of the map feature but must be audited for route correctness (see R1.2 and R1.3).
- The inline `MOCK_CASES` in `home.tsx` is deleted; `MapScreen.tsx` uses `src/mocks/cases.ts`.

**R1.1 — `RescueCase` type fix:**

`src/types/case.ts` uses `latitude`/`longitude` (correct for `react-native-maps`).
`home.tsx` passes `lat`/`lng` to `PinDrop` which then maps to `latitude`/`longitude`.
`PinDrop` has its own `lat`/`lng` props that don't match the type.

Fix: `PinDrop` props must accept `latitude`/`longitude` matching `RescueCase`.
The `timeline` field must be added to `RescueCase` (needed for detail screen in R4).

**R1.2 — Route fix in `MapBottomSheet.tsx`:**

```ts
// WRONG — missing /(main) group prefix
router.push(`/case/${sel.id}`)

// CORRECT
router.push(`/(main)/case/${sel.id}`)
```

**R1.3 — Route fix in `home.tsx` FAB:**

```ts
// WRONG
router.push('/camera' as any)

// CORRECT
router.push('/(main)/camera')
```

**Acceptance criteria:**
- `home.tsx` renders `<MapScreen />` with no inline map logic.
- `npx tsc --noEmit` exits 0.
- Tapping any pin navigates to correct case detail screen.
- Tapping FAB navigates to camera screen.

---

### R2 — Type system: `RescueCase` canonical fields

**File:** `src/types/case.ts`

Add the fields that are used in `home.tsx` mock data and in `screen-detail.jsx`
but are missing from the current type:

```ts
export interface CaseTimelineEvent {
  t:      string;   // e.g. "hace 7 min"
  who:    string;
  action: string;
  icon:   'report' | 'eye' | 'run' | 'check' | 'home' | 'med';
}

// Add to RescueCase:
timeline: CaseTimelineEvent[];
```

Remove the duplicate `BARRANQUILLA_REGION` constant — it also lives in
`src/hooks/useLocation.ts` as `BARRANQUILLA_DEFAULT`. Keep one source of truth:
`BARRANQUILLA_REGION` stays in `case.ts` (it's used by `MapScreen.tsx`);
`BARRANQUILLA_DEFAULT` in `useLocation.ts` is internal to the hook.

**Acceptance criteria:**
- `RescueCase` has `timeline: CaseTimelineEvent[]`.
- All existing `MOCK_CASES` in `src/mocks/cases.ts` include `timeline` arrays.
- `npx tsc --noEmit` exits 0.

---

### R3 — Camera screen (`expo-camera`)

**File:** `src/app/(main)/camera.tsx` (replace stub)

Replace the current placeholder with a real camera screen.

**Flow (from `inspiration/src/screens-more.jsx` report screen UX):**
1. `expo-camera` viewfinder fills the screen.
2. Shutter button: large circle at bottom center.
3. Flip button (front/back): top-right corner.
4. Gallery button (pick from library): bottom-left.
5. On capture: preview the photo fullscreen with "Usar esta foto" / "Repetir" actions.
6. "Usar esta foto" navigates to the report screen, passing the photo URI as a
   route param: `router.push('/(main)/report?photoUri=...')`.

**GPS embedding:**
- `useLocation` hook runs in background during camera session.
- On photo capture, snapshot `coords` and pass them alongside `photoUri`.

**Permissions:**
- On mount, request camera permission via `useCameraPermissions()` (Expo Camera v14 API).
- If denied, show a centered message with a "Abrir configuración" button
  (`Linking.openSettings()`).

**Acceptance criteria:**
- Camera viewfinder renders on iOS and Android.
- Captured photo can be previewed and confirmed.
- Navigating to report screen passes `photoUri` and `latitude`/`longitude` as
  route params.
- Permission denial shows a graceful fallback (no crash).

---

### R4 — Report screen (RHF + Zod)

**File:** `src/app/(main)/report.tsx` (new)

Register the route in `src/app/(main)/_layout.tsx`.

**Form fields (from `inspiration/src/screens-more.jsx` RPScreenReport):**

| Field | Type | Validation |
|-------|------|------------|
| `photoUri` | string | required, injected from camera param |
| `urgency` | `'critico' \| 'urgente' \| 'observacion'` | required, default `'urgente'` |
| `species` | `'perro' \| 'gato' \| 'otro'` | required, default `'perro'` |
| `description` | string | optional, max 300 chars |
| `location` | string | injected from GPS, editable |
| `latitude` | number | injected from GPS |
| `longitude` | number | injected from GPS |

**UI layout:**
1. Header: close button (back) + "Reportar avistamiento" title + "Paso 2 de 3" subtitle.
2. Photo preview (full-width, 260px tall) with a re-shoot button overlay.
3. Urgency selector: three tappable cards (🔴 Crítico / 🟡 Urgente / 🟢 Observar).
4. Species selector: three buttons (Perro / Gato / Otro).
5. Location row: detected address from GPS + edit icon.
6. Description field: multiline `TextInput` + quick-tag chips
   (Herido / Asustado / Flaco / Con collar / Parece perdido).
7. Tip card: amber background with bolt icon.
8. Sticky bottom bar: "Publicar reporte" primary button.

**Submit flow (mock for M2, real API in M2-API sub-task):**
- On submit: show loading state on button.
- Call `api.sightings.create(payload)` when available, else call mock function.
- On success: `router.replace('/(main)/home')`.
- On error: show error message below the button (do not crash).

**Validation (Zod schema):**
```ts
const reportSchema = z.object({
  urgency:     z.enum(['critico', 'urgente', 'observacion']),
  species:     z.enum(['perro', 'gato', 'otro']),
  description: z.string().max(300).optional(),
  latitude:    z.number(),
  longitude:   z.number(),
  location:    z.string().min(1),
  photoUri:    z.string().url().or(z.string().startsWith('file://')),
});
```

**Acceptance criteria:**
- Form renders with pre-filled photo, GPS location, and default urgency/species.
- Urgency selector highlights selected option with correct urgency color.
- Submit button shows loading spinner on submit.
- `zod` validation catches missing required fields before API call.
- On success, navigates back to home.

---

### R5 — Case detail screen (complete)

**File:** `src/app/(main)/case/[id].tsx` (replace stub)

Replace the current minimal stub with the full detail screen from
`inspiration/src/screen-detail.jsx`.

**Sections (in scroll order):**

1. **Hero image** (280px tall, gradient overlay bottom 40%).
2. **Top nav overlay:** back button (left), share + heart buttons (right).
3. **EN VIVO badge:** centered absolute, `tokens.color.danger` background, blinking dot.
4. **Main card** (surface, rounded, shadow):
   - Name (H1) + urgency badge + status chip.
   - Location + distance + ago (meta row).
   - Description paragraph.
   - Reporter row: avatar + name + "Seguir" ghost button.
5. **Coming card** (accent bg, if `comingCount > 0`):
   - Stacked avatars + first rescuer name + ETA.
   - Individual rows: avatar, name, mode, chat icon button (disabled in M2).
6. **Timeline card:**
   - Icon nodes on vertical line.
   - Last node highlighted with accent.
   - Icons map to `CaseTimelineEvent.icon`.
7. **Location mini-map card:** static map placeholder → "Abrir en mapa →" link
   that deep-links to Google Maps with `latitude`/`longitude`.
8. **Donation card:** shown when `status === 'rescatado' || 'en_rescate'`.
   - Progress bar: hardcoded mock data for M2 (real API M3).
9. **Sticky bottom bar:**
   - "Voy por él" accent button (hidden when status is `rescatado`, `hogar_temporal`, `adoptado`).
   - Chat icon button (disabled in M2, enabled M3).

**"Voy por él" behavior (M2 mock):**
- Toggle: tapping changes label to "¡Vas en camino!" + green color.
- No API call in M2; optimistic UI only.

**Acceptance criteria:**
- All 9 sections render from `getCaseById(id)` mock data.
- Hero gradient + live badge display correctly.
- Timeline renders all events with correct icons.
- "Abrir en mapa →" opens native maps app with pin coordinates.
- "Voy por él" toggles state locally.
- Unknown `id` shows a "Caso no encontrado" fallback with back button.

---

### R6 — Icon system: extend for M2 screens

**File:** `src/components/ui/Icon.tsx`

The current subset (11 icons) is insufficient for M2 screens. Add the following
icons needed by camera, report, and detail screens:

| Icon name | Used in |
|-----------|---------|
| `camera` | Camera screen header |
| `flip` | Camera flip button |
| `gallery` | Camera gallery button |
| `close` | Report screen header |
| `arrowLeft` | Detail screen back button |
| `heart` | Detail screen top nav |
| `send` | Report submit button |
| `check` | Report photo confirmed |
| `checkCircle` | Timeline + "Vas en camino" |
| `chat` | Detail bottom bar |
| `bolt` | Report tip card |
| `clock` | Detail timeline header |
| `run` | Coming card + timeline |
| `home` | Timeline icon |
| `med` | Timeline icon |
| `gift` | Detail donation card |
| `flag` | Pin / report icon (timeline) |

All paths from `inspiration/src/ui.jsx` `RPIcon` — port verbatim to `PATHS`.

**Acceptance criteria:**
- All 17 new icons render without distortion at sizes 16, 20, 24.
- Unknown names render nothing (existing behavior preserved).
- TypeScript `IconName` union updated; autocomplete works.

---

### R7 — API layer: sightings + cases

**Files:** `src/services/api/cases.ts` (new), `src/services/api/sightings.ts` (new),
`src/services/api/index.ts` (update)

#### R7.1 `cases.ts`
```ts
export const casesApi = {
  getAll:   () => httpClient.get<RescueCase[]>('/cases'),
  getById:  (id: string) => httpClient.get<RescueCase>(`/cases/${id}`),
  claim:    (id: string) => httpClient.post(`/cases/${id}/claim`),
};
```

#### R7.2 `sightings.ts`
```ts
export interface CreateSightingPayload {
  urgency:     'critico' | 'urgente' | 'observacion';
  species:     'perro' | 'gato' | 'otro';
  description?: string;
  latitude:    number;
  longitude:   number;
  location:    string;
  photoUri:    string;   // local file:// path — upload via multipart/form-data
}

export const sightingsApi = {
  create: (payload: CreateSightingPayload) => {
    const form = new FormData();
    Object.entries(payload).forEach(([k, v]) => form.append(k, v as string));
    return httpClient.post<RescueCase>('/sightings', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};
```

#### R7.3 `api/index.ts` update
```ts
import { casesApi }    from './cases';
import { sightingsApi } from './sightings';

export const api = {
  cases:     casesApi,
  sightings: sightingsApi,
} as const;
```

**Acceptance criteria:**
- `api.cases.getAll()` and `api.sightings.create()` are callable.
- TypeScript types flow through without `any`.
- `npx tsc --noEmit` exits 0.
- Report screen calls `api.sightings.create()` on submit (falls back gracefully if API is offline).

---

### R8 — Lint and dead code cleanup

Fix all existing lint warnings to restore `expo lint` to 0 warnings.

| File | Fix |
|------|-----|
| `src/app/(main)/home.tsx` | Remove `Image`, `BARRANQUILLA_DEFAULT` unused imports; remove duplicate React imports; inline `MOCK_CASES` deleted (screen delegates to MapScreen); `require()` MAP_STYLE replaced with ES import |
| `src/app/_layout.tsx` | Fix `require()` import for Reactotron; reorder imports to top |
| `src/components/ui/Icon.tsx` | Remove unused `Rect` import |
| `src/features/map/PinDrop.tsx` | Remove `withDelay`, `withSequence` unused imports; remove unused `t`; fix `useEffect` missing deps |
| `src/services/httpClient.ts` | Informational warning only — keep `axios` default import (correct usage) |
| `src/utils/storageUtils.ts` | Remove unused `eslint-disable` directives |

**Acceptance criteria:**
- `expo lint` exits with 0 errors and 0 warnings (or only unavoidable template warnings).
- No `[Reanimated] Reduced motion` warning in Metro with OS setting ON.
- Critical pin pulse rings animate when reduced-motion accessibility is enabled.

---

## Type delta summary

Changes to `src/types/case.ts`:

```ts
// ADD:
export interface CaseTimelineEvent {
  t:      string;
  who:    string;
  action: string;
  icon:   'report' | 'eye' | 'run' | 'check' | 'home' | 'med';
}

// ADD to RescueCase:
timeline: CaseTimelineEvent[];

// UPDATE mocks/cases.ts: add timeline arrays to all 4 cases
```

---

## File change map

| File | Action | Req |
|------|--------|-----|
| `src/types/case.ts` | MODIFY — add `CaseTimelineEvent`, `timeline` field | R2 |
| `src/mocks/cases.ts` | MODIFY — add `timeline` arrays, fix field names | R2 |
| `src/app/(main)/home.tsx` | REPLACE — thin shell rendering `<MapScreen />` | R1, R8 |
| `src/features/map/MapScreen.tsx` | KEEP — authoritative map impl | R1 |
| `src/features/map/MapBottomSheet.tsx` | MODIFY — fix route `/case/` → `/(main)/case/` | R1.2 |
| `src/features/map/PinDrop.tsx` | MODIFY — fix props `lat/lng` → `latitude/longitude`; fix lint | R1.1, R8 |
| `src/app/(main)/camera.tsx` | REPLACE — real camera screen | R3 |
| `src/app/(main)/report.tsx` | CREATE | R4 |
| `src/app/(main)/_layout.tsx` | MODIFY — add `report` screen | R4 |
| `src/app/(main)/case/[id].tsx` | REPLACE — full detail screen | R5 |
| `src/components/ui/Icon.tsx` | MODIFY — add 17 icons | R6 |
| `src/services/api/cases.ts` | CREATE | R7.1 |
| `src/services/api/sightings.ts` | CREATE | R7.2 |
| `src/services/api/index.ts` | MODIFY | R7.3 |
| `src/app/_layout.tsx` | MODIFY — fix lint | R8 |
| `src/utils/storageUtils.ts` | MODIFY — fix lint | R8 |

---

## Out of scope for M2

- WebSocket / real-time viewer count (M3).
- Chat with Lolo AI (M3).
- "Yo lo rescato" server-side claim + status transition (M3).
- Push notifications (M4).
- Evolution photos upload (M4).
- Auth-gated report (backend enforces token; client sends it via httpClient interceptor — no extra work).
- MMKV cache for cases (nice-to-have; add if API is available, else skip to M3).

---

## QA checklist for M2

- [ ] `npx tsc --noEmit` exits 0.
- [ ] `expo lint` exits 0 warnings.
- [ ] Map shows pins; tapping a pin selects it and updates the bottom card.
- [ ] Tapping bottom card CTA navigates to correct `/(main)/case/[id]`.
- [ ] FAB (+) navigates to `/(main)/camera`.
- [ ] Camera viewfinder renders; shutter captures photo.
- [ ] Photo preview shows "Usar" / "Repetir" actions.
- [ ] "Usar" navigates to report screen with photo pre-filled.
- [ ] GPS location auto-fills in report screen.
- [ ] Urgency and species selectors work.
- [ ] Submit button shows loading; navigates home on mock success.
- [ ] Case detail renders all 9 sections.
- [ ] "Voy por él" toggles locally.
- [ ] "Abrir en mapa →" opens native maps.
- [ ] Unknown case id shows fallback.

---

## Amendment A1 — Backend contract (2026-05-23)

> Source: `lolo.postman_collection.json` · Backend: `http://192.168.31.139:3000`

### A1.1 — API base URL

`.env` debe tener:
```
EXPO_PUBLIC_API_URL=http://192.168.31.139:3000/api
```

`src/services/constants.ts` fallback ya lee esta variable. No requiere cambios de código.

### A1.2 — Auth response shape

El backend envuelve en `data`:
```json
{ "data": { "accessToken": "...", "refreshToken": "..." } }
```

`useAuth.ts` debe leer `response.data.data.accessToken` / `response.data.data.refreshToken`.
`authSlice` debe agregar `refreshToken: string | null` al estado.
`STORAGE_KEYS` debe agregar `userRefreshToken`.

### A1.3 — Token refresh (interceptor)

El interceptor de 401 en `httpClient.ts` actualmente hace logout directo.
Debe intentar `POST /api/auth/refresh` con `{ refreshToken }` antes de logout.
Si el refresh falla → logout. Si funciona → retry la request original.

### A1.4 — Create case — endpoint y body real

No existe `POST /api/sightings`. El endpoint es `POST /api/cases` con:

```
multipart/form-data:
  title        string   (requerido)
  description  string   (opcional)
  location     string   (JSON serializado: '{"lat":10.94,"lng":-74.77}')
  photos       file     (opcional en M2, campo omitido si no hay foto)
```

O bien JSON puro sin foto:
```json
{ "title": "...", "description": "...", "location": { "lat": 10.94, "lng": -74.77 } }
```

### A1.5 — Get nearby cases (mapa)

No existe `GET /api/cases` sin parámetros.
El endpoint correcto es:
```
GET /api/cases/nearby?lat={lat}&lng={lng}&radius={km}
```
`radius` en kilómetros. Default razonable para Barranquilla: `radius=3`.

### A1.6 — Status transitions — endpoints reales

| Acción | Endpoint |
|--------|----------|
| "Voy por él" | `POST /api/cases/:id/coming` |
| Llegué al lugar | `POST /api/cases/:id/arrived` |
| Ya rescaté | `POST /api/cases/:id/rescue` |
| Hogar temporal | `POST /api/cases/:id/foster-home` |
| Adoptado | `POST /api/cases/:id/adopted` |

No existe `/claim`. T21 debe usar `/coming` para "Voy por él".

### A1.7 — `RescueCase` type vs backend shape

El backend devuelve `location: { lat, lng }` y `title` (no `name`).
Se necesita un mapper antes de usar datos reales:

```ts
// src/services/api/adapters/caseAdapter.ts
export function adaptBackendCase(raw: BackendCase): RescueCase { ... }
```

El type `BackendCase` debe modelar exactamente lo que devuelve el servidor.
`RescueCase` se mantiene como el tipo interno del frontend (sin cambios a componentes).

### A1.8 — Geo: reverse geocode

El backend tiene `GET /api/geo/reverse?lat&lng`.
`useLocation.ts` actualmente usa `expo-location.reverseGeocodeAsync` directamente.

**Decisión M2:** mantener `expo-location` para reverse geocode en el hook `useLocation`
(funciona offline, no consume quota del backend). El endpoint `/api/geo/reverse` queda
disponible para uso futuro (M3 — búsqueda de direcciones en el form de reporte).

### A1.9 — AI — solo WebSocket (M3)

El módulo AI es Socket.IO exclusivamente. No tiene endpoints REST.
No hay impacto en M2. Aplica en M3.
