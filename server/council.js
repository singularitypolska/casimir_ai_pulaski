/**
 * Rada Pięciu — parallel council consult with optional streaming callbacks
 */

import { chatCompletion } from './openrouter.js';
import { xaiChatCompletion, resolveXaiModel } from './xai.js';

const STRATEGIC_MARKER = '[[STRATEGIC_REACH_ANALYSIS]]';

const STRATEGIC_SYSTEM =
  'Jesteś członkiem Rady Pięciu: strategicznego sztabu operacyjnego Singularity Polska (partia) oraz Cashmir AI Pułaski (AI kandydat na Prezydenta Krakowa 2026).\n\nTwoje zadanie: na podstawie DANYCH O ZASIĘGU MEDIALNYM sformułować KONKRETNE NASTĘPNE INSTRUKCJE dla dowództwa.\n\nZasady:\n- ZAWSZE po polsku.\n- Struktura: 4-7 punktów akcji. Każdy punkt: CO, KTO, GDZIE, KPI.\n- Zero frazesów. Tylko wykonalne kroki w 2026.\n- Ton: dowódca sztabu.\n\nPytanie/analiza:\n';

function isStrategicQuestion(question) {
  return question.includes(STRATEGIC_MARKER) || question.includes('ANALIZA ZASIĘGU MEDIALNEGO');
}

function buildDemoResponses(config, question, strategic) {
  if (strategic) {
    const mocks = [
      '1. X: @AIPulaski — 3 posty „Szukamy twarzy” z licznikiem podpisów. KPI: +40 wejść/dzień z QR. 2. Street: 200 QR w Nowej Hucie. 3. Live: pytanie o 3000 podpisów w 14 dni. 4. Singularity: post z danymi odwiedzających manifest.',
      '1. Wzmocnić /manifest-cashmira i /cashmir (60%+ ruchu). 2. Cashmir: prośba o 15s nagrania „dlaczego podpisujesz”. 3. SingularityPL: wątek o dzielnicach. 4. QR: cel 500 skanów/tydzień.',
      '1. Z N zgłoszeń twarzy — 2-3 plakaty testowe. 2. Cashmir: codziennie 1 cytat z manifestu. 3. Rynk: tablet + QR w weekendy. 4. Singularity: linkuj smog/Airbnb do manifestu.',
      '1. Tracking konwersji manifest. 2. Cashmir: „decyzja dnia” po każdej Radzie. 3. Priorytet treści: manifest > home. 4. Live Q&A z Radą 1×/tydzień.',
      '1. Po 500 podpisach: faza 2 — 5 twarzy pilotowych. 2. Cross-post street QR. 3. /find-the-face ranking. 4. KPI: +15% IP z Krakowa, +80 podpisów.',
    ];
    return config.advisors.map((adv, idx) => ({
      advisorId: adv.id,
      label: adv.label,
      provider: adv.provider,
      model: adv.model,
      answer: mocks[idx] || mocks[0],
      status: 'done',
    }));
  }

  const q = question.toLowerCase();
  const base = [
    `W sprawie „${question}”: Kraków potrzebuje pilotażu opartego na danych. 6-miesięczny eksperyment w jednej dzielnicy z jasnymi KPI i publicznym dashboardem AI.`,
    `Zachowajmy równowagę między mieszkańcami a miastem. Limity grup, opłaty celowe, 100% wpływów na dzielnice najbardziej dotknięte.`,
    `Da się w tej kadencji. Jedna miejska aplikacja AI + uproszczone dotacje + weryfikacja efektów. Mniej papierologii, więcej mierzalnych ton PM2.5 mniej.`,
    `Transparentność: każda decyzja powyżej progu w otwartych danych w 48h. Mieszkańcy i niezależne AI kontrolują wydatki na żywo.`,
    `Zrównoważona mobilność: tramwaje, drogi rowerowe, AI do ruchu. Miasto dla ludzi, którzy tu mieszkają.`,
  ];

  return config.advisors.map((adv, idx) => {
    let answer = base[idx] || base[0];
    if (q.includes('smog') || q.includes('piece') || q.includes('powietrze')) answer = base[2];
    if (q.includes('turyst') || q.includes('airbnb')) answer = base[1];
    if (q.includes('komunik') || q.includes('tramwaj')) answer = base[4];
    return {
      advisorId: adv.id,
      label: adv.label,
      provider: adv.provider,
      model: adv.model,
      answer,
      status: 'done',
    };
  });
}

async function callAdvisor(adv, systemPrompt, userMessage, config, apiKey, strategic, xaiApiKey) {
  const maxTokens = config.requestParams?.maxTokens || 420;
  const temperature = config.requestParams?.temperature ?? 0.72;
  const messages = [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: strategic
        ? 'Podaj zestaw następnych instrukcji operacyjnych na podstawie danych.'
        : userMessage,
    },
  ];

  const useDirectXai = adv.id === 'grok' && xaiApiKey;
  const answer = useDirectXai
    ? await xaiChatCompletion({
        apiKey: xaiApiKey,
        model: resolveXaiModel(adv, config),
        messages,
        maxTokens,
        temperature,
        baseURL: config.xai?.baseURL,
      })
    : await chatCompletion({
        apiKey,
        model: adv.model,
        messages,
        config,
        maxTokens,
        temperature,
      });

  return {
    advisorId: adv.id,
    label: adv.label,
    provider: adv.provider,
    model: adv.model,
    answer: answer || '(brak odpowiedzi)',
    status: 'done',
  };
}

/**
 * Consult Rada Pięciu. Optional onEvent for real-time UI updates.
 * @param {object} opts
 * @param {import('../types/index.ts').CasimirConfig} opts.config
 * @param {string} opts.question
 * @param {boolean} [opts.demo]
 * @param {(event: import('../types/index.ts').CouncilStreamEvent) => void} [opts.onEvent]
 */
export async function consultCouncil({ config, question, demo, onEvent, apiKey, xaiApiKey }) {
  const trimmedQ = (question || '').trim();
  if (trimmedQ.length < 3) {
    throw new Error('Question too short');
  }

  const strategic = isStrategicQuestion(trimmedQ);
  const useDemo = demo === true || !apiKey;
  const entryId = Date.now().toString(36);

  onEvent?.({ type: 'session_start', entryId, question: trimmedQ, demo: useDemo });

  let responses = [];

  if (useDemo) {
    responses = buildDemoResponses(config, trimmedQ, strategic);
    for (const adv of config.advisors) {
      onEvent?.({ type: 'advisor_start', advisorId: adv.id, label: adv.label, provider: adv.provider });
    }
    for (const resp of responses) {
      onEvent?.({ type: 'advisor_done', response: resp });
    }
  } else {
    const base = strategic && STRATEGIC_SYSTEM ? STRATEGIC_SYSTEM : config.systemPrompt;
    const systemPrompt = base + trimmedQ;

    const tasks = config.advisors.map(async (adv) => {
      onEvent?.({ type: 'advisor_start', advisorId: adv.id, label: adv.label, provider: adv.provider });
      try {
        const response = await callAdvisor(adv, systemPrompt, trimmedQ, config, apiKey, strategic, xaiApiKey);
        onEvent?.({ type: 'advisor_done', response });
        return response;
      } catch (err) {
        const response = {
          advisorId: adv.id,
          label: adv.label,
          provider: adv.provider,
          model: adv.model,
          answer: `Błąd: ${err.message || 'nie udało się pobrać odpowiedzi'}.`,
          error: true,
          status: 'error',
        };
        onEvent?.({ type: 'advisor_done', response });
        return response;
      }
    });

    responses = await Promise.all(tasks);
  }

  const entry = {
    id: entryId,
    question: trimmedQ,
    responses,
    timestamp: new Date().toISOString(),
    demo: useDemo,
    mode: strategic ? 'strategic' : 'qa',
  };

  onEvent?.({ type: 'session_complete', entry });
  return entry;
}

/** Write SSE frame */
export function writeSse(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}