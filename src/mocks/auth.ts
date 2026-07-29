import type { UserData } from '@/store/slices/authSlice';

export const MOCK_EXPLORER_USER: UserData = {
	id: 'mock-explorer-1',
	email: 'explorador@lolo.app',
	name: 'Explorador Lolo',
	role: 'rescuer',
};

export const MOCK_EXPLORER_TOKEN         = 'mock-token-explorer';
export const MOCK_EXPLORER_REFRESH_TOKEN = 'mock-refresh-explorer';

const MOCK_TOKENS: readonly string[] = [
	MOCK_EXPLORER_TOKEN,
	MOCK_EXPLORER_REFRESH_TOKEN,
];

/**
 * Un token de exploración no sirve contra el backend.
 *
 * Se consulta en el interceptor HTTP y en el bootstrap. Antes cada uno tenía
 * su propia copia de la lista, y el interceptor directamente no la miraba: le
 * mandaba el token mock al servidor, recibía 401, intentaba refrescar con el
 * refresh mock y terminaba cerrando la sesión de exploración sola.
 */
export function isMockToken(token: string | null | undefined): boolean {
	return token != null && MOCK_TOKENS.includes(token);
}
