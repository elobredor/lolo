import { configureStore, combineReducers } from '@reduxjs/toolkit';
import {
	persistStore,
	persistReducer,
	FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER,
} from 'redux-persist';

import authReducer        from '@/store/slices/authSlice';
import casesReducer       from '@/store/slices/casesSlice';
import chatReducer        from '@/store/slices/chatSlice';
import rescuePlanReducer  from '@/store/slices/rescuePlanSlice';
import { mmkvStorage }    from './mmkvStorage';

const chatPersistConfig = {
	key:     'chat',
	storage: mmkvStorage,
};

const rescuePlanPersistConfig = {
	key:     'rescuePlan',
	storage: mmkvStorage,
};

const rootReducer = combineReducers({
	auth:       authReducer,
	cases:      casesReducer,
	chat:       persistReducer(chatPersistConfig, chatReducer),
	rescuePlan: persistReducer(rescuePlanPersistConfig, rescuePlanReducer),
});

/**
 * Enhancer de Reactotron — sólo en dev.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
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
		}),
	devTools: process.env.NODE_ENV !== 'production',
	enhancers: (getDefault) => getDefault().concat(enhancers),
});

export const persistor = persistStore(store);

export type RootState   = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
