/** Shared interfaces for Casimir AI Pułaski ↔ Rada Pięciu */

export interface Advisor {
  id: string;
  label: string;
  provider: string;
  model: string;
  color?: string;
}

export interface AdvisorResponse {
  advisorId: string;
  label: string;
  provider: string;
  model: string;
  answer: string;
  error?: boolean;
  status?: 'pending' | 'running' | 'done' | 'error';
}

export interface ConsultEntry {
  id: string;
  question: string;
  responses: AdvisorResponse[];
  timestamp: string;
  demo?: boolean;
  mode?: 'qa' | 'strategic';
}

export interface ConsultRequest {
  question: string;
  demo?: boolean;
  strategic?: boolean;
}

export interface ConsolidateRequest {
  question: string;
  responses: AdvisorResponse[];
  /** Advisor id to run consolidation — defaults to claude */
  consolidatorId?: string;
}

export interface ConsolidateResult {
  answer: string;
  consolidatorId: string;
  label: string;
  model: string;
  demo?: boolean;
}

export interface BroadcastRequest {
  question: string;
  answer: string;
  sourceLabel?: string;
}

export interface BroadcastResult {
  success: boolean;
  commentId?: string;
  audioPath?: string;
}

export interface SttResult {
  text: string;
  language?: string;
  provider: 'whisper-openrouter' | 'demo';
  confidence?: number;
}

export interface TtsResult {
  audioPath: string;
  cached?: boolean;
}

export interface PendingQuestion {
  id: string;
  question: string;
  timestamp: string;
  author?: string;
  votes?: number;
}

/** SSE events from /api/cashmir/consult/stream */
export type CouncilStreamEvent =
  | { type: 'session_start'; entryId: string; question: string; demo: boolean }
  | { type: 'advisor_start'; advisorId: string; label: string; provider: string }
  | { type: 'advisor_done'; response: AdvisorResponse }
  | { type: 'session_complete'; entry: ConsultEntry }
  | { type: 'error'; message: string };

export interface XSpaceInfo {
  spaceId: string;
  joinUrl: string;
  title?: string;
  state?: 'live' | 'scheduled' | 'ended' | 'unknown';
  participantCount?: number;
  startedAt?: string;
  creator?: string;
  hosts?: string[];
  speakers?: string[];
  demo?: boolean;
  error?: string;
}

export interface CasimirConfig {
  persona: { name: string; title: string; slogan?: string; tagline?: string };
  systemPrompt: string;
  requestParams?: { maxTokens?: number; temperature?: number };
  advisors: Advisor[];
  openrouter?: { baseURL?: string; referer?: string; title?: string };
  tts?: { voiceId?: string; model?: string; label?: string };
  consolidate?: {
    advisorId?: string;
    systemPrompt?: string;
  };
  stt?: {
    model?: string;
    language?: string;
  };
}