/**
 * STT — OpenAI Whisper large-v3 via OpenRouter
 * Excellent Polish recognition; same API key as Rada Pięciu
 *
 * Client-side real-time STT uses Web Speech API (see client/hooks/useSpeech.ts)
 */

const WHISPER_MODEL = 'openai/whisper-large-v3';

/**
 * Transcribe audio buffer via OpenRouter Whisper
 * @param {object} opts
 * @param {Buffer} opts.audioBuffer
 * @param {string} opts.mimeType
 * @param {import('../types/index.ts').CasimirConfig} opts.config
 * @param {string} opts.apiKey
 * @param {boolean} [opts.demo]
 */
export async function transcribeAudio({ audioBuffer, mimeType, config, apiKey, demo }) {
  if (demo || !apiKey) {
    return {
      text: 'Tryb demo: ustaw OPENROUTER_API_KEY aby włączyć transkrypcję Whisper.',
      language: 'pl',
      provider: 'demo',
    };
  }

  const model = config.stt?.model || WHISPER_MODEL;
  const language = config.stt?.language || 'pl';

  // OpenRouter audio input via chat completions with input_audio
  const base64 = audioBuffer.toString('base64');
  const format = mimeType?.includes('webm') ? 'webm' : mimeType?.includes('wav') ? 'wav' : 'mp3';

  const baseURL = config.openrouter?.baseURL || 'https://openrouter.ai/api/v1/chat/completions';

  const resp = await fetch(baseURL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': config.openrouter?.referer || 'https://singularity-polska.pl',
      'X-Title': 'Casimir STT',
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Transkrybuj dokładnie to nagranie audio. Język: ${language}. Zwróć TYLKO czysty tekst transkrypcji, bez komentarzy.`,
            },
            {
              type: 'input_audio',
              input_audio: { data: base64, format },
            },
          ],
        },
      ],
    }),
  });

  if (!resp.ok) {
    const err = await resp.text().catch(() => '');
    throw new Error(`Whisper STT failed: ${resp.status} ${err.slice(0, 200)}`);
  }

  const data = await resp.json();
  const text = (data.choices?.[0]?.message?.content || '').trim();

  return {
    text: text || '(pusta transkrypcja)',
    language,
    provider: 'whisper-openrouter',
  };
}