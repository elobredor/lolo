/**
 * RescueScreen — Pantalla de rescate activo
 *
 * Se abre cuando el usuario confirma "Voy por él" y decide iniciar el rescate.
 * Tabs: Chat (Lolo IA) · Plan (5 pasos guiados)
 *
 * On mount:
 *   - markComing (idempotente) + markArrived (idempotente)
 *   - ai:rescueStart via useAiChat
 *   - Inicializa el plan en Redux si no existe
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
	ActivityIndicator,
	Animated,
	FlatList,
	Linking,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChatInputDock } from '@/components/ui/ChatInputDock';
import { chatInvertedListPadding, useKeyboardInset } from '@/hooks/useKeyboardInset';

import { Avatar } from '@/components/ui/Avatar';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Pill } from '@/components/ui/Pill';
import { LoloMark } from '@/brand/LoloMark';
import { useAiChat, type ChatMessage, type CaseContext, type VetCard, type FosterCard } from '@/realtime/useAiChat';
import { casesApi } from '@/services/api/cases';
import { planApi } from '@/services/api/plan';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectCaseById, upsertCase } from '@/store/slices/casesSlice';
import {
	initPlan,
	setPlan,
	advanceStep,
	skipStep,
	selectRescuePlan,
	type RescueStep,
	type StepStatus,
} from '@/store/slices/rescuePlanSlice';
import { tokens } from '@/theme/tokens';

// ── Tipos ─────────────────────────────────────────────────────────────────────

type Tab = 'chat' | 'plan';

// ── Helpers de UI ─────────────────────────────────────────────────────────────

const STEP_STATUS_STYLE: Record<StepStatus, { bg: string; border: string; iconColor: string; numberColor: string }> = {
	done:    { bg: tokens.color.success,    border: tokens.color.success,    iconColor: '#fff',                  numberColor: '#fff' },
	active:  { bg: tokens.color.accent,     border: tokens.color.accent,     iconColor: tokens.color.text,       numberColor: tokens.color.text },
	next:    { bg: tokens.color.surface,    border: tokens.color.primary,    iconColor: tokens.color.primary,    numberColor: tokens.color.primary },
	pending: { bg: tokens.color.surface,    border: tokens.color.border,     iconColor: tokens.color.textSoft,   numberColor: tokens.color.textSoft },
	skipped: { bg: tokens.color.surfaceAlt, border: tokens.color.borderSoft, iconColor: tokens.color.textSoft,   numberColor: tokens.color.textSoft },
};

const STEP_ICON_MAP: Record<RescueStep['icon'], IconName> = {
	hand:    'hand',
	eye:     'eye',
	shield:  'shield',
	vet:     'med',
	run:     'run',
};

/** Pasos de evolución no se marcan como todo — solo desbloquean el CTA. */
function isEvolutionStep(step: RescueStep): boolean {
	return step.id === 'evolution'
		|| step.id === 'share_evolution'
		|| /evoluci/i.test(step.title);
}

function isStepComplete(step: RescueStep): boolean {
	return step.status === 'done' || step.status === 'skipped';
}

// ── Chat sub-components ───────────────────────────────────────────────────────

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
	return <Animated.Text style={[chatStyles.cursor, { opacity }]}>{'|'}</Animated.Text>;
}

function StreamingBubble({ text }: { text: string }) {
	return (
		<View style={chatStyles.streamWrap}>
			<View style={chatStyles.avatarSlot}>
				<LoloMark size={30} ring={false} />
			</View>
			<View style={[chatStyles.bubble, chatStyles.bubbleAssistant]}>
				<Text style={[chatStyles.bubbleText, chatStyles.textAssistant]}>{text}</Text>
				<BlinkingCursor />
			</View>
		</View>
	);
}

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
		const a1 = make(dot1, 0); const a2 = make(dot2, 200); const a3 = make(dot3, 400);
		a1.start(); a2.start(); a3.start();
		return () => { a1.stop(); a2.stop(); a3.stop(); };
	}, [dot1, dot2, dot3]);
	return (
		<View style={chatStyles.streamWrap}>
			<View style={chatStyles.avatarSlot}>
				<LoloMark size={30} ring={false} />
			</View>
			<View style={[chatStyles.bubble, chatStyles.bubbleAssistant, chatStyles.dotsRow]}>
				{[dot1, dot2, dot3].map((d, i) => (
					<Animated.View key={i} style={[chatStyles.dot, { opacity: d }]} />
				))}
			</View>
		</View>
	);
}

// ── Vet card ─────────────────────────────────────────────────────────────────

function VetCardItem({ vet }: { vet: VetCard }) {
	return (
		<Pressable
			style={chatStyles.structuredCard}
			onPress={() => vet.phone
				? Linking.openURL(`tel:${vet.phone}`)
				: undefined
			}
		>
			<View style={chatStyles.structuredCardIcon}>
				<Icon name="med" size={17} color={tokens.color.primaryDeep} />
			</View>
			<View style={{ flex: 1, minWidth: 0 }}>
				<Text style={chatStyles.structuredCardName} numberOfLines={1}>{vet.name}</Text>
				<Text style={chatStyles.structuredCardSub}>
					{vet.distance}{vet.address ? ` · ${vet.address}` : vet.tag ? ` · ${vet.tag}` : ''}
				</Text>
				{vet.phone && (
					<Text style={chatStyles.structuredCardPhone}>{vet.phone}</Text>
				)}
			</View>
			<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
				<View style={[chatStyles.openDot, {
					backgroundColor: vet.open ? tokens.color.success : tokens.color.textSoft,
				}]} />
				<Text style={[chatStyles.openLabel, {
					color: vet.open ? tokens.color.success : tokens.color.textSoft,
				}]}>
					{vet.open ? 'Abierto' : 'Cerrado'}
				</Text>
			</View>
		</Pressable>
	);
}

// ── Foster home card ───────────────────────────────────────────────────────────

function FosterCardItem({ foster }: { foster: FosterCard }) {
	return (
		<View style={chatStyles.structuredCard}>
			<View style={[chatStyles.structuredCardIcon, { backgroundColor: tokens.color.pastelMint }]}>
				<Icon name="home" size={17} color={tokens.color.success} />
			</View>
			<View style={{ flex: 1, minWidth: 0 }}>
				<Text style={chatStyles.structuredCardName} numberOfLines={1}>{foster.name}</Text>
				<Text style={chatStyles.structuredCardSub}>{foster.distance} · {foster.tag}</Text>
			</View>
			{foster.contact && (
				<Pressable
					onPress={() => Linking.openURL(`tel:${foster.contact!}`)}
					hitSlop={8}
				>
					<Icon name="chat" size={18} color={tokens.color.primary} />
				</Pressable>
			)}
		</View>
	);
}

// ── Message bubble ─────────────────────────────────────────────────────────────

function MessageBubble({ item, userName }: { item: ChatMessage; userName?: string }) {
	const isUser = item.role === 'user';
	return (
		<View style={[chatStyles.bubbleWrap, isUser ? chatStyles.wrapUser : chatStyles.wrapAssistant]}>

			{/* Avatar izquierdo — solo mensajes del bot */}
			{!isUser && (
				<View style={chatStyles.avatarSlot}>
					<LoloMark size={30} ring={false} />
				</View>
			)}

			<View style={chatStyles.bubbleColumn}>
				{/* Burbuja de texto */}
				<View style={[chatStyles.bubble, isUser ? chatStyles.bubbleUser : chatStyles.bubbleAssistant]}>
					<Text style={[chatStyles.bubbleText, isUser ? chatStyles.textUser : chatStyles.textAssistant]}>
						{item.content}
					</Text>
				</View>

				{/* Cards estructuradas debajo del texto */}
				{item.cards?.type === 'vets' && (
					<View style={chatStyles.cardsWrap}>
						{item.cards.items.map((vet, i) => (
							<VetCardItem key={i} vet={vet} />
						))}
					</View>
				)}
				{item.cards?.type === 'foster' && (
					<View style={chatStyles.cardsWrap}>
						{item.cards.items.map((foster, i) => (
							<FosterCardItem key={i} foster={foster} />
						))}
					</View>
				)}
			</View>

			{/* Avatar derecho — solo mensajes del usuario */}
			{isUser && (
				<View style={chatStyles.avatarSlot}>
					<Avatar size={30} name={userName ?? 'Yo'} />
				</View>
			)}
		</View>
	);
}

// ── Pantalla principal ────────────────────────────────────────────────────────

export default function RescueScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const insets        = useSafeAreaInsets();
	const keyboardInset = useKeyboardInset();
	const listBottomPad = chatInvertedListPadding(insets.bottom, keyboardInset);
	const dispatch      = useAppDispatch();

	// Nombre del usuario para el avatar del chat
	const userData = useAppSelector((s) => s.auth.userData);
	const userName = userData?.name ?? 'Yo';
	const userId   = userData?.id;

	const [tab, setTab]             = useState<Tab>('chat');
	const [input, setInput]         = useState('');
	const [arriving, setArriving]   = useState(false);

	// Case data desde Redux (ya cargado por el detalle)
	const storeCase = useAppSelector(selectCaseById(id));
	const plan      = useAppSelector(selectRescuePlan(userId, id));

	// Contexto para la IA
	const caseContext: CaseContext | undefined = storeCase
		? {
				name:        storeCase.name,
				description: storeCase.description,
				status:      storeCase.status,
				urgency:     storeCase.urgency,
				species:     storeCase.species,
		  }
		: undefined;

	const { messages, isTyping, streamingText, error, sendMessage } = useAiChat({
		caseId:      id,
		latitude:    storeCase?.latitude,
		longitude:   storeCase?.longitude,
		address:     storeCase?.location,
		caseContext,
	});

	const canSend = input.trim().length > 0 && !isTyping;

	// ── On mount ──────────────────────────────────────────────────────────────
	useEffect(() => {
		if (!id || userId == null) return;

		planApi.getPlan(id).then((backendPlan) => {
			if (backendPlan) {
				dispatch(setPlan({ ...backendPlan, userId: String(userId) }));
			} else {
				dispatch(initPlan({ userId, caseId: id }));
			}
		}).catch(() => {
			dispatch(initPlan({ userId, caseId: id }));
		});

		// Marcar coming + arrived (idempotentes)
		(async () => {
			setArriving(true);
			try {
				await casesApi.markComing(id);
				await casesApi.markArrived(id);
				// Refresh case en store
				const updated = await casesApi.getById(id);
				dispatch(upsertCase(updated));
			} catch {
				// best-effort — no bloquear la pantalla
			} finally {
				setArriving(false);
			}
		})();
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [id, userId]);

	// ── Chat handlers ──────────────────────────────────────────────────────────
	const handleSend = () => {
		const text = input.trim();
		if (!text || isTyping) return;
		setInput('');
		sendMessage(text);
	};

	// ── Plan handlers ──────────────────────────────────────────────────────────
	const handleAdvance = () => {
		if (!id || !plan || userId == null) return;
		const currentStep = plan.steps[plan.currentStep];
		if (currentStep && isEvolutionStep(currentStep)) return;
		dispatch(advanceStep({ userId, caseId: id }));
		if (currentStep) planApi.updateStep(id, currentStep.id, 'done');
	};
	const handleSkip = (stepId: string) => {
		if (!id || userId == null) return;
		dispatch(skipStep({ userId, caseId: id, stepId }));
	};

	// ── Progress cálculo (sin paso de evolución como todo) ─────────────────────
	const rescueSteps    = plan?.steps.filter((s) => !isEvolutionStep(s)) ?? [];
	const doneCount      = rescueSteps.filter((s) => s.status === 'done').length;
	const totalSteps     = rescueSteps.length || 5;
	const completedCount = rescueSteps.filter(isStepComplete).length;
	const progress       = totalSteps > 0 ? completedCount / totalSteps : 0;
	const rescueComplete = rescueSteps.length > 0 && rescueSteps.every(isStepComplete);
	const lastRescueStepId = rescueSteps[rescueSteps.length - 1]?.id;

	// El caso solo cuenta como rescatado cuando el SERVIDOR lo confirma, no
	// cuando el plan local termina — evita fingir éxito ante un fallo de red.
	const caseConfirmedRescued = storeCase?.status === 'rescatado';

	// ── Confirmar el rescate en el servidor cuando el plan se completa ───────
	const [completingRescue, setCompletingRescue] = useState(false);
	const [rescueCompletionError, setRescueCompletionError] = useState<string | null>(null);
	const rescueCompletedRef = useRef(false);

	const confirmRescue = useCallback(async () => {
		if (!id) return;
		rescueCompletedRef.current = true;
		setCompletingRescue(true);
		setRescueCompletionError(null);
		try {
			await casesApi.markRescued(id);
			const updated = await casesApi.getById(id);
			dispatch(upsertCase(updated));
		} catch (e) {
			rescueCompletedRef.current = false; // permitir reintento
			setRescueCompletionError(
				e instanceof Error ? e.message : 'No se pudo completar el rescate',
			);
		} finally {
			setCompletingRescue(false);
		}
	}, [id, dispatch]);

	useEffect(() => {
		if (!rescueComplete || !id || rescueCompletedRef.current) return;
		confirmRescue();
	}, [rescueComplete, id, confirmRescue]);

	// ── Animación de entrada del hero "rescueComplete" ───────────────────────
	const celebrateOpacity = useRef(new Animated.Value(0)).current;
	const celebrateScale   = useRef(new Animated.Value(0.92)).current;
	useEffect(() => {
		if (!caseConfirmedRescued) {
			celebrateOpacity.setValue(0);
			celebrateScale.setValue(0.92);
			return;
		}
		Animated.parallel([
			Animated.timing(celebrateOpacity, {
				toValue: 1, duration: 320, useNativeDriver: true,
			}),
			Animated.spring(celebrateScale, {
				toValue: 1, friction: 6, tension: 90, useNativeDriver: true,
			}),
		]).start();
	}, [caseConfirmedRescued, celebrateOpacity, celebrateScale]);

	const goToEvolution = () => {
		if (!id) return;
		router.replace(`/(main)/case/${id}/evolution`);
	};

	// ── Render ────────────────────────────────────────────────────────────────

	return (
		<View style={[styles.root, { paddingTop: insets.top }]}>

			{/* ── Header ──────────────────────────────────────────────────── */}
			<View style={styles.header}>
				<Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={12}>
					<Icon name="arrowLeft" size={20} color={tokens.color.text} />
				</Pressable>

				<View style={styles.headerCenter}>
					<Text style={styles.headerTitle} numberOfLines={1}>
						{storeCase?.name ?? 'Rescate activo'}
					</Text>
					{storeCase && (
						<Pill
							label={storeCase.urgency.toUpperCase()}
							color={
								storeCase.urgency === 'critico'     ? tokens.color.danger :
								storeCase.urgency === 'urgente'     ? tokens.color.accent :
								tokens.color.success
							}
							textColor="#fff"
						/>
					)}
				</View>

				{/* Indicador de arriving */}
				{arriving && (
					<View style={styles.arrivingBadge}>
						<Text style={styles.arrivingText}>•••</Text>
					</View>
				)}
				{!arriving && (
					<View style={styles.liveBadge}>
						<Text style={styles.liveText}>EN RESCATE</Text>
					</View>
				)}
			</View>

			{/* ── Barra de progreso (solo en tab plan) ──────────────────── */}
			{tab === 'plan' && (
				<View style={styles.progressBar}>
					<View style={[styles.progressFill, { width: `${progress * 100}%` as any }]} />
				</View>
			)}

			{/* ── Tabs ────────────────────────────────────────────────────── */}
			<View style={styles.tabs}>
				<Pressable
					style={[styles.tab, tab === 'chat' && styles.tabActive]}
					onPress={() => setTab('chat')}
				>
					<Icon name="chat" size={16} color={tab === 'chat' ? tokens.color.primary : tokens.color.textSoft} />
					<Text style={[styles.tabLabel, tab === 'chat' && styles.tabLabelActive]}>Chat</Text>
				</Pressable>
				<Pressable
					style={[styles.tab, tab === 'plan' && styles.tabActive]}
					onPress={() => setTab('plan')}
				>
					<Icon name="checkCircle" size={16} color={tab === 'plan' ? tokens.color.primary : tokens.color.textSoft} />
					<Text style={[styles.tabLabel, tab === 'plan' && styles.tabLabelActive]}>
						Plan {doneCount > 0 ? `(${doneCount}/${totalSteps})` : ''}
					</Text>
				</Pressable>
			</View>

			{/* ── TAB: CHAT ───────────────────────────────────────────────── */}
			{tab === 'chat' && (
				<View style={{ flex: 1 }}>
					<FlatList
						data={messages}
						keyExtractor={(m) => m.id}
						renderItem={({ item }) => <MessageBubble item={item} userName={userName} />}
						inverted
						style={{ flex: 1 }}
						contentContainerStyle={[chatStyles.list, { paddingTop: listBottomPad }]}
						keyboardShouldPersistTaps="handled"
						keyboardDismissMode="interactive"
						showsVerticalScrollIndicator={false}
						ListHeaderComponent={
							streamingText
								? <StreamingBubble text={streamingText} />
								: isTyping
									? <TypingDots />
									: null
						}
						ListFooterComponent={<View style={{ height: 8 }} />}
					/>

					<ChatInputDock keyboardInset={keyboardInset} safeBottom={insets.bottom}>
						{caseConfirmedRescued && (
							<Pressable
								style={chatStyles.evolutionBanner}
								onPress={goToEvolution}
								accessibilityRole="button"
								accessibilityLabel="Ver evolución"
							>
								<View style={chatStyles.evolutionBannerIcon}>
									<Icon name="camera" size={15} color="#fff" />
								</View>
								<View style={{ flex: 1 }}>
									<Text style={chatStyles.evolutionBannerTitle}>
										¡Plan completo!
									</Text>
									<Text style={chatStyles.evolutionBannerSub}>
										Documenta cómo sigue {storeCase?.name ?? 'este caso'}
									</Text>
								</View>
								<Icon name="arrow" size={16} color={tokens.color.success} />
							</Pressable>
						)}
						{rescueComplete && !caseConfirmedRescued && rescueCompletionError != null && (
							<View style={chatStyles.evolutionBanner}>
								<Icon name="bolt" size={16} color={tokens.color.danger} />
								<Text style={chatStyles.errorText}>{rescueCompletionError}</Text>
								<Pressable onPress={confirmRescue} hitSlop={8}>
									<Text style={chatStyles.retryLabel}>Reintentar</Text>
								</Pressable>
							</View>
						)}
						{error != null && (
							<View style={chatStyles.errorRow}>
								<Icon name="bolt" size={14} color={tokens.color.danger} />
								<Text style={chatStyles.errorText}>{error}</Text>
							</View>
						)}
						<View style={chatStyles.inputRow}>
							<TextInput
								style={chatStyles.input}
								value={input}
								onChangeText={setInput}
								placeholder="Pregúntale a Lolo..."
								placeholderTextColor={tokens.color.textSoft}
								multiline
								returnKeyType="send"
								blurOnSubmit={false}
								onSubmitEditing={handleSend}
							/>
							<Pressable
								style={[chatStyles.sendBtn, !canSend && chatStyles.sendBtnDisabled]}
								onPress={handleSend}
								disabled={!canSend}
							>
								<Icon name="send" size={18} color={canSend ? '#fff' : tokens.color.textSoft} />
							</Pressable>
						</View>
					</ChatInputDock>
				</View>
			)}

			{/* ── TAB: PLAN ───────────────────────────────────────────────── */}
			{tab === 'plan' && (
				<ScrollView
					style={{ flex: 1 }}
					contentContainerStyle={planStyles.list}
					showsVerticalScrollIndicator={false}
				>
					{caseConfirmedRescued ? (
						<Animated.View
							style={{
								opacity:   celebrateOpacity,
								transform: [{ scale: celebrateScale }],
							}}
						>
							<LinearGradient
								colors={[tokens.color.success, '#1F8A5B']}
								start={{ x: 0, y: 0 }}
								end={{ x: 1, y: 1 }}
								style={planStyles.allDoneHero}
							>
								<View style={planStyles.allDoneBadge}>
									<Text style={planStyles.allDoneEmoji}>🐾</Text>
								</View>
								<Text style={planStyles.allDoneHeroTitle}>
									¡Rescate completado!
								</Text>
								<Text style={planStyles.allDoneHeroSub}>
									Lograste {totalSteps} de {totalSteps} pasos. Ahora cuéntale a la comunidad cómo sigue {storeCase?.name ?? 'este peludo'}.
								</Text>

								<Pressable
									style={planStyles.evolutionHeroBtn}
									onPress={goToEvolution}
									accessibilityRole="button"
									accessibilityLabel={`Ver evolución de ${storeCase?.name ?? 'este caso'}`}
								>
									<View style={planStyles.evolutionHeroBtnInner}>
										<Icon name="camera" size={18} color={tokens.color.success} />
										<Text style={planStyles.evolutionHeroBtnText}>
											Ver evolución de {storeCase?.name ?? 'este caso'}
										</Text>
										<Icon name="arrow" size={16} color={tokens.color.success} />
									</View>
								</Pressable>

								<Text style={planStyles.allDoneFootnote}>
									Próximo paso · documentar la recuperación
								</Text>
							</LinearGradient>
						</Animated.View>
					) : rescueComplete ? (
						<View style={planStyles.confirmingCard}>
							{completingRescue ? (
								<>
									<ActivityIndicator color={tokens.color.success} />
									<Text style={planStyles.confirmingText}>Confirmando el rescate…</Text>
								</>
							) : rescueCompletionError != null ? (
								<>
									<Icon name="bolt" size={18} color={tokens.color.danger} />
									<Text style={planStyles.confirmingErrorText}>{rescueCompletionError}</Text>
									<Pressable style={planStyles.retryBtn} onPress={confirmRescue}>
										<Text style={planStyles.retryBtnText}>Reintentar</Text>
									</Pressable>
								</>
							) : null}
						</View>
					) : null}

					{rescueSteps.map((step, idx) => {
						const ss      = STEP_STATUS_STYLE[step.status];
						const isActive = step.status === 'active';
						const isLastRescueStep = step.id === lastRescueStepId;
						return (
							<View key={step.id} style={[planStyles.stepCard, isActive && planStyles.stepCardActive]}>
								{/* Conector vertical */}
								{idx < (rescueSteps.length - 1) && (
									<View style={[
										planStyles.connector,
										step.status === 'done' && planStyles.connectorDone,
									]} />
								)}

								{/* Nodo icono */}
								<View style={[planStyles.iconNode, { backgroundColor: ss.bg, borderColor: ss.border }]}>
									{step.status === 'done' ? (
										<Icon name="check" size={16} color="#fff" />
									) : (
										<Icon name={STEP_ICON_MAP[step.icon]} size={16} color={ss.iconColor} />
									)}
								</View>

								{/* Contenido */}
								<View style={planStyles.stepContent}>
									<View style={planStyles.stepHeader}>
										<Text style={[
											planStyles.stepTitle,
											step.status === 'pending' && { color: tokens.color.textSoft },
											step.status === 'skipped' && { color: tokens.color.textSoft, textDecorationLine: 'line-through' },
										]}>
											{step.title}
										</Text>
										{step.status !== 'done' && step.status !== 'skipped' && step.status !== 'pending' && (
											<Pressable onPress={() => handleSkip(step.id)} hitSlop={10}>
												<Text style={planStyles.skipLabel}>Saltar</Text>
											</Pressable>
										)}
									</View>

									{isActive && (
										<>
											<Text style={planStyles.stepDesc}>{step.description}</Text>
											<Pressable style={planStyles.doneBtn} onPress={handleAdvance}>
												<Icon name="checkCircle" size={16} color="#fff" />
												<Text style={planStyles.doneBtnText}>
													{isLastRescueStep ? 'Completar rescate' : 'Listo, siguiente'}
												</Text>
											</Pressable>
										</>
									)}

									{caseConfirmedRescued && isLastRescueStep && isStepComplete(step) && (
										<Pressable
											style={planStyles.evolutionInlineBtn}
											onPress={goToEvolution}
											accessibilityRole="button"
											accessibilityLabel={`Ver evolución de ${storeCase?.name ?? 'este caso'}`}
										>
											<Icon name="camera" size={16} color={tokens.color.success} />
											<Text style={planStyles.evolutionInlineBtnText}>
												Ver evolución de {storeCase?.name ?? 'este caso'}
											</Text>
											<Icon name="arrow" size={14} color={tokens.color.success} />
										</Pressable>
									)}

									{step.status === 'next' && (
										<Text style={planStyles.stepDescMuted}>{step.description}</Text>
									)}
								</View>
							</View>
						);
					})}

					{/* Sugerencia de cambiar al chat */}
					<View style={planStyles.tipCard}>
						<Icon name="chat" size={16} color={tokens.color.primary} />
						<Text style={planStyles.tipText}>
							¿Tienes dudas? Ve a la pestaña <Text style={{ fontFamily: tokens.font.head }}>Chat</Text> para hablar con Lolo IA.
						</Text>
					</View>

					<View style={{ height: insets.bottom + 24 }} />
				</ScrollView>
			)}
		</View>
	);
}

// ── Estilos globales de la pantalla ───────────────────────────────────────────

const styles = StyleSheet.create({
	root: {
		flex:            1,
		backgroundColor: tokens.color.bg,
	},
	header: {
		flexDirection:     'row',
		alignItems:        'center',
		paddingHorizontal: 16,
		paddingVertical:   12,
		backgroundColor:   tokens.color.surface,
		borderBottomWidth: 1,
		borderBottomColor: tokens.color.border,
		gap:               10,
	},
	backBtn: {
		width:          36,
		height:         36,
		borderRadius:   18,
		backgroundColor: tokens.color.bg,
		alignItems:     'center',
		justifyContent: 'center',
	},
	headerCenter: {
		flex:       1,
		gap:        4,
	},
	headerTitle: {
		fontFamily: tokens.font.head,
		fontSize:   16,
		color:      tokens.color.text,
	},
	arrivingBadge: {
		paddingHorizontal: 10,
		paddingVertical:   4,
		borderRadius:      tokens.radius.pill,
		backgroundColor:   tokens.color.surfaceAlt,
	},
	arrivingText: {
		fontFamily: tokens.font.head,
		fontSize:   11,
		color:      tokens.color.textSoft,
	},
	liveBadge: {
		paddingHorizontal: 10,
		paddingVertical:   4,
		borderRadius:      tokens.radius.pill,
		backgroundColor:   tokens.color.danger,
	},
	liveText: {
		fontFamily: tokens.font.head,
		fontSize:   10,
		color:      '#fff',
		letterSpacing: 0.5,
	},
	progressBar: {
		height:          4,
		backgroundColor: tokens.color.border,
	},
	progressFill: {
		height:          4,
		backgroundColor: tokens.color.success,
	},
	tabs: {
		flexDirection:    'row',
		borderBottomWidth: 1,
		borderBottomColor: tokens.color.border,
		backgroundColor:   tokens.color.surface,
	},
	tab: {
		flex:            1,
		flexDirection:   'row',
		alignItems:      'center',
		justifyContent:  'center',
		gap:             6,
		paddingVertical: 12,
		borderBottomWidth: 2,
		borderBottomColor: 'transparent',
	},
	tabActive: {
		borderBottomColor: tokens.color.primary,
	},
	tabLabel: {
		fontFamily: tokens.font.soft,
		fontSize:   14,
		color:      tokens.color.textSoft,
	},
	tabLabelActive: {
		fontFamily: tokens.font.head,
		color:      tokens.color.primary,
	},
});

// ── Estilos tab Chat ──────────────────────────────────────────────────────────

const chatStyles = StyleSheet.create({
	list: {
		paddingHorizontal: 16,
		paddingVertical:   12,
	},

	// ── Row layout: avatar + bubbleColumn ──────────────────────────────────────────
	bubbleWrap: {
		flexDirection: 'row',
		alignItems:    'flex-end',
		gap:           6,
		marginBottom:  10,
	},
	wrapUser:      { justifyContent: 'flex-end' },
	wrapAssistant: { justifyContent: 'flex-start' },
	avatarSlot: {
		width:        30,
		height:       30,
		borderRadius: 15,
		flexShrink:   0,
		// keeps the avatar at the bottom of the row
		alignSelf:    'flex-end',
	},
	bubbleColumn: {
		// contains the bubble + cards stacked vertically
		maxWidth:      '78%',
		flexDirection: 'column',
		gap:           6,
	},

	// ── Streaming / typing rows (no avatar) ─────────────────────────────────────
	streamWrap: {
		flexDirection:  'row',
		alignItems:     'flex-end',
		gap:            6,
		marginBottom:   10,
		justifyContent: 'flex-start',
	},

	// ── Bubble shapes ──────────────────────────────────────────────────────────────
	bubble: {
		borderRadius: tokens.radius.md,
		padding:      12,
		flexDirection: 'row',
		flexWrap:     'wrap',
	},
	bubbleUser: {
		backgroundColor:        tokens.color.primary,
		borderBottomRightRadius: 4,
	},
	bubbleAssistant: {
		backgroundColor:       tokens.color.surface,
		borderWidth:           1,
		borderColor:           tokens.color.border,
		borderBottomLeftRadius: 4,
		...tokens.shadow.sm,
	},
	bubbleText: {
		fontFamily: tokens.font.soft,
		fontSize:   15,
		lineHeight: 22,
		flexShrink: 1,
	},
	textUser:      { color: tokens.color.textOnDark },
	textAssistant: { color: tokens.color.text },
	cursor: {
		fontFamily: tokens.font.soft,
		fontSize:   15,
		lineHeight: 22,
		color:      tokens.color.primary,
		marginLeft: 1,
	},
	dotsRow: {
		flexDirection: 'row',
		alignItems:    'center',
		gap:           6,
		paddingVertical: 4,
	},
	dot: {
		width:           8,
		height:          8,
		borderRadius:    4,
		backgroundColor: tokens.color.primary,
	},
	errorRow: {
		flexDirection:    'row',
		alignItems:       'center',
		gap:              6,
		backgroundColor:  tokens.color.pastelPink,
		padding:          10,
		marginHorizontal: 12,
		borderRadius:     tokens.radius.sm,
		marginBottom:     6,
	},
	evolutionBanner: {
		flexDirection:     'row',
		alignItems:        'center',
		gap:               10,
		marginHorizontal:  12,
		marginBottom:      8,
		padding:           12,
		borderRadius:      tokens.radius.md,
		backgroundColor:   tokens.color.pastelMint,
		borderWidth:       1,
		borderColor:       tokens.color.success,
		...tokens.shadow.sm,
	},
	evolutionBannerIcon: {
		width:           32,
		height:          32,
		borderRadius:    16,
		alignItems:      'center',
		justifyContent:  'center',
		backgroundColor: tokens.color.success,
	},
	evolutionBannerTitle: {
		fontFamily: tokens.font.head,
		fontSize:   13,
		color:      tokens.color.success,
	},
	evolutionBannerSub: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      tokens.color.text,
		marginTop:  1,
	},
	errorText: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      tokens.color.danger,
		flex:       1,
	},
	retryLabel: {
		fontFamily: tokens.font.head,
		fontSize:   12,
		color:      tokens.color.danger,
	},
	structuredCardPhone: {
		fontFamily: tokens.font.body,
		fontSize:   13,
		color:      tokens.color.primary,
		marginTop:  4,
	},
	inputRow: {
		flexDirection:     'row',
		alignItems:        'flex-end',
		gap:               8,
		paddingTop:        8,
		paddingHorizontal: 16,
		borderTopWidth:    1,
		borderTopColor:    tokens.color.border,
		backgroundColor:   tokens.color.surface,
	},
	input: {
		flex:              1,
		minHeight:         44,
		maxHeight:         100,
		backgroundColor:   tokens.color.bg,
		borderRadius:      tokens.radius.md,
		paddingHorizontal: 14,
		paddingVertical:   10,
		fontFamily:        tokens.font.soft,
		fontSize:          15,
		color:             tokens.color.text,
		borderWidth:       1,
		borderColor:       tokens.color.border,
	},
	sendBtn: {
		width:          44,
		height:         44,
		borderRadius:   22,
		backgroundColor: tokens.color.primary,
		alignItems:     'center',
		justifyContent: 'center',
	},
	sendBtnDisabled: {
		backgroundColor: tokens.color.borderSoft,
	},

	// ── Structured cards (vets / foster) ────────────────────────────────────────────
	cardsWrap: {
		flexDirection: 'column',
		gap:           8,
	},
	structuredCard: {
		flexDirection:   'row',
		alignItems:      'center',
		gap:             10,
		padding:         10,
		backgroundColor: tokens.color.surface,
		borderRadius:    tokens.radius.sm,
		borderWidth:     1,
		borderColor:     tokens.color.border,
		...tokens.shadow.sm,
	},
	structuredCardIcon: {
		width:           34,
		height:          34,
		borderRadius:    17,
		backgroundColor: tokens.color.primarySoft,
		alignItems:      'center',
		justifyContent:  'center',
		flexShrink:      0,
	},
	structuredCardName: {
		fontFamily: tokens.font.head,
		fontSize:   13,
		color:      tokens.color.text,
	},
	structuredCardSub: {
		fontFamily: tokens.font.soft,
		fontSize:   11,
		color:      tokens.color.textSoft,
		marginTop:  1,
	},
	openDot: {
		width:        6,
		height:       6,
		borderRadius: 3,
		flexShrink:   0,
	},
	openLabel: {
		fontFamily:    tokens.font.head,
		fontSize:      10,
		letterSpacing: 0.3,
		textTransform: 'uppercase' as const,
	},
});

// ── Estilos tab Plan ──────────────────────────────────────────────────────────

const planStyles = StyleSheet.create({
	list: {
		paddingHorizontal: 20,
		paddingTop:        20,
	},
	stepCard: {
		flexDirection:  'row',
		gap:            14,
		marginBottom:   8,
		position:       'relative',
	},
	stepCardActive: {
		// sin cambio visual extra — el nodo y el botón ya marcan el estado
	},
	connector: {
		position:        'absolute',
		left:            19,       // center of 40px iconNode
		top:             48,       // below the node
		width:           2,
		height:          40,
		backgroundColor: tokens.color.border,
	},
	connectorDone: {
		backgroundColor: tokens.color.success,
	},
	iconNode: {
		width:          40,
		height:         40,
		borderRadius:   20,
		borderWidth:    2,
		alignItems:     'center',
		justifyContent: 'center',
		flexShrink:     0,
	},
	stepContent: {
		flex:        1,
		paddingTop:  8,
		paddingBottom: 16,
	},
	stepHeader: {
		flexDirection:  'row',
		alignItems:     'center',
		justifyContent: 'space-between',
		gap:            8,
	},
	stepTitle: {
		fontFamily: tokens.font.head,
		fontSize:   15,
		color:      tokens.color.text,
		flex:       1,
	},
	skipLabel: {
		fontFamily: tokens.font.soft,
		fontSize:   12,
		color:      tokens.color.textSoft,
	},
	stepDesc: {
		fontFamily:  tokens.font.soft,
		fontSize:    14,
		color:       tokens.color.text,
		lineHeight:  21,
		marginTop:   6,
		marginBottom: 12,
	},
	stepDescMuted: {
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.textSoft,
		lineHeight: 19,
		marginTop:  4,
	},
	doneBtn: {
		flexDirection:   'row',
		alignItems:      'center',
		gap:             8,
		alignSelf:       'flex-start',
		paddingVertical: 10,
		paddingHorizontal: 18,
		borderRadius:    tokens.radius.pill,
		backgroundColor: tokens.color.success,
	},
	doneBtnText: {
		fontFamily: tokens.font.head,
		fontSize:   14,
		color:      '#fff',
	},
	evolutionInlineBtn: {
		flexDirection:     'row',
		alignItems:        'center',
		gap:               8,
		marginTop:         12,
		paddingVertical:   12,
		paddingHorizontal: 14,
		borderRadius:      tokens.radius.md,
		backgroundColor:   tokens.color.surface,
		borderWidth:       1.5,
		borderColor:       tokens.color.success,
	},
	evolutionInlineBtnText: {
		flex:       1,
		fontFamily: tokens.font.head,
		fontSize:   14,
		color:      tokens.color.success,
	},
	confirmingCard: {
		alignItems:      'center',
		justifyContent:  'center',
		gap:             10,
		borderRadius:    tokens.radius.lg,
		paddingVertical: 28,
		paddingHorizontal: 22,
		marginBottom:    22,
		backgroundColor: tokens.color.surface,
		...tokens.shadow.sm,
	},
	confirmingText: {
		fontFamily: tokens.font.soft,
		fontSize:   14,
		color:      tokens.color.textSoft,
		textAlign:  'center',
	},
	confirmingErrorText: {
		fontFamily: tokens.font.soft,
		fontSize:   14,
		color:      tokens.color.danger,
		textAlign:  'center',
	},
	retryBtn: {
		marginTop:         4,
		paddingVertical:   10,
		paddingHorizontal: 20,
		borderRadius:      tokens.radius.pill,
		backgroundColor:   tokens.color.danger,
	},
	retryBtnText: {
		fontFamily: tokens.font.head,
		fontSize:   13,
		color:      '#fff',
	},
	allDoneHero: {
		alignItems:      'center',
		borderRadius:    tokens.radius.lg,
		paddingVertical: 28,
		paddingHorizontal: 22,
		marginBottom:    22,
		gap:             10,
		...tokens.shadow.md,
	},
	allDoneBadge: {
		width:           72,
		height:          72,
		borderRadius:    36,
		backgroundColor: 'rgba(255,255,255,0.22)',
		alignItems:      'center',
		justifyContent:  'center',
		marginBottom:    4,
	},
	allDoneEmoji: {
		fontSize: 38,
	},
	allDoneHeroTitle: {
		fontFamily: tokens.font.head,
		fontSize:   22,
		color:      '#fff',
		textAlign:  'center',
	},
	allDoneHeroSub: {
		fontFamily: tokens.font.soft,
		fontSize:   14,
		color:      'rgba(255,255,255,0.92)',
		textAlign:  'center',
		lineHeight: 21,
		marginBottom: 6,
		paddingHorizontal: 4,
	},
	evolutionHeroBtn: {
		alignSelf:       'stretch',
		marginTop:       4,
		borderRadius:    tokens.radius.pill,
		backgroundColor: '#fff',
		...tokens.shadow.sm,
	},
	evolutionHeroBtnInner: {
		flexDirection:   'row',
		alignItems:      'center',
		justifyContent:  'center',
		gap:             10,
		paddingVertical: 14,
		paddingHorizontal: 18,
	},
	evolutionHeroBtnText: {
		fontFamily: tokens.font.head,
		fontSize:   15,
		color:      tokens.color.success,
	},
	allDoneFootnote: {
		marginTop:     6,
		fontFamily:    tokens.font.soft,
		fontSize:      11,
		color:         'rgba(255,255,255,0.85)',
		letterSpacing: 0.4,
		textTransform: 'uppercase' as const,
	},
	tipCard: {
		flexDirection:   'row',
		alignItems:      'flex-start',
		gap:             10,
		backgroundColor: tokens.color.primarySoft,
		borderRadius:    tokens.radius.md,
		padding:         14,
		marginTop:       8,
	},
	tipText: {
		flex:       1,
		fontFamily: tokens.font.soft,
		fontSize:   13,
		color:      tokens.color.primaryDeep,
		lineHeight: 19,
	},
});
