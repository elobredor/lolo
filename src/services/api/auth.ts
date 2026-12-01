import { httpClient } from '@/services/httpClient';
import { identityProvider } from '@/services/identityProvider';
import type { DataResponse } from '@/types/mvp';
export interface Account { id: number; name: string; email: string | null; status: string; version: number }
export const authApi = {
  me: () => httpClient.get<DataResponse<Account>>('/auth/me'),
  logout: async () => { await httpClient.post('/auth/logout'); await identityProvider?.signOut(); },
};
