import { useEffect, useState } from 'react';
import {
	Dimensions,
	Keyboard,
	Platform,
	type KeyboardEvent,
} from 'react-native';

function keyboardHeightFromEvent(e: KeyboardEvent): number {
	const windowHeight = Dimensions.get('window').height;
	// screenY: borde superior del teclado desde el top de la pantalla
	return Math.max(0, windowHeight - e.endCoordinates.screenY);
}

/**
 * Altura del teclado desde el borde inferior de la pantalla (0 cuando está cerrado).
 * En iOS usa eventos "will" + willChangeFrame para seguir el teclado al abrir/cerrar.
 */
export function useKeyboardInset(): number {
	const [inset, setInset] = useState(0);

	useEffect(() => {
		if (Platform.OS === 'ios') {
			const onFrame = (e: KeyboardEvent) => {
				setInset(keyboardHeightFromEvent(e));
			};
			const showSub = Keyboard.addListener('keyboardWillShow', onFrame);
			const hideSub = Keyboard.addListener('keyboardWillHide', () => setInset(0));
			const changeSub = Keyboard.addListener('keyboardWillChangeFrame', onFrame);

			return () => {
				showSub.remove();
				hideSub.remove();
				changeSub.remove();
			};
		}

		const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
			setInset(e.endCoordinates.height);
		});
		const hideSub = Keyboard.addListener('keyboardDidHide', () => setInset(0));

		return () => {
			showSub.remove();
			hideSub.remove();
		};
	}, []);

	return inset;
}

/** Padding inferior de barras de input: sin safe area extra cuando el teclado está abierto. */
export function inputBarBottomPadding(
	safeBottom: number,
	keyboardInset: number,
	extra = 8,
): number {
	return keyboardInset > 0 ? extra : safeBottom + extra;
}

/** Altura mínima de la fila de chat (input + botón enviar + padding superior). */
export const CHAT_INPUT_DOCK_HEIGHT = 52;

/**
 * Espacio inferior en FlatList invertida para que los mensajes no queden bajo el input.
 * En listas invertidas usar como `contentContainerStyle.paddingTop`.
 */
export function chatInvertedListPadding(
	safeBottom: number,
	keyboardInset: number,
	extra = 8,
): number {
	return (
		CHAT_INPUT_DOCK_HEIGHT +
		inputBarBottomPadding(safeBottom, keyboardInset, extra) +
		keyboardInset
	);
}
