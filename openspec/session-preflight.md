## SDD Session Preflight

Date: 2026-07-28 (actualizado desde 2026-05-23)

- **execution_mode**: interactive
- **artifact_store**: openspec
- **pr_strategy**: no-pr
- **review_budget_lines**: 400
- **strict_tdd**: false — sin infraestructura de tests, QA manual

Project: lolo — React Native + Expo app for street dog rescue signaling

## Progress pointer

### `lolo-mvp` (abierto)

- **Tracker:** `openspec/changes/lolo-mvp/PROGRESS.md`
- **Estado:** M1 ✅ · M2 ✅ · M3 ✅ · M4 🟡 60% (push ⬜, EAS ⬜, T25 evolución ⬜)

### `flujo-rescate-completo` (nuevo)

- **Alcance:** retargeting del cliente al contrato de backend objetivo
- **Origen:** auditoría del 2026-07-28 — el flujo se corta porque ninguna
  pantalla llama `markRescued`, así que el caso nunca sale de `en_rescate`
  y la galería de evolución queda inalcanzable
- **Insumos:** `docs/flujo-datos.md`, `docs/backend-architecture.md`
- **Nota:** el backend vive en otro repo; este change solo cubre el cliente
