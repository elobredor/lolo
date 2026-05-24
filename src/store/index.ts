import { configureStore } from '@reduxjs/toolkit';

import authReducer  from '@/store/slices/authSlice';
import casesReducer from '@/store/slices/casesSlice';
import chatReducer  from '@/store/slices/chatSlice';

/**
 * Enhancer de Reactotron — sólo en dev.
 * Hace que la pestaña "State" de Reactotron muestre el árbol de Redux y
 * el log de acciones en tiempo real.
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
	reducer: {
		auth:  authReducer,
		cases: casesReducer,
		chat:  chatReducer,
	},
	middleware: (getDefault) =>
		getDefault({
			// Si en algún slice guardás cosas no serializables (Date, FormData, etc.)
			// dejá esto en false. Si querés ser estricto, ponelo en true.
			serializableCheck: false,
		}),
	devTools: process.env.NODE_ENV !== 'production',
	enhancers: (getDefault) => getDefault().concat(enhancers),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
