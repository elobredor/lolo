import { httpClient } from '@/services/httpClient';
import type { BackendCase } from '@/types/backendCase';
import type { RescueCase } from '@/types/case';
import { adaptBackendCase } from './adapters/caseAdapter';

export const casesApi = {
	getNearby: (lat: number, lng: number, radiusKm = 5) =>
		httpClient
			.get<{ data: BackendCase[] }>(`/cases/nearby?lat=${lat}&lng=${lng}&radius=${radiusKm}`)
			.then((r) => r.data.data.map(adaptBackendCase)),

	getById: (id: string) =>
		httpClient
			.get<{ data: BackendCase }>(`/cases/${id}`)
			.then((r) => adaptBackendCase(r.data.data)),

	markComing:  (id: string) => httpClient.post(`/cases/${id}/coming`),
	markArrived: (id: string) => httpClient.post(`/cases/${id}/arrived`),
	markRescued: (id: string) => httpClient.post(`/cases/${id}/rescue`),
	markFoster:  (id: string) => httpClient.post(`/cases/${id}/foster-home`),
	markAdopted: (id: string) => httpClient.post(`/cases/${id}/adopted`),
};

export type { RescueCase };
