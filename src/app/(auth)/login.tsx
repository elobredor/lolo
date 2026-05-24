import { router } from 'expo-router';
import { useState } from 'react';
import {
	Alert,
	KeyboardAvoidingView,
	Platform,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoloLogo } from '@/brand/LoloLogo';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/auth/useAuth';
import { tokens } from '@/theme/tokens';

export default function LoginScreen() {
	const { login, loginWithMockData, loading, error, clearError } = useAuth();
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');

	const handleSubmit = async () => {
		try {
			await login({ email, password });
			router.replace('/(main)/home');
		} catch (err: any) {
			Alert.alert('Error', err?.message ?? 'No se pudo iniciar sesión');
		}
	};

	const handleExplore = async () => {
		try {
			await loginWithMockData();
			router.replace('/(main)/home');
		} catch (err: any) {
			Alert.alert('Error', err?.message ?? 'No se pudo entrar en modo exploración');
		}
	};

	return (
		<SafeAreaView style={styles.safe}>
			<KeyboardAvoidingView
				style={styles.flex}
				behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
			>
				<ScrollView
					contentContainerStyle={styles.container}
					keyboardShouldPersistTaps="handled"
					bounces={false}
					showsVerticalScrollIndicator={false}
				>
					<View style={styles.header}>
						<LoloLogo size={48} />
					</View>

					<Text style={styles.title}>Iniciar sesión</Text>

					<TextInput
						style={styles.input}
						placeholder="Email"
						autoCapitalize="none"
						autoCorrect={false}
						keyboardType="email-address"
						value={email}
						onChangeText={(t) => {
							setEmail(t);
							if (error) clearError();
						}}
						editable={!loading}
					/>

					<TextInput
						style={styles.input}
						placeholder="Contraseña"
						secureTextEntry
						value={password}
						onChangeText={(t) => {
							setPassword(t);
							if (error) clearError();
						}}
						editable={!loading}
					/>

					{error ? <Text style={styles.error}>{error}</Text> : null}

					<Button
						label={loading ? 'Ingresando…' : 'Entrar'}
						onPress={handleSubmit}
						loading={loading}
						disabled={loading}
					/>

					<Button
						label="Explorar sin cuenta"
						onPress={handleExplore}
						variant="ghost"
						disabled={loading}
					/>

					<Text style={styles.hint}>
						Modo exploración: entra con datos mock (Explorador Lolo) sin email ni contraseña.
					</Text>
				</ScrollView>
			</KeyboardAvoidingView>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safe: { flex: 1, backgroundColor: tokens.color.bg },
	flex: { flex: 1 },
	container: {
		flexGrow: 1,
		padding: 24,
		justifyContent: 'center',
		gap: 12,
	},
	header: {
		alignItems: 'center',
		marginBottom: 8,
	},
	title: {
		fontSize: 24,
		fontWeight: '700',
		marginBottom: 16,
	},
	input: {
		borderWidth: 1,
		borderColor: '#ccc',
		borderRadius: 8,
		paddingHorizontal: 12,
		paddingVertical: 10,
		fontSize: 16,
	},
	error: {
		color: '#ef4444',
		fontSize: 14,
	},
	hint: {
		color: '#666',
		fontSize: 12,
		textAlign: 'center',
		marginTop: 8,
	},
});
