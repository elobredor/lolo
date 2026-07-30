export const GOOGLE_MAPS_API_KEY =
	(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY as string | undefined) ?? 'AIzaSyCKcO7OrxqaEcK1brrVwJlFC9zCXZBxkRY';

export const BASE_URL_API: string =
	(process.env.EXPO_PUBLIC_API_URL as string | undefined) ?? 'http://192.168.1.32:3000/api';

// Socket.IO URL — same host, no /api suffix
export const SOCKET_URL: string = BASE_URL_API.replace(/\/api\/?$/, '');

/** Timeout por defecto para requests JSON. */
export const REQUEST_TIMEOUT = 15_000;

/**
 * Subidas multipart. El default de 15 s aborta una foto de 2-3 MB en red móvil
 * antes de que termine, y el usuario ve "La solicitud tardó demasiado" sobre
 * una subida que iba bien.
 */
export const UPLOAD_TIMEOUT = 60_000;

/** Inferencia de IA sobre la foto: el modelo de visión no cabe en 15 s. */
export const AI_TIMEOUT = 30_000;
