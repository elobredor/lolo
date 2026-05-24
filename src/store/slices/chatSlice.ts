import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ChatMessage } from '@/realtime/useAiChat';

interface ChatState {
	// Keyed by caseId (or 'global' for general chat)
	threads: Record<string, ChatMessage[]>;
}

const initialState: ChatState = {
	threads: {},
};

const chatSlice = createSlice({
	name: 'chat',
	initialState,
	reducers: {
		prependMessage: (
			state,
			action: PayloadAction<{ threadId: string; message: ChatMessage }>,
		) => {
			const { threadId, message } = action.payload;
			if (!state.threads[threadId]) state.threads[threadId] = [];
			state.threads[threadId].unshift(message);
		},
		appendMessage: (
			state,
			action: PayloadAction<{ threadId: string; message: ChatMessage }>,
		) => {
			const { threadId, message } = action.payload;
			if (!state.threads[threadId]) state.threads[threadId] = [];
			state.threads[threadId].push(message);
		},
		clearThread: (state, action: PayloadAction<string>) => {
			delete state.threads[action.payload];
		},
		clearAllThreads: (state) => {
			state.threads = {};
		},
	},
});

export const { prependMessage, appendMessage, clearThread, clearAllThreads } = chatSlice.actions;
export default chatSlice.reducer;
