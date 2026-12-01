import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { tokens } from '@/theme/tokens';

export function MvpScreen({ title, children }: { title: string; children: ReactNode }) {
  return <SafeAreaView style={ui.root}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content}>
    <Button label="Volver" variant="ghost" onPress={() => router.canGoBack() ? router.back() : router.replace('/(main)/home')} />
    <Text style={ui.title}>{title}</Text>{children}
  </ScrollView></SafeAreaView>;
}
export function Notice({ text, error = false }: { text: string | null | undefined; error?: boolean }) {
  return text ? <Text accessibilityRole={error ? 'alert' : undefined} style={[ui.text, error && ui.error]}>{text}</Text> : null;
}
export function Field({ label, value, onChangeText, multiline = false, maxLength = 2000, editable = true }: { label: string; value: string; onChangeText: (value: string) => void; multiline?: boolean; maxLength?: number; editable?: boolean }) {
  return <View style={ui.gap}><Text style={ui.label}>{label}</Text><TextInput accessibilityLabel={label} style={[ui.input, multiline && { minHeight: 100 }]} value={value} onChangeText={onChangeText} multiline={multiline} maxLength={maxLength} editable={editable} /></View>;
}
export const ui = StyleSheet.create({
  root: { flex: 1, backgroundColor: tokens.color.bg }, content: { padding: 20, gap: 16, paddingBottom: 50 },
  title: { fontFamily: tokens.font.head, color: tokens.color.text, fontSize: 26 },
  subtitle: { fontFamily: tokens.font.head, color: tokens.color.text, fontSize: 20 },
  text: { fontFamily: tokens.font.soft, color: tokens.color.text, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: tokens.font.body, color: tokens.color.text, fontSize: 15 },
  input: { backgroundColor: tokens.color.surface, borderColor: tokens.color.border, borderWidth: 1, borderRadius: 14, padding: 14, fontSize: 16, color: tokens.color.text, textAlignVertical: 'top' },
  card: { padding: 16, backgroundColor: tokens.color.surface, borderRadius: 18, gap: 12 },
  gap: { gap: 8 }, row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  image: { width: '100%', height: 240, borderRadius: 14 }, error: { color: tokens.color.danger },
});
