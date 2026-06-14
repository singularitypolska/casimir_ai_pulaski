import React, { useState, useEffect, useCallback } from 'react';
import { useCouncil } from '../hooks/useCouncil';
import { useSpeech } from '../hooks/useSpeech';
import { broadcastAnswer, fetchCasimirConfig, fetchPendingQuestions } from '../api';
import { AdvisorCard } from './AdvisorCard';
import { AudioControls } from './AudioControls';
import { XSpacesPanel } from './XSpacesPanel';
import type { Advisor } from '../../types';

interface Props {
  isDark: boolean;
  /** Compact mode for Live Decider embed */
  compact?: boolean;
  /** Initial question from queue */
  initialQuestion?: string;
  onPublished?: () => void;
}

const QUICK_TOPICS = [
  'Jak walczyć ze smogiem w Krakowie?',
  'Nadmierna turystyka — co z tym zrobić?',
  'AI w urzędzie miasta',
  'Szukamy twarzy — kto powinien kandydować?',
  'Strefa czystego transportu',
  'Kontrola wydatków miasta',
];

export const CouncilConsole: React.FC<Props> = ({
  isDark,
  compact = false,
  initialQuestion = '',
  onPublished,
}) => {
  const council = useCouncil();
  const speech = useSpeech();

  const [input, setInput] = useState(initialQuestion);
  const [advisors, setAdvisors] = useState<Advisor[]>([]);
  const [pending, setPending] = useState<{ id: string; question: string; author?: string }[]>([]);
  const [publishOk, setPublishOk] = useState(false);
  const [consolidatorId, setConsolidatorId] = useState('claude');

  const muted = isDark ? 'text-neutral-500' : 'text-gray-500';
  const inputCls = isDark
    ? 'bg-zinc-900 border-white/15 text-white placeholder:text-white/30'
    : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400';

  useEffect(() => {
    fetchCasimirConfig().then((cfg) => setAdvisors(cfg.advisors || []));
    fetchPendingQuestions().then(setPending);
    const iv = setInterval(() => fetchPendingQuestions().then(setPending), 8000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    if (initialQuestion) setInput(initialQuestion);
  }, [initialQuestion]);

  const handleConsult = useCallback(() => {
    const q = input.trim();
    if (q.length < 3) return;
    council.consult(q, advisors);
    setInput('');
  }, [input, council, advisors]);

  const handlePublish = async () => {
    if (!council.finalText.trim() || !council.question) return;
    try {
      await broadcastAnswer(council.question, council.finalText.trim(), council.sourceLabel);
      setPublishOk(true);
      setTimeout(() => setPublishOk(false), 2500);
      onPublished?.();
    } catch (e: unknown) {
      alert((e as Error).message || 'Publikacja nieudana');
    }
  };

  const loadFromQueue = (q: string) => {
    setInput(q);
    council.cancel();
  };

  const handleQuestionFromSpace = useCallback(
    (text: string) => {
      setInput(text);
      council.consult(text, advisors);
    },
    [council, advisors],
  );

  const showInput = council.phase === 'idle' || council.phase === 'consulting';

  return (
    <div className="space-y-6">
      {/* Tagline */}
      {!compact && (
        <div className="text-center">
          <div className="font-mono text-[10px] uppercase tracking-[4px] text-amber-500 mb-2">
            casimir_ai_pulaski • rada5
          </div>
          <h1 className={`text-3xl md:text-4xl font-semibold tracking-tight ${isDark ? 'text-white' : 'text-neutral-900'}`}>
            Rada Pięciu radzi. <span className="text-amber-500">Ty decydujesz.</span>
          </h1>
          <p className={`mt-2 text-sm ${muted}`}>
            Streaming na żywo • konsolidacja AI • X Spaces plug-in
          </p>
        </div>
      )}

      {/* X Spaces audio plug-in */}
      <XSpacesPanel
        isDark={isDark}
        compact={compact}
        isPlayingTts={speech.isPlaying}
        onQuestionFromSpace={handleQuestionFromSpace}
      />

      {/* Pending queue strip */}
      {pending.length > 0 && council.phase === 'idle' && (
        <div className={`rounded-2xl border p-4 ${isDark ? 'border-amber-500/20 bg-amber-950/20' : 'border-amber-200 bg-amber-50'}`}>
          <div className="text-xs font-semibold text-amber-500 mb-2">
            Kolejka pytań ({pending.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {pending.slice(0, 6).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => loadFromQueue(q.question)}
                className={`text-left text-sm px-3 py-2 rounded-xl border max-w-xs truncate transition-all ${
                  isDark
                    ? 'border-white/10 hover:border-amber-500/40 hover:bg-white/5'
                    : 'border-gray-200 hover:border-amber-300 bg-white'
                }`}
              >
                {q.author ? `${q.author}: ` : ''}
                {q.question}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Question input */}
      {showInput && (
        <div className="space-y-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                handleConsult();
              }
            }}
            placeholder="Wpisz pytanie dla Rady Pięciu…"
            className={`w-full border rounded-2xl px-5 py-4 text-lg focus:outline-none focus:border-amber-500/50 min-h-[100px] resize-y ${inputCls}`}
            disabled={council.phase === 'consulting'}
          />

          <AudioControls
            isDark={isDark}
            isListening={speech.isListening}
            isRecording={speech.isRecording}
            isPlaying={speech.isPlaying}
            interimTranscript={speech.interimTranscript}
            speechError={speech.speechError}
            hasWebSpeech={speech.hasWebSpeech}
            onMicLive={() =>
              speech.startListening((text) => setInput((prev) => (prev ? `${prev} ${text}` : text)))
            }
            onMicStop={speech.stopListening}
            onRecordStart={speech.startRecording}
            onRecordStop={async () => {
              const text = await speech.stopRecordingAndTranscribe();
              if (text) setInput((prev) => (prev ? `${prev} ${text}` : text));
            }}
            onPlayPreview={() => speech.playTts(council.finalText || input)}
            onStopPlayback={speech.stopPlayback}
            canPreview={!!(council.finalText || input).trim()}
          />

          <button
            type="button"
            onClick={handleConsult}
            disabled={input.trim().length < 3 || council.phase === 'consulting'}
            className="w-full h-14 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black font-semibold text-lg transition-all"
          >
            {council.phase === 'consulting' ? 'Rada Pięciu myśli…' : 'KONSULTUJ (STREAM)'}
          </button>

          {!compact && (
            <div className="flex flex-wrap gap-2">
              {QUICK_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setInput(t)}
                  className={`text-xs px-3 py-1.5 rounded-full border ${isDark ? 'border-white/10 hover:bg-white/5' : 'border-gray-200 hover:bg-gray-100'}`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {council.error && (
        <div className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
          {council.error}
        </div>
      )}

      {/* Council grid — streams in live */}
      {(council.phase === 'consulting' || council.phase === 'reviewing' || council.phase === 'consolidating' || council.phase === 'editing') && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className={`text-[10px] uppercase tracking-[2px] ${muted}`}>Pytanie</div>
              <div className={`text-lg font-medium ${isDark ? 'text-white' : 'text-neutral-900'}`}>
                {council.question}
              </div>
            </div>
            <button
              type="button"
              onClick={council.cancel}
              className={`text-xs px-3 py-1.5 rounded-lg ${isDark ? 'text-white/50 hover:text-white' : 'text-gray-500 hover:text-gray-800'}`}
            >
              Nowe pytanie
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
            {(council.responses.length > 0 ? council.responses : advisors).map((item) => {
              const resp =
                'advisorId' in item && 'answer' in item
                  ? item
                  : {
                      advisorId: item.id,
                      label: item.label,
                      provider: item.provider,
                      model: item.model,
                      answer: '',
                      status: 'pending' as const,
                    };
              return (
                <AdvisorCard
                  key={resp.advisorId}
                  response={resp}
                  isDark={isDark}
                  onSelect={council.selectAnswer}
                  selected={council.sourceLabel === resp.label}
                />
              );
            })}
          </div>

          {/* Consolidate bar */}
          {(council.phase === 'reviewing' || council.phase === 'editing' || council.phase === 'consolidating') && (
            <div className={`rounded-2xl border p-4 mb-6 ${isDark ? 'border-violet-500/20 bg-violet-950/20' : 'border-violet-200 bg-violet-50'}`}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-medium text-violet-400">Skonsoliduj odpowiedzi:</span>
                <select
                  value={consolidatorId}
                  onChange={(e) => setConsolidatorId(e.target.value)}
                  className={`text-sm rounded-lg px-3 py-1.5 border ${isDark ? 'bg-zinc-900 border-white/15 text-white' : 'bg-white border-gray-300'}`}
                >
                  {advisors.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => council.consolidate(consolidatorId)}
                  disabled={council.phase === 'consolidating'}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm font-semibold transition-all"
                >
                  {council.phase === 'consolidating' ? 'Konsoliduję…' : '✦ Konsoliduj (AI merge)'}
                </button>
                <span className={`text-[11px] ${muted}`}>
                  Wybierz model, który złoży najlepszą wersję ze wszystkich 5
                </span>
              </div>
            </div>
          )}

          {/* Final editor */}
          <div
            id="council-editor"
            className={`rounded-2xl border p-5 sticky bottom-4 ${isDark ? 'border-amber-500/25 bg-brand-950/95 backdrop-blur' : 'border-amber-200 bg-white/95 backdrop-blur shadow-lg'}`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`font-semibold ${isDark ? 'text-white' : 'text-neutral-900'}`}>
                Odpowiedź Casimira
                {council.sourceLabel && (
                  <span className={`ml-2 text-xs font-normal ${muted}`}>• {council.sourceLabel}</span>
                )}
              </div>
            </div>

            <textarea
              value={council.finalText}
              onChange={(e) => council.setFinalText(e.target.value)}
              className={`w-full border rounded-xl p-4 text-base leading-relaxed min-h-[140px] focus:outline-none focus:border-amber-500/50 resize-y ${inputCls}`}
              placeholder="Wybierz odpowiedź z Rady, skonsoliduj, lub napisz własną…"
            />

            <AudioControls
              isDark={isDark}
              isListening={false}
              isRecording={false}
              isPlaying={speech.isPlaying}
              interimTranscript=""
              speechError={null}
              hasWebSpeech={false}
              onMicLive={() => {}}
              onMicStop={() => {}}
              onRecordStart={() => {}}
              onRecordStop={async () => null}
              onPlayPreview={() => speech.playTts(council.finalText)}
              onStopPlayback={speech.stopPlayback}
              canPreview={!!council.finalText.trim()}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(council.finalText)}
                disabled={!council.finalText.trim()}
                className={`h-12 rounded-xl font-semibold border disabled:opacity-40 ${isDark ? 'border-white/15 hover:bg-white/10' : 'border-gray-300 hover:bg-gray-100'}`}
              >
                Kopiuj
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={!council.finalText.trim()}
                className="h-12 rounded-xl font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black transition-all"
              >
                {publishOk ? '✓ Opublikowano' : 'Opublikuj na żywo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};