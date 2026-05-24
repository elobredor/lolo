import { authApi }     from './auth';
import { casesApi }    from './cases';
import { sightingsApi } from './sightings';

export const api = {
	auth:      authApi,
	cases:     casesApi,
	sightings: sightingsApi,
} as const;

export type Api = typeof api;
