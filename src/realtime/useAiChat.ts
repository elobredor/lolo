import type { RescueCase } from '@/types/case';
export interface VetCard {
	name:     string;
	distance: string;
	tag:      string;
	open:     boolean;
	phone?:   string;
	address?: string;
}

/** Card for a temporary foster home offer */
export interface FosterCard {
	name:     string;
	distance: string;
	tag:      string;
	contact?: string;
}

export type CardPayload =
	| { type: 'vets';   items: VetCard[]   }
	| { type: 'foster'; items: FosterCard[] };

// ── Message ───────────────────────────────────────────────────────────────────

export interface ChatMessage {
	id:      string;
	role:    'user' | 'assistant';
	content: string;
	/** When present, renders structured cards below the text bubble */
	cards?:  CardPayload;
}

/** Enriched case data forwarded to the AI on first open */
export interface CaseContext {
	name:        string;
	description: string;
	status:      RescueCase['status'];
	urgency:     RescueCase['urgency'];
	species:     RescueCase['species'];
}

interface UseAiChatReturn {
	messages:      ChatMessage[];
	isTyping:      boolean;
	streamingText: string;
	error:         string | null;
	sendMessage:   (text: string) => void;
	clearMessages: () => void;
}

export function useAiChat(): UseAiChatReturn {
  return { messages: [], isTyping: false, streamingText: '', error: 'El asistente IA está desactivado temporalmente.', sendMessage: () => {}, clearMessages: () => {} };
}
