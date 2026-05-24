/**
 * Hook: chat con Lolo IA via Socket.IO streaming.
 *
 * Flujo: ai:start -> N x ai:chunk -> ai:done  (o ai:error)
 *
 * - Historial en Redux (chatSlice) keyed por threadId — sobrevive navegacion.
 * - streamingText es local: efimero, no necesita persistencia.
 * - Al entrar por primera vez a un caso, emite ai:rescueStart automaticamente.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createSelector } from '@reduxjs/toolkit';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { prependMessage, clearThread } from '@/store/slices/chatSlice';
import { socketClient } from './socketClient';
import type { RootState } from '@/store';

export interface ChatMessage {
	id:      string;
	role:    'user' | 'assistant';
	content: string;
}

interface UseAiChatOptions {
	caseId?:   number;
	latitude?:  number;
	longitude?: number;
	address?:   string;
}

interface UseAiChatReturn {
	messages:      ChatMessage[];
	isTyping:      boolean;
	streamingText: string;
	error:         string | null;
	sendMessage:   (text: string) => void;
	clearMessages: () => void;
}

// Memoized selector factory — one per threadId to avoid referential instability
const makeThreadSelector = (threadId: string) =>
	createSelector(
		(s: RootState) => s.chat.threads[threadId],
		(thread): ChatMessage[] => (thread as ChatMessage[] | undefined) ?? [],
	);

export function useAiChat({
	caseId,
	latitude,
	longitude,
	address,
}: UseAiChatOptions = {}): UseAiChatReturn {
	const dispatch = useAppDispatch();
	const threadId = caseId != null ? String(caseId) : 'global';

	// Stable memoized selector — recreated only when threadId changes
	const selectThread = useMemo(() => makeThreadSelector(threadId), [threadId]);
	const messages     = useAppSelector(selectThread);

	const [isTyping,      setIsTyping]      = useState(false);
	const [streamingText, setStreamingText] = useState('');
	const [error,         setError]         = useState<string | null>(null);

	const bufferRef     = useRef('');
	const messagesRef   = useRef<ChatMessage[]>([]);
	const hasGreetedRef = useRef(false);
	messagesRef.current = messages;

	// Socket event listeners
	useEffect(() => {
		const socket = socketClient.socket;
		if (!socket) return;

		const onStart = () => {
			bufferRef.current = '';
			setIsTyping(true);
			setStreamingText('');
			setError(null);
		};

		const onChunk = ({ delta }: { delta: string }) => {
			bufferRef.current += delta;
			setStreamingText(bufferRef.current);
		};

		const onDone = ({ reply }: { reply: string }) => {
			bufferRef.current = '';
			setIsTyping(false);
			setStreamingText('');
			dispatch(prependMessage({
				threadId,
				message: { id: `assistant-${Date.now()}`, role: 'assistant', content: reply },
			}));
		};

		const onError = ({ message }: { message: string }) => {
			bufferRef.current = '';
			setIsTyping(false);
			setStreamingText('');
			setError(message);
		};

		socket.on('ai:start', onStart);
		socket.on('ai:chunk', onChunk);
		socket.on('ai:done',  onDone);
		socket.on('ai:error', onError);

		return () => {
			socket.off('ai:start', onStart);
			socket.off('ai:chunk', onChunk);
			socket.off('ai:done',  onDone);
			socket.off('ai:error', onError);
		};
	}, [dispatch, threadId]);

	// Auto-greet: emit ai:rescueStart on first open of a case thread
	useEffect(() => {
		if (caseId == null)       return;  // no case — general chat, no auto-greet
		if (hasGreetedRef.current) return; // already greeted this mount
		if (messages.length > 0)  return;  // thread has history — user already chatted

		const socket = socketClient.socket;
		if (!socket?.connected) return;

		hasGreetedRef.current = true;
		socket.emit('ai:rescueStart', {
			caseId,
			location: {
				lat:     latitude  ?? 0,
				lng:     longitude ?? 0,
				address: address,
			},
		});
	// Run once when socket is ready — intentional dep list
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [socketClient.socket?.connected]);

	const sendMessage = useCallback((text: string) => {
		const socket = socketClient.socket;
		if (!socket?.connected) {
			setError('Sin conexion al servidor. Verifica tu red.');
			return;
		}

		const userMsg: ChatMessage = {
			id:      `user-${Date.now()}`,
			role:    'user',
			content: text,
		};

		dispatch(prependMessage({ threadId, message: userMsg }));
		setError(null);

		const history = [...messagesRef.current]
			.reverse()
			.map(({ role, content }) => ({ role, content }));

		socket.emit('ai:chat', { caseId, message: text, history });
	}, [caseId, threadId, dispatch]);

	const clearMessages = useCallback(() => {
		bufferRef.current    = '';
		hasGreetedRef.current = false;
		setStreamingText('');
		setError(null);
		dispatch(clearThread(threadId));
	}, [threadId, dispatch]);

	return { messages, isTyping, streamingText, error, sendMessage, clearMessages };
}
