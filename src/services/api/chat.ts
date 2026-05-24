import { httpClient } from '@/services/httpClient';
import type { ChatMessage } from '@/realtime/useAiChat';

export interface StoredMessage {
	id:        string;
	role:      'user' | 'assistant';
	content:   string;
	cards?:    ChatMessage['cards'];
	createdAt: string;
}

export interface ConversationResponse {
	data: {
		id:        string;
		caseId:    number;
		userId:    number;
		messages:  StoredMessage[];
		createdAt: string;
	};
}

function isNotFound(err: unknown): boolean {
	return (err as { status?: number })?.status === 404;
}

export const chatApi = {
	/**
	 * Fetches the existing conversation for a case.
	 * Returns null if 404 (first time — no conversation yet).
	 */
	getConversation: async (caseId: string): Promise<StoredMessage[] | null> => {
		try {
			const res = await httpClient.get<ConversationResponse>(
				`/cases/${caseId}/conversation`,
			);
			return res.data.data.messages;
		} catch (err: unknown) {
			if (isNotFound(err)) return null;
			throw err;
		}
	},

	/**
	 * Persists a single message in background (fire-and-forget).
	 * Does not throw — failure is non-critical.
	 */
	saveMessage: async (
		caseId: string,
		message: { role: string; content: string; cards?: ChatMessage['cards'] },
	): Promise<void> => {
		try {
			await httpClient.post(`/cases/${caseId}/conversation/messages`, message);
		} catch {
			// Non-critical — local persistence handles offline case
		}
	},
};
