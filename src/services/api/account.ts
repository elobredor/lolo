import { httpClient } from '@/services/httpClient';
import type { Account } from './auth';
import type { DataResponse } from '@/types/mvp';
export const accountApi = {
  updateName: async (name: string, version: number) => (await httpClient.patch<DataResponse<Account>>('/users/me', { name }, { headers: { 'If-Match': `"${version}"` } })).data.data,
};
