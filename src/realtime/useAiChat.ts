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
import { chatApi, type StoredMessage } from '@/services/api/chat';
import { prependMessage, appendMessage, markGreeted, unmarkGreeted, clearThread } from '@/store/slices/chatSlice';
import { parseCaseId } from '@/utils/caseId';
import type { RescueCase } from '@/types/case';
import { socketClient } from './socketClient';
import type { RootState } from '@/store';

// ── Structured message cards ────────────────────────────────────────────────

/** Card for a vet or allied clinic recommendation */
export interface VetCard {
	name:     string;
	distance: string;
	tag:      string;
	open:     boolean;
	phone?:   string;
	address?: string;
}

/** Card for a temporary foster home offer */
export interface FosterCard {
	name:     string;
	distance: string;
	tag:      string;
	contact?: string;
}

export type CardPayload =
	| { type: 'vets';   items: VetCard[]   }
	| { type: 'foster'; items: FosterCard[] };

// ── Message ───────────────────────────────────────────────────────────────────

export interface ChatMessage {
	id:      string;
	role:    'user' | 'assistant';
	content: string;
	/** When present, renders structured cards below the text bubble */
	cards?:  CardPayload;
}

/** Enriched case data forwarded to the AI on first open */
export interface CaseContext {
	name:        string;
	description: string;
	status:      RescueCase['status'];
	urgency:     RescueCase['urgency'];
	species:     RescueCase['species'];
}

interface UseAiChatOptions {
	/** Numeric case id, or a route param string (parsed internally). */
	caseId?:      number | string;
	latitude?:    number;
	longitude?:   number;
	address?:     string;
	/** When provided, sent to the AI as hidden context on first open */
	caseContext?: CaseContext;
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
	caseContext,
}: UseAiChatOptions = {}): UseAiChatReturn {
	const dispatch = useAppDispatch();
	const numericCaseId =
		typeof caseId === 'number'
			? (Number.isFinite(caseId) ? caseId : undefined)
			: parseCaseId(caseId);
	const threadId = numericCaseId != null ? String(numericCaseId) : 'global';

	// Stable memoized selector — recreated only when threadId changes
	const selectThread = useMemo(() => makeThreadSelector(threadId), [threadId]);
	const messages     = useAppSelector(selectThread);

	const [isTyping,      setIsTyping]      = useState(false);
	const [streamingText, setStreamingText] = useState('');
	const [error,         setError]         = useState<string | null>(null);
	const [historyLoaded, setHistoryLoaded] = useState(false);

	const bufferRef        = useRef('');
	const messagesRef      = useRef<ChatMessage[]>([]);
	const greetEmittedRef  = useRef(false);
	messagesRef.current = messages;

	// Greeted state lives in Redux so it survives navigation (unlike a local ref)
	const hasGreeted = useAppSelector((s) => s.chat.greeted[threadId] ?? false);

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

		const onDone = ({
			reply,
			messageId,
			caseId: doneCaseId,
			cards,
		}: { reply: string; model?: string; caseId?: number; messageId?: string; cards?: ChatMessage['cards'] }) => {
			bufferRef.current = '';
			setIsTyping(false);
			setStreamingText('');
			dispatch(prependMessage({
				threadId,
				message: {
					id:      messageId ?? `assistant-${Date.now()}`,
					role:    'assistant',
					content: reply,
					...(cards != null ? { cards } : {}),
				},
			}));

			if (greetEmittedRef.current) {
				dispatch(markGreeted(threadId));
				greetEmittedRef.current = false;
			}

			const persistId = doneCaseId ?? numericCaseId;
			if (persistId != null && !messageId) {
				chatApi.saveMessage(String(persistId), { role: 'assistant', content: reply });
			}
		};

		const onHistory = (data: {
			caseId:   number;
			messages: Array<{
				id: string; role: 'user' | 'assistant'; content: string;
				cards?: unknown; createdAt: string;
			}>;
		}) => {
			const stored = data.messages;
			if (!stored?.length) return;

			const chatMessages: ChatMessage[] = stored
				.slice()
				.reverse()
				.map((m) => ({
					id:      m.id,
					role:    m.role,
					content: m.content,
					cards:   m.cards as ChatMessage['cards'],
				}));

			chatMessages.forEach((msg) => {
				dispatch(appendMessage({ threadId, message: msg }));
			});

			dispatch(markGreeted(threadId));
		};

		const onError = ({ message }: { message: string }) => {
			bufferRef.current = '';
			setIsTyping(false);
			setStreamingText('');
			setError(message);
			if (greetEmittedRef.current) {
				greetEmittedRef.current = false;
				dispatch(unmarkGreeted(threadId));
			}
		};

		socket.on('ai:start', onStart);
		socket.on('ai:chunk', onChunk);
		socket.on('ai:done',  onDone);
		socket.on('ai:error', onError);
		socket.on('ai:history', onHistory);

		return () => {
			socket.off('ai:start', onStart);
			socket.off('ai:chunk', onChunk);
			socket.off('ai:done',  onDone);
			socket.off('ai:error', onError);
			socket.off('ai:history', onHistory);
		};
	}, [dispatch, threadId, numericCaseId]);

	// Reset when switching threads
	useEffect(() => {
		setHistoryLoaded(false);
		greetEmittedRef.current = false;
	}, [threadId]);

	// Load conversation history from backend on first mount.
	useEffect(() => {
		if (numericCaseId == null) {
			setHistoryLoaded(true);
			return;
		}
		if (messages.length > 0) { setHistoryLoaded(true); return; }
		if (historyLoaded) return;

		let cancelled = false;

		chatApi.getConversation(String(numericCaseId)).then((stored) => {
			if (cancelled) return;

			if (stored && stored.length > 0) {
				const chatMessages: ChatMessage[] = stored
					.slice()
					.reverse()
					.map((m) => ({
						id:      m.id,
						role:    m.role,
						content: m.content,
						cards:   m.cards,
					}));

				chatMessages.forEach((msg) => {
					dispatch(appendMessage({ threadId, message: msg }));
				});

				dispatch(markGreeted(threadId));
			} else {
				// Stale greeted flag (greet failed or app killed mid-flight) — allow retry
				dispatch(unmarkGreeted(threadId));
			}
			setHistoryLoaded(true);
		}).catch(() => {
			if (!cancelled) setHistoryLoaded(true);
		});

		return () => { cancelled = true; };
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [numericCaseId]);

	// Auto-greet: emit ai:rescueStart on first open of a case thread.
	//
	// Guards:
	//   1. caseId must be present (general chat has no greet)
	//   2. thread must not have been greeted yet (Redux flag — survives navigation)
	//   3. thread must have no prior messages (returning user skips greet)
	//
	// Race condition fix: we also listen to the socket 'connect' event so
	// the greet fires even if the socket connects *after* component mount.
	useEffect(() => {
		if (numericCaseId == null) return;
		if (!historyLoaded)        return;
		if (hasGreeted)            return;
		if (messages.length > 0)   return;

		const tryGreet = () => {
			const socket = socketClient.socket;
			if (!socket?.connected) return;
			if (greetEmittedRef.current) return;

			greetEmittedRef.current = true;

			socket.emit('ai:rescueStart', {
				caseId: numericCaseId,
				location: {
					lat:     latitude  ?? 0,
					lng:     longitude ?? 0,
					address: address,
				},
				...(caseContext ? { caseContext } : {}),
			});
		};

		const socket = socketClient.socket;

		if (socket?.connected) {
			tryGreet();
		} else if (socket) {
			socket.once('connect', tryGreet);
			return () => { socket.off('connect', tryGreet); };
		}
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [numericCaseId, historyLoaded, hasGreeted, messages.length]);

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

		socket.emit('ai:chat', { caseId: numericCaseId, message: text, history });

		if (numericCaseId != null) {
			chatApi.saveMessage(String(numericCaseId), { role: 'user', content: text });
		}
	}, [numericCaseId, threadId, dispatch]);

	const clearMessages = useCallback(() => {
		bufferRef.current = '';
		setStreamingText('');
		setError(null);
		dispatch(clearThread(threadId)); // also resets greeted flag via clearThread reducer
	}, [threadId, dispatch]);

	return { messages, isTyping, streamingText, error, sendMessage, clearMessages };
}
