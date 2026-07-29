# Tasks: Complete the rescue flow (client retargeting)

> Change: `flujo-rescate-completo`
> Proposal: [`proposal.md`](proposal.md) · Design: [`design.md`](design.md)
> Specs: [`session-integrity`](specs/session-integrity/spec.md) · [`state-consistency`](specs/state-consistency/spec.md) · [`post-rescue-flow`](specs/post-rescue-flow/spec.md)

## Ground rules

- **Commits, not PRs.** Project policy is `no-pr`; each Set is one reviewable commit on `master`.
- **Gates:** `npx tsc --noEmit` and `expo lint` must pass before a Set is committed. `npm install` first — `node_modules` is not present in the working copy.
- **SDK 54:** verify any Expo API against `https://docs.expo.dev/versions/v54.0.0/` before using it. Do not trust memory on `expo-file-system` or `expo-image-manipulator`.
- **Style:** inline `StyleSheet.create` + `src/theme/tokens.ts`. No `react-native-normalize`, no `src/styles/`. See the divergence note in `openspec/config.yaml`.
- **Order:** Sets 1–3 are independent of the backend. Set 2 must land before Sets 3 and 4.

---

## Set 1 — Session integrity (~235 lines) · U1–U3 ✅

Independent of everything else. Can land first and alone.

**Applied 2026-07-28** · commit `ec6ae60` · `tsc` 0 errors · `expo lint` 0 errors
(10 pre-existing warnings, none introduced by this Set).

### T1 · Root reducer reset on logout ✅
- [ ] Wrap `combineReducers` in `src/store/index.ts` per design D4: on `logout.type`, return `appReducer(undefined, action)`.
- [ ] Create `src/store/purgeSession.ts`: `dispatch(logout())` → `await persistor.purge()` → remove `userToken`, `userRefreshToken`, `userData` via `storageUtils`.
- [ ] `useAuth.logout` (`hooks/auth/useAuth.ts:101-108`) calls it and drops the manual `clearAllThreads` dispatch.
- [ ] `forceLogout` (`services/httpClient.ts:33-38`) calls it.
- [ ] `src/app/index.tsx:47` replaces `clearAll()` with `purgeSession` — `clearAll()` wipes unrelated AsyncStorage keys after rehydration already ran.
- [ ] Verify the purge is awaited before navigating to login (async race, design D4).
- ~70 lines · spec `session-integrity` R4

### T2 · HTTP interceptor: tokens, mock sessions, timeouts ✅
- [ ] Add `tokensRefreshed({ token, refreshToken })` to `authSlice`.
- [ ] Response interceptor dispatches it after writing to storage and **before** `processQueue` (`httpClient.ts:78-81`).
- [ ] Move the mock-token list out of `src/app/index.tsx:20` into `src/mocks/auth.ts` as `isMockToken(token: string): boolean`; both call sites consume it.
- [ ] Request interceptor omits `Authorization` when the stored token is a mock one.
- [ ] Response interceptor skips the refresh-and-retry branch for mock sessions and rejects with `"Modo exploración: esta acción necesita una cuenta."`.
- [ ] Add `UPLOAD_TIMEOUT = 60_000` and `AI_TIMEOUT = 30_000` to `services/constants.ts`; pass per-request timeouts in `casesApi.create`, `addEvolutionPhoto`, `closeCycle` and `aiPhotoApi.analyze`.
- ~90 lines · spec `session-integrity` R1, R2, R3

### T3 · Rescue plan scoped by user ✅
- [ ] `RescuePlan` gains `userId`. State key becomes `` `${userId}:${caseId}` ``.
- [ ] `selectRescuePlan(userId, caseId)`; `initPlan` / `advanceStep` / `skipStep` / `resetPlan` take the composite.
- [ ] `rescue.tsx` passes `userData.id`.
- [ ] Add `version: 1` + `migrate` to `rescuePlanPersistConfig` that drops pre-versioned plans (they cannot be attributed to a user).
- ~50 lines · spec `session-integrity` R5

### T4 · Restore the photo size guard ✅
- [ ] `assertPhotoSize` (`services/api/upload.ts:51-64`) uses `new File(uri).size` from `expo-file-system` (design D8 — **not** the `/legacy` shim).
- [ ] Narrow the `catch` so only FileSystem errors are swallowed; a `TypeError` must surface.
- ~25 lines · spec `session-integrity` R6

### QA gate — Set 1
- [x] `npx tsc --noEmit` · `expo lint` clean. *(tsc 0; lint 0 errors, 10 pre-existing warnings)*
- [ ] Login A → chat + advance plan → logout → login B → same case: chat empty, plan at zero.
- [ ] Same, but the logout is forced by a 401.
- [ ] Exploration mode browses the map without logging itself out.
- [ ] A photo over 5 MB is rejected before any request.

> ⚠️ The four behavioural checks **have not been run** — they need the app on a
> device with a reachable backend. Static gates only so far.

---

## Set 2 — Normalised case store (~350 lines) · U4

Widest blast radius. Lands alone; nothing else in this Set.

### T5 · Reshape `casesSlice`
- [ ] `{ entities: Record<string, RescueCase>, nearbyIds: string[], loading, error, lastFetch }`.
- [ ] `fetchSuccess` merges into `entities`, replaces **only** `nearbyIds`.
- [ ] `upsertCase` writes one entity, does not touch `nearbyIds`.
- [ ] `selectCaseById(id)` keeps its exact signature and memoisation.
- [ ] Add `selectNearbyCases` returning `nearbyIds.map(id => entities[id])`, filtering misses.
- [ ] Add `pruneStaleCases(maxAgeMs)` — drops entities neither in `nearbyIds` nor currently open.
- ~130 lines · spec `state-consistency` R1

### T6 · Migrate consumers
- [ ] `features/map/useCases.ts` — reads `selectNearbyCases`, dispatches the prune after a successful fetch.
- [ ] `features/map/MapScreen.tsx` — keeps `selectedId` when the entity still exists; falls back to the first nearby case only when it does not (R1.2).
- [ ] `features/case/useCaseDetail.ts`, `app/(main)/case/[id]/rescue.tsx`, `app/(main)/chat.tsx`, `app/(main)/report.tsx` — verify against the new selectors.
- ~220 lines · spec `state-consistency` R1

### QA gate — Set 2
- [ ] `npx tsc --noEmit` · `expo lint` clean.
- [ ] Open a case detail, force a map refetch: the detail stays on screen with its data.
- [ ] The map's bottom card does not change animal on its own after a refetch.
- [ ] Full navigation sweep: map → detail → rescue → chat → back, no blank screens.

---

## Set 3 — Merge by authority (~145 lines) · U5

Depends on Set 2.

### T7 · Thread `CaseSource` through the adapter and the merge
- [ ] `type CaseSource = 'detail' | 'list' | 'socket'` in `types/case.ts`.
- [ ] `adaptBackendCase(raw, source)` — required parameter, no default (design D2).
- [ ] `mergeRescueCase(incoming, existing, source)`: `detail`/`socket` **replace** `timeline`, `coming`, `comingCount`, `viewers`, `description`, `photo` even when empty; `list` keeps today's conservative behaviour.
- [ ] Call sites pass the right literal: `getById` → `detail`, `getNearby` → `list`, `zone:newCase` → `socket`, `create` → `detail`.
- ~100 lines · spec `state-consistency` R2

### T8 · Adapter robustness
- [ ] `reporterId`: nullish raw value maps to `undefined`, never to the string `"undefined"` (`caseAdapter.ts:102`).
- [ ] Guard `raw.location` before reading `lat`/`lng`; skip and log a malformed case instead of throwing for the whole list.
- ~45 lines · spec `state-consistency` R2.1, R2.2

### QA gate — Set 3
- [ ] `npx tsc --noEmit` · `expo lint` clean.
- [ ] Three accounts claim a case and all cancel → the amber card disappears, counter reaches zero.
- [ ] Your own case shows the "Reportaste este caso" banner, not "Yo lo rescato".
- [ ] A `nearby` response with one malformed case still renders the rest.

---

## Set 4 — Raw timestamps (~285 lines, ATOMIC) · U6

Cannot be split: the renames break every consumer at compile time by design (D7). One commit.

### T9 · Time and format utilities
- [ ] `src/utils/ticker.ts` — module-level subscriber set, one `setInterval(60_000)`, started on the first subscriber and cleared on the last.
- [ ] `src/utils/time.ts` — `relativeTime(iso)` moved out of the adapter.
- [ ] `src/utils/format.ts` — `formatDistance(meters)`, `formatEta(seconds)`.
- [ ] `src/hooks/useRelativeTime.ts` — subscribes to the ticker, returns the formatted string.
- ~120 lines · spec `state-consistency` R3

### T10 · Domain renames
- [ ] `RescueCase`: `ago` → `createdAt` (ISO), `distance` → `distanceM?: number`.
- [ ] `CaseTimelineEvent`: `t` → `occurredAt` (ISO), add `id`.
- [ ] `CaseComing`: `eta` → `etaSeconds?: number`.
- [ ] `caseAdapter` emits raw values and no longer formats anything.
- ~65 lines · spec `state-consistency` R3

### T11 · Consumers
- [ ] `case/[id]/index.tsx` — address row, timeline rows, coming ETA; timeline React key uses the event id, not the formatted time (R3.2).
- [ ] `features/map/components/MapSelectedCard.tsx` — `ago` and `distance`.
- [ ] Any other site `tsc` reports.
- ~100 lines · spec `state-consistency` R3

### QA gate — Set 4
- [ ] `npx tsc --noEmit` · `expo lint` clean.
- [ ] A detail screen left open 20 minutes shows relative times that advanced.
- [ ] Timeline events sharing a timestamp render without duplicate-key warnings.
- [ ] Only one interval is alive with several timestamped screens mounted.

---

## Set 5 — Resilient socket subscriptions (~135 lines) · U7

### T12 · `useSocketEvent` hook
- [ ] `src/realtime/useSocketEvent.ts` per design D9: attaches on mount and on every `connect`; optional `onConnect` callback for re-emitting joins; cleans up on unmount.
- ~60 lines · spec `state-consistency` R4

### T13 · Migrate subscribers
- [ ] `case/[id]/index.tsx` — `case:viewersCount` with `onConnect` re-emitting `case:join`.
- [ ] `features/map/MapScreen.tsx` — `zone:newCase` with `onConnect` re-emitting `zone:subscribe`.
- [ ] `realtime/useAiChat.ts` — replaces the ad-hoc `socket.once('connect', …)` (`:302-309`).
- [ ] Add the missing `case:cancelComing` listener on the case detail (R4.1).
- ~75 lines · spec `state-consistency` R4

### QA gate — Set 5
- [ ] `npx tsc --noEmit` · `expo lint` clean.
- [ ] Cold start straight into a case detail (deep link): the viewer count arrives.
- [ ] Kill and restore the network: the map keeps receiving `zone:newCase` without an app restart.

---

## Set 6 — Close the state machine (~185 lines) · U8

**This is the Set that resolves the gap that motivated the change.**

### T14 · Rescue completion transitions the case
- [ ] `handleAdvance` (`rescue.tsx:339-345`) awaits `casesApi.markRescued(id)` on the last non-evolution step, then refreshes the case into the store.
- [ ] On failure the step does **not** advance and an inline error renders. No silent catch.
- [ ] `goToEvolution` (`:376-379`) uses `router.push`, not `router.replace`.
- ~60 lines · spec `post-rescue-flow` R1, R1.1

### T15 · Cancel a rescue claim
- [ ] `casesApi.cancelComing(id)` → `DELETE /cases/:id/coming`.
- [ ] Case detail offers "Ya no puedo ir" with confirmation when `going` is true.
- [ ] Gated on `capabilities` including `cancel_coming` — hidden when `capabilities` is absent (design D6).
- ~55 lines · spec `post-rescue-flow` R2

### T16 · Skip reaches the backend
- [ ] `handleSkip` (`rescue.tsx:346`) calls `planApi.updateStep(id, stepId, 'skipped')`, fire-and-forget like the advance path.
- ~15 lines · spec `post-rescue-flow` R3

### T17 · Foster and adoption CTAs
- [ ] Case detail: "Está en hogar temporal" → `markFoster`, visible for `rescatado`.
- [ ] Case detail: "Fue adoptado" → `markAdopted`, visible for `rescatado` | `hogar_temporal`.
- [ ] Both gated on `capabilities`; hidden when absent (design D6).
- ~55 lines · spec `post-rescue-flow` R1.3

### QA gate — Set 6
- [ ] `npx tsc --noEmit` · `expo lint` clean.
- [ ] Completing the plan transitions the case to `rescatado`; the detail shows the "Rescatado" pill.
- [ ] **The evolution link appears in the case detail with no workaround.**
- [ ] Leaving the gallery returns to the rescue screen; the gallery reopens from the detail afterwards.
- [ ] A failed `markRescued` shows an error and does not advance the step.
- [ ] "Ya no puedo ir" removes the user and drops the counter.

---

## Set 7 — Real evolution gallery (~285 lines) · U9

### T18 · Strip the mocks, wire the endpoint
- [ ] Delete `USE_MOCK_TIMELINE`, `DEMO_PHOTOS`, `MOCK_IMAGES`, `MOCK_COMMENTS`, `COMMUNITY_AVATARS`, and the `localSource` field.
- [ ] `casesApi.getTimeline` → `getEvolution` hitting `GET /cases/:id/evolution`.
- [ ] `loadTimeline` sets exactly what the server returned; real errors set `timelineError = true`.
- [ ] Empty state renders with its "Subir primera foto" CTA.
- [ ] Successful upload reloads and shows the photo; a failed upload surfaces the error and injects nothing.
- [ ] The community section renders an honest empty state until the endpoints exist (R4.3).
- ~150 lines · spec `post-rescue-flow` R4

### T19 · Mosaic from real dimensions
- [ ] Derive the layout from `widthPx`/`heightPx`, falling back to a square cell when absent. `big`/`wide` leave the domain type.
- [ ] Day counter computed from `careAnchorAt`; hidden when the anchor is absent (R4.2). Delete `dayCount = 12`.
- ~70 lines · spec `post-rescue-flow` R4.1, R4.2

### T20 · Close the cycle by multipart
- [ ] `closeCycle` becomes `multipart/form-data`: `photo` + `caption`, reusing `buildPhotoFile` and `appendPhotoToForm`.
- [ ] Failure keeps the user on the screen with a visible error — remove the `finally` that navigates home regardless.
- [ ] Success refreshes the case into the store before navigating.
- ~65 lines · spec `post-rescue-flow` R5

### QA gate — Set 7
- [ ] `npx tsc --noEmit` · `expo lint` clean.
- [ ] The gallery shows photos actually uploaded for that case; no demo image anywhere.
- [ ] A case with no photos shows the empty state.
- [ ] An uploaded photo survives a reload; a failed upload shows an error and no phantom photo.
- [ ] A failed close keeps the user on the screen.

---

## Set 8 — Cleanup (~165 lines) · U10

### T21 · Tags round-trip
- [ ] Add the inverse of `mapAiTags` and send snake_case from `report.tsx:233`.
- ~30 lines · spec `post-rescue-flow` R6.1

### T22 · Adopt `PlannerStep`
- [ ] `rescue.tsx:576-649` delegates to `src/components/ui/PlannerStep.tsx`; delete the duplicated `STEP_STATUS_STYLE` and `STEP_ICON_MAP`.
- ~60 lines · spec `post-rescue-flow` R6.2

### T23 · Post-rescue map UX
- [ ] Move the behaviour from `MapBottomSheet.tsx:113-128` into `MapSelectedCard`: hide "Voy por él" for rescued cases, switch the secondary CTA to "Ver historia".
- [ ] Delete `src/features/map/MapBottomSheet.tsx`.
- ~60 lines · spec `post-rescue-flow` R6.3

### T24 · Delete dead code
- [ ] `src/mocks/cases.ts` and the unused demo image assets.
- ~15 lines · spec `post-rescue-flow` R6.4

### QA gate — Set 8
- [ ] `npx tsc --noEmit` · `expo lint` clean.
- [ ] A report created with chips sends snake_case tags and they come back on the case.
- [ ] A rescued case on the map hides "Voy por él" and offers "Ver historia".
- [ ] `rg 'USE_MOCK_TIMELINE|DEMO_PHOTOS|MOCK_IMAGES|MOCK_COMMENTS|MapBottomSheet|mocks/cases'` returns nothing.

---

## Set 9 — Android map pin rendering (~190 lines) · U11

Independent of every other Set and of the backend. Added 2026-07-28 after a report that pins render well on iOS and badly on Android.

Background: on Android a `Marker` child is **rasterised into a bitmap**, not rendered as a live view. Animations inside it cannot animate, anything outside the measured bounds is cropped, and iOS shadows do not exist. See [`specs/android-map-rendering`](specs/android-map-rendering/spec.md).

### T25 · Reproduce on a device first
- [ ] Run on a physical Android device and match the symptom against the diagnostic matrix in R0.
- [ ] Record which of R1–R4 are actually present. **Fix only what is confirmed** — the causes are derived from code and upstream issues, not from observation.
- 0 lines · spec `android-map-rendering` R0

### T26 · Platform-conditional pulse
- [ ] iOS keeps the Reanimated loop untouched.
- [ ] Android renders a static urgency ring at fixed opacity instead — the bitmap is captured once, so an animation freezes at an arbitrary frame and differs per pin.
- [ ] Gate with `Platform.OS`. Do **not** re-enable `tracksViewChanges` to animate: that re-rasterises every frame per critical pin.
- ~70 lines · spec `android-map-rendering` R1

### T27 · Size the marker from its maximum extent
- [ ] Add `PULSE_MAX_SCALE = 1.162`; derive `wrapSize = Math.ceil((size + 18) * PULSE_MAX_SCALE)` and centre the pin.
- [ ] Today the wrapper is `size + 24` while the scaled pulse reaches `size + 18` × 1.162 — 4 px of overflow unselected, 6 px selected, cropped out of the bitmap.
- ~30 lines · spec `android-map-rendering` R2

### T28 · Ring instead of shadow on Android
- [ ] `tokens.shadow.sm` on `styles.pin` is iOS-only; `elevation` does not work on markers. Draw a darker outer ring on Android so pins keep their depth.
- ~30 lines · spec `android-map-rendering` R3

### T29 · Fix the freeze race
- [ ] `handleImageLoad` re-enables tracking before freezing again — today a photo arriving after the 3 s fallback leaves the pin permanently frozen without its image.
- [ ] Raise the fallback to 6 s; add an `onError` path that freezes immediately.
- [ ] Evaluate swapping `expo-image` for RN `Image` **inside the marker only** (R4.1) — only if T25 shows the freeze fix is not enough.
- ~50 lines · spec `android-map-rendering` R4

### T30 · Pin the dependency
- [ ] Keep `react-native-maps` at `1.20.1` with a comment recording why: upstream [#5728](https://github.com/react-native-maps/react-native-maps/issues/5728) reports custom markers rendering **outline only** on Android with `tracksViewChanges={false}`, a regression introduced after 1.20.1 and still open.
- ~10 lines · spec `android-map-rendering` R5

### QA gate — Set 9
- [ ] `npx tsc --noEmit` · `expo lint` clean.
- [ ] Critical pins on Android show a stable, uniform ring — no two at different opacities.
- [ ] iOS pulse unchanged from today.
- [ ] The ring is fully visible, not cropped.
- [ ] On a throttled connection every pin eventually shows its photo.
- [ ] Selecting a pin resizes it correctly on Android.
- [ ] Panning with 20+ pins: no flashing, no CPU spike.

---

## Review Workload Forecast

| | |
|---|---|
| **Total estimated lines** | ~1 975 across 9 commits |
| **Largest single Set** | Set 2 — ~350 lines |
| **Sets over the 400-line budget** | **none** |
| **Chained PRs recommended** | No — project policy is `no-pr`; Sets map to work-unit commits |
| **400-line budget risk** | **Low** |
| **Decision needed before apply** | **No** |

Set 4 was flagged during design as a likely budget overrun because D7 makes it atomic. Re-estimated against the actual call sites it lands near ~285 lines, inside the budget. If `tsc` surfaces more consumers than expected during apply and the Set crosses 400, it still cannot be split — record a `size:exception` rather than leaving the repo uncompilable between commits.

### Dependency order

```
Set 1  ─────────────────────────────▶  independent
Set 2  ─────┬───────────────────────▶  must precede 3 and 4
            ├──▶ Set 3
            └──▶ Set 4
Set 5  ─────────────────────────────▶  independent
Set 6  ─────────────────────────────▶  depends on backend for capabilities (T15, T17 hidden until then)
Set 7  ─────────────────────────────▶  depends on GET /cases/:id/evolution
Set 8  ─────────────────────────────▶  after 6 and 7
Set 9  ─────────────────────────────▶  independent · needs a physical Android device
```

Sets 1, 2, 3, 4, 5 and 9 need nothing from the backend. **Sets 6 and 7 are the ones that close the flow**, and they degrade to an honest absence (hidden buttons, empty gallery) rather than to fabricated data if the backend is not ready.

Set 9 is the only one gated on hardware rather than on code: T25 requires reproducing the symptom on a real Android device before the fixes land, because its causes were derived from the source and upstream issue reports, not from observation.
