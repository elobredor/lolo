import { useEffect, useRef, useState } from 'react';
import {
	FlatList,
	Linking,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	View,
	Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { ChatInputDock } from '@/components/ui/ChatInputDock';
import { chatInvertedListPadding, useKeyboardInset } from '@/hooks/useKeyboardInset';
import { useAiChat, type ChatMessage, type CaseContext, type VetCard } from '@/realtime/useAiChat';
import { selectCaseById } from '@/store/slices/casesSlice';
import { useAppSelector } from '@/store/hooks';
import { parseCaseId } from '@/utils/caseId';
import { Icon } from '@/components/ui/Icon';
import { Avatar } from '@/components/ui/Avatar';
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
			<Avatar name="L" size={28} />
			<View style={[styles.bubble, styles.bubbleAssistant]}>
				<Text style={[styles.bubbleText, styles.textAssistant]}>
					{text}
				</Text>
				<BlinkingCursor />
			</View>
		</View>
	);
}

// ── Tarjetas de veterinaria ───────────────────────────────────────────────────
function VetCardList({ items }: { items: VetCard[] }) {
	return (
		<View style={styles.vetList}>
			{items.map((vet, idx) => (
				<View key={idx} style={styles.vetCard}>
					{/* Cabecera: nombre + estado */}
					<View style={styles.vetCardHeader}>
						<Text style={styles.vetName} numberOfLines={1}>{vet.name}</Text>
						<View style={[styles.vetStatusPill, vet.open ? styles.vetOpen : styles.vetClosed]}>
							<Text style={styles.vetStatusText}>{vet.open ? 'Abierto' : 'Cerrado'}</Text>
						</View>
					</View>

					{/* Distancia + etiqueta */}
					<View style={styles.vetCardMeta}>
						<View style={styles.vetMetaRow}>
							<Icon name="mapPin" size={12} color={tokens.color.textSoft} />
							<Text style={styles.vetDistance}>{vet.distance}</Text>
						</View>
						<View style={styles.vetTagPill}>
							<Text style={styles.vetTagText}>{vet.tag}</Text>
						</View>
					</View>

					{/* Botón llamar — solo si hay teléfono */}
					{vet.phone != null ? (
						<Pressable
							style={styles.vetCallBtn}
							onPress={() => Linking.openURL(`tel:${vet.phone}`)}
						>
							<Icon name="phone" size={14} color={tokens.color.textOnDark} />
							<Text style={styles.vetCallText}>{'Llamar'}</Text>
						</Pressable>
					) : null}
				</View>
			))}
		</View>
	);
}

// ── Burbuja de mensaje finalizado ─────────────────────────────────────────────
function MessageBubble({
	item,
	userName,
	userAvatar,
}: {
	item: ChatMessage;
	userName?: string;
	userAvatar?: string;
}) {
	const isUser = item.role === 'user';
	return (
		<View style={[styles.bubbleWrap, isUser ? styles.wrapUser : styles.wrapAssistant]}>
			{/* Avatar izquierdo — solo para el asistente */}
			{!isUser ? (
				<Avatar name="L" size={28} />
			) : null}

			<View style={styles.bubbleColumn}>
				<View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
					<Text style={[styles.bubbleText, isUser ? styles.textUser : styles.textAssistant]}>
						{item.content}
					</Text>
				</View>

				{/* Cards estructuradas debajo del texto */}
				{item.cards?.type === 'vets' ? (
					<VetCardList items={item.cards.items} />
				) : null}
			</View>

			{/* Avatar derecho — solo para el usuario */}
			{isUser ? (
				<Avatar uri={userAvatar} name={userName ?? 'Yo'} size={28} />
			) : null}
		</View>
	);
}

// ── Indicador de tres puntos animados ─────────────────────────────────────────
function TypingDots() {
	// El wrapper usa streamingWrap para quedar alineado con las burbujas del asistente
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
			<Avatar name="L" size={28} />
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
	const keyboardInset = useKeyboardInset();
	const listBottomPad = chatInvertedListPadding(insets.bottom, keyboardInset);
	const { caseId, lat, lng, address } = useLocalSearchParams<{
		caseId?:  string;
		lat?:     string;
		lng?:     string;
		address?: string;
	}>();
	const caseLabel     = typeof caseId === 'string' && caseId.trim() ? caseId.trim() : null;
	const numericCaseId = parseCaseId(caseLabel);

	// Pull case data from Redux store (already loaded by map or detail screen)
	const storeCase = useAppSelector(selectCaseById(caseLabel ?? undefined));

	const caseContext: CaseContext | undefined = storeCase
		? {
				name:        storeCase.name,
				description: storeCase.description,
				status:      storeCase.status,
				urgency:     storeCase.urgency,
				species:     storeCase.species,
		  }
		: undefined;

	const userData = useAppSelector((s) => s.auth.userData);

	const { messages, isTyping, streamingText, error, sendMessage } = useAiChat({
		caseId:      numericCaseId,
		latitude:    lat  ? Number(lat)  : undefined,
		longitude:   lng  ? Number(lng)  : undefined,
		address:     address,
		caseContext,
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
		<View style={styles.container}>
			{/* Header */}
			<View style={[styles.header, { paddingTop: insets.top + 8 }]}>
				<Pressable
					style={styles.backBtn}
					hitSlop={12}
					accessibilityRole="button"
					accessibilityLabel="Cerrar chat"
					onPress={() => router.back()}
				>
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
				renderItem={({ item }) => (
					<MessageBubble
						item={item}
						userName={userData?.name}
					/>
				)}
				inverted
				style={styles.listFlex}
				contentContainerStyle={[styles.list, { paddingTop: listBottomPad }]}
				keyboardShouldPersistTaps="handled"
				keyboardDismissMode="interactive"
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

			<ChatInputDock keyboardInset={keyboardInset} safeBottom={insets.bottom}>
				{error != null ? (
					<View style={styles.errorRow}>
						<Text style={styles.errorText}>{error}</Text>
					</View>
				) : null}
				<View style={styles.inputRow}>
					<TextInput
						style={styles.input}
						value={input}
						onChangeText={setInput}
						placeholder="Escribe tu mensaje..."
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
			</ChatInputDock>
		</View>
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

	listFlex: {
		flex: 1,
	},
	// Lista (invertida: paddingTop = espacio bajo los mensajes, encima del input)
	list: {
		paddingHorizontal: tokens.spacing.md,
		paddingBottom:     tokens.spacing.md,
	},

	// Bubbles
	bubbleWrap: {
		flexDirection: 'row',
		alignItems:    'flex-end',
		gap:           tokens.spacing.xs,
		marginBottom:  tokens.spacing.sm,
	},
	wrapUser: {
		justifyContent: 'flex-end',
	},
	wrapAssistant: {
		justifyContent: 'flex-start',
	},
	/** Columna que agrupa burbuja de texto + cards */
	bubbleColumn: {
		maxWidth: '78%',
		gap:      tokens.spacing.xs,
	},
	streamingWrap: {
		flexDirection: 'row',
		alignItems:    'flex-end',
		gap:           tokens.spacing.xs,
		marginBottom:  tokens.spacing.sm,
	},
	bubble: {
		borderRadius:  tokens.radius.md,
		padding:       tokens.spacing.md,
		flexDirection: 'row',
		flexWrap:      'wrap',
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

	// ── Vet cards ─────────────────────────────────────────────────────────────
	vetList: {
		gap: tokens.spacing.sm,
	},
	vetCard: {
		backgroundColor: tokens.color.surface,
		borderRadius:    tokens.radius.md,
		borderWidth:     1,
		borderColor:     tokens.color.border,
		padding:         tokens.spacing.md,
		gap:             tokens.spacing.sm,
		...tokens.shadow.sm,
	},
	vetCardHeader: {
		flexDirection:  'row',
		alignItems:     'center',
		justifyContent: 'space-between',
		gap:            tokens.spacing.sm,
	},
	vetName: {
		flex:       1,
		fontFamily: tokens.font.body,
		fontSize:   14,
		color:      tokens.color.text,
	},
	vetStatusPill: {
		paddingHorizontal: tokens.spacing.sm,
		paddingVertical:   2,
		borderRadius:      tokens.radius.pill,
	},
	vetOpen: {
		backgroundColor: tokens.color.pastelMint,
	},
	vetClosed: {
		backgroundColor: tokens.color.pastelPink,
	},
	vetStatusText: {
		fontFamily: tokens.font.soft,
		fontSize:   11,
		color:      tokens.color.text,
	},
	vetCardMeta: {
		flexDirection:  'row',
		alignItems:     'center',
		justifyContent: 'space-between',
	},
	vetMetaRow: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           4,
	},
	vetDistance: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      tokens.color.textSoft,
	},
	vetTagPill: {
		backgroundColor:   tokens.color.primarySoft,
		paddingHorizontal: tokens.spacing.sm,
		paddingVertical:   2,
		borderRadius:      tokens.radius.pill,
	},
	vetTagText: {
		fontFamily: tokens.font.soft,
		fontSize:   11,
		color:      tokens.color.primaryDeep,
	},
	vetCallBtn: {
		flexDirection:     'row',
		alignItems:        'center',
		justifyContent:    'center',
		gap:               tokens.spacing.xs,
		backgroundColor:   tokens.color.primary,
		borderRadius:      tokens.radius.sm,
		paddingVertical:   tokens.spacing.sm,
		paddingHorizontal: tokens.spacing.md,
	},
	vetCallText: {
		fontFamily: tokens.font.body,
		fontSize:   13,
		color:      tokens.color.textOnDark,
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
