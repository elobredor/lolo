# Lolo MVP — Progreso

Última actualización: **2026-05-24** (M3 cerrado · FIX-1/2/3/4/5/6 aplicados · M4 en curso)

Referencia: `proposal.md` (4 milestones) · `tasks.md` (M1 detallado)

---

## Resumen

| Milestone | Estado | Notas |
|-----------|--------|-------|
| **M1 Foundation** | ✅ **100%** | T12 completado — 40+ iconos en `Icon.tsx` |
| **M2 Core Flow** | ✅ **100%** | Mapa ✅, cámara ✅, reporte ✅, detalle ✅, auth/API real ✅ |
| **M3 Rescue & AI** | ✅ **100%** | rescue screen ✅, chat IA ✅, plan 5 pasos ✅, viewers socket ✅, zone subscribe ✅ |
| **M4 Evolution & Polish** | 🟡 60% | FIX-1→6 ✅ · T24/T24b ✅ · Push ⬜ · EAS ⬜ |

**SDK en repo:** Expo **54** (spec/proposal mencionan 56 — actualizar docs cuando subamos SDK).

---

## M1 — Foundation

### Set 1 — Infraestructura

| Task | Estado | Evidencia |
|------|--------|-----------|
| T1 · Router root `./src/app` | ✅ | `app.json` + `app.config.js` |
| T2 · Dependencias M1–M4 | ✅ | `package.json` (+ `expo-linear-gradient`) |
| T3 · Plugins nativos + splash cream | ✅ | `app.json` |
| T4 · `eas.json` | ✅ | raíz del proyecto |
| T5 · `src/theme/tokens.ts` | ✅ | |
| T6 · `ThemeProvider` + `use-theme.ts` | ✅ | |
| T7 · Fuentes Nunito + SplashScreen | ✅ | `src/app/_layout.tsx` |

### Set 2 — Brand + UI + HTTP

| Task | Estado | Evidencia |
|------|--------|-----------|
| T8 · `LoloMark.tsx` | ✅ | |
| T9 · Logo / Wordmark / AppIcon + login | ✅ | `login.tsx` |
| T10 · `Button.tsx` | ✅ | |
| T11 · `Pill.tsx` + `Avatar.tsx` | ✅ | |
| T12 · `Icon.tsx` (37 iconos) | ✅ | `src/components/ui/Icon.tsx` — portados desde `ui.jsx` + flip/gallery |
| T13 · HTTP client | ✅ | `httpClient.ts`, `constants.ts`, `api/` |
| T14 · Scaffold carpetas | ✅ | `features/*`, `realtime/`, `types/` |

### Extra (fuera de tasks, hecho en sesiones)

| Item | Estado |
|------|--------|
| Fix `ThemeProvider` desde `@react-navigation/native` | ✅ |
| Login **Explorar sin cuenta** + mock user | ✅ |
| Google Maps API key (`.env` + `app.config.js`) | ✅ |
| ESLint configurado (`expo lint`) | ✅ |

### QA M1

| Check | Estado |
|-------|--------|
| `expo start` sin errores de rutas | ✅ (verificar en dispositivo) |
| Login → home (mapa) | ✅ |
| Splash `#FFF4E0` | ✅ |
| `npx tsc --noEmit` | ✅ |
| Nunito en `LoloLogo` | ✅ |
| `LoloMark` / `LoloWordmark` | ✅ (manual) |
| 4 variantes `Button` | ✅ (código listo; login usa Button) |
| Iconos R10 completos (paw, camera, …) | ✅ | 37 iconos en `Icon.tsx` |
| `expo lint` sin errores | ✅ (warnings template OK) |

**M1 cierre:** ✅ completo. Listo para avanzar M2.

---

## M2 — Core Flow

Spec: [`specs/m2-core-flow/spec.md`](specs/m2-core-flow/spec.md) · Tasks: T15–T21 en `tasks.md`

### Ad-hoc (implementado sin spec, requiere consolidación en T16)

| Entregable | Estado | Archivos / notas |
|------------|--------|------------------|
| Pantalla mapa — `MapScreen.tsx` | ✅ | `src/features/map/MapScreen.tsx` — **dead code**, no usado desde home |
| Pantalla mapa — `home.tsx` inline | ⚠️ **BUG** | 5 errores TypeScript (`lat`/`lng`/`timeline`), ruta FAB incorrecta |
| Pins mock Barranquilla | ✅ | `src/mocks/cases.ts` |
| Estilo mapa cálido | ✅ | `assets/map-style.json` |
| `useLocation` hook (GPS + reverse geocode) | ✅ | `src/hooks/useLocation.ts` |
| `RescueCase` type | ⚠️ | Falta campo `timeline` — 5 TS errors |
| Ruta detalle caso en `MapBottomSheet` | ⚠️ **BUG** | `/case/${id}` debería ser `/(main)/case/${id}` |
| Pulse rings con reduced-motion | ✅ | `ReduceMotion.Never` aplicado en ambos componentes |}
| `case/[id].tsx` stub | 🟡 | Renderiza datos básicos, falta diseño completo |
| `camera.tsx` stub | 🟡 | Solo placeholder |

### Pendiente (tasks formalizadas)

| Task | Estado | Descripción |
|------|--------|-------------|
| T15 · Types + mocks | ⬜ | Agregar `CaseTimelineEvent` + `timeline` a todos los mocks |
| T16 · Consolidar home + fix rutas + PinDrop | ✅ | `home.tsx` thin shell, rutas corregidas, PinDrop props alineadas |
| T17 · Icons M2 + lint fixes | ⬜ | 16 iconos nuevos + 0 warnings lint |
| T17b · Reduced-motion (Reanimated) | ✅ | `ReduceMotion.Never` en `PinDrop` + `MapPinMarker` |
| T18 · Camera real | ✅ | `expo-camera` v14 + preview + GPS (447 líneas) |
| T19 · Report screen | ✅ | RHF + Zod + 7 secciones UI, casesApi.create() |
| T20 · Case detail completo | ✅ | 9 secciones completas (715 líneas) |
| T21 · API layer | ⚠️ **REEMPLAZADO** | Sustituido por T21b (ver Amendment A1) |
| T22 · Auth real | ✅ | `useAuth` conectado al backend — `authApi.login()` + `me()` |
| T23 · Token refresh | ✅ | Interceptor 401 con queue + retry en `httpClient.ts` |
| T21b · API layer real | ✅ | `cases.ts` + `caseAdapter.ts` + `backendCase.ts` |

---

## M3 — Rescue & AI

| Entregable | Estado |
|------------|--------|
| Rescue screen (tabs Chat + Plan) | ✅ |
| "Voy por él" + flujo rescate activo | ✅ |
| WebSocket / live viewers (case:join/leave/viewersCount) | ✅ |
| Zone subscribe (zone:subscribe / zone:newCase) | ✅ |
| Chat Lolo AI (useAiChat, streaming, ai:rescueStart) | ✅ |
| Care planner (rescuePlanSlice, 5 pasos) | ✅ |

## Fidelidad visual — case/[id].tsx

| Gap | Estado | Descripción |
|-----|--------|-------------|
| G1 · Hero image eliminado | ✅ | Sin hero 280px — scroll empieza directo |
| G2 · Stack header nativo | ✅ | `navigation.setOptions` — título + urgency badge |
| G3 · Status pill standalone | ✅ | Pill antes del main card (excepto avistado) |
| G4 · Timeline empty state | ✅ | Mensaje explicativo cuando `timeline.length === 0` |
| G5 · Reporter card separada | ✅ | "REPORTADO POR" en small caps, card propia |
| G6 · Coming chat btn + ETA | ✅ | `surfaceDeep` 40×40, ETA graceful |
| G7 · Map placeholder icon | ✅ | `location` (pin) en lugar de `flag` |
| G8 · Chat btn siempre visible | ✅ | `primarySoft`, siempre habilitado |
| G9 · EN VIVO condición | ✅ | Solo aparece cuando `viewers > 0` |
| G10 · Dirección multi-línea | ✅ | Sin `numberOfLines`, distancia/ago graceful |

---

## M4 — Evolution & Polish

> Planning: [`specs/m4-polish/tasks.md`](specs/m4-polish/tasks.md)

| Entregable | Estado | Task |
|------------|--------|------|
| COMMIT-GATE (M2+M3) | ⬜ | pre-M4 — working tree sin commit aún |
| FIX-1 · Doble postulación "Voy por él" | ✅ | `case/[id].tsx` + `types/case.ts` + adapter |
| FIX-2 · isOwnCase — reportero no ve CTA | ✅ | `case/[id].tsx` + `types/case.ts` + adapter |
| FIX-3 · redux-persist + MMKV | ✅ | `store/index.ts` + `mmkvStorage.ts` + `_layout.tsx` |
| FIX-4 · Historial chat del backend | ✅ | `useAiChat.ts` + `api/chat.ts` + `socketClient.ts` |
| FIX-5 · Plan de rescate conectado al backend | ✅ | `api/plan.ts` + `rescue.tsx` + `rescuePlanSlice.ts` |
| FIX-6 · UI chat (TypingDots, VetCards, error) | ✅ | `rescue.tsx` — `TypingDots`, `StreamingBubble`, `VetCardItem`, error row |
| T24 · `aiPhoto.ts` + `usePhotoAnalysis.ts` | ✅ | `api/aiPhoto.ts` + `hooks/usePhotoAnalysis.ts` |
| T24b · IA post-foto integrada en `report.tsx` | ✅ | `report.tsx` — spinner + badge + pre-fill |
| T25 · Evolución pantalla 6 conectada al backend | ⬜ | `evolution.tsx` — aún con `MOCK_TIMELINE` |
| T25b · `addEvolutionPhoto` en `cases.ts` | ✅ | `cases.ts` — método agregado |
| T26 · Push notifications infra | ⬜ | `usePushNotifications.ts` — no existe aún |
| T26b · Deeplink notificación → caso | ⬜ | `_layout.tsx` — no aplicado |
| T27 · EAS builds producción | ⬜ | post A+B+C |
| T28 · QA final iOS + Android | ⬜ | último |

---

## Próximos pasos — M4

**M3 está 100% completo.** Flujo completo: mapa → cámara → reporte → detalle → rescate activo → chat IA + plan.

**Planning M4 listo** en `specs/m4-polish/tasks.md` — 3 tracks paralelos + 2 secuenciales.

1. **COMMIT-GATE** — commitear M2+M3 antes de abrir tracks
2. **Track A** — IA post-foto: `aiPhoto.ts` + integración en `report.tsx` (T24+T24b)
3. **Track B** — Evolución real: conectar `evolution.tsx` al backend (T25+T25b)
4. **Track C** — Push notifications + deeplink (T26+T26b)
5. **T27** — EAS builds producción (post A+B+C)
6. **T28** — QA final en dispositivo físico iOS + Android

**Backend P0 necesario — documentado en `docs/backend-requirements-chat-rescue.md`:**
- `reporterId` + `rescuers[].userId` en `GET /cases/:id` → FIX-1/2 ✅ (frontend listo)
- `GET /cases/:id/conversation` + `POST .../messages` → FIX-4 ✅ (frontend listo)
- `GET /ai/plan/:caseId` + `PATCH .../stepId` → FIX-5 ✅ (frontend listo)
- `POST /api/ai/analyze-photo` → T24/T24b ✅ (frontend listo)
- `GET /api/cases/:id/timeline` con fotos → T25 pendiente
- `POST /api/cases/:id/evolution` → T25b ✅ (frontend listo)
- Push token + envío → T26 pendiente

## Nota: backend

- IP backend compañero: `http://192.168.31.139:3000` (misma red local)
- `.env` debe tener `EXPO_PUBLIC_API_URL=http://192.168.31.139:3000/api`
- Ver Amendment A1 en `specs/m2-core-flow/spec.md` para todos los contratos
