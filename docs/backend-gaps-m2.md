# Backend gaps al cerrar M2 (frontend)

> **Fecha:** 2026-05-24  
> **Alcance:** Lo que el cliente Expo **va a consumir o asumir** al terminar las épicas A–D de M2 (cámara → reporte → detalle → rescate activo), comparado con lo que hoy está en `lolo.postman_collection.json`, `sockets.md` y el código en `src/services/api/`.

**Leyenda**

| Símbolo | Significado |
|--------|-------------|
| ✅ | Documentado en Postman / ya cableado en el app |
| ⚠️ | Existe pero el contrato no cubre lo que pide M2 |
| ❌ | No existe o el app lo mockea / estado local |
| 🔌 | Solo Socket.IO (sin REST en Postman) |

---

## Resumen ejecutivo

Tras M2 el frontend puede **recorrer el flujo completo en UI**, pero para que sea **producto real end-to-end** el backend debe cerrar sobre todo:

1. **`POST /api/cases`** con campos de reporte (urgencia, especie, tags, dirección, foto).
2. **Respuestas enriquecidas** de `GET /cases/:id` y `GET /cases/nearby` (timeline, coming con detalle, viewers, URLs de foto).
3. **Plan de rescate** (`GET` + `PATCH` o eventos socket) — hoy el tab Plan de `/rescue` no tiene API.
4. **Uploads** (presigned S3 o multipart estable) si no se confía solo en `photos` en el mismo `POST /cases`.

Lo que **no hace falta mockear** si el backend está arriba: `coming`, `arrived`, `nearby`, `getById`, auth y chat IA por socket.

---

## Matriz rápida

| Capacidad M2 | Endpoint / canal esperado | Postman / repo | Gap |
|--------------|---------------------------|----------------|-----|
| Mapa: casos cercanos | `GET /api/cases/nearby` | ✅ | ⚠️ Shape incompleto (ver §2) |
| Detalle de caso | `GET /api/cases/:id` | ✅ | ⚠️ Sin `timeline`, `coming` rico, `viewers` |
| Crear reporte | `POST /api/cases` | ✅ (básico) | ⚠️ Body M2 más rico que el ejemplo Postman |
| ~~Crear avistamiento~~ | `POST /api/sightings` | ❌ (legacy en app) | Eliminar del backend si existía; usar solo `/cases` |
| Voy por él | `POST /api/cases/:id/coming` | ✅ | ⚠️ Sin body `eta` / `mode` en Postman |
| Llegué (rescate activo) | `POST /api/cases/:id/arrived` | ✅ | ⚠️ Idempotencia / orden con `coming` |
| Chat Lolo en rescate | `ai:rescueStart`, `ai:chat` | 🔌 | ✅ para chat; ❌ plan no via socket |
| Plan de rescate (5 pasos) | `GET /ai/plan/:caseId` | ❌ | ❌ REST no documentado |
| Marcar paso del plan | `PATCH /ai/plan/:caseId/:stepId` | ❌ | ❌ |
| Subida de foto (presigned) | `POST /api/uploads/presigned-url` | ❌ | ❌ (solo en prototipo HTML) |
| Subida alternativa | `POST /api/cases` multipart `photos` | ✅ en Postman | ⚠️ Validar límites, tipos MIME, tamaño |
| Nuevo pin en mapa tras crear | `zone:newCase` (socket) | 🔌 | ⚠️ Confirmar payload = `BackendCase` adaptado |
| Timeline dedicado | `GET /api/cases/:id/timeline` | ❌ | ❌ (opcional si va embebido en `GET :id`) |
| Geo inverso (opcional server) | `GET /api/geo/reverse` | ✅ | Opcional — el app usa `expo-location` |

---

## 1. Casos — crear reporte (`POST /api/cases`)

### Lo que enviará el frontend al terminar M2 (épica B)

```ts
// Contrato objetivo del cliente (report.tsx + casesApi.create)
{
  title?:       string;          // derivado de species + tags o fijo "Avistamiento"
  description?: string;
  urgency:      'critico' | 'urgente' | 'observacion';
  species:      'perro' | 'gato' | 'otro';
  tags?:        string[];        // ej. herido, asustado, flaco, con_collar, perdido
  location:     { lat: number; lng: number };
  address?:     string;          // reverse geocode en dispositivo
  photos?:      File | Blob;     // multipart — imagen comprimida ~1600px JPEG 80%
}
```

### Lo que documenta Postman hoy

- JSON: `title`, `description`, `location` (objeto `{ lat, lng }`).
- Multipart: mismos campos + `photos` (archivo).
- **No aparecen:** `urgency`, `species`, `tags`, `address`.

### Gaps backend

| # | Gap | Prioridad | Notas |
|---|-----|-----------|--------|
| 1.1 | Persistir y devolver `urgency`, `species` | **P0** | El tipo `BackendCase` ya reserva `urgency?` / `species?` como futuros; el mapper del app hace fallback a `'observacion'` / `'perro'` si faltan. |
| 1.2 | Campo `tags` (array o string JSON) | **P1** | Sin esto, los chips del formulario no llegan al servidor ni al contexto de IA. |
| 1.3 | `address` en create y en respuestas | **P1** | Hoy el app usa dirección del GPS local; conviene persistirla en el caso. |
| 1.4 | Validación de foto (tamaño, tipo, máx. 1–3) | **P1** | Definir límite (ej. 5 MB) y errores 4xx claros. |
| 1.5 | Response 201 con caso completo | **P0** | Incluir `id`, `photoUrls[]`, `status`, `createdAt`, campos M2 — el app hace `upsertCase` y navega a `case/[id]`. |
| 1.6 | Emitir `zone:newCase` al crear | **P1** | Para que otros mapas actualicen sin refetch manual. |
| 1.7 | Deprecar `POST /api/sightings` | **P2** | El app aún tiene `sightingsApi` → debe migrar a `casesApi.create`; el backend no debería exponer dos rutas. |

### Ejemplo de response deseada (201)

```json
{
  "data": {
    "id": 42,
    "title": "Avistamiento — perro",
    "description": "Cerca del parque, cojea",
    "status": "avistado",
    "urgency": "critico",
    "species": "perro",
    "tags": ["herido", "asustado"],
    "location": { "lat": 10.9447, "lng": -74.7713 },
    "address": "Cra 46 · El Prado",
    "photoUrls": ["https://cdn…/cases/42/photo.jpg"],
    "photos": ["cases/42/photo.jpg"],
    "reporterId": 7,
    "createdAt": "2026-05-24T18:00:00.000Z",
    "updatedAt": "2026-05-24T18:00:00.000Z",
    "rescuers": []
  }
}
```

---

## 2. Casos — lectura (`GET /api/cases/nearby`, `GET /api/cases/:id`)

### Lo que necesita el frontend post-M2

| Campo en `RescueCase` | Uso en UI | Estado en adapter actual |
|----------------------|-----------|---------------------------|
| `urgency`, `species` | Pin, detalle, contexto IA | Fallback si el backend no los manda |
| `timeline[]` | Detalle + rescate | **Siempre `[]`** — `adaptBackendCase` no mapea timeline |
| `coming[]` con `eta`, `mode` | Tarjeta “vienen en camino” | Solo `name` / `avatar` desde `rescuers` |
| `viewers` | Badge “EN VIVO” | Hardcode `0`; real por socket `case:viewersCount` |
| `distance` | Meta “a X m” | Vacío — calcular en cliente o devolver `distanceM` |
| `reporter`, `reporterAvatar` | Fila reportero | Placeholder `Usuario #id` |
| `photo` | Hero / pin | OK si `photoUrls[0]` existe |

### Gaps backend

| # | Gap | Prioridad | Notas |
|---|-----|-----------|--------|
| 2.1 | `timeline` embebido en `GET /cases/:id` **o** `GET /cases/:id/timeline` | **P0** | Sin esto el detalle sigue dependiendo de mocks. Eventos: `{ t, who, action, icon }` o ISO + tipo. |
| 2.2 | Lista `coming` con `eta`, `mode`, avatares | **P1** | Postman no documenta body de `POST …/coming`; el diseño pide `{ eta, mode, shareLocation }`. |
| 2.3 | `viewersCount` en GET o solo socket | **P2** | El app puede seguir con `case:join` + `case:viewersCount`; documentar una sola fuente de verdad. |
| 2.4 | `distanceM` / `distance` en nearby | **P2** | Mejora UX del mapa; hoy el cliente no calcula haversine en lista. |
| 2.5 | Perfil de reportero (`name`, `avatar`) | **P2** | Evita strings `Usuario #7`. |
| 2.6 | Filtros en nearby (`urgency`, `status`) | **P3** | M2 no exige filtros en mapa; útil después. |

---

## 3. Transiciones de estado

### Ya usados en M2

| Acción UI | Endpoint | En app |
|-----------|----------|--------|
| Voy por él | `POST /api/cases/:id/coming` | `case/[id].tsx`, `casesApi.markComing` |
| Llegué (al abrir rescate) | `POST /api/cases/:id/arrived` | Planificado C8 — **secuencial** `markComing` → `markArrived` |
| Rescatado / hogar / adoptado | `rescue`, `foster-home`, `adopted` | API existe; fuera del happy path M2 |

### Gaps backend

| # | Gap | Prioridad | Notas |
|---|-----|-----------|--------|
| 3.1 | **Idempotencia** de `coming` / `arrived` | **P1** | C8 puede llamar ambos al entrar a `/rescue`; no debería fallar si ya están aplicados. |
| 3.2 | Reglas de transición documentadas | **P1** | Ej. `arrived` sin `coming` → ¿409 o auto-coming? |
| 3.3 | Payload de `POST …/coming` | **P1** | Alinear con `CaseComing` del cliente (`eta`, `mode`). |
| 3.4 | `DELETE …/coming` | **P2** | Socket ya define `case:cancelComing`; falta en Postman. |
| 3.5 | Evento `case:statusChanged` con estados alineados al app | **P0** | Usar mismos strings que el mapper: `avistado`, `en_camino`, `en_rescate`, etc. |

---

## 4. Uploads (épica D — `upload.ts`)

### Diseño M2 en frontend

1. Comprimir imagen (`expo-image-manipulator`).
2. **Opción A:** `POST /uploads/presigned-url` → PUT S3 → `POST /cases` con URL.  
3. **Opción B (MVP):** `POST /api/cases` multipart con `photos` directamente.

### Gaps backend

| # | Gap | Prioridad | Notas |
|---|-----|-----------|--------|
| 4.1 | `POST /api/uploads/presigned-url` (o `/uploads/sign`) | **P1** | Referenciado en `Lolo-Implementacion.html`; **ausente en Postman**. |
| 4.2 | `POST /api/uploads/complete` (thumbnail, URL pública) | **P2** | Patrón rescaPET en `inspiration/docs/rescaPET.md`. |
| 4.3 | Política CORS / headers para PUT desde React Native | **P1** | Bloqueo frecuente en dispositivo real. |
| 4.4 | Si solo multipart: documentar límites y nombre del campo (`photos` vs `photo`) | **P0** | Postman usa `photos`; el cliente debe usar el mismo nombre. |

**Recomendación:** Para cerrar M2 sin bloquear, el backend puede declarar **multipart en `POST /cases` como camino oficial** y dejar presigned para M3/M4.

---

## 5. IA y plan de rescate (épica C)

### Lo que hará el frontend

| Feature | Implementación prevista | Backend hoy |
|---------|-------------------------|---------------|
| Tab Chat en `/case/[id]/rescue` | `useAiChat` + `ai:rescueStart` / `ai:chat` | 🔌 Documentado en `sockets.md` |
| Tab Plan | `rescuePlanSlice` + `PlannerStep` | ❌ Sin API |
| Cargar plan | `casesApi.getPlan(id)` | ❌ No existe en `cases.ts` |
| Marcar paso | `casesApi.markStep(id, stepId)` | ❌ No existe |
| Hero progreso | % desde `steps` del plan | ❌ |

### Endpoints del prototipo (no en Postman)

```
GET    /api/ai/plan/:caseId
PATCH  /api/ai/plan/:caseId/:stepId
```

También aparecen en documentación como alternativa REST a sockets; el módulo AI en Postman dice explícitamente que **no hay REST de plan** — solo streaming de chat.

### Gaps backend

| # | Gap | Prioridad | Notas |
|---|-----|-----------|--------|
| 5.1 | **Modelo de plan** persistido por `caseId` | **P0** | 5 pasos con estado: `done` \| `active` \| `next` \| `pending` \| `skipped`. |
| 5.2 | `GET /api/ai/plan/:caseId` | **P0** | O evento socket `ai:plan` al `ai:rescueStart`. |
| 5.3 | `PATCH /api/ai/plan/:caseId/:stepId` body `{ status }` | **P0** | Sincronizar con UI al completar pasos manualmente. |
| 5.4 | Actualización del plan tras `ai:chat` / check-in foto | **P1** | Diseño: “la IA va ajustando el plan” — requiere persistencia y push al cliente (`ai:planUpdated`?). |
| 5.5 | `POST /api/ai/photo-checkin` | **P3** | M4 evolución; no bloquea M2. |
| 5.6 | Unificar `ai:rescueStart` REST vs socket | **P2** | Postman antiguo menciona `POST /ai/rescue/start`; el app solo usa socket. |

### Shape sugerido del plan (response `GET`)

```json
{
  "data": {
    "caseId": 42,
    "currentStep": 2,
    "dayN": 1,
    "steps": [
      { "id": "approach", "title": "Acercarte con calma", "status": "done" },
      { "id": "assess",   "title": "Valorar heridas",      "status": "active" },
      { "id": "secure",   "title": "Asegurar zona",        "status": "next" },
      { "id": "vet",      "title": "Veterinaria cercana",  "status": "pending" },
      { "id": "transport","title": "Traslado seguro",     "status": "pending" }
    ]
  }
}
```

### Workaround del frontend hasta que exista 5.x

- Plan **mock en Redux** (`rescuePlanSlice`) keyed por `caseId`.
- Chat real vía socket; plan desincronizado del backend.

---

## 6. Socket.IO — complementos para M2

| Evento | ¿Documentado? | Gap para M2 |
|--------|---------------|---------------|
| `ai:chat`, `ai:rescueStart`, `ai:chunk`, `ai:done` | ✅ | Incluir `caseContext` rico (urgency, species, tags) en prompts del servidor |
| `zone:newCase` | ✅ | Payload debe ser compatible con `adaptBackendCase` |
| `case:viewersCount` | ✅ | Integrar en detalle/rescate (hoy `viewers: 0`) |
| `case:newComing` / `cancelComing` | ✅ | Refrescar lista `coming` sin refetch completo |
| `case:statusChanged` | ✅ | Invalidar cache / upsert en Redux |
| `ai:plan` / `ai:planUpdated` | ❌ | Alternativa a REST del plan |

---

## 7. Geo (`/api/geo/*`)

Postman incluye `reverse`, `forward`, `autocomplete`, `route`, `vets`, `allies/nearby`.

**M2 no depende del backend para geo** — el app usa `expo-location` + `reverseGeocodeAsync`.

| Gap | Prioridad | Cuándo importa |
|-----|-----------|----------------|
| Usar `GET /api/geo/reverse` para consistencia de direcciones | P3 | Si se quiere una sola fuente de verdad server-side |
| `GET /api/geo/vets` en paso “Veterinaria” del plan | P2 | Cuando el plan deje de ser mock |

---

## 8. Autenticación y errores

| Tema | Estado | Gap |
|------|--------|-----|
| JWT en REST + socket `auth.token` | ✅ | — |
| Refresh en 401 | ✅ en `httpClient` | — |
| Mensajes de error normalizados `{ message }` | ⚠️ | Asegurar en create/plan (422 validación, 413 foto grande) |
| Rate limit en `ai:chat` | ❓ | Documentar límites para UX |

---

## 9. Inconsistencias de contrato a resolver

| Tema | App / openspec | Postman / docs viejos |
|------|----------------|------------------------|
| Ruta de creación | `POST /api/cases` | ~~`POST /api/sightings`~~ |
| Hogar temporal | `foster-home` | `foster` en rescaPET.md |
| Adoptado | `adopted` | `adopt` en rescaPET.md |
| Valores urgency/species | `critico`, `perro` (es) | A veces `critical`, `dog` (en) en docs de inspiración |
| Wrapper de respuesta | `{ data: T }` | Confirmar en todos los endpoints nuevos |

El backend debería publicar **un OpenAPI o Postman actualizado** como fuente única tras implementar los gaps P0.

---

## 10. Priorización sugerida para el equipo backend

### P0 — Bloquea producto real M2

1. `POST /api/cases` con `urgency`, `species`, foto multipart y response completa.  
2. `GET /api/cases/:id` con `timeline` (o sub-recurso) + estados coherentes.  
3. Plan de rescate: `GET` + `PATCH` **o** eventos socket equivalentes.  
4. `case:statusChanged` / `zone:newCase` alineados al shape del app.

### P1 — Calidad del flujo

5. `tags`, `address`, idempotencia `coming`/`arrived`.  
6. Body y respuesta enriquecida de `POST …/coming`.  
7. Upload presigned **o** documentación firme de multipart-only.

### P2 — Polish

8. `viewersCount`, `distanceM`, perfiles de reportero/rescatistas.  
9. `DELETE …/coming`, geo vets para paso del plan.

### P3 — Post-M2

10. `photo-checkin`, donaciones, feed, timeline manual, denuncias.

---

## 11. Checklist de verificación (QA backend)

Cuando el backend declare M2 listo, validar con Postman o e2e:

- [ ] Crear caso con foto + `urgency` + `species` + `tags` → 201 con `photoUrls` y `id`.  
- [ ] El caso aparece en `GET /cases/nearby` en el radio configurado.  
- [ ] `GET /cases/:id` devuelve `timeline` no vacío tras crear.  
- [ ] `POST …/coming` y `POST …/arrived` idempotentes; estados correctos en GET.  
- [ ] Socket: `zone:newCase` al crear; `case:statusChanged` al `arrived`.  
- [ ] `GET /api/ai/plan/:caseId` devuelve 5 pasos; `PATCH` actualiza un paso.  
- [ ] `ai:rescueStart` con `caseId` usa datos reales del caso (no genéricos).  
- [ ] Multipart o presigned funciona desde **dispositivo físico** (no solo simulador).

---

## Referencias en este repo

| Archivo | Contenido |
|---------|-----------|
| `lolo.postman_collection.json` | Contrato REST actual (sin plan ni uploads) |
| `sockets.md` | Eventos Socket.IO (IA + casos) |
| `openspec/changes/lolo-mvp/specs/m2-core-flow/spec.md` | A1.4–A1.6 body real de `/cases` |
| `src/services/api/cases.ts` | Cliente actual (sin `create`, sin plan) |
| `src/types/backendCase.ts` | Campos opcionales `urgency`, `species` |
| `Lolo-Implementacion.html` | Prototipo con `/uploads/presigned-url` y `/ai/plan` |

---

*Documento generado para alinear frontend M2 con backend rescaPET. Actualizar cuando Postman incluya plan, uploads y campos de reporte.*
