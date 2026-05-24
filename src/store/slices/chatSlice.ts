import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ChatMessage } from '@/realtime/useAiChat';

interface ChatState {
	// Keyed by caseId (or 'global' for general chat)
	threads: Record<string, ChatMessage[]>;
	/**
	 * Tracks which threads have already received the auto-greet (ai:rescueStart).
	 * Persists across navigation so re-entering the chat doesn't re-trigger the greet.
	 * Cleared together with the thread via clearThread / clearAllThreads.
	 */
	greeted: Record<string, boolean>;
}

const initialState: ChatState = {
	threads: {},
	greeted: {},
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
		/**
		 * Marks a thread as already greeted.
		 * Called right before emitting ai:rescueStart so the flag is set
		 * even if the component unmounts before the response arrives.
		 */
		markGreeted: (state, action: PayloadAction<string>) => {
			state.greeted[action.payload] = true;
		},
		unmarkGreeted: (state, action: PayloadAction<string>) => {
			delete state.greeted[action.payload];
		},
		clearThread: (state, action: PayloadAction<string>) => {
			delete state.threads[action.payload];
			delete state.greeted[action.payload]; // reset greet so next open triggers fresh greet
		},
		clearAllThreads: (state) => {
			state.threads = {};
			state.greeted = {};
		},
	},
});

export const { prependMessage, appendMessage, markGreeted, unmarkGreeted, clearThread, clearAllThreads } = chatSlice.actions;
export default chatSlice.reducer;
