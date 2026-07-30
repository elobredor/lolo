import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { PhotoAnalysis } from '@/services/api/aiPhoto';
import type { RootState } from '@/store';
import type { RescueCase } from '@/types/case';

export type ReportFlowStatus =
	| 'idle'
	| 'capturing'
	| 'editing'
	| 'submitting'
	| 'created'
	| 'failed'
	| 'cancelled';

export interface ReportDraft {
	photoUri:   string | null;
	latitude:   number | null;
	longitude:  number | null;
	address:    string;
	title:      string;
	description: string;
	urgency:    'critico' | 'urgente' | 'observacion';
	species:    'perro' | 'gato' | 'otro';
	tags:       string[];
}

interface ReportInteraction {
	name:    string;
	at:      number;
	details: Record<string, unknown> | null;
}

export interface ReportFlowState {
	flowId:         string | null;
	status:         ReportFlowStatus;
	currentScreen:  string | null;
	draft:          ReportDraft;
	analysis:       PhotoAnalysis | null;
	analysisStatus: 'idle' | 'loading' | 'done' | 'error';
	currentCase:    RescueCase | null;
	error:          string | null;
	lastInteraction: ReportInteraction | null;
	startedAt:      number | null;
	updatedAt:      number | null;
}

const initialDraft: ReportDraft = {
	photoUri:    null,
	latitude:    null,
	longitude:   null,
	address:     '',
	title:       '',
	description: '',
	urgency:     'urgente',
	species:     'perro',
	tags:        [],
};

const initialState: ReportFlowState = {
	flowId:          null,
	status:          'idle',
	currentScreen:   null,
	draft:           initialDraft,
	analysis:        null,
	analysisStatus:  'idle',
	currentCase:     null,
	error:           null,
	lastInteraction: null,
	startedAt:       null,
	updatedAt:       null,
};

const ACTIVE_STATUSES: ReportFlowStatus[] = ['capturing', 'editing', 'submitting'];

const reportFlowSlice = createSlice({
	name: 'reportFlow',
	initialState,
	reducers: {
		reportFlowStarted: (
			state,
			action: PayloadAction<{ flowId: string; source: string }>,
		) => {
			if (state.flowId && ACTIVE_STATUSES.includes(state.status)) return;
			const now = Date.now();
			return {
				...initialState,
				flowId:        action.payload.flowId,
				status:        'capturing',
				currentScreen: 'camera',
				draft:         { ...initialDraft },
				startedAt:     now,
				updatedAt:     now,
				lastInteraction: {
					name:    'report_flow_started',
					at:      now,
					details: { source: action.payload.source },
				},
			};
		},
		reportScreenEntered: (state, action: PayloadAction<string>) => {
			state.currentScreen = action.payload;
			if (action.payload === 'camera' && state.status !== 'created') {
				state.status = 'capturing';
			}
			if (action.payload === 'report' && state.status !== 'created') {
				state.status = 'editing';
			}
			state.updatedAt = Date.now();
		},
		reportDraftPatched: (state, action: PayloadAction<Partial<ReportDraft>>) => {
			state.draft = { ...state.draft, ...action.payload };
			state.updatedAt = Date.now();
		},
		reportInteractionRecorded: (
			state,
			action: PayloadAction<{
				name: string;
				details?: Record<string, unknown>;
			}>,
		) => {
			const now = Date.now();
			state.lastInteraction = {
				name:    action.payload.name,
				at:      now,
				details: action.payload.details ?? null,
			};
			state.updatedAt = now;
		},
		reportAnalysisStarted: (state) => {
			state.analysisStatus = 'loading';
			state.analysis = null;
			state.error = null;
			state.updatedAt = Date.now();
		},
		reportAnalysisCompleted: (state, action: PayloadAction<PhotoAnalysis>) => {
			state.analysisStatus = 'done';
			state.analysis = action.payload;
			state.updatedAt = Date.now();
		},
		reportAnalysisFailed: (state, action: PayloadAction<string>) => {
			state.analysisStatus = 'error';
			state.error = action.payload;
			state.updatedAt = Date.now();
		},
		reportSubmissionStarted: (state) => {
			state.status = 'submitting';
			state.error = null;
			state.updatedAt = Date.now();
		},
		reportCaseCreated: (state, action: PayloadAction<RescueCase>) => {
			state.status = 'created';
			state.currentCase = action.payload;
			state.error = null;
			state.updatedAt = Date.now();
		},
		reportSubmissionFailed: (state, action: PayloadAction<string>) => {
			state.status = 'failed';
			state.error = action.payload;
			state.updatedAt = Date.now();
		},
		reportFlowCancelled: (state, action: PayloadAction<{ reason: string }>) => {
			state.status = 'cancelled';
			state.error = null;
			state.lastInteraction = {
				name:    'report_flow_cancelled',
				at:      Date.now(),
				details: { reason: action.payload.reason },
			};
			state.updatedAt = Date.now();
		},
		reportFlowCleared: () => initialState,
	},
});

export const {
	reportFlowStarted,
	reportScreenEntered,
	reportDraftPatched,
	reportInteractionRecorded,
	reportAnalysisStarted,
	reportAnalysisCompleted,
	reportAnalysisFailed,
	reportSubmissionStarted,
	reportCaseCreated,
	reportSubmissionFailed,
	reportFlowCancelled,
	reportFlowCleared,
} = reportFlowSlice.actions;

export const selectReportFlow = (state: RootState) => state.reportFlow;
export const selectCurrentReportCase = (state: RootState) => state.reportFlow.currentCase;

export default reportFlowSlice.reducer;
