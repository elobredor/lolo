import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	Share,
	StyleSheet,
	Text,
	View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import {
	clearFlowLogs,
	exportFlowLogs,
	readFlowLogs,
	type FlowLogEntry,
} from '@/diagnostics/flowLogger';
import { useAppSelector } from '@/store/hooks';
import { tokens } from '@/theme/tokens';

export default function DiagnosticsScreen() {
	const insets = useSafeAreaInsets();
	const reportFlow = useAppSelector((state) => state.reportFlow);
	const [logs, setLogs] = useState<FlowLogEntry[]>([]);
	const [loading, setLoading] = useState(true);

	const load = useCallback(async () => {
		setLoading(true);
		try {
			setLogs((await readFlowLogs()).reverse());
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	async function handleClear() {
		await clearFlowLogs();
		await load();
	}

	async function handleShare() {
		await Share.share({
			title:   'Traza del flujo de Lolo',
			message: await exportFlowLogs(),
		});
	}

	return (
		<View style={[styles.root, { paddingTop: insets.top }]}>
			<View style={styles.header}>
				<Pressable style={styles.iconButton} onPress={() => router.back()}>
					<Icon name="arrowLeft" size={20} color={tokens.color.text} />
				</Pressable>
				<View style={styles.headerText}>
					<Text style={styles.title}>Traza del flujo</Text>
					<Text style={styles.subtitle}>{logs.length} eventos persistidos</Text>
				</View>
				<Pressable style={styles.headerAction} onPress={handleShare}>
					<Text style={styles.headerActionText}>Compartir</Text>
				</Pressable>
			</View>

			<ScrollView
				contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
			>
				<Text style={styles.sectionTitle}>Estado actual de Redux</Text>
				<Text style={styles.jsonBlock} selectable>
					{JSON.stringify(reportFlow, null, 2)}
				</Text>

				<View style={styles.logHeader}>
					<Text style={styles.sectionTitle}>Eventos</Text>
					<View style={styles.actions}>
						<Pressable style={styles.smallButton} onPress={load}>
							<Text style={styles.smallButtonText}>Actualizar</Text>
						</Pressable>
						<Pressable style={styles.smallButtonDanger} onPress={handleClear}>
							<Text style={styles.smallButtonDangerText}>Limpiar</Text>
						</Pressable>
					</View>
				</View>

				{loading ? (
					<ActivityIndicator color={tokens.color.primary} />
				) : logs.length === 0 ? (
					<Text style={styles.empty}>Todavía no hay eventos registrados.</Text>
				) : (
					logs.map((entry) => (
						<View key={entry.id} style={styles.logCard}>
							<View style={styles.logTitleRow}>
								<Text style={styles.sequence}>#{entry.sequence}</Text>
								<Text style={styles.kind}>{entry.kind}</Text>
								<Text style={styles.elapsed}>+{entry.elapsedMs} ms</Text>
							</View>
							<Text style={styles.eventName}>{entry.name}</Text>
							<Text style={styles.meta}>
								{entry.screen ?? 'sin pantalla'} · {entry.flowId ?? 'sin flujo'}
							</Text>
							<Text style={styles.logJson} selectable>
								{JSON.stringify(entry.details, null, 2)}
							</Text>
						</View>
					))
				)}
			</ScrollView>
		</View>
	);
}

const styles = StyleSheet.create({
	root: {
		flex:            1,
		backgroundColor: '#F8FAFC',
	},
	header: {
		minHeight:       64,
		flexDirection:   'row',
		alignItems:      'center',
		paddingHorizontal: 16,
		borderBottomWidth:  1,
		borderBottomColor:  '#E2E8F0',
		backgroundColor: '#fff',
	},
	iconButton: {
		width:          38,
		height:         38,
		alignItems:     'center',
		justifyContent: 'center',
	},
	headerText: {
		flex:       1,
		marginLeft: 8,
	},
	title: {
		fontSize:   18,
		fontWeight: '900',
		color:      tokens.color.text,
	},
	subtitle: {
		fontSize: 12,
		color:    tokens.color.textSoft,
	},
	headerAction: {
		paddingHorizontal: 10,
		paddingVertical:   8,
	},
	headerActionText: {
		color:      tokens.color.primary,
		fontWeight: '800',
	},
	content: {
		padding: 16,
		gap:     12,
	},
	sectionTitle: {
		fontSize:   15,
		fontWeight: '900',
		color:      tokens.color.text,
	},
	jsonBlock: {
		padding:         12,
		borderRadius:    12,
		backgroundColor: '#111827',
		color:           '#D1FAE5',
		fontFamily:      'monospace',
		fontSize:        11,
	},
	logHeader: {
		marginTop:      8,
		flexDirection:  'row',
		alignItems:     'center',
		justifyContent: 'space-between',
	},
	actions: {
		flexDirection: 'row',
		gap:           8,
	},
	smallButton: {
		paddingHorizontal: 10,
		paddingVertical:   6,
		borderRadius:      8,
		backgroundColor:   '#E0F2FE',
	},
	smallButtonText: {
		color:      '#0369A1',
		fontWeight: '800',
		fontSize:   12,
	},
	smallButtonDanger: {
		paddingHorizontal: 10,
		paddingVertical:   6,
		borderRadius:      8,
		backgroundColor:   '#FEE2E2',
	},
	smallButtonDangerText: {
		color:      '#B91C1C',
		fontWeight: '800',
		fontSize:   12,
	},
	empty: {
		paddingVertical: 28,
		textAlign:       'center',
		color:           tokens.color.textSoft,
	},
	logCard: {
		padding:         12,
		borderRadius:    12,
		backgroundColor: '#fff',
		borderWidth:     1,
		borderColor:     '#E2E8F0',
	},
	logTitleRow: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           8,
	},
	sequence: {
		fontWeight: '900',
		color:      tokens.color.primary,
	},
	kind: {
		paddingHorizontal: 7,
		paddingVertical:   2,
		borderRadius:      6,
		backgroundColor:   '#EEF2FF',
		color:             '#4338CA',
		fontSize:          10,
		fontWeight:        '800',
	},
	elapsed: {
		marginLeft: 'auto',
		fontSize:   10,
		color:      tokens.color.textSoft,
	},
	eventName: {
		marginTop:  7,
		fontWeight: '900',
		color:      tokens.color.text,
	},
	meta: {
		marginTop: 2,
		fontSize:  11,
		color:     tokens.color.textSoft,
	},
	logJson: {
		marginTop:       8,
		padding:         8,
		borderRadius:    8,
		backgroundColor: '#F8FAFC',
		fontFamily:      'monospace',
		fontSize:        10,
		color:           '#334155',
	},
});
