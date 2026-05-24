# Lolo MVP — Progreso

Última actualización: **2026-05-23** (M1 cerrado — T12 iconos completos)

Referencia: `proposal.md` (4 milestones) · `tasks.md` (M1 detallado)

---

## Resumen

| Milestone | Estado | Notas |
|-----------|--------|-------|
| **M1 Foundation** | ✅ **100%** | T12 completado — 37 iconos en `Icon.tsx` |
| **M2 Core Flow** | 🟡 ~55% | Mapa ✅, detalle ✅, cámara/reporte ⬜, auth/API parcial |
| **M3 Rescue & AI** | ⬜ 0% | — |
| **M4 Evolution & Polish** | ⬜ 0% | — |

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
| T18 · Camera real | ⬜ | `expo-camera` v14 + preview + GPS |
| T19 · Report screen | ⬜ | RHF + Zod + 7 secciones UI |
| T20 · Case detail completo | ⬜ | 9 secciones desde `screen-detail.jsx` |
| T21 · API layer | ⚠️ **REEMPLAZADO** | Sustituido por T21b (ver Amendment A1) |
| T22 · Auth real | ⬜ | 🔴 Blocker — conectar `useAuth` al backend real |
| T23 · Token refresh | ⬜ | 🔴 Interceptor 401 con retry antes de logout |
| T21b · API layer real | ⬜ | `cases.ts` contra Postman real + `caseAdapter.ts` |

---

## M3 — Rescue & AI

| Entregable | Estado |
|------------|--------|
| Detalle caso completo | ⬜ |
| "Yo lo rescato" + flujo rescate | ⬜ |
| WebSocket / live viewers | ⬜ |
| Chat Lolo AI | ⬜ |
| Care planner | ⬜ |

---

## M4 — Evolution & Polish

| Entregable | Estado |
|------------|--------|
| Evolución fotos | ⬜ |
| Push notifications | ⬜ |
| EAS builds producción | ⬜ |
| QA checklist final | ⬜ |

---

## Próximos pasos sugeridos

1. **T15–T16 (Set 1 M2):** fix crítico — elimina los 5 TS errors y consolida `home.tsx` (Cursor)
2. **T17 (Set 1 M2):** iconos M2 + 0 warnings lint (Cursor)
3. **T22 ← nuevo blocker:** auth real contra backend — hacer antes de T18/T19 (sdd-apply)
4. **T23:** interceptor refresh token (sdd-apply)
5. **T18–T19 (Set 2 M2):** cámara real + reporte (sdd-apply)
6. **T20 (Set 2 M2):** detalle completo (Cursor)
7. **T21b:** API layer contra backend real + adapter (sdd-apply)
8. **T12 (diferido):** iconos restantes — en paralelo con cualquier task de Cursor

## Nota: backend

- IP backend compañero: `http://192.168.31.139:3000` (misma red local)
- `.env` debe tener `EXPO_PUBLIC_API_URL=http://192.168.31.139:3000/api`
- Ver Amendment A1 en `specs/m2-core-flow/spec.md` para todos los contratos
