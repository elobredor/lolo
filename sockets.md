# Socket.IO API · rescaPET

Documentación completa de los eventos en tiempo real del backend.

---

## 1. Conexión

**URL**: `http://localhost:3000` (o el dominio del backend)

**Autenticación**: JWT access token en `auth.token` del handshake. Sin token la conexión se rechaza con `Error: Token requerido`.

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000', {
  auth: { token: accessToken },
  transports: ['websocket'],
});

socket.on('connect', () => console.log('Conectado:', socket.id));
socket.on('connect_error', (err) => console.error('Auth failed:', err.message));
```

El backend lee el token, verifica con `JWT_ACCESS_SECRET` y guarda `userId` en `socket.data.userId`. Todos los handlers del servidor pueden acceder a ese ID.

---

## 2. Rooms

| Room | Propósito | Cómo se entra |
|---|---|---|
| `case:{caseId}` | Eventos de un caso específico (viewers, status, etc.) | `socket.emit('case:join', { caseId })` |
| `zone:{geohash}` | Alertas de nuevos casos en una zona | `socket.emit('zone:subscribe', { geohashes })` |

Cuando el servidor emite a un room, todos los sockets dentro lo reciben.

---

## 3. Eventos Cliente → Servidor

### 3.1 `case:join`
Suscribe el socket a un caso y empieza a contar como viewer.

```js
socket.emit('case:join', { caseId: 23 });
```

Como respuesta el servidor emite `case:viewersCount` (a todos los del room).

---

### 3.2 `case:leave`
Quita el socket del room y decrementa el contador de viewers.

```js
socket.emit('case:leave', { caseId: 23 });
```

---

### 3.3 `case:viewing`
Ping de presencia (placeholder para TTL con Redis en producción). Hoy es no-op.

```js
socket.emit('case:viewing', { caseId: 23 });
```

---

### 3.4 `zone:subscribe`
Suscribe a una o varias zonas geohash. Reemplaza las suscripciones previas — pasa todas las que quieres mantener.

```js
socket.emit('zone:subscribe', { geohashes: ['d2g66', 'd2g67'] });
```

Cada geohash debe tener al menos 4 caracteres. Recibirás `zone:newCase` cuando alguien reporte en una de esas zonas.

---

### 3.5 `ai:chat`
Mensaje al asistente Lolo (streaming). El servidor responde con `ai:start`, varios `ai:chunk`, y un `ai:done` final.

```js
socket.emit('ai:chat', {
  caseId: 23,                    // opcional — agrega contexto del caso
  message: '¿Cómo me acerco?',
  history: [                     // opcional — turnos previos
    { role: 'user', content: 'Llegué al lugar.' },
    { role: 'assistant', content: '¿Cómo está el animal?' },
  ],
});
```

| Campo | Tipo | Requerido |
|---|---|---|
| `caseId` | number | No |
| `message` | string | Sí |
| `history` | `{ role, content }[]` | No (default `[]`) |

---

### 3.6 `ai:rescueStart`
Inicia el flujo de rescate con un mensaje de bienvenida cálido y los primeros pasos, contextualizado por el caso.

```js
socket.emit('ai:rescueStart', {
  caseId: 23,
  location: {
    lat: 10.9447,
    lng: -74.7713,
    address: 'Cra 46 #53-15, Barranquilla',  // opcional
  },
});
```

Mismo flujo de respuesta que `ai:chat`: `ai:start` → N × `ai:chunk` → `ai:done`.

---

## 4. Eventos Servidor → Cliente

### 4.1 `case:viewersCount`
Cantidad de usuarios viendo un caso. Se emite cuando alguien hace `case:join` / `case:leave` / se desconecta.

```js
socket.on('case:viewersCount', ({ caseId, count }) => {
  console.log(`Caso ${caseId}: ${count} viendo`);
});
```

---

### 4.2 `case:newComing`
Alguien marcó *"Voy por él"* (`POST /api/cases/:id/coming`).

```js
socket.on('case:newComing', ({ caseId, userId }) => {
  // userId es quien marcó coming
});
```

---

### 4.3 `case:cancelComing`
Alguien canceló su intención de ir.

```js
socket.on('case:cancelComing', ({ caseId, userId }) => {});
```

---

### 4.4 `case:statusChanged`
Transición de estado del caso (sea por endpoint `/coming`, `/arrived`, `/rescue`, etc.).

```js
socket.on('case:statusChanged', ({ caseId, oldStatus, newStatus }) => {
  // ej: { caseId: 23, oldStatus: 'avistado', newStatus: 'en_camino' }
});
```

---

### 4.5 `case:rescued`
El caso pasó a estado `rescatado`.

```js
socket.on('case:rescued', ({ caseId, rescuedBy }) => {});
```

---

### 4.6 `zone:newCase`
Se reportó un nuevo caso en una zona a la que estás suscrito (`zone:subscribe`).

```js
socket.on('zone:newCase', ({ case: newCase }) => {
  // newCase es el objeto serializado del caso
});
```

---

### 4.7 `ai:start`
El servidor empezó a procesar tu petición de chat. Útil para mostrar un indicador de "Lolo está escribiendo…".

```js
socket.on('ai:start', ({ caseId }) => {
  // limpiar el buffer de la respuesta en UI
});
```

---

### 4.8 `ai:chunk`
Un fragmento (token o conjunto de tokens) de la respuesta de DeepSeek. Llegan varios en secuencia mientras se genera.

```js
let buffer = '';
socket.on('ai:chunk', ({ delta }) => {
  buffer += delta;
  renderInUI(buffer);   // typing effect
});
```

---

### 4.9 `ai:done`
Fin del streaming. Incluye la respuesta completa y el modelo usado.

```js
socket.on('ai:done', ({ reply, model, caseId }) => {
  // reply es el texto completo (concatenación de todos los delta)
  // guárdalo en el historial de la conversación
});
```

---

### 4.10 `ai:error`
Algo falló en el chat de IA (token inválido, API caída, etc.).

```js
socket.on('ai:error', ({ message }) => {
  alert(message);
});
```

---

## 5. Flujos típicos

### Flujo: Ver un caso en tiempo real

```js
socket.emit('case:join', { caseId: 23 });

socket.on('case:viewersCount', ({ count }) => updateBadge(count));
socket.on('case:newComing', ({ userId }) => showComing(userId));
socket.on('case:statusChanged', ({ newStatus }) => updateStatus(newStatus));

// Al cerrar la vista
socket.emit('case:leave', { caseId: 23 });
```

---

### Flujo: Recibir alertas de nuevos casos en mi barrio

```js
// Calcula el geohash de tu ubicación (precisión 4-5)
socket.emit('zone:subscribe', { geohashes: ['d2g66'] });

socket.on('zone:newCase', ({ case: c }) => {
  showNotification(`Nuevo caso cerca: ${c.title}`);
});
```

---

### Flujo: Chat con Lolo (efecto typing)

```js
let buffer = '';

socket.on('ai:start', () => {
  buffer = '';
  showTypingIndicator();
});

socket.on('ai:chunk', ({ delta }) => {
  buffer += delta;
  updateChatBubble(buffer);
});

socket.on('ai:done', ({ reply, model }) => {
  hideTypingIndicator();
  saveToHistory({ role: 'assistant', content: reply });
});

socket.on('ai:error', ({ message }) => {
  hideTypingIndicator();
  showError(message);
});

// Enviar mensaje
socket.emit('ai:chat', {
  caseId: 23,
  message: userInput,
  history: chatHistory,
});
```

---

## 6. Probar desde la terminal

Hay un script listo en `scripts/test-ai-socket.js`:

```bash
# Loguéate y guarda el token
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"vale@test.com","password":"123456"}' \
  | jq -r '.data.accessToken')

# Prueba el chat
node scripts/test-ai-socket.js "$TOKEN" 23 "¿Cómo lo rescato?"
```

---

## 7. Probar desde Postman

Postman v10+ soporta Socket.IO:

1. **New → Socket.IO**
2. URL: `http://localhost:3000`
3. **Settings → Headers**: agrega `auth` con `{ "token": "<access_token>" }`
4. **Events tab**: suscríbete a `ai:start`, `ai:chunk`, `ai:done`, `ai:error`
5. **Connect**
6. Envía `ai:chat` con el JSON:
   ```json
   { "caseId": 23, "message": "¿Cómo lo rescato?", "history": [] }
   ```

Las requests Socket.IO no se guardan bien en colecciones JSON, por eso no están en `rescaPET.postman_collection.json`.

---

## 8. Tipos TypeScript

Los tipos completos viven en `src/types/socket.ts` — puedes copiarlos al frontend para tener autocompletado.

```ts
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from './socket-types';
import { io, Socket } from 'socket.io-client';

const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(URL, {
  auth: { token },
});
```
