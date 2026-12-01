import { buildCaseFormData } from './buildCaseForm';
import { operationHeaders } from './operation';
import { UPLOAD_TIMEOUT } from '@/services/constants';
import { httpClient } from '@/services/httpClient';
import type { CreateCasePayload } from '@/types/backendCase';
import type { CaseDto, DataResponse, Page, PageQuery, Transition } from '@/types/mvp';
import { caseSchema, caseDetailSchema, eventPageSchema, readContract, readPage } from '@/types/mvp';
import { adaptBackendCase } from './adapters/caseAdapter';

async function transition(id: string, action: string, key: string, data: object = {}, method = 'POST') {
  const response = await httpClient.request<DataResponse<Transition>>({ url: `/cases/${id}/${action}`, method, data, headers: operationHeaders(key) });
  return adaptBackendCase(readContract(caseDetailSchema, response.data.data.case));
}
export const casesApi = {
  nearbyPage: async (lat: number, lng: number, radiusM = 5000, params: PageQuery = {}) => readPage(caseSchema, (await httpClient.get<Page<CaseDto>>('/cases/nearby', { params: { lat, lng, radiusM, ...params } })).data),
  getNearby: async (lat: number, lng: number, radiusM = 5000) => {
    const page = await casesApi.nearbyPage(lat, lng, radiusM);
    return page.data.map(adaptBackendCase);
  },
  getById: async (id: string) => adaptBackendCase(readContract(caseDetailSchema, (await httpClient.get<DataResponse<CaseDto>>(`/cases/${id}`)).data.data)),
  create: async (payload: CreateCasePayload, photoUri: string, key: string) => {
    const form = await buildCaseFormData(payload, photoUri);
    return adaptBackendCase(readContract(caseDetailSchema, (await httpClient.post<DataResponse<CaseDto>>('/cases', form, { headers: operationHeaders(key), timeout: UPLOAD_TIMEOUT })).data.data));
  },
  edit: async (id: string, version: number, data: { title: string; description: string }) => adaptBackendCase(readContract(caseDetailSchema, (await httpClient.patch<DataResponse<CaseDto>>(`/cases/${id}`, data, { headers: { 'If-Match': `"${version}"` } })).data.data)),
  events: async (id: string, afterSeq = 0) => readContract(eventPageSchema, (await httpClient.get(`/cases/${id}/events`, { params: { afterSeq } })).data),
  markComing: (id: string, key: string) => transition(id, 'coming', key),
  cancelComing: (id: string, key: string) => transition(id, 'coming', key, {}, 'DELETE'),
  markArrived: (id: string, key: string) => transition(id, 'arrived', key),
  markRescued: (id: string, key: string, note?: string) => transition(id, 'rescue', key, { note }),
  acceptCare: (id: string, key: string) => transition(id, 'caregiver/me', key, {}, 'PUT'),
  releaseCare: (id: string, reason: string, key: string) => transition(id, 'caregiver/me', key, { reason }, 'DELETE'),
  markFoster: (id: string, note: string, key: string) => transition(id, 'foster-home', key, { note }),
  close: (id: string, data: { reason: string; summary: string; finalUpdateId?: string }, key: string) => transition(id, 'close', key, data),
  resolve: (id: string, data: { resolution: string; note: string; duplicateCaseId?: number }, key: string) => transition(id, 'resolve', key, data),
  reopen: (id: string, reason: string, key: string) => transition(id, 'reopen', key, { reason }),
  follow: async (id: string, follow: boolean) => { await httpClient.request({ url: `/cases/${id}/follow`, method: follow ? 'PUT' : 'DELETE' }); return casesApi.getById(id); },
  myCases: async (params: PageQuery & { relation?: string; status?: string } = {}) => readPage(caseSchema, (await httpClient.get<Page<CaseDto>>('/users/me/cases', { params })).data),
};
export type { RescueCase } from '@/types/case';
