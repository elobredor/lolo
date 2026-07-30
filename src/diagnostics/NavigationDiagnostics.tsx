import { usePathname, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useAppSelector } from '@/store/hooks';
import { recordFlowEvent } from './flowLogger';

export function NavigationDiagnostics() {
	const pathname = usePathname();
	const segments = useSegments();
	const reportFlow = useAppSelector((state) => state.reportFlow);
	const previousPath = useRef<string | null>(null);

	useEffect(() => {
		if (previousPath.current === pathname) return;
		recordFlowEvent({
			kind:   'navigation',
			name:   'route_changed',
			flowId: reportFlow.flowId,
			screen: pathname,
			details: {
				from:     previousPath.current,
				to:       pathname,
				segments: [...segments],
				reportStatus: reportFlow.status,
				currentCaseId: reportFlow.currentCase?.id ?? null,
			},
		});
		previousPath.current = pathname;
	}, [
		pathname,
		reportFlow.currentCase?.id,
		reportFlow.flowId,
		reportFlow.status,
		segments,
	]);

	return null;
}
