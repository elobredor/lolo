import type { Middleware } from '@reduxjs/toolkit';

import {
	isFlowLoggingEnabled,
	recordFlowEvent,
	sanitizeDiagnosticValue,
} from './flowLogger';

const IGNORED_ACTION_PREFIXES = ['persist/', '@@redux/'];

export const flowDiagnosticsMiddleware: Middleware = (api) => (next) => (action) => {
	if (!isFlowLoggingEnabled() || !isReduxAction(action)) {
		return next(action);
	}
	if (IGNORED_ACTION_PREFIXES.some((prefix) => action.type.startsWith(prefix))) {
		return next(action);
	}

	const before = selectDiagnosticState(api.getState());
	const result = next(action);
	const after = selectDiagnosticState(api.getState());

	recordFlowEvent({
		kind:   'redux_action',
		name:   action.type,
		flowId: asStringOrNull(
			after.reportFlow?.flowId ?? before.reportFlow?.flowId,
		),
		screen: asStringOrNull(after.reportFlow?.currentScreen),
		details: {
			payload:      sanitizeDiagnosticValue(action.payload),
			changedPaths: findChangedPaths(before, after),
			stateBefore:  before,
			stateAfter:   after,
		},
	});

	return result;
};

interface ReduxAction {
	type:     string;
	payload?: unknown;
}

interface DiagnosticState {
	auth: Record<string, unknown>;
	cases: Record<string, unknown>;
	reportFlow: Record<string, unknown> | null;
	chat: Record<string, unknown>;
	rescuePlan: Record<string, unknown>;
}

function isReduxAction(value: unknown): value is ReduxAction {
	return (
		typeof value === 'object' &&
		value !== null &&
		'type' in value &&
		typeof (value as { type?: unknown }).type === 'string'
	);
}

function selectDiagnosticState(value: unknown): DiagnosticState {
	const state = (value ?? {}) as Record<string, unknown>;
	const auth = asRecord(state.auth);
	const cases = asRecord(state.cases);
	const chat = asRecord(state.chat);
	const rescuePlan = asRecord(state.rescuePlan);
	const reportFlow = asRecordOrNull(state.reportFlow);
	const items = Array.isArray(cases.items) ? cases.items : [];

	return sanitizeDiagnosticValue({
		auth: {
			userId:          asRecordOrNull(auth.userData)?.id ?? null,
			email:           asRecordOrNull(auth.userData)?.email ?? null,
			isAuthenticated: auth.isAuthenticated ?? false,
			isMockSession:   auth.isMockSession ?? false,
			loading:         auth.loading ?? false,
			error:           auth.error ?? null,
		},
		cases: {
			count: items.length,
			items: items.slice(-25).map((item) => {
				const current = asRecord(item);
				return {
					id:      current.id,
					status:  current.status,
					name:    current.name,
					urgency: current.urgency,
				};
			}),
			loading:   cases.loading ?? false,
			error:     cases.error ?? null,
			lastFetch: cases.lastFetch ?? null,
		},
		reportFlow,
		chat: {
			keys: Object.keys(chat).filter((key) => key !== '_persist'),
		},
		rescuePlan: {
			keys: Object.keys(rescuePlan).filter((key) => key !== '_persist'),
		},
	}) as DiagnosticState;
}

function findChangedPaths(
	before: unknown,
	after: unknown,
	path = '',
	depth = 0,
): string[] {
	if (Object.is(before, after)) return [];
	if (depth >= 6 || !isPlainObject(before) || !isPlainObject(after)) {
		return [path || '$'];
	}

	const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
	const changed: string[] = [];
	for (const key of keys) {
		changed.push(
			...findChangedPaths(
				before[key],
				after[key],
				path ? `${path}.${key}` : key,
				depth + 1,
			),
		);
		if (changed.length >= 100) return changed.slice(0, 100);
	}
	return changed;
}

function asRecord(value: unknown): Record<string, unknown> {
	return isPlainObject(value) ? value : {};
}

function asRecordOrNull(value: unknown): Record<string, unknown> | null {
	return isPlainObject(value) ? value : null;
}

function asStringOrNull(value: unknown): string | null {
	return typeof value === 'string' ? value : null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}
