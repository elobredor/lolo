import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/**
 * Tipos del dominio de auth.
 * Mantengo `UserData` flexible — cuando definas la respuesta exacta del
 * backend, reemplaza los campos por los tuyos.
 */
export interface UserData {
	id: string;
	email: string;
	name?: string;
	role?: string;
	// agregar aquí lo que devuelva tu /auth/me o /auth/login
}

export interface AuthState {
	sessionRevision: number;
	userData: UserData | null;
	token: string | null;
	refreshToken: string | null;
	isAuthenticated: boolean;
	isMockSession: boolean;
	bootstrapped: boolean;   // true after storage hydration attempt completes
	loading: boolean;
	error: string | null;
}

const initialState: AuthState = {
	sessionRevision: 0,
	userData: null,
	token: null,
	refreshToken: null,
	isAuthenticated: false,
	isMockSession: false,
	bootstrapped: false,
	loading: false,
	error: null,
};

interface LoginSuccessPayload {
	userData: UserData;
	token: string;
	refreshToken: string;
	isMockSession?: boolean;
}

const authSlice = createSlice({
	name: 'auth',
	initialState,
	reducers: {
		loginStart: (state) => {
			state.loading = true;
			state.error = null;
		},
		loginSuccess: (state, action: PayloadAction<LoginSuccessPayload>) => {
			state.sessionRevision++;
			state.loading = false;
			state.error = null;
			state.userData = action.payload.userData;
			state.token = action.payload.token;
			state.refreshToken = action.payload.refreshToken;
			state.isAuthenticated = true;
			state.isMockSession = action.payload.isMockSession ?? false;
		},
		loginFailure: (state, action: PayloadAction<string>) => {
			state.loading = false;
			state.error = action.payload;
			state.userData = null;
			state.token = null;
			state.isAuthenticated = false;
		},
		setBootstrapped: (state) => {
			state.bootstrapped = true;
		},
		/**
		 * Sincroniza los tokens renovados por el interceptor.
		 *
		 * Sin esto el refresh solo escribía en AsyncStorage: REST seguía
		 * funcionando pero `useSocket` observaba `state.auth.token`, que
		 * quedaba con el JWT viejo, y el socket nunca se reconectaba con el
		 * nuevo. Todo el tiempo real moría en silencio.
		 */
		tokensRefreshed: (
			state,
			action: PayloadAction<{ token: string; refreshToken: string }>,
		) => {
			state.token        = action.payload.token;
			state.refreshToken = action.payload.refreshToken;
		},
		logout: (state) => {
			state.userData = null;
			state.token = null;
			state.refreshToken = null;
			state.isAuthenticated = false;
			state.isMockSession = false;
			state.bootstrapped = true;   // keep true — user explicitly logged out
			state.loading = false;
			state.error = null;
		},
		clearAuthError: (state) => {
			state.error = null;
		},
		updateUserData: (state, action: PayloadAction<Partial<UserData>>) => {
			if (state.userData) {
				state.userData = { ...state.userData, ...action.payload };
			}
		},
	},
});

export const {
	loginStart,
	loginSuccess,
	loginFailure,
	setBootstrapped,
	tokensRefreshed,
	logout,
	clearAuthError,
	updateUserData,
} = authSlice.actions;

export default authSlice.reducer;
