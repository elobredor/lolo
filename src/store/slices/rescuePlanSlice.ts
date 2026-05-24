/**
 * rescuePlanSlice
 *
 * Mantiene el plan de rescate de 5 pasos por caseId.
 * Es puro mock del lado cliente hasta que el backend implemente
 * GET /api/ai/plan/:caseId y PATCH /api/ai/plan/:caseId/:stepId.
 *
 * Referencia: docs/backend-gaps-m2.md §5
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '@/store';

// ── Tipos ─────────────────────────────────────────────────────────────────────

export type StepStatus = 'done' | 'active' | 'next' | 'pending' | 'skipped';

export interface RescueStep {
	id:          string;
	title:       string;
	description: string;
	icon:        'hand' | 'eye' | 'shield' | 'vet' | 'run';
	status:      StepStatus;
}

export interface RescuePlan {
	caseId:      string;
	currentStep: number;   // 0-based index
	steps:       RescueStep[];
}

interface RescuePlanState {
	plans: Record<string, RescuePlan>;   // keyed by caseId (string)
}

// ── Steps template ────────────────────────────────────────────────────────────

const DEFAULT_STEPS: Omit<RescueStep, 'status'>[] = [
	{
		id:          'approach',
		title:       'Acercarte con calma',
		description: 'Agáchate, habla suave, no hagas contacto visual directo. Que te huela primero.',
		icon:        'hand',
	},
	{
		id:          'assess',
		title:       'Valorar heridas',
		description: 'Fíjate si sangra, si respira normal o si no puede apoyar una pata.',
		icon:        'eye',
	},
	{
		id:          'secure',
		title:       'Asegurar la zona',
		description: 'Aleja el tráfico si es posible. Ponle una improvisada correa o envuélvelo en algo.',
		icon:        'shield',
	},
	{
		id:          'vet',
		title:       'Veterinaria cercana',
		description: 'Pide a Lolo IA que te muestre la clínica más cercana. Llama antes de ir.',
		icon:        'vet',
	},
	{
		id:          'transport',
		title:       'Traslado seguro',
		description: 'Si puedes, cúbrelo con algo para que no se mueva. Dile que va a estar bien.',
		icon:        'run',
	},
];

function buildPlan(caseId: string): RescuePlan {
	return {
		caseId,
		currentStep: 0,
		steps: DEFAULT_STEPS.map((s, i) => ({
			...s,
			status: i === 0 ? 'active' : i === 1 ? 'next' : 'pending',
		})),
	};
}

// ── Slice ─────────────────────────────────────────────────────────────────────

const rescuePlanSlice = createSlice({
	name: 'rescuePlan',
	initialState: { plans: {} } as RescuePlanState,
	reducers: {
		/** Initialises a fresh plan for a case if one doesn't exist yet. */
		initPlan: (state, action: PayloadAction<string>) => {
			const caseId = action.payload;
			if (!state.plans[caseId]) {
				state.plans[caseId] = buildPlan(caseId);
			}
		},

		/** Advances the current step to `done` and activates the next. */
		advanceStep: (state, action: PayloadAction<string>) => {
			const plan = state.plans[action.payload];
			if (!plan) return;

			const idx = plan.currentStep;
			if (idx >= plan.steps.length) return;

			plan.steps[idx].status = 'done';

			const next = idx + 1;
			if (next < plan.steps.length) {
				plan.steps[next].status  = 'active';
				plan.currentStep         = next;
				// Update the one after to 'next' if it exists
				if (next + 1 < plan.steps.length) {
					plan.steps[next + 1].status = 'next';
				}
			} else {
				// All done
				plan.currentStep = plan.steps.length;
			}
		},

		/**
		 * Marks a specific step as skipped and advances currentStep to the
		 * next non-done/non-skipped step — same progression logic as advanceStep.
		 */
		skipStep: (state, action: PayloadAction<{ caseId: string; stepId: string }>) => {
			const { caseId, stepId } = action.payload;
			const plan = state.plans[caseId];
			if (!plan) return;

			const idx = plan.steps.findIndex((s) => s.id === stepId);
			if (idx === -1) return;

			plan.steps[idx].status = 'skipped';

			// Only advance if this is (or was) the current active step
			if (plan.currentStep !== idx) return;

			// Find the next step that isn't already done or skipped
			let next = idx + 1;
			while (next < plan.steps.length &&
				(plan.steps[next].status === 'done' || plan.steps[next].status === 'skipped')) {
				next++;
			}

			if (next < plan.steps.length) {
				plan.steps[next].status = 'active';
				plan.currentStep        = next;
				// Mark the one after as 'next' for visual cue
				if (next + 1 < plan.steps.length &&
					plan.steps[next + 1].status === 'pending') {
					plan.steps[next + 1].status = 'next';
				}
			} else {
				// All remaining steps done or skipped — plan complete
				plan.currentStep = plan.steps.length;
			}
		},

		/** Resets the plan (e.g. user wants to start over). */
		resetPlan: (state, action: PayloadAction<string>) => {
			delete state.plans[action.payload];
		},

		/** Replaces the plan with data from the backend. */
		setPlan: (state, action: PayloadAction<RescuePlan>) => {
			state.plans[action.payload.caseId] = action.payload;
		},
	},
});

export const { initPlan, advanceStep, skipStep, resetPlan, setPlan } = rescuePlanSlice.actions;

// ── Selector ──────────────────────────────────────────────────────────────────

export const selectRescuePlan = (caseId: string | undefined) =>
	(state: RootState): RescuePlan | undefined =>
		caseId ? state.rescuePlan.plans[caseId] : undefined;

export default rescuePlanSlice.reducer;
