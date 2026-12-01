import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isFlowLoggingEnabled } from '@/diagnostics/flowLogger';
import { MapScreen } from '@/features/map/MapScreen';

export default function HomeScreen() {
	return (
		<View style={styles.root}>
			<MapScreen />
      <Pressable style={[styles.diagnosticsButton, { left: 16, right: undefined, top: 145 }]} onPress={() => router.push('/(main)/feed')}>
        <Text style={styles.diagnosticsLabel}>Comunidad</Text>
      </Pressable>
			{isFlowLoggingEnabled() && (
				<Pressable
					style={styles.diagnosticsButton}
					onPress={() => router.push('/(main)/diagnostics')}
				>
					<Text style={styles.diagnosticsLabel}>Traza</Text>
				</Pressable>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	root: {
		flex: 1,
	},
	diagnosticsButton: {
		position:        'absolute',
		right:           16,
		top:             54,
		backgroundColor: 'rgba(17, 24, 39, 0.88)',
		borderRadius:    18,
		paddingHorizontal: 13,
		paddingVertical:   8,
		zIndex:          100,
	},
	diagnosticsLabel: {
		color:      '#fff',
		fontSize:   12,
		fontWeight: '800',
	},
});
