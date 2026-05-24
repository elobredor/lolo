import { ActivityIndicator, Pressable, Text } from 'react-native';
import normalize from 'react-native-normalize';

import { tokens } from '@/theme/tokens';

type Variant = 'primary' | 'danger' | 'success' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps {
	label: string;
	onPress: () => void;
	variant?: Variant;
	size?: Size;
	loading?: boolean;
	disabled?: boolean;
}

const VARIANT_STYLES: Record<Variant, { bg: string; text: string }> = {
	primary: { bg: tokens.color.primary, text: tokens.color.textOnDark },
	danger: { bg: tokens.color.danger, text: tokens.color.textOnDark },
	success: { bg: tokens.color.success, text: tokens.color.textOnDark },
	ghost: { bg: 'transparent', text: tokens.color.primary },
};

const SIZE_STYLES: Record<Size, { height: number; fontSize: number; paddingH: number }> = {
	sm: { height: normalize(36), fontSize: normalize(13), paddingH: normalize(14) },
	md: { height: normalize(48), fontSize: normalize(15), paddingH: normalize(20) },
	lg: { height: normalize(58), fontSize: normalize(17), paddingH: normalize(24) },
};

export function Button({
	label,
	onPress,
	variant = 'primary',
	size = 'md',
	loading = false,
	disabled = false,
}: ButtonProps) {
	const v = VARIANT_STYLES[variant];
	const s = SIZE_STYLES[size];

	return (
		<Pressable
			onPress={onPress}
			disabled={disabled || loading}
			style={({ pressed }) => ({
				height: s.height,
				paddingHorizontal: s.paddingH,
				borderRadius: tokens.radius.pill,
				backgroundColor: v.bg,
				alignItems: 'center',
				justifyContent: 'center',
				borderWidth: variant === 'ghost' ? 1.5 : 0,
				borderColor: variant === 'ghost' ? tokens.color.border : undefined,
				opacity: pressed ? (variant === 'ghost' ? 0.7 : 0.85) : disabled ? 0.45 : 1,
			})}
		>
			{loading ? (
				<ActivityIndicator color={v.text} />
			) : (
				<Text style={{ fontFamily: tokens.font.head, fontSize: s.fontSize, color: v.text }}>
					{label}
				</Text>
			)}
		</Pressable>
	);
}
