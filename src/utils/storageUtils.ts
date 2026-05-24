import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Wrapper sobre AsyncStorage — todo el resto del código pasa por aquí,
 * nunca importa AsyncStorage directamente.
 *
 * Convención de claves (mantenerlas centralizadas):
 */
export const STORAGE_KEYS = {
	userToken: 'userToken',
	userData: 'userData',
	userRefreshToken: 'userRefreshToken',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS] | string;

export async function setData(key: StorageKey, value: unknown): Promise<void> {
	try {
		const payload = typeof value === 'string' ? value : JSON.stringify(value);
		await AsyncStorage.setItem(key, payload);
	} catch (err) {
		// No reventar la app por un error de storage.
		console.warn(`[storageUtils] setData("${key}") falló:`, err);
	}
}

export async function getData<T = string>(key: StorageKey): Promise<T | null> {
	try {
		const raw = await AsyncStorage.getItem(key);
		if (raw === null) return null;
		try {
			return JSON.parse(raw) as T;
		} catch {
			// No era JSON, devolvemos el string crudo.
			return raw as unknown as T;
		}
	} catch (err) {
		console.warn(`[storageUtils] getData("${key}") falló:`, err);
		return null;
	}
}

export async function removeData(key: StorageKey): Promise<void> {
	try {
		await AsyncStorage.removeItem(key);
	} catch (err) {
		console.warn(`[storageUtils] removeData("${key}") falló:`, err);
	}
}

export async function clearAll(): Promise<void> {
	try {
		await AsyncStorage.clear();
	} catch (err) {
		console.warn('[storageUtils] clearAll falló:', err);
	}
}
