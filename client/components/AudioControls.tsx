import React from 'react';

interface Props {
  isDark: boolean;
  isListening: boolean;
  isRecording: boolean;
  isPlaying: boolean;
  interimTranscript: string;
  speechError: string | null;
  hasWebSpeech: boolean;
  onMicLive: () => void;
  onMicStop: () => void;
  onRecordStart: () => void;
  onRecordStop: () => void;
  onPlayPreview: () => void;
  onStopPlayback: () => void;
  canPreview: boolean;
}

export const AudioControls: React.FC<Props> = ({
  isDark,
  isListening,
  isRecording,
  isPlaying,
  interimTranscript,
  speechError,
  hasWebSpeech,
  onMicLive,
  onMicStop,
  onRecordStart,
  onRecordStop,
  onPlayPreview,
  onStopPlayback,
  canPreview,
}) => {
  const btn = (active: boolean, color: string) =>
    `px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
      active
        ? `${color} text-white border-transparent`
        : isDark
          ? 'border-white/15 hover:bg-white/10 text-white/80'
          : 'border-gray-300 hover:bg-gray-100 text-gray-700'
    }`;

  return (
    <div className={`rounded-2xl border p-3 ${isDark ? 'border-white/10 bg-black/30' : 'border-gray-200 bg-gray-50'}`}>
      <div className="text-[10px] uppercase tracking-[2px] text-amber-500 font-semibold mb-2">Audio</div>

      <div className="flex flex-wrap gap-2">
        {hasWebSpeech && (
          <button
            type="button"
            onClick={isListening ? onMicStop : onMicLive}
            className={btn(isListening, 'bg-red-600')}
            title="Web Speech API — natychmiastowa transkrypcja (Chrome)"
          >
            {isListening ? '⏹ Zatrzymaj' : '🎤 Mów (live)'}
          </button>
        )}

        <button
          type="button"
          onClick={isRecording ? onRecordStop : onRecordStart}
          className={btn(isRecording, 'bg-violet-600')}
          title="Nagraj → Whisper (OpenRouter)"
        >
          {isRecording ? '⏹ Wyślij do Whisper' : '🔴 Nagraj (Whisper)'}
        </button>

        {canPreview && (
          <button
            type="button"
            onClick={isPlaying ? onStopPlayback : onPlayPreview}
            className={btn(isPlaying, 'bg-emerald-600')}
            title="ElevenLabs TTS — podgląd głosu Casimira"
          >
            {isPlaying ? '⏹ Stop' : '🔊 Odsłuchaj (TTS)'}
          </button>
        )}
      </div>

      {interimTranscript && (
        <div className={`mt-2 text-sm italic ${isDark ? 'text-amber-300/70' : 'text-amber-700'}`}>
          {interimTranscript}…
        </div>
      )}

      {speechError && <div className="mt-2 text-xs text-red-400">{speechError}</div>}

      <div className={`mt-2 text-[10px] ${isDark ? 'text-neutral-600' : 'text-gray-400'}`}>
        STT: Web Speech (live) + Whisper via OpenRouter • TTS: ElevenLabs multilingual v2
      </div>
    </div>
  );
};