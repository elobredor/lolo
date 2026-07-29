import { httpClient } from '@/services/httpClient';
import type { RescuePlan, RescueStep, StepStatus } from '@/store/slices/rescuePlanSlice';

interface BackendStep {
	id:          string;
	title:       string;
	description: string;
	icon:        RescueStep['icon'];
	status:      StepStatus;
}

interface BackendPlanResponse {
	data: {
		caseId:      number;
		userId:      number;
		currentStep: number;
		steps:       BackendStep[];
		updatedAt:   string;
	};
}

function isNotFound(err: unknown): boolean {
	return (err as { status?: number })?.status === 404;
}

export const planApi = {
	/**
	 * Fetches the rescue plan for a case.
	 * Returns null if 404 (plan not initialized yet — use local default).
	 *
	 * No devuelve `userId`: la llave del store se arma con el usuario de la
	 * sesión activa, no con el que reporte el backend, para garantizar que el
	 * plan quede indexado bajo quien lo está viendo.
	 */
	getPlan: async (caseId: string): Promise<Omit<RescuePlan, 'userId'> | null> => {
		try {
			const res = await httpClient.get<BackendPlanResponse>(`/ai/plan/${caseId}`);
			const { data } = res.data;
			return {
				caseId,
				currentStep: data.currentStep,
				steps: data.steps.map((s) => ({
					id:          s.id,
					title:       s.title,
					description: s.description,
					icon:        s.icon,
					status:      s.status,
				})),
			};
		} catch (err: unknown) {
			if (isNotFound(err)) return null;
			throw err;
		}
	},

	/**
	 * Updates a step status. Fire-and-forget — local Redux is source of truth for UI.
	 */
	updateStep: async (caseId: string, stepId: string, status: StepStatus): Promise<void> => {
		try {
			await httpClient.patch(`/ai/plan/${caseId}/${stepId}`, { status });
		} catch {
			// Non-critical — Redux already updated locally
		}
	},
};
