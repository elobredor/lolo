import type { UserData } from '@/store/slices/authSlice';

export const MOCK_EXPLORER_USER: UserData = {
	id: 'mock-explorer-1',
	email: 'explorador@lolo.app',
	name: 'Explorador Lolo',
	role: 'rescuer',
};

export const MOCK_EXPLORER_TOKEN         = 'mock-token-explorer';
export const MOCK_EXPLORER_REFRESH_TOKEN = 'mock-refresh-explorer';
