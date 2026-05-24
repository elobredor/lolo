import { Stack } from 'expo-router';
import { tokens } from '@/theme/tokens';

/**
 * Layout para las sub-pantallas del caso (rescue, evolution).
 * Expo Router 6 requiere este archivo para cualquier directorio
 * con rutas anidadas bajo un segmento dinámico [id]/.
 */
export default function CaseSubLayout() {
	return (
		<Stack
			screenOptions={{
				animation:    'slide_from_right',
				contentStyle: { backgroundColor: tokens.color.bg },
			}}
		>
			{/* index = detalle del caso — usa header propio, no el nativo */}
			<Stack.Screen name="index" options={{ headerShown: false }} />
			<Stack.Screen name="rescue" options={{ headerShown: false }} />
			<Stack.Screen name="evolution" options={{ headerShown: false }} />
		</Stack>
	);
}
