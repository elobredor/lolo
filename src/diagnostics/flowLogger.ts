import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@lolo/diagnostics/report-flow/v1';
const MAX_ENTRIES = 1500;
const MAX_DEPTH = 8;
const MAX_STRING_LENGTH = 2000;
const PERSIST_DEBOUNCE_MS = 250;
const SENSITIVE_KEY =
	/(authorization|cookie|password|token|secret|api[-_]?key|credential)/i;

export type FlowLogKind =
	| 'navigation'
	| 'user_action'
	| 'redux_action'
	| 'network'
	| 'lifecycle'
	| 'error';

export interface FlowLogEntry {
	id:        string;
	runId:     string;
	sequence:  number;
	timestamp: string;
	elapsedMs: number;
	kind:      FlowLogKind;
	name:      string;
	flowId:    string | null;
	screen:    string | null;
	details:   unknown;
}

export interface RecordFlowEventInput {
	kind:     FlowLogKind;
	name:     string;
	flowId?:  string | null;
	screen?:  string | null;
	details?: unknown;
}

const runtimeStartedAt = Date.now();
const runId = createRuntimeId();
let sequence = 0;
let cache: FlowLogEntry[] | null = null;
let storageQueue: Promise<void> = Promise.resolve();
let pendingEntries: FlowLogEntry[] = [];
let persistenceTimer: ReturnType<typeof setTimeout> | null = null;

export function isFlowLoggingEnabled(): boolean {
	const configured = process.env.EXPO_PUBLIC_FLOW_LOGGING;
	if (configured !== undefined) return configured.toLowerCase() === 'true';
	return __DEV__;
}

export function createReportFlowId(): string {
	return `report-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function recordFlowEvent(input: RecordFlowEventInput): FlowLogEntry | null {
	if (!isFlowLoggingEnabled()) return null;

	const now = Date.now();
	const entry: FlowLogEntry = {
		id:        `${runId}-${++sequence}`,
		runId,
		sequence,
		timestamp: new Date(now).toISOString(),
		elapsedMs: now - runtimeStartedAt,
		kind:      input.kind,
		name:      input.name,
		flowId:    input.flowId ?? null,
		screen:    input.screen ?? null,
		details:   sanitizeDiagnosticValue(input.details),
	};

	console.info(
		`[flow ${entry.sequence}] ${entry.kind}:${entry.name}`,
		entry.details ?? '',
	);

	pendingEntries.push(entry);
	schedulePersistence();

	return entry;
}

export async function readFlowLogs(): Promise<FlowLogEntry[]> {
	await flushPendingEntries();
	const logs = await ensureCache();
	return [...logs];
}

export async function clearFlowLogs(): Promise<void> {
	await flushPendingEntries();
	cache = [];
	pendingEntries = [];
	await AsyncStorage.removeItem(STORAGE_KEY);
	recordFlowEvent({
		kind: 'lifecycle',
		name: 'diagnostic_log_cleared',
	});
}

export async function exportFlowLogs(): Promise<string> {
	return JSON.stringify(await readFlowLogs(), null, 2);
}

export function sanitizeDiagnosticValue(
	value: unknown,
	key?: string,
	depth = 0,
	seen = new WeakSet<object>(),
): unknown {
	if (key && SENSITIVE_KEY.test(key)) return '[REDACTED]';
	if (value === undefined || value === null) return value ?? null;
	if (depth > MAX_DEPTH) return '[MAX_DEPTH]';
	if (typeof value === 'string') {
		return value.length > MAX_STRING_LENGTH
			? `${value.slice(0, MAX_STRING_LENGTH)}… [${value.length} caracteres]`
			: value;
	}
	if (typeof value === 'number' || typeof value === 'boolean') return value;
	if (typeof value === 'bigint') return value.toString();
	if (value instanceof Date) return value.toISOString();
	if (value instanceof Error) return { name: value.name, message: value.message };
	if (typeof value !== 'object') return String(value);
	if (seen.has(value)) return '[CIRCULAR]';

	seen.add(value);
	if (Array.isArray(value)) {
		return value
			.slice(0, 100)
			.map((item) => sanitizeDiagnosticValue(item, undefined, depth + 1, seen));
	}

	const result: Record<string, unknown> = {};
	for (const [entryKey, entryValue] of Object.entries(value as Record<string, unknown>)) {
		result[entryKey] = sanitizeDiagnosticValue(entryValue, entryKey, depth + 1, seen);
	}
	return result;
}

async function ensureCache(): Promise<FlowLogEntry[]> {
	if (cache) return cache;
	try {
		const raw = await AsyncStorage.getItem(STORAGE_KEY);
		cache = raw ? (JSON.parse(raw) as FlowLogEntry[]) : [];
	} catch {
		cache = [];
	}
	return cache;
}

function schedulePersistence(): void {
	if (persistenceTimer) return;
	persistenceTimer = setTimeout(() => {
		persistenceTimer = null;
		void flushPendingEntries();
	}, PERSIST_DEBOUNCE_MS);
}

async function flushPendingEntries(): Promise<void> {
	if (persistenceTimer) {
		clearTimeout(persistenceTimer);
		persistenceTimer = null;
	}
	if (pendingEntries.length === 0) {
		await storageQueue;
		return;
	}

	const batch = pendingEntries;
	pendingEntries = [];
	storageQueue = storageQueue
		.then(async () => {
			const logs = await ensureCache();
			logs.push(...batch);
			if (logs.length > MAX_ENTRIES) {
				logs.splice(0, logs.length - MAX_ENTRIES);
			}
			await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
		})
		.catch((error) => {
			console.warn('[flow] No se pudo persistir la traza', error);
		});
	await storageQueue;
}

function createRuntimeId(): string {
	return `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

type DiagnosticsGlobal = typeof globalThis & {
	__LOLO_FLOW_LOGS__?: {
		read:   typeof readFlowLogs;
		clear:  typeof clearFlowLogs;
		export: typeof exportFlowLogs;
	};
};

if (__DEV__) {
	(globalThis as DiagnosticsGlobal).__LOLO_FLOW_LOGS__ = {
		read:   readFlowLogs,
		clear:  clearFlowLogs,
		export: exportFlowLogs,
	};
}
