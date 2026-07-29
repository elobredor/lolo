/**
 * Borrado completo de la sesión.
 *
 * Único punto de salida: memoria, disco persistido y claves de storage.
 * Los dos caminos de logout —el manual de `useAuth` y el forzado por 401 en
 * `httpClient`— pasan por aquí. Antes limpiaban cosas distintas: el manual
 * borraba el chat pero no el plan de rescate, y el forzado no borraba ninguno
 * de los dos, así que el siguiente usuario heredaba conversaciones y progreso.
 *
 * El reset del estado en memoria lo hace el root reducer al ver `logout`
 * (ver `store/index.ts`), así que aquí no se enumera ningún slice.
 */
import { persistor, store } from '@/store';
import { logout } from '@/store/slices/authSlice';
import { removeData, STORAGE_KEYS } from '@/utils/storageUtils';

export async function purgeSession(): Promise<void> {
	// 1. Estado en memoria — el root reducer devuelve todos los slices a su inicial.
	store.dispatch(logout());

	// 2. Disco persistido. Va después del dispatch para que redux-persist no
	//    reescriba el estado anterior encima de lo que acabamos de purgar.
	try {
		await persistor.purge();
	} catch {
		// Best-effort: un fallo de storage no debe impedir cerrar sesión.
	}

	// 3. Claves sueltas de AsyncStorage.
	await Promise.all([
		removeData(STORAGE_KEYS.userToken),
		removeData(STORAGE_KEYS.userRefreshToken),
		removeData(STORAGE_KEYS.userData),
	]);
}
