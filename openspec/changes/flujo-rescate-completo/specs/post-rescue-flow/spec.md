# Spec: Post-rescue flow

> Change: `flujo-rescate-completo` · Work units **U8–U10**
> Source audit: [`docs/flujo-datos.md`](../../../../docs/flujo-datos.md) §6.4 and §8
> Target contract: [`docs/backend-architecture.md`](../../../../docs/backend-architecture.md) §4

## Scope

Close the half of the state machine the client never drives, and connect the evolution gallery to real data. This is the capability that resolves the gap that motivated the whole change.

---

## Requirements

### R1 — Completing the plan must transition the case

**Problem:** the last plan step's button reads "Completar rescate" (`rescue.tsx:622`) but `handleAdvance` (`:339-345`) only dispatches `advanceStep` to Redux and fires a `PATCH` on the plan. `casesApi.markRescued` — defined at `services/api/cases.ts:38` — has **zero call sites in the repository**. Same for `markFoster` and `markAdopted`.

**Effect:** the case never leaves `en_rescate`. Therefore:
- The "Yo lo rescato" bottom bar never hides (`HIDDEN_BAR_STATUSES`, `index.tsx:75`).
- The donation card stays visible (`index.tsx:276`).
- The evolution link in the case detail (`index.tsx:477-489`) — which is correctly built, uses `router.push` and is gated on real status — **never appears**.
- `hogar_temporal` and `adoptado` are states the UI knows how to paint (`index.tsx:47-64`) and has no way to produce.

**Decision:**
- On completing the last non-evolution step, `handleAdvance` awaits `casesApi.markRescued(id)` and then refreshes the case into the store.
- The call is idempotent server-side (see architecture §4.4), and the backend also triggers the transition from the plan's `triggers_transition` field. Both paths are intentional: the plan can be skipped entirely, the rescue still has to be declarable.
- Failure is **not** silent: if `markRescued` rejects, the step does not advance and an inline error is shown. This is the opposite of the current `catch { setGoing(true) }` anti-pattern.

**R1.1** — `goToEvolution` (`rescue.tsx:376-379`) changes from `router.replace` to `router.push`, so leaving the gallery returns to the rescue screen instead of destroying it.

**R1.2** — Once R1 works, the plan-completion CTA is no longer the only way in. Keep it as a shortcut, but the durable entry is the case detail link, which now lights up by itself.

**R1.3** — Add explicit UI for the two remaining transitions, on the case detail, gated on status:
- `rescatado` → button "Está en hogar temporal" → `casesApi.markFoster(id)`
- `rescatado` | `hogar_temporal` → button "Fue adoptado" → `casesApi.markAdopted(id)`

Both must be gated on the server-provided `capabilities[]` array (architecture §5.4) rather than on client-side id comparisons, which is exactly where the current code gets authorisation wrong.

---

### R2 — A rescuer must be able to cancel

**Problem:** there is no way to undo "Yo lo rescato". `case:cancelComing` is typed (`socketClient.ts:21`) with no emitter and no listener; `DELETE /cases/:id/coming` does not exist in `casesApi`.

**Effect:** combined with the merge defect (see `state-consistency` R2), a stale "3 rescatistas van en camino" is unfixable from the app.

**Decision:**
- Add `casesApi.cancelComing(id)` → `DELETE /cases/:id/coming`.
- On the case detail, when `going` is true, the button offers "Ya no puedo ir" as a secondary action with a confirmation.
- Gate visibility on `capabilities` including `cancel_coming`.

---

### R3 — Skipping a plan step must reach the backend

**Problem:** `handleSkip` (`rescue.tsx:346`) dispatches to Redux and makes **no HTTP call**. The `skipped` state never leaves the device, while `advanceStep` does sync via `planApi.updateStep`.

**Decision:** `handleSkip` calls `planApi.updateStep(id, stepId, 'skipped')`. It stays fire-and-forget, consistent with the existing advance path — Redux remains the source of truth for the UI — but the asymmetry disappears.

---

### R4 — The gallery must show real photos

**Problem:** four defects stacked in `evolution.tsx`:

1. `USE_MOCK_TIMELINE = true` (`:50`) makes `loadTimeline` return `DEMO_PHOTOS` before touching the endpoint (`:249-252`). `casesApi.getTimeline` is never called.
2. Turning the flag off is not enough: the map injects `localSource: MOCK_IMAGES.astro1` into **every** backend item (`:256-259`), and `MosaicCell` prefers `localSource` over `uri` (`:200`). Real photos would render as N copies of the same demo image.
3. The empty state is unreachable: `photos` always falls back to `DEMO_PHOTOS` and the `catch` forces `timelineError = false` (`:264-266`).
4. Upload results are inverted (`:276-294`): on success it reloads the mock and **the photo disappears**; on failure it injects the photo locally, so it is visible only when the upload failed.

**Decision:**
- Delete `USE_MOCK_TIMELINE`, `DEMO_PHOTOS`, `MOCK_IMAGES` and the `localSource` field from the photo type.
- `loadTimeline` calls `casesApi.getEvolution(id)` (renamed from `getTimeline`, per architecture §5.2) and sets exactly what the server returned.
- On a real error, `timelineError = true` and the error state renders.
- On empty, the empty state renders with its "Subir primera foto" CTA.
- On successful upload, reload and show the new photo. On failure, surface the error — do not fake success.

**R4.1** — Layout stops reading `big`/`wide` from the API and derives the mosaic from `widthPx`/`heightPx`, falling back to a square cell when they are absent.

**R4.2** — `dayCount` is hardcoded to `12` (`:232`) and the header always reads "Día 12 · ciclo casi completo". Compute it from `careAnchorAt` on the case; hide the counter when the anchor is absent.

**R4.3** — `MOCK_COMMENTS` (`:35-39`), `COMMUNITY_AVATARS` (`:62-68`) and "María, Carlos y 118 más" (`:405-407`) are fabricated social proof. Until the community endpoints exist (architecture §5.3), the section renders an honest empty state instead of invented names and reaction counts.

---

### R5 — Closing the cycle must upload the photo

**Problem:** `closeCycle` posts `{ finalPhoto, caption }` as JSON where `finalPhoto` is a local `file://` URI (`cases.ts:61-62`, `evolution.tsx:300`). The backend cannot resolve it. The `catch` swallows the error and `router.replace('/(main)/home')` runs in the `finally` (`:302-306`), so **the user always sees success** while the case stays open.

**Decision:**
- `closeCycle` becomes `multipart/form-data`: `photo` (file) + `caption` (text), reusing `buildPhotoFile` and `appendPhotoToForm` from `services/api/upload.ts`.
- On failure, stay on the screen and show the error.
- On success, refresh the case into the store before navigating, so the map and detail reflect the closed cycle.

---

### R6 — Cleanup

**R6.1 — Tags** — the report form sends Spanish UI labels (`"Con collar"`, `"Parece perdido"`) while `POST /ai/analyze-photo` returns snake_case (`con_collar`, `perdido`). `mapAiTags` (`report.tsx:109-120`) translates inbound but nothing translates outbound. Add the inverse mapping and send snake_case, per architecture §5.2.

**R6.2 — `PlannerStep`** — `src/components/ui/PlannerStep.tsx` is written and imported by nobody; `rescue.tsx:576-649` reimplements step rendering inline with its own duplicate `STEP_STATUS_STYLE` and `STEP_ICON_MAP`. Adopt the component and delete the duplication.

**R6.3 — Post-rescue map UX** — `MapBottomSheet.tsx` is dead code, but it holds the only post-rescue behaviour the map ever had (`:113-128`): it hides "Voy por él" for rescued cases and switches the secondary CTA to "Ver historia". `MapSelectedCard`, which is the one actually rendered, never reads `status`. Move that behaviour across, then delete `MapBottomSheet.tsx`.

**R6.4** — Delete `src/mocks/cases.ts` (only self-referenced) and the now-unused mock image assets.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit` exits 0.
- [ ] `expo lint` exits 0 warnings.
- [ ] **R1** — Completing the last plan step transitions the case to `rescatado` on the server and the detail shows the "Rescatado" pill.
- [ ] **R1** — After that, the case detail shows "Ver evolución de {nombre} →" without any workaround.
- [ ] **R1** — If `markRescued` fails, the step does not advance and an error is visible.
- [ ] **R1.1** — Leaving the gallery returns to the rescue screen, and the gallery can be reopened from the detail afterwards.
- [ ] **R1.3** — A rescued case offers "Está en hogar temporal"; a fostered one offers "Fue adoptado".
- [ ] **R2** — "Ya no puedo ir" removes the user from the rescuers list and the counter drops.
- [ ] **R3** — Skipping a step and reloading the app preserves the `skipped` state from the server.
- [ ] **R4** — The gallery shows photos actually uploaded for that case, and no demo image appears anywhere.
- [ ] **R4** — A case with no evolution photos shows the empty state with its CTA.
- [ ] **R4** — Uploading a photo shows it after a reload; a failed upload shows an error and no phantom photo.
- [ ] **R4.2** — The day counter matches the real elapsed time since the rescue, or is hidden.
- [ ] **R5** — Closing the cycle uploads the final photo; the case appears closed after returning to the map.
- [ ] **R5** — A failed close keeps the user on the screen with a visible error.
- [ ] **R6.1** — A report created with chips sends snake_case tags and they come back on the case.
- [ ] **R6.3** — A rescued case on the map hides "Voy por él" and offers "Ver historia".
- [ ] No references remain to `USE_MOCK_TIMELINE`, `DEMO_PHOTOS`, `MOCK_IMAGES`, `MOCK_COMMENTS`, `MapBottomSheet` or `mocks/cases.ts`.
