import { authApi }  from './auth';
import { casesApi } from './cases';

export const api = {
	auth:  authApi,
	cases: casesApi,
} as const;

export type Api = typeof api;
