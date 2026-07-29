# Design: Complete the rescue flow (client retargeting)

> Change: `flujo-rescate-completo`
> Specs: [`session-integrity`](specs/session-integrity/spec.md) · [`state-consistency`](specs/state-consistency/spec.md) · [`post-rescue-flow`](specs/post-rescue-flow/spec.md)

## Guiding constraint: TypeScript is the only regression net

There is no test runner. `npx tsc --noEmit` is the sole automated detector of a broken consumer. Every decision below leans on that: when a shape changes, it changes in a way that **breaks compilation at every call site** rather than degrading silently at runtime. Additive-and-deprecate is rejected on purpose — it leaves both shapes alive and moves the failure to production.

---

## Decisions and tradeoffs

### D1 — `casesSlice`: hand-rolled normalisation, not `createEntityAdapter`

**Options**

| | Approach | Cost |
|---|---|---|
| A | Keep `items: RescueCase[]`, patch `fetchSuccess` to merge instead of replace | Cheapest, but `selectCaseById` stays O(n) and the "case being read gets deleted" class of bug returns with the next reducer someone writes |
| B | `createEntityAdapter` from RTK | Least code, standard vocabulary, free memoised selectors |
| C | Hand-rolled `entities: Record<id, RescueCase>` + `nearbyIds: string[]` | ~40 lines of reducer, full control over the merge |

**Decision: C.**

`createEntityAdapter` looks like the obvious choice and is the wrong one here. Its `upsertMany` performs a shallow merge of the incoming object over the stored one. Our merge is not shallow — it is authority-based (D2) and field-by-field. We would have to bypass the adapter's mutators for every write, keeping only its selectors, which is the part we least need. Fighting an abstraction costs more than the 40 lines it saves.

**Tradeoff accepted:** we hand-write `selectAll`, `selectById` and the prune. If a future slice needs plain normalisation with no custom merge, it should use `createEntityAdapter` — this decision is local to `cases`.

**Retention:** `nearbyIds` is the last `/nearby` result; `entities` is a cache that outlives it. Without a prune, `entities` grows for the whole session. `pruneStaleCases(maxAgeMs)` runs after each successful fetch and drops entities that are neither in `nearbyIds` nor pinned as "currently open". Retention is time-based rather than membership-based precisely so that reading a case can never race with a map refetch.

---

### D2 — Merge authority: an explicit `source`, not a server flag

**Problem restated:** `mergeRescueCase` cannot distinguish "the server didn't send this field" from "the server says this collection is now empty". Today it always assumes the former, so counters can only grow.

**Options**

| | Approach | Cost |
|---|---|---|
| A | Server sends `complete: true` on detail responses | Requires backend cooperation; the client is still guessing on legacy responses |
| B | Compare against a sentinel (`undefined` = absent, `[]` = empty) | Depends on the backend never sending `[]` for "absent" — an invariant we cannot enforce and that JSON serialisers routinely break |
| C | The caller declares the source, because it knows which endpoint it called | No backend dependency; the knowledge already exists at the call site |

**Decision: C.** `adaptBackendCase(raw, source)` and `mergeRescueCase(incoming, existing, source)`.

This is information we already have and were throwing away. `casesApi.getById` knows it is a detail response; `getNearby` knows it is a list. Encoding it in the type makes the omission a compile error rather than a silent regression.

```ts
type CaseSource = 'detail' | 'list' | 'socket';
```

`socket` maps to detail semantics, because the target contract sends the full shape on `zone:newCase` and `zone:caseUpdated`. If that ever stops being true, the fix is one line in the merge table, not a hunt through consumers.

**Tradeoff accepted:** three call sites must pass the right literal. A wrong literal reintroduces the bug quietly. Mitigated by the union type — there is no default and no optional parameter, so every call site is forced to choose.

---

### D3 — Relative time: one shared ticker, not one interval per component

**Options**

| | Approach | Cost |
|---|---|---|
| A | `setInterval` inside `useRelativeTime` | N timers for N timestamps; a timeline with 12 events mounts 12 intervals |
| B | Recompute on screen focus | Free, but a screen left open — the exact complaint — never updates |
| C | One module-level ticker with a subscriber set | One timer regardless of subscribers; ~30 lines |

**Decision: C.**

```
src/utils/ticker.ts
  subscribe(fn) → unsubscribe
  starts setInterval(60_000) on the first subscriber
  clears it on the last unsubscribe
```

`useRelativeTime(iso)` subscribes on mount, forces a re-render each tick, and returns `formatRelative(iso)`.

**Tradeoff accepted:** every subscriber re-renders on the same tick, so a screen with 20 timestamps re-renders 20 components once a minute. At a 60 s cadence this is invisible. The alternative — per-component timers with staggered phases — costs more and buys nothing.

**Known imprecision:** a 60 s tick means the "45 s → 1 min" transition can lag by up to a minute. Accepted; the failure mode today is lagging by *hours*.

---

### D4 — Session purge: reset the root reducer, do not enumerate slices

**Problem restated:** the bug is not that `rescuePlan` was forgotten. The bug is that clearing state on logout requires remembering to touch every slice, and someone will forget again — which is exactly what happened when `rescuePlan` was added after `chat`.

**Options**

| | Approach | Cost |
|---|---|---|
| A | Add `clearAllPlans` + `resetCases` reducers and dispatch all four from a helper | Surgical, but the next slice added will be forgotten too |
| B | `persistor.purge()` | Clears persisted storage but leaves in-memory state intact — solves half the problem |
| C | Root reducer resets `state = undefined` on logout, plus `persistor.purge()` | 6 lines; every current and future slice is covered automatically |

**Decision: C.** This supersedes the enumeration described in `session-integrity` R4, which named specific reducers.

```ts
const appReducer = combineReducers({ auth, cases, chat, rescuePlan });

const rootReducer: typeof appReducer = (state, action) => {
  if (action.type === logout.type) {
    return appReducer(undefined, action);   // every slice back to initialState
  }
  return appReducer(state, action);
};
```

Both logout paths already dispatch `logout()`, so neither call site changes. `purgeSession()` becomes: `dispatch(logout())` → `persistor.purge()` → remove the three storage keys.

**Tradeoff accepted:** logout becomes all-or-nothing. If a slice ever needs to survive it (a device-level setting, a draft report), it must be persisted outside the store or explicitly rehydrated. That is a better default than the current opt-in-and-forget.

**Ordering hazard:** `persistor.purge()` is async and races with redux-persist rewriting the reset state. Purge **after** the reset action has been reduced, and await it before navigating to the login screen.

---

### D5 — `rescatado` fires from two places, on purpose

**Options**

| | Approach | Failure mode |
|---|---|---|
| A | Client only — `markRescued` on plan completion | A user who skips every step never rescues anything |
| B | Server only — the plan's last step carries `triggers_transition` | The rescue cannot be declared without going through the plan |
| C | Both, idempotent | Two events for one fact if idempotency is wrong |

**Decision: C.** The plan and the rescue are different facts and either should be able to assert the second one. Server-side idempotency (`rescued_at IS NOT NULL` → `200`, no new event, per [architecture §4.4](../../../docs/backend-architecture.md)) makes the redundancy free.

**Tradeoff accepted:** we depend on the backend honouring latch idempotency. If it returns `409` instead of `200`, the client shows a spurious error on a rescue that actually succeeded. Called out as a backend acceptance criterion, not defended client-side — swallowing `409` here would recreate the "lie to the user" anti-pattern this change exists to remove.

---

### D6 — Post-rescue CTAs fail closed

`capabilities[]` ([architecture §5.4](../../../docs/backend-architecture.md)) tells the client which actions this user may take on this case, computed server-side.

**Decision:** `capabilities?: string[]`. When it is **absent**, the new post-rescue CTAs (`foster-home`, `adopted`, `cancel_coming`) render **hidden**, not enabled.

Authorisation defaults to denial. The alternative — falling back to client-side id comparisons — is precisely the logic that today shows "Yo lo rescato" on your own case, because `String(undefined)` is not nullish (`state-consistency` R2.1). We are not rebuilding that.

**Tradeoff accepted:** until the backend ships `capabilities`, those three buttons are invisible. That is a visible, debuggable absence rather than a button that 403s.

**Not gated by capabilities:** `markRescued`, because it is reachable from the plan the user is already executing, and hiding it would strand the flow at the exact point this change exists to unblock. It gates on status instead.

---

### D7 — Domain type changes are breaking, deliberately

`RescueCase.ago` → `createdAt`. `CaseTimelineEvent.t` → `occurredAt`. `CaseComing.eta` → `etaSeconds`. `RescueCase.distance` → `distanceM`.

**Rejected:** adding the new fields alongside the old ones and deprecating later. With no tests, a deprecated field that still compiles is a field that stays in use and drifts.

**Decision:** rename outright. `tsc` enumerates every consumer, and the fix at each site is mechanical (wrap in `useRelativeTime` or `formatDistance`). The compile error *is* the migration checklist.

**Tradeoff accepted:** the change cannot be landed partially. U6 is atomic — the types, the adapter, the hook and every consumer in one commit.

---

### D8 — `expo-file-system`: new `File` API, not the legacy shim

SDK 54 moved `getInfoAsync` out of the main export. Both paths work:

| | Approach | Cost |
|---|---|---|
| A | `import * as FileSystem from 'expo-file-system/legacy'` | One-line fix; adopts an explicitly deprecated path |
| B | `import { File } from 'expo-file-system'; new File(uri).size` | Slightly more code; the API the SDK is moving toward |

**Decision: B.** A one-line fix that opts into a deprecated module is how this bug arrives again at SDK 55.

**Related, not fixed here:** `ImageManipulator.manipulateAsync` (`camera.tsx:117`) and `ImagePicker.MediaTypeOptions` (`camera.tsx:142`) are also deprecated in SDK 54 but still functional. Migrating them is a separate concern from this change's scope; logged as a follow-up so the audit trail does not lose them.

---

### D9 — `useSocketEvent` is a hook, not middleware

**Options:** Redux middleware that funnels socket events into actions · a global event bus · a hook per subscription.

**Decision:** a hook. Two of the three consumers (`case:viewersCount` driving a Reanimated bump, `ai:chunk` driving local streaming text) write to **component-local** state, not Redux. Routing them through middleware would force that state into the store to get it back out, which is worse than the problem.

```ts
useSocketEvent('case:viewersCount', onViewers, {
  onConnect: () => socket.emit('case:join', { caseId }),
});
```

`onConnect` is the part that actually fixes the bug: it runs on attach **and** on every reconnect, so `case:join` and `zone:subscribe` are re-emitted instead of being lost forever when the socket connects after mount.

**Tradeoff accepted:** subscriptions stay scattered across components rather than centralised. Acceptable at this scale — there are five events with listeners.

---

## File-by-file implementation notes

### `src/store/index.ts`
Wrap `combineReducers` per D4. Keep the `serializableCheck` ignore list unchanged. Add `version: 1` + `migrate` to `rescuePlanPersistConfig` (drops pre-versioned plans, per `session-integrity` R5.1).

### `src/store/slices/casesSlice.ts`
New shape per D1. `fetchSuccess(payload)` merges entities with `source: 'list'` and replaces `nearbyIds`. `upsertCase(payload, source)` takes the source. Add `pruneStaleCases`. `selectCaseById` keeps its signature.

### `src/services/api/adapters/caseAdapter.ts`
Add the `source` parameter. Drop `relativeTime` (moves to `utils/time.ts`). Emit `createdAt`, `occurredAt`, `etaSeconds`, `distanceM` raw. Guard `raw.location` before reading `lat`/`lng`. Map a nullish `reporterId` to `undefined`, never to `"undefined"`.

### `src/utils/mergeRescueCase.ts`
Signature gains `source`. The `detail`/`socket` branch replaces the six previously-protected fields unconditionally; the `list` branch keeps today's conservative behaviour.

### `src/utils/ticker.ts` · `src/hooks/useRelativeTime.ts` · `src/utils/time.ts` · `src/utils/format.ts`
New. Per D3.

### `src/realtime/useSocketEvent.ts`
New. Per D9. `useAiChat` migrates to it and drops its ad-hoc `socket.once('connect', …)` (`useAiChat.ts:302-309`).

### `src/services/httpClient.ts`
Dispatch `tokensRefreshed` before `processQueue`. Skip the `Authorization` header and the refresh branch for mock tokens. `forceLogout` calls `purgeSession`.

### `src/app/(main)/case/[id]/rescue.tsx`
`handleAdvance` awaits `markRescued` on the last step and surfaces failures. `handleSkip` calls `planApi.updateStep(…, 'skipped')`. `goToEvolution` uses `router.push`. Step rendering delegates to `PlannerStep`; the duplicated `STEP_STATUS_STYLE` and `STEP_ICON_MAP` are deleted.

### `src/app/(main)/case/[id]/evolution.tsx`
Largest single rewrite. Delete `USE_MOCK_TIMELINE`, `DEMO_PHOTOS`, `MOCK_IMAGES`, `MOCK_COMMENTS`, `COMMUNITY_AVATARS`, `localSource`. Wire the real endpoint, make error and empty states reachable, derive the mosaic from `widthPx`/`heightPx`, compute the day counter from `careAnchorAt`, multipart `closeCycle` with real failure handling.

---

## Open questions before apply

1. **`GET /cases/:id/evolution` availability.** `post-rescue-flow` R4 renames the endpoint. If the backend has not shipped it when U9 runs, the gallery will be empty rather than mocked — which is the intended honest state, but it should be a conscious call at apply time.
2. **`capabilities[]` availability.** Per D6 the post-rescue CTAs stay hidden until the backend sends it. U8 lands functional-but-invisible for R1.3 until then.
3. **`careAnchorAt` availability.** Without it the day counter is hidden (R4.2), not faked.

None of the three blocks the change. All three degrade to an honest absence rather than to invented data — which is the whole point.
