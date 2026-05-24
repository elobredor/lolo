import { Stack } from 'expo-router';
import { useSocket } from '@/realtime/useSocket';

export default function MainLayout() {
	// Connect Socket.IO once the user is authenticated
	useSocket();

	return (
		<Stack screenOptions={{ headerShown: false }}>
			<Stack.Screen name="home" />
			<Stack.Screen
				name="camera"
				options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
			/>
			<Stack.Screen name="case/[id]" />
			<Stack.Screen
				name="chat"
				options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
			/>
		</Stack>
	);
}
