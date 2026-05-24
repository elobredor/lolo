import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { tokens } from '@/theme/tokens';

export type PlannerStepStatus = 'done' | 'active' | 'next' | 'pending' | 'skipped';

interface PlannerStepProps {
	idx:     number;
	title:   string;
	sub?:    string;
	status:  PlannerStepStatus;
}

const STATUS_CFG: Record<
	PlannerStepStatus,
	{ bg: string; fg: string; showCheck: boolean; titleColor: string; subColor: string }
> = {
	done: {
		bg:          tokens.color.success,
		fg:          '#fff',
		showCheck:   true,
		titleColor:  tokens.color.text,
		subColor:    tokens.color.textSoft,
	},
	active: {
		bg:          tokens.color.primary,
		fg:          '#fff',
		showCheck:   false,
		titleColor:  tokens.color.text,
		subColor:    tokens.color.textSoft,
	},
	next: {
		bg:          tokens.color.surfaceAlt,
		fg:          tokens.color.text,
		showCheck:   false,
		titleColor:  tokens.color.text,
		subColor:    tokens.color.textSoft,
	},
	pending: {
		bg:          tokens.color.borderSoft,
		fg:          tokens.color.textSoft,
		showCheck:   false,
		titleColor:  tokens.color.textSoft,
		subColor:    tokens.color.textSoft,
	},
	skipped: {
		bg:          tokens.color.border,
		fg:          tokens.color.textSoft,
		showCheck:   false,
		titleColor:  tokens.color.textSoft,
		subColor:    tokens.color.textSoft,
	},
};

export function PlannerStep({ idx, title, sub, status }: PlannerStepProps) {
	const cfg = STATUS_CFG[status];

	return (
		<View style={styles.row}>
			<View
				style={[
					styles.badge,
					{ backgroundColor: cfg.bg },
					status === 'active' && styles.badgeActive,
				]}
			>
				{cfg.showCheck ? (
					<Icon name="check" size={15} color={cfg.fg} sw={3} />
				) : (
					<Text style={[styles.badgeNum, { color: cfg.fg }]}>{idx}</Text>
				)}
			</View>
			<View style={styles.body}>
				<Text
					style={[
						styles.title,
						{ color: cfg.titleColor },
						status === 'pending' && styles.titlePending,
						status === 'skipped' && styles.titleSkipped,
					]}
				>
					{title}
				</Text>
				{sub ? (
					<Text style={[styles.sub, { color: cfg.subColor }]}>{sub}</Text>
				) : null}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	row: {
		flexDirection: 'row',
		alignItems:    'flex-start',
		gap:           10,
		marginBottom:  12,
	},
	badge: {
		width:          30,
		height:         30,
		borderRadius:   15,
		alignItems:     'center',
		justifyContent: 'center',
		flexShrink:     0,
	},
	badgeActive: {
		shadowColor:   tokens.color.primary,
		shadowOpacity: 0.35,
		shadowRadius:  8,
		shadowOffset:  { width: 0, height: 0 },
		elevation:     4,
	},
	badgeNum: {
		fontFamily: tokens.font.head,
		fontSize:   13,
	},
	body: {
		flex:       1,
		paddingTop: 3,
	},
	title: {
		fontFamily: tokens.font.head,
		fontSize:   14,
		lineHeight: 18,
	},
	titlePending: {
		fontFamily: tokens.font.soft,
	},
	titleSkipped: {
		textDecorationLine: 'line-through',
	},
	sub: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		marginTop:  3,
		lineHeight: 16,
	},
});
