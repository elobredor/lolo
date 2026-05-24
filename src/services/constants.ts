export const GOOGLE_MAPS_API_KEY =
	(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

export const BASE_URL_API: string =
	(process.env.EXPO_PUBLIC_API_URL as string | undefined) ?? 'http://localhost:3000/api';

// Socket.IO URL — same host, no /api suffix
export const SOCKET_URL: string = BASE_URL_API.replace(/\/api\/?$/, '');

export const REQUEST_TIMEOUT = 15_000;
