# Fidelidad visual — Case Detail Screen

> **Fecha:** 2026-05-24
> **Pantalla:** `src/app/(main)/case/[id].tsx`
> **Referencia:** screenshot real con backend conectado (Barranquilla, mayo 2026)

Este documento mapea el delta entre la implementación actual y el diseño objetivo,
priorizando por impacto visual y facilidad de ejecución.

---

## Estado actual vs objetivo (resumen rápido)

| # | Gap | Impacto | Esfuerzo | Archivo |
|---|-----|---------|----------|---------|
| G1 | Hero image 280px que no aparece en el diseño | 🔴 Alto | Medio | `[id].tsx` |
| G2 | Layout sin header nativo — nav buttons flotantes | 🔴 Alto | Medio | `[id].tsx` + `_layout.tsx` |
| G3 | Status pill "Alguien va" no es standalone | 🟡 Medio | Bajo | `[id].tsx` |
| G4 | Timeline vacío: sin empty state | 🟡 Medio | Bajo | `[id].tsx` |
| G5 | Reporter dentro del main card (no separado) | 🟡 Medio | Bajo | `[id].tsx` |
| G6 | Coming card: chat button opaco/incorrecto | 🟡 Medio | Bajo | `[id].tsx` |
| G7 | Map placeholder: ícono `flag` en lugar de pin rojo | 🟢 Bajo | Mínimo | `[id].tsx` |
| G8 | Bottom bar: chat btn siempre visible (no solo going) | 🟡 Medio | Bajo | `[id].tsx` |
| G9 | EN VIVO badge: muestra con 0 viewers | 🟢 Bajo | Mínimo | `[id].tsx` |
| G10 | Dirección muy larga sin truncar ni procesar | 🟡 Medio | Bajo | `[id].tsx` |

---

## Detalle de cada gap

---

### G1 · Hero image 280px — eliminar del layout

**Actual:**
```
┌─ Hero image 280px ────────────────┐
│  [foto del animal]                │
│  LinearGradient overlay           │
│  + top nav overlay (back/share/♡) │
│  + EN VIVO badge centrado         │
└───────────────────────────────────┘
↓ Main card (con marginTop: -40)
```

**Objetivo (screenshot):**
```
┌─ Stack navigation header ─────────┐
│  ← Perrito herido    [OBSERVAR ✓] │
└───────────────────────────────────┘
↓ Scrollable content
  "Alguien va" pill
  📍 dirección completa
  ...
```

**Causa:** El diseño real no tiene hero image. El caso del backend no siempre
tendrá foto procesada y usable. El layout objetivo es flat/card-based desde arriba.

**Fix:**
- Eliminar `heroWrap`, `heroGradient`, `topNav`, `navBtn` del JSX y sus styles.
- Activar el Stack header nativo para esta pantalla en `_layout.tsx`:
  ```tsx
  <Stack.Screen
    name="case/[id]"
    options={({ route }) => ({
      headerShown: true,
      headerTitle: '...', // se setea dinámicamente con navigation.setOptions
      headerBackTitle: '',
      headerStyle: { backgroundColor: tokens.color.bg },
      headerTintColor: tokens.color.text,
    })}
  />
  ```
- Dentro del componente, usar `useNavigation` + `useEffect` para setear el título
  con `caseItem.name` una vez cargado.
- Agregar el badge de urgencia en `headerRight`:
  ```tsx
  navigation.setOptions({
    headerTitle: caseItem.name,
    headerRight: () => (
      <Pill
        label={URGENCY_LABEL[caseItem.urgency]}
        color={URGENCY_COLOR[caseItem.urgency]}
        textColor="#fff"
      />
    ),
  });
  ```

**Líneas estimadas:** ~40 (eliminar ~60, agregar ~40 neto = –20 líneas)

---

### G2 · Sección 3 (EN VIVO badge) — mover o reemplazar

**Actual:** Badge centrado absoluto sobre el hero, siempre visible.

**Objetivo:** Desaparecer del hero (que se elimina en G1). Si se quiere conservar,
mostrarlo como una pequeña pill en el header nativo (`headerRight` junto al urgency badge)
solo cuando `viewers > 1`.

**Fix:** En el mismo `navigation.setOptions`:
```tsx
headerRight: () => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    {(viewers ?? caseItem.viewers) > 0 && (
      <View style={liveSmallBadge}>
        <Animated.View style={[liveDot, { opacity: blink }]} />
        <Text style={liveSmallText}>{viewers ?? caseItem.viewers}</Text>
      </View>
    )}
    <Pill label={URGENCY_LABEL[caseItem.urgency]} ... />
  </View>
)
```

---

### G3 · Status pill "Alguien va" — standalone arriba del scroll

**Actual:** El status se muestra dentro de la main card como `<Pill>` al lado del nombre.

**Objetivo:** Primera sección del scroll, antes de la dirección.
```
┌────────────────────────────────┐
│  🏃 Alguien va                 │  ← standalone orange pill
└────────────────────────────────┘
📍 Calle 48, Barrio Abajo ...
```

**Fix:** Agregar antes del main card:
```tsx
{caseItem.status !== 'avistado' && (
  <Pressable style={styles.statusPill}>
    <Icon name={STATUS_ICON[caseItem.status]} size={16} color={tokens.color.text} />
    <Text style={styles.statusPillText}>{statusStyle.label}</Text>
  </Pressable>
)}
```
Quitar el `<Pill>` de status del `nameRow`.

**Líneas estimadas:** ~20

---

### G4 · Timeline vacío — empty state

**Actual:** Cuando `caseItem.timeline` es `[]` (backend real no lo retorna aún),
se renderiza la card con el header pero sin contenido — queda vacía.

**Objetivo:** Mostrar un estado vacío descriptivo dentro de la card.

**Fix:**
```tsx
{/* Sección 6 — Timeline */}
<View style={styles.card}>
  <View style={styles.sectionHeader}>
    <Icon name="clock" size={18} color={tokens.color.primary} />
    <Text style={styles.sectionTitle}>Línea de tiempo</Text>
  </View>

  {caseItem.timeline.length === 0 ? (
    <Text style={styles.emptyTimeline}>
      Aún no hay eventos registrados. Los pasos del rescate aparecerán aquí.
    </Text>
  ) : (
    <View style={styles.timelineWrap}>
      {/* ... eventos ... */}
    </View>
  )}
</View>
```

**Style:**
```ts
emptyTimeline: {
  fontFamily: tokens.font.soft,
  fontSize:   13,
  color:      tokens.color.textSoft,
  paddingVertical: 12,
  lineHeight: 19,
},
```

**Líneas estimadas:** ~10

---

### G5 · Reporter — separar de main card

**Actual:** `reporterRow` al final del main card (mismo contenedor que nombre, dirección, descripción).

**Objetivo (screenshot):** El reporter es su propia sección/card con separación visual clara,
label "REPORTADO POR" en small caps, y botón "Seguir" en naranja.

**Fix:** Mover el bloque reporter a una card separada entre la main card y la coming card:
```tsx
{/* Main card — sin reporter */}
<View style={styles.card}>
  <View style={styles.nameRow}>{/* nombre + urgency */}</View>
  <View style={styles.metaRow}>{/* ubicación */}</View>
  <Text style={styles.description}>{caseItem.description}</Text>
</View>

{/* Reporter card — separada */}
<View style={[styles.card, styles.reporterCard]}>
  <Text style={styles.reportedByLabel}>REPORTADO POR</Text>
  <View style={styles.reporterRow}>
    <Avatar uri={caseItem.reporterAvatar} size={36} />
    <Text style={styles.reporterName}>{caseItem.reporter || 'Usuario anónimo'}</Text>
    <Pressable style={styles.followBtn}>
      <Text style={styles.followBtnText}>Seguir</Text>
    </Pressable>
  </View>
</View>
```

**Style `reportedByLabel`:**
```ts
reportedByLabel: {
  fontFamily:    tokens.font.soft,
  fontSize:      10,
  color:         tokens.color.textSoft,
  letterSpacing: 0.8,
  textTransform: 'uppercase',
  marginBottom:  8,
},
```

**Líneas estimadas:** ~25

---

### G6 · Coming card — chat button por rescatista

**Actual:** Botón de chat en cada fila de `coming` con `opacity: 0.4` siempre.

**Objetivo (screenshot):** Botón chat circular oscuro (`#3C2A19`) siempre activo,
navega al chat con ese rescatista.
ETA vacío se muestra como "a pie · llega en" sin el valor (mientras el backend no lo retorne).

**Fix:**
```tsx
<Pressable
  style={styles.comingChatBtn}
  onPress={() => router.push({
    pathname: '/(main)/chat',
    params: { caseId: id, lat: String(caseItem.latitude), lng: String(caseItem.longitude) }
  })}
>
  <Icon name="chat" size={16} color="#fff" />
</Pressable>
```

**Style:**
```ts
comingChatBtn: {
  width:           40,
  height:          40,
  borderRadius:    20,
  backgroundColor: tokens.color.surfaceDeep,  // #3C2A19
  alignItems:      'center',
  justifyContent:  'center',
},
```

ETA — mostrar gracefully cuando viene vacío:
```tsx
<Text style={styles.comingEta}>
  {person.mode || 'a pie'} · llega en{person.eta ? ` ${person.eta}` : ''}
</Text>
```

**Líneas estimadas:** ~10

---

### G7 · Map placeholder — ícono de pin correcto

**Actual:** `<Icon name="flag" size={24} color={tokens.color.danger} />`

**Objetivo:** Pin de ubicación estándar (similar al de Google Maps — rojo, forma lágrima).

**Fix:**
```tsx
<View style={styles.mapPlaceholder}>
  <Icon name="location" size={32} color={tokens.color.danger} />
</View>
```

> `location` ya existe en `Icon.tsx` con path de pin/lágrima.

**Líneas estimadas:** 1

---

### G8 · Bottom bar — chat button siempre visible

**Actual:** Chat button con `opacity: 0.4` y `disabled={!going}`.

**Objetivo (screenshot):** Chat button siempre visible (fondo crema/surf), habilitado.
Cuando `going === false` navega al chat general; cuando `going === true` navega
a la pantalla de rescate.

**Fix:**
```tsx
{/* Chat btn — siempre visible */}
<Pressable
  style={styles.chatBtn}
  onPress={() => going
    ? router.push(`/(main)/case/${id}/rescue`)
    : router.push({ pathname: '/(main)/chat', params: { caseId: id } })
  }
>
  <Icon name="chat" size={22} color={tokens.color.primary} />
</Pressable>
```

**Style:**
```ts
chatBtn: {
  width:           54,
  height:          54,
  borderRadius:    27,
  backgroundColor: tokens.color.primarySoft,  // crema/naranja suave
  alignItems:      'center',
  justifyContent:  'center',
},
```

**Líneas estimadas:** ~10

---

### G9 · EN VIVO badge — ocultar con 0 viewers

**Actual:** Siempre visible en el hero (que se elimina en G1).
Post-G1 el badge irá en el header nativo.

**Fix incluido en G2:** Condición `(viewers ?? caseItem.viewers) > 0`.

---

### G10 · Dirección muy larga — truncar con elegancia

**Actual:** `caseItem.location` se muestra en una sola línea truncada o multi-línea.
Con el backend real, el campo `address` puede llegar a ser
`"Calle 48, Barrio Abajo, Localidad Norte - Centro Histórico, Barranquilla..."` (90+ chars).

**Objetivo (screenshot):** Se muestra la dirección completa pero en un bloque multi-línea
con `numberOfLines` ilimitado (el diseño muestra el texto completo).

**Fix — mostrar completo pero con un límite visual:**
```tsx
<View style={styles.metaRow}>
  <Icon name="location" size={13} color={tokens.color.textSoft} style={{ marginTop: 2 }} />
  <Text style={styles.metaText}>
    {caseItem.location}
    {caseItem.distance ? ` · a ${caseItem.distance}` : ''}
    {caseItem.ago ? ` · hace ${caseItem.ago}` : ''}
  </Text>
</View>
```

**Style `metaText`:** quitar `numberOfLines` o poner `numberOfLines={4}`.

**Líneas estimadas:** 3

---

## Datos que vienen del backend (no son gaps de frontend)

Algunos elementos del screenshot muestran datos pobres porque el **backend aún no los retorna**
(documentado en `docs/backend-gaps-m2.md`):

| Elemento visual | Dato actual | Causa |
|----------------|-------------|-------|
| "Usuario #1" / "Usuario #2" | Backend no retorna nombre real del reportero ni rescatistas | gap 2.5 backend |
| "?" como avatar | Backend no retorna `reporterAvatar` ni `coming[].avatar` | gap 2.5 backend |
| Timeline vacío | Backend no retorna `timeline[]` en `GET /cases/:id` | gap 2.1 backend |
| ETA "llega en" vacío | Backend no retorna ETA en `POST /cases/:id/coming` | gap 3.3 backend |
| `distance` vacío | Backend no retorna `distanceM` en `GET /cases/nearby` | gap 2.4 backend |

Estos se resuelven del lado del backend — el frontend ya tiene los campos mapeados en
`adaptBackendCase` y en el tipo `RescueCase`.

---

## Orden de ejecución sugerido

```
G4  (5 min)  — Empty state timeline
G7  (2 min)  — Ícono map placeholder
G9  (1 min)  — Condición EN VIVO badge
G10 (5 min)  — Dirección multi-línea
G3  (15 min) — Status pill standalone
G5  (20 min) — Reporter card separada
G6  (10 min) — Coming chat button oscuro + ETA graceful
G8  (10 min) — Bottom bar chat siempre visible
G1+G2 (60 min) — Eliminar hero + activar Stack header nativo ← más impacto, más riesgo
```

**Total estimado:** ~2.5 h de implementación, `tsc --noEmit` debe seguir en 0 errores.

---

## QA checklist post-implementación

- [ ] Header muestra nombre del caso y badge de urgencia
- [ ] Sin hero image — el scroll empieza directo con el status pill
- [ ] "Alguien va" / "Avistado" / "En rescate" como pill standalone
- [ ] Dirección completa legible (sin corte brusco)
- [ ] Reporter en card separada con "REPORTADO POR" y "Seguir"
- [ ] Timeline vacío muestra mensaje explicativo (no card en blanco)
- [ ] Coming: chat button oscuro activo; ETA vacío se muestra sin crash
- [ ] Map placeholder con ícono `location` rojo
- [ ] Chat btn siempre visible, crema, habilitado
- [ ] EN VIVO solo aparece si viewers > 0
- [ ] `npx tsc --noEmit` → 0 errores
- [ ] Navegar atrás desde detalle funciona (header back button)
