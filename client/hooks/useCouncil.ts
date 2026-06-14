import { useState, useCallback, useRef } from 'react';
import type { AdvisorResponse, CouncilStreamEvent } from '../../types';
import { consultCouncilStream, consolidateAnswers as apiConsolidate } from '../api';

export type CouncilPhase = 'idle' | 'consulting' | 'reviewing' | 'consolidating' | 'editing';

export function useCouncil() {
  const [phase, setPhase] = useState<CouncilPhase>('idle');
  const [question, setQuestion] = useState('');
  const [responses, setResponses] = useState<AdvisorResponse[]>([]);
  const [finalText, setFinalText] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const resetResponses = useCallback(() => {
    setResponses([]);
  }, []);

  const initAdvisorSlots = useCallback((advisors: { id: string; label: string; provider: string; model: string }[]) => {
    setResponses(
      advisors.map((a) => ({
        advisorId: a.id,
        label: a.label,
        provider: a.provider,
        model: a.model,
        answer: '',
        status: 'pending',
      })),
    );
  }, []);

  const consult = useCallback(
    async (q: string, advisors?: { id: string; label: string; provider: string; model: string }[]) => {
      const trimmed = q.trim();
      if (trimmed.length < 3) return;

      abortRef.current?.abort();
      abortRef.current = new AbortController();

      setPhase('consulting');
      setQuestion(trimmed);
      setFinalText('');
      setSourceLabel('');
      setError(null);

      if (advisors?.length) initAdvisorSlots(advisors);

      const handleEvent = (event: CouncilStreamEvent) => {
        if (event.type === 'advisor_start') {
          setResponses((prev) =>
            prev.map((r) =>
              r.advisorId === event.advisorId ? { ...r, status: 'running', answer: '…' } : r,
            ),
          );
        }
        if (event.type === 'advisor_done') {
          setResponses((prev) => {
            const exists = prev.some((r) => r.advisorId === event.response.advisorId);
            if (exists) {
              return prev.map((r) =>
                r.advisorId === event.response.advisorId
                  ? { ...event.response, status: event.response.error ? 'error' : 'done' }
                  : r,
              );
            }
            return [...prev, { ...event.response, status: event.response.error ? 'error' : 'done' }];
          });
        }
      };

      try {
        await consultCouncilStream(trimmed, handleEvent, false, abortRef.current.signal);
        setPhase('reviewing');
      } catch (e: unknown) {
        if ((e as Error).name === 'AbortError') return;
        setError((e as Error).message || 'Błąd konsultacji');
        setPhase('idle');
      }
    },
    [initAdvisorSlots],
  );

  const selectAnswer = useCallback((answer: string, label: string) => {
    setFinalText(answer);
    setSourceLabel(label);
    setPhase('editing');
  }, []);

  const consolidate = useCallback(
    async (consolidatorId?: string) => {
      if (!question || responses.filter((r) => r.answer && !r.error).length === 0) return;

      setPhase('consolidating');
      setError(null);

      try {
        const result = await apiConsolidate(question, responses, consolidatorId);
        setFinalText(result.answer);
        setSourceLabel(`Skonsolidowane • ${result.label}`);
        setPhase('editing');
      } catch (e: unknown) {
        setError((e as Error).message || 'Błąd konsolidacji');
        setPhase('reviewing');
      }
    },
    [question, responses],
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setPhase('idle');
    setResponses([]);
    setQuestion('');
    setFinalText('');
    setSourceLabel('');
    setError(null);
  }, []);

  return {
    phase,
    question,
    responses,
    finalText,
    setFinalText,
    sourceLabel,
    error,
    consult,
    selectAnswer,
    consolidate,
    cancel,
    resetResponses,
  };
}