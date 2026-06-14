/**
 * TTS — ElevenLabs eleven_multilingual_v2 (Polish)
 * Server-side generation with SHA256 cache
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export function getTtsFilename(text, voiceId) {
  const hash = crypto.createHash('sha256').update((text || '') + '|' + (voiceId || '')).digest('hex').slice(0, 16);
  return `tts_${hash}.mp3`;
}

/**
 * @param {object} opts
 * @param {string} opts.text
 * @param {string} [opts.voiceId]
 * @param {import('../types/index.ts').CasimirConfig} opts.config
 * @param {string} opts.ttsDir
 * @param {string} [opts.distTtsDir]
 * @param {string} opts.apiKey
 */
export async function generateTts({ text, voiceId, config, ttsDir, distTtsDir, apiKey }) {
  if (!apiKey) throw new Error('ELEVENLABS_API_KEY not set');

  const vid = voiceId || config.tts?.voiceId || 'pNInz6obpgDQGcFmaJgB';
  const model = config.tts?.model || 'eleven_multilingual_v2';
  const filename = getTtsFilename(text, vid);
  const publicPath = path.join(ttsDir, filename);

  if (fs.existsSync(publicPath)) {
    return { audioPath: `/tts/${filename}`, cached: true };
  }

  if (!fs.existsSync(ttsDir)) fs.mkdirSync(ttsDir, { recursive: true });

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(vid)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'audio/mpeg',
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: (text || '').trim(),
      model_id: model,
      voice_settings: {
        stability: 0.55,
        similarity_boost: 0.78,
        style: 0.0,
        use_speaker_boost: true,
      },
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`ElevenLabs ${resp.status} ${errText.slice(0, 120)}`);
  }

  const buffer = Buffer.from(await resp.arrayBuffer());
  fs.writeFileSync(publicPath, buffer);

  if (distTtsDir && fs.existsSync(path.dirname(distTtsDir))) {
    try {
      if (!fs.existsSync(distTtsDir)) fs.mkdirSync(distTtsDir, { recursive: true });
      fs.copyFileSync(publicPath, path.join(distTtsDir, filename));
    } catch {
      /* dist sync optional */
    }
  }

  return { audioPath: `/tts/${filename}`, cached: false };
}