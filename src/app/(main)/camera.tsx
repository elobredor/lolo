import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { tokens } from '@/theme/tokens';

export default function CameraScreen() {
	return (
		<SafeAreaView style={styles.safe}>
			<View style={styles.container}>
				<Text style={styles.title}>Cámara</Text>
				<Text style={styles.sub}>
					Pantalla de cámara + GPS — próximo paso del flujo M2.
				</Text>
				<Button label="Volver al mapa" onPress={() => router.back()} variant="ghost" />
			</View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safe: { flex: 1, backgroundColor: '#000' },
	container: {
		flex: 1,
		padding: 24,
		justifyContent: 'center',
		gap: 16,
	},
	title: {
		fontFamily: tokens.font.head,
		fontSize: 24,
		color: tokens.color.textOnDark,
		textAlign: 'center',
	},
	sub: {
		fontFamily: tokens.font.soft,
		fontSize: 14,
		color: 'rgba(255,244,224,0.75)',
		textAlign: 'center',
	},
});
