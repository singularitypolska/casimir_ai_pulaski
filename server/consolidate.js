/**
 * Consolidation — one AI synthesizes the best of Rada Pięciu answers
 * Default consolidator: Claude (strong at merging perspectives)
 */

import { chatCompletion } from './openrouter.js';

const DEFAULT_CONSOLIDATE_PROMPT = `Jesteś głównym redaktorem odpowiedzi Casimira AI Pułaskiego — kandydata na Prezydenta Krakowa 2026.

Otrzymujesz pytanie oraz pięć wersji odpowiedzi od Rady Pięciu (różne modele AI).

Twoje zadanie:
- Zsyntetyzuj JEDNĄ najlepszą odpowiedź w głosie Casimira.
- Zachowaj najmocniejsze fakty, propozycje i krakowskie odniesienia z wszystkich wersji.
- Usuń powtórzenia i sprzeczności — wybierz spójną linię.
- Maksymalnie 170 słów. Po polsku.
- Zakończ jedną konkretną propozycją możliwą do wdrożenia w tym roku.
- NIE wspominaj o Radzie Pięciu, o AI doradcach ani o konsolidacji.
- Ton: spokojny autorytet, bez owijania w bawełnę.`;

function buildDemoConsolidation(question, responses) {
  const best = responses.find((r) => !r.error)?.answer || responses[0]?.answer || '';
  const snippet = best.slice(0, 120);
  return `Po przeanalizowaniu wszystkich perspektyw w sprawie „${question.slice(0, 60)}…": ${snippet}… To jest skonsolidowana pozycja Casimira — konkretna, mierzalna i gotowa do wdrożenia w Krakowie jeszcze w tej kadencji.`;
}

/**
 * @param {object} opts
 * @param {import('../types/index.ts').CasimirConfig} opts.config
 * @param {string} opts.question
 * @param {import('../types/index.ts').AdvisorResponse[]} opts.responses
 * @param {string} [opts.consolidatorId]
 * @param {string} [opts.apiKey]
 * @param {boolean} [opts.demo]
 */
export async function consolidateAnswers({ config, question, responses, consolidatorId, apiKey, demo }) {
  const valid = (responses || []).filter((r) => r.answer && !r.error);
  if (valid.length === 0) {
    throw new Error('No valid advisor responses to consolidate');
  }

  const targetId = consolidatorId || config.consolidate?.advisorId || 'claude';
  const advisor = config.advisors.find((a) => a.id === targetId) || config.advisors.find((a) => a.id === 'claude') || config.advisors[0];

  if (demo || !apiKey) {
    return {
      answer: buildDemoConsolidation(question, valid),
      consolidatorId: advisor.id,
      label: advisor.label,
      model: advisor.model,
      demo: true,
    };
  }

  const councilBlock = valid
    .map((r, i) => `--- ODPOWIEDŹ ${i + 1} (${r.label}) ---\n${r.answer}`)
    .join('\n\n');

  const systemPrompt = config.consolidate?.systemPrompt || DEFAULT_CONSOLIDATE_PROMPT;
  const userContent = `PYTANIE:\n${question}\n\nODPOWIEDZI RADY PIĘCIU:\n${councilBlock}\n\nNapisz jedną skonsolidowaną odpowiedź Casimira:`;

  const answer = await chatCompletion({
    apiKey,
    model: advisor.model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ],
    config,
    maxTokens: 500,
    temperature: 0.55,
    timeoutMs: 45000,
  });

  return {
    answer: answer || '(brak skonsolidowanej odpowiedzi)',
    consolidatorId: advisor.id,
    label: advisor.label,
    model: advisor.model,
    demo: false,
  };
}