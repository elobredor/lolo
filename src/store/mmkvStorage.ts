/**
 * Storage adapter para redux-persist usando AsyncStorage.
 * MMKV (react-native-mmkv) usa NitroModules y no es compatible con Expo Go.
 * AsyncStorage funciona en Expo Go, dev builds y production sin cambios.
 * Cuando se migre a un dev build con prebuild, se puede volver a MMKV.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Storage } from 'redux-persist';

export const mmkvStorage: Storage = {
	setItem: (key, value) => AsyncStorage.setItem(key, value),
	getItem: (key) => AsyncStorage.getItem(key),
	removeItem: (key) => AsyncStorage.removeItem(key),
};
