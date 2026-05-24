# Proposal: Lolo Frontend MVP

## Problem Statement

The Lolo project has a functional Expo + React Native + Redux Toolkit scaffold with auth flow, but the core dog-rescue feature set is completely absent. The `Lolo-Expo-Frontend.md` specification defines 6 screens, a real-time signal system, AI chatbot integration, camera/geo workflows, and a branded design system — none of which exist in the codebase yet.

The gap between the current scaffold and the target MVP is ~4000+ lines across 16 functional areas. Building it monolithically risks architectural debt and unreviewable diffs.

## Proposed Solution

Build the Lolo frontend MVP in **4 sequential milestones**, each producing a working, testable increment:

| Milestone | Deliverable | Scope |
|-----------|-------------|-------|
| **M1: Foundation** | App boots with design system, all deps installed, branded components render | Dependencies, theme tokens, UI primitives, HTTP client, folder structure, app.json plugins, eas.json |
| **M2: Core Flow** | User can open app → see map → take photo → report a sighting → see case detail | Screens 1-3 (Map, Camera, Report), location services, camera + geo integration, case API |
| **M3: Rescue & AI** | User can claim a rescue, chat with Lolo AI, follow a care planner | Screens 4-5 (Detail, Rescue), WebSocket real-time, AI chat integration, planner UI |
| **M4: Evolution & Polish** | User can upload evolution photos, close the cycle, receive push notifications | Screen 6, push notifications, EAS config, QA checklist, bug fixes |

## Constraints

- No PRs — changes applied directly to working branch.
- Manual QA only (no test runner yet).
- Expo SDK 56 / React Native 0.85 (already pinned).
- Expo Router file-based routing in `src/app/`.
- No web target (iOS/Android only).

## Non-Goals

- Backend API implementation (assumed available per `docs/rescaPET.md`).
- Payment/subscription flows.
- Admin dashboard.
- Multi-language (Spanish only for v1).

## Success Criteria

After M4, a user can:
1. Open the app and see dog rescue cases on a map centered on Barranquilla.
2. Tap `+`, take a photo with embedded GPS, and report a sighting.
3. View case details, see live viewer counts, and claim "Yo lo rescato."
4. Chat with Lolo AI for rescue guidance and follow a 5-step care planner.
5. Upload evolution photos and close the rescue cycle.
6. Receive push notifications for nearby critical cases.

## Risks

| Risk | Mitigation |
|------|------------|
| ~4000 lines without tests | Manual QA per milestone; add test infra as a follow-up |
| Expo SDK 56 compatibility with some deps | Pin exact versions; test on device after each install |
| WebSocket reliability on mobile | Use Socket.IO with reconnection + fallback polling |
| AI chat streaming in React Native | SSE via `EventSource` polyfill or polling fallback |

## Next Step

If approved, proceed to **Spec phase** for **M1: Foundation**.
