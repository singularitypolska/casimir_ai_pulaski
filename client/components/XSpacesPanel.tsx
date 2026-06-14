import React, { useState, useEffect, useCallback } from 'react';
import { useXSpacesAudio } from '../hooks/useXSpacesAudio';
import { parseSpacesUrl } from '../utils/xSpaces';
import { lookupSpaces } from '../api';
import type { XSpaceInfo } from '../../types';

interface Props {
  isDark: boolean;
  onQuestionFromSpace: (text: string) => void;
  isPlayingTts?: boolean;
  /** Collapsed strip for Live Decider */
  compact?: boolean;
}

const XIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

export const XSpacesPanel: React.FC<Props> = ({
  isDark,
  onQuestionFromSpace,
  isPlayingTts = false,
  compact = false,
}) => {
  const [expanded, setExpanded] = useState(!compact);
  const spaces = useXSpacesAudio();
  const [urlInput, setUrlInput] = useState('');
  const [spaceInfo, setSpaceInfo] = useState<XSpaceInfo | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [showRoutingGuide, setShowRoutingGuide] = useState(false);

  const border = isDark ? 'border-white/10' : 'border-gray-200';
  const panelBg = isDark ? 'bg-black/40' : 'bg-gray-50';
  const muted = isDark ? 'text-neutral-500' : 'text-gray-500';

  const connectSpace = useCallback(async () => {
    const parsed = parseSpacesUrl(urlInput);
    if (!parsed) {
      setLookupError('Wklej link do X Spaces (np. x.com/i/spaces/…) lub ID');
      return;
    }
    setLookupError(null);
    try {
      const info = await lookupSpaces(parsed.spaceId);
      setSpaceInfo(info);
      localStorage.setItem('casimir_spaces_url', parsed.joinUrl);
    } catch (e: unknown) {
      setLookupError((e as Error).message || 'Lookup failed');
      setSpaceInfo({
        spaceId: parsed.spaceId,
        joinUrl: parsed.joinUrl,
        title: 'X Space',
        state: 'unknown',
      });
    }
  }, [urlInput]);

  useEffect(() => {
    const saved = localStorage.getItem('casimir_spaces_url');
    if (saved) setUrlInput(saved);
  }, []);

  const stateColor =
    spaceInfo?.state === 'live'
      ? 'text-emerald-400'
      : spaceInfo?.state === 'scheduled'
        ? 'text-amber-400'
        : muted;

  if (compact && !expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className={`w-full rounded-2xl border px-4 py-3 flex items-center justify-between ${border} ${
          spaces.isCapturing ? 'border-red-500/40 bg-red-950/20' : isDark ? 'bg-zinc-900/60 hover:bg-zinc-900' : 'bg-white hover:bg-gray-50'
        }`}
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          <XIcon />
          X Spaces {spaces.isCapturing && <span className="text-red-400 text-xs">● LIVE</span>}
        </span>
        <span className="text-xs text-amber-500">Rozwiń plug-in →</span>
      </button>
    );
  }

  return (
    <div className={`rounded-2xl border overflow-hidden ${border} ${panelBg}`}>
      {/* Header */}
      <div
        className={`px-4 py-3 border-b flex items-center justify-between ${border} ${
          isDark ? 'bg-gradient-to-r from-black via-zinc-900 to-violet-950/40' : 'bg-gradient-to-r from-gray-100 to-violet-50'
        }`}
      >
        <div className="flex items-center gap-2">
          <XIcon />
          <span className="text-xs font-semibold uppercase tracking-[2px] text-amber-500">X Spaces Plug-in</span>
          {spaces.isCapturing && (
            <span className="flex items-center gap-1 text-[10px] text-red-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              REC {spaces.captureMode === 'tab' ? 'TAB' : 'MIC'}
            </span>
          )}
        </div>
        <div className="flex gap-2">
          {compact && (
            <button type="button" onClick={() => setExpanded(false)} className={`text-[10px] px-2 py-1 rounded-lg ${muted}`}>
              Zwiń
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRoutingGuide((v) => !v)}
            className={`text-[10px] px-2 py-1 rounded-lg border ${isDark ? 'border-white/15 hover:bg-white/10' : 'border-gray-300'}`}
          >
            Audio routing ?
          </button>
        </div>
      </div>

      {showRoutingGuide && (
        <div className={`px-4 py-3 text-xs leading-relaxed border-b ${border} ${isDark ? 'text-neutral-400 bg-zinc-900/50' : 'text-gray-600 bg-white'}`}>
          <strong className="text-amber-500">Wejście (słuchanie Spaces):</strong> Chrome → „Podłącz kartę Spaces” → wybierz kartę x.com/i/spaces → zaznacz{' '}
          <em>Udostępnij dźwięk karty</em>. Co ~12s fragment trafia do Whisper STT.
          <br />
          <strong className="text-amber-500 mt-1 inline-block">Wyjście (głos Casimira w Space):</strong> TTS odtwarza odpowiedź → routuj przez{' '}
          <em>VB-Cable / BlackHole / OBS</em> jako mikrofon w X Spaces. Lub odtwórz na głośniku przy mic hosta.
        </div>
      )}

      <div className="p-4 space-y-4">
        {/* Space URL */}
        <div className="flex gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://x.com/i/spaces/… lub ID"
            className={`flex-1 text-sm rounded-xl px-3 py-2 border focus:outline-none focus:border-amber-500/50 ${
              isDark ? 'bg-zinc-900 border-white/15 text-white' : 'bg-white border-gray-300'
            }`}
          />
          <button
            type="button"
            onClick={connectSpace}
            className="px-4 py-2 rounded-xl bg-white text-black text-sm font-semibold hover:bg-gray-100 shrink-0"
          >
            Połącz
          </button>
        </div>

        {lookupError && <div className="text-xs text-red-400">{lookupError}</div>}

        {spaceInfo && (
          <div className={`rounded-xl border p-3 ${isDark ? 'border-white/10 bg-zinc-900/60' : 'border-gray-200 bg-white'}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className={`text-sm font-medium truncate ${isDark ? 'text-white' : 'text-neutral-900'}`}>
                  {spaceInfo.title}
                </div>
                <div className={`text-xs mt-0.5 ${stateColor}`}>
                  {spaceInfo.state?.toUpperCase()}
                  {spaceInfo.participantCount != null && ` • ${spaceInfo.participantCount} uczestników`}
                  {spaceInfo.creator && ` • ${spaceInfo.creator}`}
                </div>
              </div>
              <a
                href={spaceInfo.joinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500 text-black text-xs font-bold hover:bg-amber-400"
              >
                Otwórz Space →
              </a>
            </div>
          </div>
        )}

        {/* Audio capture controls */}
        <div className="flex flex-wrap gap-2">
          {!spaces.isCapturing ? (
            <>
              <button
                type="button"
                onClick={spaces.startTabCapture}
                className={`px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all ${
                  isDark
                    ? 'border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300'
                    : 'border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-800'
                }`}
              >
                🎧 Podłącz kartę Spaces
              </button>
              <button
                type="button"
                onClick={spaces.startMicCapture}
                className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${
                  isDark ? 'border-white/15 hover:bg-white/10' : 'border-gray-300 hover:bg-gray-100'
                }`}
              >
                🎤 Mic (fallback)
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={spaces.stopCapture}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-red-600 hover:bg-red-500 text-white"
            >
              ⏹ Zatrzymaj przechwytywanie
            </button>
          )}
          {spaces.transcript.length > 0 && (
            <button
              type="button"
              onClick={spaces.clearTranscript}
              className={`px-3 py-2 rounded-xl text-xs ${muted} hover:underline`}
            >
              Wyczyść transkrypcję
            </button>
          )}
        </div>

        {(spaces.error || spaces.livePartial) && (
          <div className={`text-xs ${spaces.error ? 'text-red-400' : 'text-amber-400/80 italic'}`}>
            {spaces.error || spaces.livePartial}
          </div>
        )}

        {spaces.isCapturing && (
          <div className={`text-[10px] ${muted}`}>
            Chunki STT: {spaces.chunksProcessed} • Whisper co 12s • źródło: {spaces.captureMode === 'tab' ? 'karta X' : 'mikrofon'}
          </div>
        )}

        {/* Live transcript from Space */}
        {spaces.transcript.length > 0 && (
          <div>
            <div className="text-[10px] uppercase tracking-[2px] text-amber-500 font-semibold mb-2">
              Transkrypcja ze Spaces
            </div>
            <div className={`max-h-48 overflow-auto space-y-2 rounded-xl border p-2 ${border}`}>
              {spaces.transcript.map((line) => (
                <div
                  key={line.id}
                  className={`group flex items-start justify-between gap-2 rounded-lg p-2 text-sm ${
                    isDark ? 'hover:bg-white/5' : 'hover:bg-gray-100'
                  }`}
                >
                  <p className={`flex-1 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`}>{line.text}</p>
                  <div className="flex gap-1 shrink-0 opacity-70 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => onQuestionFromSpace(line.text)}
                      className="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-400 text-[10px] font-bold hover:bg-amber-500/30"
                      title="Wyślij do Rady Pięciu"
                    >
                      → Rada
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* TTS output hint */}
      <div className={`px-4 py-3 border-t text-[10px] ${border} ${muted}`}>
        Odpowiedź Casimira: użyj <strong className="text-amber-500">Odsłuchaj (TTS)</strong> w edytorze → routuj audio do mikrofonu Spaces
        {isPlayingTts && <span className="ml-2 text-emerald-400 animate-pulse">▶ odtwarzanie…</span>}
      </div>
    </div>
  );
};