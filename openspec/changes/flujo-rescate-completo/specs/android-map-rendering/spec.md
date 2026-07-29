# Spec: Android map pin rendering

> Change: `flujo-rescate-completo` · Work unit **U11**
> Added 2026-07-28 after a report that pins look correct on iOS and wrong on Android.

## Scope

Make the map pins render on Android with the same fidelity they already have on iOS.

**Confidence note:** the causes below are derived from reading the code and cross-checking against upstream issues and the official `react-native-maps` documentation. They have **not** been confirmed on a physical Android device — there is none in this working copy. R0 exists to close that gap before the fixes land.

---

## Background: why Android is different

On iOS a `Marker` child is a **live view**. On Android, Google Maps has no concept of a live view inside a marker: `react-native-maps` renders the children off-screen, **rasterises them into a bitmap**, and hands that bitmap to the map. Everything follows from that:

- An animation inside a marker cannot animate. It is captured once.
- Anything drawn outside the measured bounds of the marker's root view is cropped out of the bitmap.
- iOS `shadow*` properties do not exist in the rasteriser.

`tracksViewChanges` controls whether the bitmap is re-captured when children change. It defaults to `true`, which re-rasterises **every frame** — correct output, very high CPU. The current code already implements the standard mitigation (capture, then freeze) in `MapScreen.tsx:33-92`.

---

## Requirements

### R0 — Confirm the symptom before changing anything

**Decision:** run the app on a physical Android device and capture what is actually wrong, matching it against the four hypotheses below. Fix only what is confirmed.

Diagnostic matrix:

| If you see | Cause | Fix |
|---|---|---|
| The pulse of critical cases does not animate; each pin sits at a different fixed opacity | R1 | Static ring |
| The pulse is visibly cut off at the edges | R2 | Bounds |
| Pins look flat compared to iOS | R3 | Shadow |
| Some pins never show the photo | R4 | Freeze race |
| Pins flash or blink while panning | Re-rasterisation | Confirm the freeze is working |

---

### R1 — The pulse animation cannot work on Android

**Problem:** `MapPinMarker.tsx:27-35` runs a Reanimated loop on critical cases: opacity `0.35 → 0.08` over 900 ms, with a coupled scale. Meanwhile `PinMarker` (`MapScreen.tsx:46-66`) freezes the marker 120 ms after the image loads, or at 3 s.

The bitmap is captured **once, mid-animation**. Whatever opacity the pulse happened to hold at that instant is frozen forever, and it differs per pin depending on when each image finished loading.

**Effect:** on iOS, critical cases breathe. On Android they are static blobs at arbitrary opacities — which reads exactly as "se ve mal" next to the iOS build.

Upstream confirms animated children inside markers are unsupported on Android ([#4988](https://github.com/react-native-maps/react-native-maps/issues/4988)).

**Decision:** the pulse becomes **platform-conditional**.

- iOS keeps the Reanimated loop unchanged.
- Android renders a **static** double ring: an outer ring at a fixed opacity (~0.25) plus the existing white border. Same visual language of urgency, captured cleanly in one bitmap.
- Do **not** attempt to animate by re-enabling `tracksViewChanges` — that re-rasterises every frame for every critical pin on screen and is the CPU trap the docs warn about.

**R1.1** — Gate with `Platform.OS`, not with a runtime capability check. The difference is structural, not a bug to detect.

---

### R2 — The pulse overflows the marker bounds and is cropped

**Problem:** the wrapper is `size + 24` (`MapPinMarker.tsx:42`). The pulse is `size + 18` and carries `transform: scale(1 + (0.35 - pulse.value) * 0.6)` (`:34`).

At the end of the animation (`pulse.value = 0.08`) the scale reaches `1.162`:

| State | Wrapper | Pulse at max scale | Overflow |
|---|---|---|---|
| Unselected | 68 px | 62 × 1.162 = **72 px** | 4 px |
| Selected | 80 px | 74 × 1.162 = **86 px** | 6 px |

The bitmap is only as large as the measured root view. Everything past those bounds is cropped. `overflow: visible` does not help — this is not CSS clipping, it is the size of the captured bitmap. Reported upstream with the same conclusion.

**Decision:** size the wrapper from the **maximum** extent the content can reach, not its resting extent. Introduce `PULSE_MAX_SCALE = 1.162` and derive `wrapSize = Math.ceil((size + 18) * PULSE_MAX_SCALE)`, then centre the pin within it.

Applies on both platforms — on iOS the crop is invisible today, but the geometry is wrong either way and the fix costs nothing.

---

### R3 — Marker shadows are a no-op on Android

**Problem:** `styles.pin` spreads `tokens.shadow.sm` (`MapPinMarker.tsx:109`). Those are iOS `shadowColor` / `shadowOffset` / `shadowOpacity` / `shadowRadius` properties. Android only honours `elevation`, and `elevation` is [documented as not working on markers](https://github.com/react-native-maps/react-native-maps/issues/4818) because the bitmap has no z-context.

**Effect:** pins have depth on iOS and are flat on Android.

**Decision:** on Android, replace the shadow with something the rasteriser can capture — a 1 px darker outer ring drawn just outside the white border. Do not pull in a shadow-rasterising dependency for a single element.

---

### R4 — A slow image permanently freezes the pin without its photo

**Problem:** `PinMarker` arms two independent timers (`MapScreen.tsx:52-66`):

- `handleImageLoad` → freeze 120 ms after `onLoad`
- a 3 s fallback → freeze regardless

If the photo takes longer than 3 s (slow network, cold cache), the fallback freezes the marker **while it is still empty**. When `onLoad` finally fires, `freeze()` runs again and only re-clears an already-cleared flag — `tracksViewChanges` is never re-enabled.

**Effect:** on a slow connection some pins stay frozen showing the empty placeholder for the rest of the session. This also matches upstream reports of remote images not appearing in Android custom markers ([#5707](https://github.com/react-native-maps/react-native-maps/issues/5707)).

**Decision:**
- `handleImageLoad` re-enables tracking before freezing again: `setTracks(true)` → capture → freeze on the next tick.
- Raise the fallback from 3 s to 6 s, and treat it as a safety net rather than the normal path.
- Handle `onError` too: freeze immediately so a broken URL does not keep the marker rasterising for 6 s.

**R4.1** — Consider swapping `expo-image` for React Native's `Image` **inside the marker only**. `expo-image` adds decode scheduling, recycling and a transition layer, none of which are designed to be observed by an off-screen rasteriser; RN's `Image` has more predictable `onLoad` semantics for this use. Verify on device (R0) before committing to the swap — if R4's fix alone resolves it, leave `expo-image` in place.

---

### R5 — Do not upgrade `react-native-maps`

**Finding:** the project is on **1.20.1**. Upstream [#5728](https://github.com/react-native-maps/react-native-maps/issues/5728) reports that custom markers with `tracksViewChanges={false}` render **only their outline** on Android — text and pin missing — and identifies the regression as appearing **between 1.20.1 (working) and 1.26.1 (broken)**. It is open, unassigned, with no fix.

**Decision:** pin `react-native-maps` at `1.20.1` and add a comment recording why. An upgrade would trade the current cosmetic problem for pins that do not render at all.

**R5.1** — This constrains the Expo SDK upgrade path. Record it so a future `npx expo install --fix` does not silently bump the version.

---

## Out of scope

Marker clustering, `Marker.Animated` for position transitions, and switching to the native `image` prop with server-rendered pin sprites. The last one is the robust long-term answer for Android — the server composes the photo into a pin-shaped PNG and the client uses `image` instead of children — but it needs backend work and belongs with the media pipeline in [`backend-architecture.md`](../../../../docs/backend-architecture.md) §3.4.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit` · `expo lint` clean.
- [ ] **R0** — The symptom is reproduced on a physical Android device and matched to a hypothesis before any fix lands.
- [ ] **R1** — Critical pins on Android show a stable, uniform urgency ring; no two pins sit at different opacities.
- [ ] **R1** — iOS keeps its animated pulse, visually unchanged from today.
- [ ] **R2** — The urgency ring is fully visible on Android, not cropped at the edges.
- [ ] **R3** — Android pins read with the same depth as iOS, via the ring rather than a shadow.
- [ ] **R4** — On a throttled connection every pin eventually shows its photo; none stays stuck on the placeholder.
- [ ] **R4** — A broken photo URL leaves a clean placeholder pin, not a rasterising one.
- [ ] Selecting a pin resizes it correctly on Android (44 → 56) and the new size is captured.
- [ ] Panning and zooming with 20+ pins shows no flashing and no CPU spike.
- [ ] `package.json` pins `react-native-maps` at `1.20.1` with a comment explaining R5.
