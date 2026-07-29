# Spec: State consistency

> Change: `flujo-rescate-completo` · Work units **U4–U7**
> Source audit: [`docs/flujo-datos.md`](../../../../docs/flujo-datos.md) § "Divergencias de estado"
> Target contract: [`docs/backend-architecture.md`](../../../../docs/backend-architecture.md) §7

## Scope

Make the client's view of a case agree with the server's. Four structural fixes: how cases are stored, how responses are merged, how time-derived values are represented, and how realtime subscriptions attach.

**Ordering:** R1 must land before R2 and R3 — it changes the shape every consumer reads from.

---

## Requirements

### R1 — Normalise `casesSlice`

**Problem:** `fetchSuccess` replaces the whole array (`src/store/slices/casesSlice.ts:30-34`). Any case absent from the `nearby` response is deleted from the store, including the one the user currently has open.

**Effect:** the user is reading a case detail, walks 500 m, `useCases` refetches, and the screen jumps to "Caso no encontrado" (`case/[id]/index.tsx:242-255`). In `rescue.tsx` the header falls back to "Rescate activo" and the AI loses its `caseContext` mid-conversation. Related: `MapScreen.tsx:155` falls back to `cases[0]`, so the bottom card silently switches to a different animal after a reorder.

**Decision:**

```ts
interface CasesState {
  entities:  Record<string, RescueCase>;   // por id
  nearbyIds: string[];                     // orden del último /nearby
  loading:   boolean;
  error:     string | null;
  lastFetch: number | null;
}
```

- `fetchSuccess` merges into `entities` and **replaces only** `nearbyIds`.
- `upsertCase` writes a single entity and does not touch `nearbyIds`.
- `selectCaseById(id)` reads `entities[id]` — same signature, same memoisation, so consumers keep compiling.
- New `selectNearbyCases` returns `nearbyIds.map(id => entities[id])` for the map.

**R1.1** — Entities not present in `nearbyIds` are kept. Add `pruneStaleCases(maxAge)` dispatched by `useCases` after a successful fetch, removing entities that are neither in `nearbyIds` nor currently open. Retention is time-based, not membership-based.

**R1.2** — `MapScreen` selection must survive a refetch: keep `selectedId` if the entity still exists; only fall back to the first nearby case when it does not.

**Consumers to update:** `features/map/MapScreen.tsx`, `features/map/useCases.ts`, `features/case/useCaseDetail.ts`, `app/(main)/case/[id]/rescue.tsx`, `app/(main)/chat.tsx`, `app/(main)/report.tsx`.

---

### R2 — Merge by authority, not by emptiness

**Problem:** `mergeRescueCase` (`src/utils/mergeRescueCase.ts:13-23`) keeps the previous value whenever the incoming one is empty or zero, on the assumption that empty means "the endpoint didn't send it". But the server also returns empty when the collection legitimately became empty.

**Effect (highest real-world damage):** three rescuers claim a case and all cancel. The server returns `rescuers: []`. The client keeps showing "3 rescatistas van en camino" with their names and ETAs. Every new user who opens the case decides not to go, because help appears to be on the way. The animal is left without help.

Same pattern freezes `timeline` (a moderated event never disappears) and `viewers` (`incoming.viewers` is hardcoded to `0` in the adapter, so the `existing` branch is taken every single time).

**Decision:** the merge stops guessing from the payload's contents and is told where the payload came from.

```ts
type CaseSource = 'detail' | 'list' | 'socket';
adaptBackendCase(raw: BackendCase, source: CaseSource): RescueCase
mergeRescueCase(incoming: RescueCase, existing: RescueCase | undefined, source: CaseSource)
```

| Source | Endpoint | Authority |
|---|---|---|
| `detail` | `GET /cases/:id` | **Authoritative.** Replaces `timeline`, `coming`, `comingCount`, `viewers`, `description`, `photo` — including with empty values |
| `list` | `GET /cases/nearby` | Partial. Keeps whatever it does not carry |
| `socket` | `zone:newCase`, `zone:caseUpdated` | Treated as `detail` — the target contract sends the full shape |

**R2.1** — Fix `reporterId`: `caseAdapter.ts:102` does `String(raw.reporterId)`, which yields the literal string `"undefined"` when the field is missing. `"undefined"` is not nullish, so the `??` fallback in the merge never runs and `isOwnCase` breaks. Map to `undefined` when the raw value is nullish.

**R2.2** — `adaptBackendCase` must not throw on a malformed payload. `raw.location.lat` is read without a guard (`caseAdapter.ts:108`); a `null` location crashes the whole list. Skip and log instead.

---

### R3 — Raw timestamps in the domain, formatting at render

**Problem:** `relativeTime` runs once, at parse time (`caseAdapter.ts:9-17`), and the result is frozen into Redux as a string. There is no ticker and no recompute. The domain does not even keep the raw timestamp, so recomputing is impossible without a refetch.

**Effect:** a detail screen open for 40 minutes still reads "hace 2 min". An ETA of "llega en 4 min" never counts down. `distance` is `''` forever even though `useLocation` has the user's coordinates.

**Decision:** per [`backend-architecture.md`](../../../../docs/backend-architecture.md) §7, the domain stores the raw value and the component formats it.

| Field today | Becomes |
|---|---|
| `RescueCase.ago: string` | `RescueCase.createdAt: string` (ISO) |
| `CaseTimelineEvent.t: string` | `CaseTimelineEvent.occurredAt: string` (ISO) |
| `CaseComing.eta: string` | `CaseComing.etaSeconds?: number` |
| `RescueCase.distance: string` | `RescueCase.distanceM?: number` |

- `relativeTime` moves out of the adapter into `src/utils/time.ts`.
- New hook `useRelativeTime(iso: string): string` re-renders on a shared 60 s ticker (one interval for the whole app, not one per component).
- New `formatDistance(meters: number): string` in `src/utils/format.ts`.

**R3.1** — The ticker must not run when no component is subscribed.
**R3.2** — `CaseTimelineEvent` keys in `index.tsx:453` currently use `t` as part of the React key; two events at "ahora" collide. Key by the event id instead.

---

### R4 — Socket subscriptions must survive a late connection

**Problem:** both the case detail (`case/[id]/index.tsx:171-194`) and the map (`MapScreen.tsx:127-152`) read `socketClient.socket` once. Child effects run before the parent layout's effect, so on a cold start the socket is still `null` when the first screen mounts. The detail's deps are `[id, bumpScale]` and never re-run.

**Effect:** `case:join` is never emitted, so the viewer count is dead for the life of that screen. `zone:subscribe` is never emitted, so no new cases arrive on the map for the whole session.

**Decision:** a `useSocketEvent` hook in `src/realtime/useSocketEvent.ts` that:
- attaches the listener when the socket exists **and** on every subsequent `connect`,
- runs an optional `onConnect` callback so `case:join` / `zone:subscribe` are re-emitted after a reconnection,
- cleans up on unmount.

Both screens migrate to it. `useAiChat` already solves this ad hoc with a `socket.once('connect', …)` (`useAiChat.ts:302-309`) and should adopt the hook too.

**R4.1** — Add the missing `case:cancelComing` listener in the case detail; it is typed (`socketClient.ts:21`) and has no handler anywhere in the repo.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit` exits 0.
- [ ] `expo lint` exits 0 warnings.
- [ ] **R1** — Open a case detail, trigger a map refetch (move > 500 m or wait 30 s and pan): the detail stays on screen with its data.
- [ ] **R1** — The map's bottom card does not change animal by itself after a refetch.
- [ ] **R2** — Three accounts claim a case and all cancel: the amber "van en camino" card disappears and the counter reaches zero.
- [ ] **R2** — A case whose reporter is the logged-in user shows the "Reportaste este caso" banner, not the "Yo lo rescato" button.
- [ ] **R2** — A `nearby` response containing one malformed case still renders the rest.
- [ ] **R3** — A detail screen left open 20 minutes shows relative times that have advanced.
- [ ] **R3** — Timeline events with the same timestamp render without duplicate-key warnings.
- [ ] **R4** — Cold start straight into a case detail (deep link): the viewer count arrives.
- [ ] **R4** — Kill the network, restore it: the map keeps receiving `zone:newCase` without restarting the app.
