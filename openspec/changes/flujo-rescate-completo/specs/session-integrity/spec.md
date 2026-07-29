# Spec: Session integrity

> Change: `flujo-rescate-completo` · Work units **U1–U3**
> Source audit: [`docs/flujo-datos.md`](../../../../docs/flujo-datos.md) § "Divergencias de estado"

## Scope

Three independent defects that leak state across sessions and users, plus a silently dead validation. None of them depends on the backend, and none depends on the other two — this capability can land first and alone.

Out of scope: persisting the `auth` slice with `redux-persist` (would remove `src/app/index.tsx` entirely). Tracked as a follow-up.

---

## Requirements

### R1 — The refreshed access token must reach Redux

**Problem:** `src/services/httpClient.ts:78-79` writes the new `accessToken` and `refreshToken` to AsyncStorage only. `state.auth.token` keeps the old JWT, and `useSocket` (`src/realtime/useSocket.ts:13`) subscribes to that selector. REST keeps working because the interceptor reads storage; the socket does not, because its handshake auth was captured at connect time and the effect never re-runs.

**Effect:** after the first token refresh, the next socket reconnection presents an expired JWT and is rejected. All realtime dies silently — the "EN VIVO" badge keeps blinking over frozen data and `sendMessage` answers "Sin conexión al servidor" with no recovery path.

**Decision:**
- Add a `tokensRefreshed({ token, refreshToken })` action to `authSlice`.
- The response interceptor dispatches it right after writing to storage.
- `useSocket` reconnects when `token` changes — it already depends on it, so no change there.

**R1.1** — `forceLogout` keeps dispatching `logout()`; only the success path is new.
**R1.2** — The dispatch must happen before `processQueue`, so queued retries use the new token.

---

### R2 — A mock session must never reach the network

**Problem:** `loginWithMockData` stores `mock-token-explorer` (`src/hooks/auth/useAuth.ts:81`). The request interceptor injects it into every REST call (`httpClient.ts:15-21`). The server answers 401, the interceptor tries to refresh with `mock-refresh-explorer`, that fails, and `forceLogout()` runs.

**Effect:** exploration mode logs itself out on the first map fetch. The `isMockSession` guard exists only in `useSocket.ts:19`.

**Decision:**
- Export the mock token constants from `src/mocks/auth.ts` as a single `isMockToken(token)` predicate (`src/app/index.tsx:20` already keeps a private copy of the same list — it must consume the shared predicate).
- The request interceptor omits the `Authorization` header when the stored token is a mock one.
- The response interceptor skips the refresh-and-retry branch for mock sessions and rejects with a clear message instead of forcing logout.

**R2.1** — The user-facing message for a mock session hitting a protected endpoint is: `"Modo exploración: esta acción necesita una cuenta."`

---

### R3 — Long uploads must not share the 15 s timeout

**Problem:** `REQUEST_TIMEOUT = 15_000` (`src/services/constants.ts:10`) applies to every request, including multipart photo uploads on mobile networks and `POST /ai/analyze-photo`, which runs a vision model.

**Decision:**
- Keep 15 s as the default.
- Add `UPLOAD_TIMEOUT = 60_000` and `AI_TIMEOUT = 30_000` to `constants.ts`.
- Pass `{ timeout: … }` per request in `casesApi.create`, `casesApi.addEvolutionPhoto`, `casesApi.closeCycle` and `aiPhotoApi.analyze`.

---

### R4 — Logging out must purge every persisted slice, on both paths

**Problem:** there are two logout paths and they clean different things.

| Path | Clears auth | Clears `chat` | Clears `rescuePlan` | Clears `cases` |
|---|---|---|---|---|
| Manual (`useAuth.ts:101-108`) | ✅ | ✅ | ❌ | ❌ |
| Forced 401 (`httpClient.ts:33-38`) | ✅ | ❌ | ❌ | ❌ |

`resetPlan` is defined (`rescuePlanSlice.ts:158-160`) and never dispatched anywhere.

**Effect:** user B reads user A's conversations with Lolo and inherits their rescue-plan progress.

**Decision:**
- Add a `clearAllPlans` reducer to `rescuePlanSlice` and a `resetCases` reducer to `casesSlice`.
- Extract a single `purgeSession(dispatch)` helper in `src/store/purgeSession.ts` that dispatches `clearAllThreads`, `clearAllPlans`, `resetCases` and `logout`, and removes the three storage keys.
- Both logout paths call it. No path may clear a subset.

**R4.1** — `purgeSession` must be safe to call twice.
**R4.2** — `src/app/index.tsx:47` stops calling `clearAll()` (which wipes unrelated AsyncStorage keys, including `persist:*`, after rehydration already happened) and calls `purgeSession` instead.

---

### R5 — The rescue plan must be scoped to the user

**Problem:** `RescuePlanState.plans` is `Record<caseId, RescuePlan>` (`rescuePlanSlice.ts:32`) and `initPlan` is a no-op when an entry already exists (`:88-93`).

**Effect:** user A advances 4 of 5 steps on case 42, logs out; user B opens case 42 and sees the plan at 80 %, the "¡Rescate completado!" hero and the evolution CTA unlocked — having skipped every safety instruction.

**Decision:**
- Key by a composite: `plans: Record<\`${userId}:${caseId}\`, RescuePlan>`.
- `RescuePlan` gains a `userId` field.
- `selectRescuePlan(caseId)` becomes `selectRescuePlan(userId, caseId)`; `rescue.tsx` passes `userData.id`.
- R4's `clearAllPlans` still runs on logout — belt and braces, because the composite key alone already prevents the leak.

**R5.1** — Existing persisted state uses the old key shape. Add a `version: 1` + `migrate` to the `rescuePlan` persist config that drops pre-versioned plans rather than trying to attribute them to a user.

---

### R6 — The 5 MB photo guard must actually run

**Problem:** `assertPhotoSize` (`src/services/api/upload.ts:51-64`) calls `FileSystem.getInfoAsync`, which SDK 54 removed from the main `expo-file-system` export (it moved to `expo-file-system/legacy`; the new API exposes `new File(uri).size`). The call throws `TypeError`, the function's own `catch` swallows it because the message does not start with `"La foto"`, and **no size is ever checked**.

Verified against `https://docs.expo.dev/versions/v54.0.0/sdk/filesystem/`.

**Decision:**
- Use the new API: `new File(uri).size`, importing `File` from `expo-file-system`.
- Keep the existing behaviour of not blocking the flow when the size cannot be determined, but narrow the `catch` so a programming error is never silently swallowed again: re-throw anything that is not a `FileSystem` error.

**R6.1** — The limit message stays as-is: `` `La foto pesa ${mb} MB. El límite es ${max} MB.` ``

---

## Acceptance criteria

- [ ] `npx tsc --noEmit` exits 0.
- [ ] `expo lint` exits 0 warnings.
- [ ] **R1** — Force a token refresh (expire the access token server-side or shorten it locally); the socket reconnects and `case:viewersCount` keeps arriving.
- [ ] **R1** — After a refresh, `store.getState().auth.token` equals the value stored in AsyncStorage.
- [ ] **R2** — Enter exploration mode, browse the map, open a case: the session stays open and no request carries an `Authorization` header.
- [ ] **R2** — In exploration mode, tapping "Yo lo rescato" shows the exploration message, not a logout.
- [ ] **R3** — A photo upload on a throttled connection does not abort at 15 s.
- [ ] **R4** — Log in as A, chat with Lolo, advance a plan, log out, log in as B, open the same case: chat is empty and the plan is at zero.
- [ ] **R4** — Same result when the logout is forced by a 401 rather than manual.
- [ ] **R5** — Two users on the same device keep independent plan progress for the same case.
- [ ] **R6** — Selecting a photo over 5 MB shows the limit message before any request is made.
- [ ] **R6** — Selecting a normal photo still uploads without a warning.
