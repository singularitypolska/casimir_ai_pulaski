import type {
  AdvisorResponse,
  ConsultEntry,
  ConsolidateResult,
  CouncilStreamEvent,
  SttResult,
  TtsResult,
  BroadcastResult,
  XSpaceInfo,
} from '../types';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

/** Batch consult (non-streaming) */
export async function consultCouncil(question: string, demo = false): Promise<ConsultEntry> {
  const res = await fetch('/api/cashmir/consult', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ question, demo }),
  });
  const data = await res.json();
  if (!data.success) throw new Error(data.error || 'Consult failed');
  return data.entry;
}

/** SSE streaming consult — calls onEvent as advisors complete */
export async function consultCouncilStream(
  question: string,
  onEvent: (event: CouncilStreamEvent) => void,
  demo = false,
  signal?: AbortSignal,
): Promise<ConsultEntry> {
  const res = await fetch('/api/cashmir/consult/stream', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ question, demo }),
    signal,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Stream failed (${res.status})`);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('No response body');

  const decoder = new TextDecoder();
  let buffer = '';
  let entry: ConsultEntry | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() || '';

    for (const chunk of chunks) {
      const lines = chunk.split('\n');
      let eventType = 'message';
      let dataLine = '';

      for (const line of lines) {
        if (line.startsWith('event: ')) eventType = line.slice(7).trim();
        if (line.startsWith('data: ')) dataLine = line.slice(6);
      }

      if (!dataLine) continue;

      try {
        const payload = JSON.parse(dataLine);
        const event = { type: eventType, ...payload } as CouncilStreamEvent;
        onEvent(event);
        if (eventType === 'session_complete' && 'entry' in event) {
          entry = event.entry;
        }
      } catch {
        /* skip malformed SSE */
      }
    }
  }

  if (!entry) throw new Error('Stream ended without session_complete');
  return entry;
}

/** Consolidate 5 advisor answers into one via chosen AI */
export async function consolidateAnswers(
  question: string,
  responses: AdvisorResponse[],
  consolidatorId?: string,
): Promise<ConsolidateResult> {
  const res = await fetch('/api/cashmir/consolidate', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ question, responses, consolidatorId }),
  });
  const data = await res.json();
  if (!data.success) throw new Error(data.error || 'Consolidate failed');
  return data;
}

/** Server-side TTS via ElevenLabs */
export async function synthesizeSpeech(text: string, voiceId?: string): Promise<TtsResult> {
  const res = await fetch('/api/cashmir/tts', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ text, voiceId }),
  });
  const data = await res.json();
  if (!data.success) throw new Error(data.error || 'TTS failed');
  return { audioPath: data.audioPath, cached: data.cached };
}

/** Upload audio for Whisper transcription */
export async function transcribeUpload(blob: Blob, filename = 'recording.webm'): Promise<SttResult> {
  const form = new FormData();
  form.append('audio', blob, filename);

  const res = await fetch('/api/cashmir/stt', { method: 'POST', body: form });
  const data = await res.json();
  if (!data.success) throw new Error(data.error || 'STT failed');
  return {
    text: data.text,
    language: data.language,
    provider: data.provider,
  };
}

/** Publish answer to live feed */
export async function broadcastAnswer(
  question: string,
  answer: string,
  sourceLabel?: string,
): Promise<BroadcastResult> {
  const res = await fetch('/api/cashmir/broadcast', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ question, answer, sourceLabel }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Broadcast failed');
  return { success: true, commentId: data.comment?.id, audioPath: data.audioPath };
}

export async function fetchPendingQuestions() {
  const res = await fetch('/api/cashmir/pending-questions');
  const data = await res.json();
  return data.questions || [];
}

export async function fetchCasimirConfig() {
  const res = await fetch('/api/cashmir/config');
  return res.json();
}

/** X Spaces metadata (title, state, participants) — audio via browser tab capture */
export async function lookupSpaces(spaceIdOrUrl: string): Promise<XSpaceInfo> {
  const res = await fetch(`/api/cashmir/spaces/lookup?${new URLSearchParams({ id: spaceIdOrUrl })}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Spaces lookup failed');
  const { success: _s, error: _e, ...info } = data;
  return info as XSpaceInfo;
}