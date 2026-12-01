import { configureStore, combineReducers, type Action } from '@reduxjs/toolkit';
import {
	persistStore,
	persistReducer,
	FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER,
} from 'redux-persist';

import authReducer, { logout } from '@/store/slices/authSlice';
import casesReducer       from '@/store/slices/casesSlice';
import chatReducer        from '@/store/slices/chatSlice';
import rescuePlanReducer, { rescuePlanMigrations } from '@/store/slices/rescuePlanSlice';
import reportFlowReducer  from '@/store/slices/reportFlowSlice';
import { flowDiagnosticsMiddleware } from '@/diagnostics/flowDiagnosticsMiddleware';
import { mmkvStorage }    from './mmkvStorage';

const chatPersistConfig = {
	key:     'chat',
	storage: mmkvStorage,
};

const rescuePlanPersistConfig = {
	key:     'rescuePlan',
	storage: mmkvStorage,
	// v1: los planes pasaron de estar indexados por `caseId` a `${userId}:${caseId}`.
	// Los planes previos no se pueden atribuir a un usuario, así que se descartan.
	version:  1,
	migrate:  rescuePlanMigrations,
};

const appReducer = combineReducers({
	auth:       authReducer,
	cases:      casesReducer,
	chat:       persistReducer(chatPersistConfig, chatReducer),
	rescuePlan: persistReducer(rescuePlanPersistConfig, rescuePlanReducer),
	reportFlow: reportFlowReducer,
});

type AppState = ReturnType<typeof appReducer>;

/**
 * Conserva la metadata de redux-persist (`_persist`) de cada slice persistido.
 * Recorre las claves genéricamente: un slice nuevo queda cubierto sin tocar esto.
 */
function preservePersistMeta(fresh: AppState, previous: AppState | undefined): AppState {
	if (!previous) return fresh;

	const merged = { ...fresh } as Record<string, unknown>;
	for (const key of Object.keys(merged)) {
		const prevSlice = (previous as Record<string, unknown>)[key];
		const nextSlice = merged[key];
		const hasMeta =
			prevSlice != null && typeof prevSlice === 'object' && '_persist' in prevSlice;

		if (hasMeta && nextSlice != null && typeof nextSlice === 'object') {
			merged[key] = {
				...(nextSlice as object),
				_persist: (prevSlice as { _persist: unknown })._persist,
			};
		}
	}
	return merged as AppState;
}

/**
 * Al cerrar sesión el estado vuelve entero a su valor inicial.
 *
 * Se resetea aquí y no despachando una acción de limpieza por slice porque el
 * bug original no fue olvidar un slice concreto: fue que limpiar exigía acordarse
 * de cada uno. Cualquier slice que se agregue después queda cubierto sin cambios.
 */
const rootReducer = (state: AppState | undefined, action: Action): AppState => {
	if (action.type === logout.type) {
		const fresh = preservePersistMeta(appReducer(undefined, action), state);
		fresh.auth.sessionRevision = (state?.auth.sessionRevision ?? 0) + 1;
		return fresh;
	}
	return appReducer(state, action);
};

/**
 * Enhancer de Reactotron — sólo en dev.
 */
const enhancers: any[] = [];
if (__DEV__) {
	// eslint-disable-next-line @typescript-eslint/no-require-imports
	const reactotron = require('../../ReactotronConfig').default;
	if (reactotron?.createEnhancer) {
		enhancers.push(reactotron.createEnhancer());
	}
}

export const store = configureStore({
	reducer: rootReducer,
	middleware: (getDefaultMiddleware) =>
		getDefaultMiddleware({
			serializableCheck: {
				ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
			},
		}).concat(flowDiagnosticsMiddleware),
	devTools: process.env.NODE_ENV !== 'production',
	enhancers: (getDefault) => getDefault().concat(enhancers),
});

export const persistor = persistStore(store);

export type RootState   = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
