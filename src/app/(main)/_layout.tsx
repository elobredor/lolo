import { Stack } from 'expo-router';
import { useSocket } from '@/realtime/useSocket';

export default function MainLayout() {
	// Connect Socket.IO once the user is authenticated
	useSocket();

	return (
		<Stack screenOptions={{ headerShown: false }}>
			<Stack.Screen name="home" />

			{/* Camera — full-screen modal, slides up from bottom */}
			<Stack.Screen
				name="camera"
				options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
			/>

			{/* Report — full-screen modal, continues from camera */}
			<Stack.Screen
				name="report"
				options={{ presentation: 'fullScreenModal', animation: 'slide_from_right' }}
			/>

			{/* Case detail + sub-rutas (rescue, evolution) */}
			<Stack.Screen name="case/[id]" />

			{/* AI Chat — pantalla completa con gesto de volver */}
			<Stack.Screen
				name="chat"
				options={{ presentation: 'card', animation: 'slide_from_right', gestureEnabled: true }}
			/>

			<Stack.Screen
				name="diagnostics"
				options={{ presentation: 'card', animation: 'slide_from_right' }}
			/>
		</Stack>
	);
}
