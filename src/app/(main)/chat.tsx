import { useEffect, useRef, useState } from 'react';
import {
	FlatList,
	KeyboardAvoidingView,
	Platform,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	View,
	Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useAiChat, type ChatMessage } from '@/realtime/useAiChat';
import { Icon } from '@/components/ui/Icon';
import { tokens } from '@/theme/tokens';

// ── Cursor parpadeante para la burbuja de streaming ──────────────────────────
function BlinkingCursor() {
	const opacity = useRef(new Animated.Value(1)).current;

	useEffect(() => {
		const anim = Animated.loop(
			Animated.sequence([
				Animated.timing(opacity, { toValue: 0, duration: 500, useNativeDriver: true }),
				Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
			]),
		);
		anim.start();
		return () => anim.stop();
	}, [opacity]);

	return (
		<Animated.Text style={[styles.cursor, { opacity }]}>
			{'|'}
		</Animated.Text>
	);
}

// ── Burbuja de streaming — vive fuera del FlatList ───────────────────────────
function StreamingBubble({ text }: { text: string }) {
	return (
		<View style={styles.streamingWrap}>
			<View style={[styles.bubble, styles.bubbleAssistant]}>
				<Text style={[styles.bubbleText, styles.textAssistant]}>
					{text}
				</Text>
				<BlinkingCursor />
			</View>
		</View>
	);
}

// ── Burbuja de mensaje finalizado ─────────────────────────────────────────────
function MessageBubble({ item }: { item: ChatMessage }) {
	const isUser = item.role === 'user';
	return (
		<View style={[styles.bubbleWrap, isUser ? styles.wrapUser : styles.wrapAssistant]}>
			<View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
				<Text style={[styles.bubbleText, isUser ? styles.textUser : styles.textAssistant]}>
					{item.content}
				</Text>
			</View>
		</View>
	);
}

// ── Indicador de tres puntos animados ─────────────────────────────────────────
function TypingDots() {
	const dot1 = useRef(new Animated.Value(0.3)).current;
	const dot2 = useRef(new Animated.Value(0.3)).current;
	const dot3 = useRef(new Animated.Value(0.3)).current;

	useEffect(() => {
		const make = (val: Animated.Value, delay: number) =>
			Animated.loop(
				Animated.sequence([
					Animated.delay(delay),
					Animated.timing(val, { toValue: 1,   duration: 300, useNativeDriver: true }),
					Animated.timing(val, { toValue: 0.3, duration: 300, useNativeDriver: true }),
					Animated.delay(600),
				]),
			);
		const a1 = make(dot1, 0);
		const a2 = make(dot2, 200);
		const a3 = make(dot3, 400);
		a1.start(); a2.start(); a3.start();
		return () => { a1.stop(); a2.stop(); a3.stop(); };
	}, [dot1, dot2, dot3]);

	return (
		<View style={styles.streamingWrap}>
			<View style={[styles.bubble, styles.bubbleAssistant, styles.dotsContainer]}>
				{[dot1, dot2, dot3].map((d, i) => (
					<Animated.View key={i} style={[styles.dot, { opacity: d }]} />
				))}
			</View>
		</View>
	);
}

// ── Pantalla principal ────────────────────────────────────────────────────────
export default function ChatScreen() {
	const insets = useSafeAreaInsets();
	const { caseId, lat, lng, address } = useLocalSearchParams<{
		caseId?:  string;
		lat?:     string;
		lng?:     string;
		address?: string;
	}>();
	const caseLabel     = typeof caseId === 'string' && caseId.trim() ? caseId.trim() : null;
	const numericCaseId = caseLabel ? Number(caseLabel) : undefined;

	const { messages, isTyping, streamingText, error, sendMessage } = useAiChat({
		caseId:    numericCaseId,
		latitude:  lat  ? Number(lat)  : undefined,
		longitude: lng  ? Number(lng)  : undefined,
		address:   address,
	});

	const [input, setInput] = useState('');
	const canSend = input.trim().length > 0 && !isTyping;

	const handleSend = () => {
		const text = input.trim();
		if (!text || isTyping) return;
		setInput('');
		sendMessage(text);
	};

	return (
		<KeyboardAvoidingView
			style={styles.container}
			behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
		>
			{/* Header */}
			<View style={[styles.header, { paddingTop: insets.top + 8 }]}>
				<Pressable style={styles.backBtn} onPress={() => router.back()}>
					<Icon name="arrowLeft" size={22} color={tokens.color.primary} />
				</Pressable>
				<View style={styles.headerCenter}>
					<Text style={styles.headerTitle}>{'Lolo IA'}</Text>
					{caseLabel != null ? (
						<Text style={styles.headerSub}>{'Caso #' + caseLabel}</Text>
					) : null}
				</View>
				<View style={styles.headerRight} />
			</View>

			{/* Lista invertida — los mensajes nuevos aparecen abajo */}
			<FlatList
				data={messages}
				keyExtractor={(m) => m.id}
				renderItem={({ item }) => <MessageBubble item={item} />}
				inverted
				contentContainerStyle={styles.list}
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}
				// Streaming bubble y typing dots viven en ListHeaderComponent
				// (que en lista invertida aparece al fondo visual)
				ListHeaderComponent={
					streamingText
						? <StreamingBubble text={streamingText} />
						: isTyping
							? <TypingDots />
							: null
				}
			/>

			{/* Error */}
			{error != null ? (
				<View style={styles.errorRow}>
					<Text style={styles.errorText}>{error}</Text>
				</View>
			) : null}

			{/* Input bar */}
			<View style={[styles.inputRow, { paddingBottom: insets.bottom + 8 }]}>
				<TextInput
					style={styles.input}
					value={input}
					onChangeText={setInput}
					placeholder="Escribi tu mensaje..."
					placeholderTextColor={tokens.color.textSoft}
					multiline
					returnKeyType="send"
					blurOnSubmit={false}
					onSubmitEditing={handleSend}
				/>
				<Pressable
					style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
					onPress={handleSend}
					disabled={!canSend}
				>
					<Text style={styles.sendText}>{'Enviar'}</Text>
				</Pressable>
			</View>
		</KeyboardAvoidingView>
	);
}

const styles = StyleSheet.create({
	container: {
		flex:            1,
		backgroundColor: tokens.color.bg,
	},

	// Header
	header: {
		flexDirection:     'row',
		alignItems:        'center',
		paddingBottom:     12,
		paddingHorizontal: tokens.spacing.md,
		borderBottomWidth: 1,
		borderBottomColor: tokens.color.border,
		backgroundColor:   tokens.color.surface,
	},
	backBtn: {
		width:          36,
		height:         36,
		alignItems:     'center',
		justifyContent: 'center',
	},

	headerCenter: {
		flex:      1,
		alignItems: 'center',
	},
	headerTitle: {
		fontFamily: tokens.font.head,
		fontSize:   17,
		color:      tokens.color.text,
	},
	headerSub: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      tokens.color.textSoft,
		marginTop:  1,
	},
	headerRight: {
		width: 36,
	},

	// Lista
	list: {
		paddingHorizontal: tokens.spacing.md,
		paddingVertical:   tokens.spacing.md,
	},

	// Bubbles
	bubbleWrap: {
		marginBottom: tokens.spacing.sm,
	},
	wrapUser: {
		alignItems: 'flex-end',
	},
	wrapAssistant: {
		alignItems: 'flex-start',
	},
	streamingWrap: {
		alignItems:   'flex-start',
		marginBottom: tokens.spacing.sm,
	},
	bubble: {
		maxWidth:     '80%',
		borderRadius: tokens.radius.md,
		padding:      tokens.spacing.md,
		flexDirection: 'row',
		flexWrap:     'wrap',
	},
	bubbleUser: {
		backgroundColor: tokens.color.primary,
		borderBottomRightRadius: 4,
	},
	bubbleAssistant: {
		backgroundColor: tokens.color.surface,
		borderWidth:     1,
		borderColor:     tokens.color.border,
		borderBottomLeftRadius: 4,
		...tokens.shadow.sm,
	},
	bubbleText: {
		fontFamily: tokens.font.soft,
		fontSize:   15,
		lineHeight: 22,
		flexShrink: 1,
	},
	textUser: {
		color: tokens.color.textOnDark,
	},
	textAssistant: {
		color: tokens.color.text,
	},
	cursor: {
		fontFamily: tokens.font.soft,
		fontSize:   15,
		lineHeight: 22,
		color:      tokens.color.primary,
		marginLeft: 1,
	},

	// Typing dots
	dotsContainer: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           6,
		paddingVertical: tokens.spacing.sm,
	},
	dot: {
		width:           8,
		height:          8,
		borderRadius:    4,
		backgroundColor: tokens.color.primary,
	},

	// Error
	errorRow: {
		paddingHorizontal: tokens.spacing.lg,
		paddingVertical:   tokens.spacing.sm,
		backgroundColor:   tokens.color.pastelPink,
	},
	errorText: {
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.danger,
	},

	// Input
	inputRow: {
		flexDirection:     'row',
		alignItems:        'flex-end',
		gap:               tokens.spacing.sm,
		paddingTop:        tokens.spacing.sm,
		paddingHorizontal: tokens.spacing.md,
		borderTopWidth:    1,
		borderTopColor:    tokens.color.border,
		backgroundColor:   tokens.color.surface,
	},
	input: {
		flex:              1,
		minHeight:         44,
		maxHeight:         120,
		backgroundColor:   tokens.color.bg,
		borderRadius:      tokens.radius.md,
		paddingHorizontal: tokens.spacing.md,
		paddingVertical:   tokens.spacing.sm,
		fontFamily:        tokens.font.soft,
		fontSize:          15,
		color:             tokens.color.text,
		borderWidth:       1,
		borderColor:       tokens.color.border,
	},
	sendBtn: {
		height:            44,
		paddingHorizontal: tokens.spacing.md,
		backgroundColor:   tokens.color.primary,
		borderRadius:      tokens.radius.pill,
		alignItems:        'center',
		justifyContent:    'center',
	},
	sendBtnDisabled: {
		backgroundColor: tokens.color.borderSoft,
	},
	sendText: {
		fontFamily: tokens.font.head,
		fontSize:   14,
		color:      tokens.color.textOnDark,
	},
});
