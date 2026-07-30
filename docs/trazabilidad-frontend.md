# Trazabilidad del flujo de reporte en frontend

Esta bitácora permite reconstruir un reporte pantalla por pantalla y observar cómo cambia la información desde la captura hasta la creación del caso.

## Cómo ejecutar el ejercicio

1. Levanta el frontend con `npm start`.
2. En la pantalla de inicio, abre **Traza** y presiona **Limpiar**.
3. Regresa al inicio y realiza el reporte completo.
4. Vuelve a **Traza**, revisa el estado actual de Redux y presiona **Compartir** para exportar el JSON.

La variable `EXPO_PUBLIC_FLOW_LOGGING=true` habilita la bitácora. En desarrollo también queda habilitada de forma predeterminada si la variable no está definida.

## Qué se registra

- Cambios de ruta, con pantalla anterior y siguiente.
- Permisos de cámara, resolución de ubicación y uso del valor geográfico de respaldo.
- Acciones de cámara, flash, cambio de lente, galería, repetición y preparación de la foto.
- Inicio, resultado y aplicación del análisis de imagen.
- Cambios individuales de título, descripción, urgencia, especie y etiquetas.
- Errores de validación y campos que impidieron avanzar.
- Cada acción Redux, su `payload`, el estado relevante antes y después, y las rutas que cambiaron.
- Solicitudes HTTP, duración, estado, respuesta y el identificador de interacción devuelto por el backend cuando existe.
- Inicio, error o éxito del envío y el caso creado.

## Estado del reporte

El slice `reportFlow` mantiene:

- `flowId`: identificador estable del intento.
- `status`: etapa actual (`capturing`, `editing`, `submitting`, `created`, `failed` o `cancelled`).
- `currentScreen`: pantalla asociada al flujo.
- `draft`: foto, ubicación y valores actuales del formulario.
- `analysis` y `analysisStatus`: resultado del análisis de imagen.
- `currentCase`: caso completo devuelto por el backend después de publicarlo.
- `lastInteraction`, `error` y marcas de tiempo.

El borrador permanece en Redux al repetir la foto y el caso creado permanece disponible como el caso actual del flujo.

## Persistencia y privacidad

Los eventos se guardan por lotes en AsyncStorage bajo `@lolo/diagnostics/report-flow/v1`, con un máximo de 1500 entradas. También se imprimen en la consola de desarrollo con el prefijo `[flow N]`.

La bitácora omite el contenido binario de las fotos y oculta automáticamente claves cuyos nombres parezcan contraseñas, tokens, secretos, cookies o credenciales. Sí registra ubicación, texto del reporte, URI local de la foto y respuestas funcionales del backend porque son necesarios para diagnosticar el flujo. El archivo exportado debe tratarse como información sensible y no publicarse sin revisión.

En desarrollo se puede consultar desde la consola con:

```ts
await globalThis.__LOLO_FLOW_LOGS__.read();
await globalThis.__LOLO_FLOW_LOGS__.export();
await globalThis.__LOLO_FLOW_LOGS__.clear();
```

