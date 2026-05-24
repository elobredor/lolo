import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { inputBarBottomPadding } from '@/hooks/useKeyboardInset';

type Props = {
	children: ReactNode;
	style?: StyleProp<ViewStyle>;
	keyboardInset: number;
	safeBottom: number;
	extraBottom?: number;
};

/**
 * Barra de input de chat anclada al fondo; sube con el teclado (iOS/Android).
 * Combinar con `chatInvertedListPadding` en la FlatList invertida del mismo padre.
 */
export function ChatInputDock({
	children,
	style,
	keyboardInset,
	safeBottom,
	extraBottom = 8,
}: Props) {
	return (
		<View
			style={[
				styles.dock,
				{
					bottom: keyboardInset,
					paddingBottom: inputBarBottomPadding(safeBottom, keyboardInset, extraBottom),
				},
				style,
			]}
		>
			{children}
		</View>
	);
}

const styles = StyleSheet.create({
	dock: {
		position: 'absolute',
		left:     0,
		right:    0,
	},
});
