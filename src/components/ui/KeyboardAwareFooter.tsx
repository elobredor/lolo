import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { inputBarBottomPadding, useKeyboardInset } from '@/hooks/useKeyboardInset';

type Props = {
	children: ReactNode;
	style?: StyleProp<ViewStyle>;
	/** Padding extra cuando el teclado está cerrado (además del safe area). */
	extraBottom?: number;
};

/**
 * Barra fija al fondo que sube con el teclado en iOS/Android.
 * Usar con ScrollView cuyo contentContainerStyle reserve espacio (footerHeight + safe + keyboard).
 */
export function KeyboardAwareFooter({ children, style, extraBottom = 12 }: Props) {
	const insets = useSafeAreaInsets();
	const keyboardInset = useKeyboardInset();

	return (
		<View
			style={[
				styles.footer,
				{
					bottom: keyboardInset,
					paddingBottom: inputBarBottomPadding(insets.bottom, keyboardInset, extraBottom),
				},
				style,
			]}
		>
			{children}
		</View>
	);
}

const styles = StyleSheet.create({
	footer: {
		position: 'absolute',
		left:     0,
		right:    0,
	},
});
