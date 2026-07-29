# Proposal: Complete the rescue flow (client retargeting)

> Companion documents: [`docs/flujo-datos.md`](../../../docs/flujo-datos.md) (screen-by-screen audit) and [`docs/backend-architecture.md`](../../../docs/backend-architecture.md) (target backend design).

## Problem Statement

The main flow of Lolo — report → go → rescue → document → close the cycle — breaks in half, and a single root cause accounts for most of it:

**No screen ever calls `markRescued`, `markFoster` or `markAdopted`.** Those three methods exist in `src/services/api/cases.ts:38-40` and have zero call sites. A case can therefore never leave `en_rescate`.

The consequences cascade:

1. The "Completar rescate" button (`rescue.tsx:339-345`) only advances a plan held in Redux. The server never learns the animal is safe.
2. The correct entry point to the evolution gallery already exists and is well built (`case/[id]/index.tsx:477-489`): it uses `router.push` and is gated on the real case status. It is dark because that status never arrives.
3. A workaround CTA was added inside the rescue screen using `router.replace` (`rescue.tsx:378`). It destroys the screen, so after leaving the gallery once **it becomes unreachable** unless the user redoes the whole plan.
4. Even when reached, the gallery is disconnected: `USE_MOCK_TIMELINE = true` (`evolution.tsx:50`) short-circuits the endpoint, and turning the flag off is not enough because `evolution.tsx:256-259` overwrites every real photo with a bundled demo image.
5. Uploading an evolution photo shows the photo **only when the upload fails** (`evolution.tsx:276-294`), and closing the cycle posts a local `file://` URI as JSON, swallows the error and navigates home pretending success (`evolution.tsx:296-308`).

A second, independent family of defects makes the UI disagree with the server:

- Counters cannot decrease: `mergeRescueCase.ts:15-18` treats an empty `rescuers[]` as "no data" and keeps the stale list, so "3 rescatistas van en camino" survives everyone cancelling. This is the highest-damage defect in the product: new users see that help is already on the way and do not go.
- `catch { setGoing(true) }` (`case/[id]/index.tsx:591`) tells the user they are registered even when the request failed.
- The refreshed access token never reaches Redux (`httpClient.ts:78-79`), so the socket keeps the stale JWT and all realtime dies silently after the first reconnection.
- Persisted `rescuePlan` is keyed by `caseId` only and is never cleared on logout, so user B inherits user A's progress and skips the safety steps.
- Relative times are computed once at parse time and frozen into Redux as strings.

## Proposed Solution

Retarget the client to the contract described in `docs/backend-architecture.md`, in ten work units sized under the 400-line review budget.

Backward compatibility with the current backend is **explicitly not a goal** (see Non-Goals). The client and the backend move together.

| Unit | Scope | Primary files |
|---|---|---|
| **U1** | HTTP interceptor: dispatch refreshed tokens to Redux, guard mock sessions, per-request timeouts | `services/httpClient.ts` |
| **U2** | Per-user data isolation: `forceLogout` clears every persisted slice; rescue plan keyed by `(caseId, userId)`; `resetPlan` on logout | `httpClient.ts`, `hooks/auth/useAuth.ts`, `store/slices/rescuePlanSlice.ts` |
| **U3** | Restore the 5 MB photo guard broken by the SDK 54 FileSystem migration | `services/api/upload.ts` |
| **U4** | Normalise `casesSlice` to `entities` + `nearbyIds` so a list refetch cannot delete the case being viewed | `store/slices/casesSlice.ts` + 5 consumers |
| **U5** | Merge by authority instead of by emptiness, so counters can reach zero | `adapters/caseAdapter.ts`, `utils/mergeRescueCase.ts` |
| **U6** | Raw timestamps in the domain + `useRelativeTime` hook with a 60 s ticker | `types/case.ts`, adapter, new hook, 2 consumers |
| **U7** | Resilient socket subscriptions that re-attach on `connect` | `realtime/`, case detail, `MapScreen` |
| **U8** | Close the state machine: `markRescued` on plan completion, `router.push` for the gallery, `cancelComing` listener and CTA, `handleSkip` reaching the backend | `case/[id]/rescue.tsx`, `services/api/cases.ts` |
| **U9** | Real gallery: drop the mocks, reachable empty state, refresh on success, `dayCount` from `careAnchorAt`, multipart `closeCycle` | `case/[id]/evolution.tsx`, `services/api/cases.ts` |
| **U10** | Cleanup: snake_case tags, adopt the unused `PlannerStep`, move the post-rescue map UX out of the dead `MapBottomSheet` into `MapSelectedCard` | several |
| **U11** | Android map pin rendering: platform-conditional pulse, marker bounds, ring instead of shadow, freeze race, dependency pin | `features/map/components/MapPinMarker.tsx`, `features/map/MapScreen.tsx` |

**Ordering constraints:** U1–U3 are mutually independent and can land together. U4 has the widest blast radius and must precede U5 and U6. U8 and U9 are the units that close the gap that motivated this change. U11 is independent of all of them and of the backend, but requires a physical Android device.

### U11 — added 2026-07-28

Reported separately: map pins look correct on iOS and wrong on Android. On Android a `Marker` child is rasterised into a **bitmap** rather than rendered as a live view, so an animation inside it cannot animate, content outside the measured bounds is cropped, and iOS shadow properties do not exist. The current `MapPinMarker` relies on all three. Detail in [`specs/android-map-rendering`](specs/android-map-rendering/spec.md).

The unit also **pins `react-native-maps` at 1.20.1**: upstream [#5728](https://github.com/react-native-maps/react-native-maps/issues/5728) reports custom markers rendering outline-only on Android with `tracksViewChanges={false}`, a regression introduced after 1.20.1 and still unresolved. Upgrading would turn a cosmetic problem into pins that do not render at all.

## Constraints

- No PRs. Work-unit commits directly on `master`, per the project's `no-pr` policy.
- Manual QA only — no test runner exists. Gates are `npx tsc --noEmit` and `expo lint`.
- `node_modules` is not installed in the working copy; `npm install` is required before any gate runs.
- Review budget: 400 lines per work unit.
- Expo SDK 54. APIs must be checked against `https://docs.expo.dev/versions/v54.0.0/` before use — `expo-file-system` and `expo-image-manipulator` both changed.
- New code follows the conventions **as they exist in the code** (inline `StyleSheet` + `theme/tokens.ts`), not the ones described in `MI-FORMA-DE-TRABAJAR.md`. See the divergence note in `openspec/config.yaml`.

## Non-Goals

- **Backend implementation.** It lives in a separate repository. This change only covers the client.
- Backward compatibility with the current backend contract. The two move together; there is a window where the new client does not work against the old server, and that is accepted.
- Donations, the public story feed, and push notifications (blocks B4–B5 of the architecture document).
- Migrating styles to per-screen `.styles.ts` files or reintroducing `react-native-normalize`.
- Adding test infrastructure.

## Success Criteria

1. Completing the rescue plan transitions the case to `rescatado` on the server, and the evolution link in the case detail lights up on its own — the `router.replace` workaround is deleted.
2. The evolution gallery shows real uploaded photos, survives a reload, and reaches its empty state when there are none.
3. Closing the cycle uploads the final photo as multipart and reports a real failure instead of navigating home.
4. Three accounts mark "voy por él" and all cancel → the amber card disappears and the case returns to `avistado`.
5. Logging in as a different user shows an empty plan and an empty chat.
6. A photo over 5 MB is rejected on the device with a visible message.
7. With the network off, "Yo lo rescato" shows an error instead of claiming success.
8. A case detail left open for 20 minutes keeps its relative times current.
9. A map refetch while the detail screen is open does not send it to "Caso no encontrado".
10. Exploration mode can browse the map without logging itself out.

## Risks

| Risk | Mitigation |
|---|---|
| U4 touches 6 files with no tests to catch regressions | Land it alone, verify the full navigation flow manually before continuing |
| The client stops working against the current backend | Accepted and explicit. Coordinate the cutover with the backend team; the architecture document defines the target contract |
| `expo-file-system` and `expo-image-manipulator` changed in SDK 54 | Verify each API against the versioned docs before writing code; `manipulateAsync` is deprecated but functional, `getInfoAsync` moved to `/legacy` |
| Removing the mock gallery leaves the screen empty in demos | The empty state becomes reachable and is designed for this; it is honest about there being no photos yet |
| Work units drift over 400 lines | `tasks.md` splits any unit that exceeds the budget before apply starts |

## Next Step

If approved, proceed to the **Spec phase**: acceptance criteria per work unit, derived from the ten success criteria above.
