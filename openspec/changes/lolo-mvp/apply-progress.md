# Apply Progress — lolo-mvp

## T17b · Fix reduced-motion warnings (Reanimated)
- **Status:** ✅ complete (applied in prior session)
- **Files changed:**
  - `src/features/map/PinDrop.tsx` — `ReduceMotion.Never` on pulse loops
  - `src/features/map/components/MapPinMarker.tsx` — `ReduceMotion.Never` on pulse
- **tsc:** 0 errors (at time of apply; pre-T16 home.tsx errors still present)
- **Deviations:** none

---

## T16 · Consolidate home.tsx + fix routes + fix PinDrop
- **Status:** ✅ complete
- **Date:** 2026-05-23
- **Files changed:**
  - `src/app/(main)/home.tsx` — replaced ~200-line inline implementation with 4-line thin shell rendering `<MapScreen />`
  - `src/features/map/MapBottomSheet.tsx` — fixed 2 route strings: `/case/${id}` → `/(main)/case/${id}`
  - `src/features/map/PinDrop.tsx` — renamed props `lat`/`lng` → `latitude`/`longitude`; removed unused `useTheme` import and `const t`; fixed `useEffect` deps (added `pulseScale`, `pulseOpacity`)

- **Note on MapScreen.tsx:** no changes needed. `MapScreen.tsx` uses `MapPinMarker`
  (not `PinDrop`) and already passes `caseItem.latitude`/`caseItem.longitude` via the
  full `caseItem` prop. `PinDrop` had no consumers after `home.tsx` was replaced —
  it remains available as an internal feature component.

- **Verification commands run:**
  ```
  npx tsc --noEmit    → 0 errors (exit 0)
  npx expo lint       → 0 errors, 1 warning (axios informational — pre-existing, not suppressible)
  ```

- **Deviations from spec:** none. All 4 acceptance criteria met:
  - ✅ `home.tsx` renders `<MapScreen />` with no inline map logic
  - ✅ `npx tsc --noEmit` exits 0
  - ✅ Route to case detail is `/(main)/case/${id}` (verified in MapBottomSheet lines 116, 123)
  - ✅ FAB route is `/(main)/camera` (already correct in MapScreen — no change needed)

- **PR boundary:** n/a (no-pr strategy)

---

## Remaining tasks (M2 Set 1)

- T15 · Fix type system + mocks → **Cursor**
- T17 · Extend Icon + lint fixes → **Cursor**
- T17b ✅ done

## Remaining tasks (M2 Set 2+)

- T18 · Camera screen → sdd-apply
- T19 · Report screen → sdd-apply
- T20 · Case detail → Cursor
- T22 · Auth real → sdd-apply (blocker)
- T23 · Token refresh → sdd-apply
- T21b · API layer real → sdd-apply
