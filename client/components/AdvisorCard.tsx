import React from 'react';
import type { AdvisorResponse } from '../../types';

interface Props {
  response: AdvisorResponse;
  isDark: boolean;
  onSelect: (answer: string, label: string) => void;
  selected?: boolean;
}

const STATUS_DOT: Record<string, string> = {
  pending: 'bg-neutral-500 animate-pulse',
  running: 'bg-amber-400 animate-pulse',
  done: 'bg-emerald-500',
  error: 'bg-red-500',
};

export const AdvisorCard: React.FC<Props> = ({ response, isDark, onSelect, selected }) => {
  const status = response.status || (response.error ? 'error' : response.answer ? 'done' : 'pending');
  const border = selected
    ? 'border-amber-500 ring-1 ring-amber-500/40'
    : isDark
      ? 'border-white/10 hover:border-amber-500/30'
      : 'border-gray-200 hover:border-amber-300';

  const cardBg = isDark ? 'bg-zinc-900/80' : 'bg-white';

  return (
    <div className={`rounded-2xl border p-4 transition-all ${border} ${cardBg}`}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[status] || STATUS_DOT.pending}`} />
          <div className="min-w-0">
            <div className={`font-semibold text-sm truncate ${isDark ? 'text-white' : 'text-neutral-900'}`}>
              {response.label}
            </div>
            <div className={`text-[11px] ${isDark ? 'text-neutral-500' : 'text-gray-500'}`}>
              {response.provider}
            </div>
          </div>
        </div>

        {status === 'done' && !response.error && (
          <button
            type="button"
            onClick={() => onSelect(response.answer, response.label)}
            className={`shrink-0 px-4 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              selected
                ? 'bg-amber-500 text-black'
                : isDark
                  ? 'bg-white/10 hover:bg-white/20 text-white'
                  : 'bg-amber-100 hover:bg-amber-200 text-amber-900'
            }`}
          >
            {selected ? '✓ Wybrane' : 'Wybierz'}
          </button>
        )}
      </div>

      <div
        className={`text-[14px] leading-relaxed whitespace-pre-wrap min-h-[2.5rem] ${
          response.error
            ? 'text-red-400'
            : status === 'running'
              ? isDark
                ? 'text-amber-300/60 italic'
                : 'text-amber-600/70 italic'
              : isDark
                ? 'text-neutral-300'
                : 'text-neutral-700'
        }`}
      >
        {response.answer || (status === 'pending' ? 'Oczekuje…' : '…')}
      </div>
    </div>
  );
};