/**
 * Socket.IO singleton client.
 *
 * - Lazy: socket is created only when connect() is called.
 * - Auth: JWT access token injected at connect time.
 * - Reconnection: socket.io default backoff (handled by library).
 *
 * Usage:
 *   socketClient.connect(token);
 *   socketClient.socket?.emit('ai:chat', { ... });
 *   socketClient.disconnect();
 */
import { io, type Socket } from 'socket.io-client';
import { SOCKET_URL } from '@/services/constants';

// ── Typed events (mirrors sockets.md) ────────────────────────────────────────

export interface ServerToClientEvents {
	'case:viewersCount':  (data: { caseId: number; count: number }) => void;
	'case:newComing':     (data: { caseId: number; userId: string }) => void;
	'case:cancelComing':  (data: { caseId: number; userId: string }) => void;
	'case:statusChanged': (data: { caseId: number; oldStatus: string; newStatus: string }) => void;
	'case:rescued':       (data: { caseId: number; rescuedBy: string }) => void;
	'zone:newCase':       (data: { case: unknown }) => void;
	'ai:start':           (data: { caseId?: number }) => void;
	'ai:chunk':           (data: { delta: string }) => void;
	'ai:done':            (data: { reply: string; model: string; caseId?: number; messageId?: string }) => void;
	'ai:error':           (data: { message: string }) => void;
	'ai:history':         (data: {
		caseId:   number;
		messages: {
			id:        string;
			role:      'user' | 'assistant';
			content:   string;
			cards?:    unknown;
			createdAt: string;
		}[];
	}) => void;
}

export interface ClientToServerEvents {
	'case:join':        (data: { caseId: number }) => void;
	'case:leave':       (data: { caseId: number }) => void;
	'case:viewing':     (data: { caseId: number }) => void;
	'zone:subscribe':   (data: { geohashes: string[] }) => void;
	'ai:chat':          (data: { caseId?: number; message: string; history?: { role: string; content: string }[] }) => void;
	'ai:rescueStart':   (data: {
		caseId:   number;
		location: { lat: number; lng: number; address?: string };
		/** Enriched case context — gives the AI real info about the animal */
		caseContext?: {
			name:        string;
			description: string;
			status:      string;
			urgency:     string;
			species:     string;
		};
	}) => void;
}

export type LotoSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

// ── Singleton ─────────────────────────────────────────────────────────────────

let _socket: LotoSocket | null = null;

export const socketClient = {
	get socket(): LotoSocket | null {
		return _socket;
	},

	connect(token: string): LotoSocket {
		if (_socket?.connected && _socket.auth && typeof _socket.auth === 'object' && _socket.auth.token === token) return _socket;

		// Disconnect stale socket before creating a new one
		if (_socket) {
			_socket.disconnect();
			_socket = null;
		}

		_socket = io(SOCKET_URL, {
			auth:       { token },
			transports: ['websocket'],
			reconnectionAttempts: 10,
			reconnectionDelay:    2000,
		}) as LotoSocket;

		if (__DEV__) {
			console.log('[socket] connecting to', SOCKET_URL);
			_socket.on('connect',       () => console.log('[socket] connected', _socket?.id));
			_socket.on('disconnect',    (reason) => console.log('[socket] disconnected', reason));
			_socket.on('connect_error', (err)    => console.warn('[socket] connect_error', err.message));
		}

		return _socket;
	},

	disconnect(): void {
		_socket?.disconnect();
		_socket = null;
	},

	isConnected(): boolean {
		return _socket?.connected ?? false;
	},
};
