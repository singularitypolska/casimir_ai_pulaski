/**
 * Casimir AI Pułaski — server submodule
 * Routes: consult, consult/stream (SSE), consolidate, stt, tts helpers
 */

import formidable from 'formidable';
import { consultCouncil, writeSse } from './council.js';
import { consolidateAnswers } from './consolidate.js';
import { generateTts } from './tts.js';
import { transcribeAudio } from './stt.js';
import { createHistoryStore } from './history.js';
import { lookupSpace } from './spaces.js';

const ROUTES = new Set([
  '/api/cashmir/consult',
  '/api/cashmir/consult/stream',
  '/api/cashmir/consolidate',
  '/api/cashmir/stt',
  '/api/cashmir/spaces/lookup',
]);

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk.toString(); });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function jsonResponse(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

/**
 * @param {object} deps
 * @param {() => import('../types/index.ts').CasimirConfig} deps.getConfig
 * @param {ReturnType<typeof createHistoryStore>} deps.history
 * @param {() => NodeJS.ProcessEnv} deps.getEnv
 * @param {string} deps.ttsDir
 * @param {string} [deps.distTtsDir]
 */
export function createCasimirSubmodule(deps) {
  const { getConfig, history, getEnv, ttsDir, distTtsDir } = deps;

  return {
    history,
    routes: ROUTES,
    shouldHandle: (pathname) => ROUTES.has(pathname),

    /** Returns true if request was handled */
    async handle(req, res, pathname) {
      if (!ROUTES.has(pathname)) return false;

      const config = getConfig();
      const env = getEnv();
      const openRouterKey = env.OPENROUTER_API_KEY;
      const xaiApiKey = env.XAI_API_KEY;
      const elevenKey = env.ELEVENLABS_API_KEY;

      // --- SSE streaming consult ---
      if (pathname === '/api/cashmir/consult/stream' && req.method === 'POST') {
        try {
          const body = await readBody(req);
          const { question, demo } = JSON.parse(body || '{}');

          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
            'Access-Control-Allow-Origin': '*',
          });

          const entry = await consultCouncil({
            config,
            question,
            demo,
            apiKey: openRouterKey,
            xaiApiKey,
            onEvent: (event) => {
              const type = event.type;
              writeSse(res, type, event);
            },
          });

          history.add(entry);
          res.end();
        } catch (err) {
          if (!res.headersSent) {
            jsonResponse(res, 500, { error: err.message || 'Stream consult failed' });
          } else {
            writeSse(res, 'error', { message: err.message || 'Stream failed' });
            res.end();
          }
        }
        return true;
      }

      // --- Batch consult (same engine, no stream) ---
      if (pathname === '/api/cashmir/consult' && req.method === 'POST') {
        try {
          const body = await readBody(req);
          const { question, demo } = JSON.parse(body || '{}');
          const entry = await consultCouncil({
            config,
            question,
            demo,
            apiKey: openRouterKey,
            xaiApiKey,
          });
          history.add(entry);
          jsonResponse(res, 200, { success: true, entry });
        } catch (err) {
          jsonResponse(res, err.message?.includes('short') ? 400 : 500, {
            error: err.message || 'Consult failed',
          });
        }
        return true;
      }

      // --- Consolidate ---
      if (pathname === '/api/cashmir/consolidate' && req.method === 'POST') {
        try {
          const body = await readBody(req);
          const { question, responses, consolidatorId, demo } = JSON.parse(body || '{}');
          if (!question || !responses?.length) {
            jsonResponse(res, 400, { error: 'Missing question or responses' });
            return true;
          }
          const result = await consolidateAnswers({
            config,
            question,
            responses,
            consolidatorId,
            apiKey: openRouterKey,
            demo: demo === true || !openRouterKey,
          });
          jsonResponse(res, 200, { success: true, ...result });
        } catch (err) {
          jsonResponse(res, 500, { error: err.message || 'Consolidate failed' });
        }
        return true;
      }

      // --- STT (multipart audio upload) ---
      if (pathname === '/api/cashmir/stt' && req.method === 'POST') {
        try {
          const form = formidable({ maxFileSize: 15 * 1024 * 1024, keepExtensions: true });
          const [fields, files] = await form.parse(req);
          const audioFile = files.audio?.[0] || files.file?.[0];

          if (!audioFile?.filepath) {
            jsonResponse(res, 400, { error: 'Missing audio file (field: audio)' });
            return true;
          }

          const fs = await import('fs');
          const buffer = fs.readFileSync(audioFile.filepath);
          const mimeType = audioFile.mimetype || 'audio/webm';

          const result = await transcribeAudio({
            audioBuffer: buffer,
            mimeType,
            config,
            apiKey: openRouterKey,
            demo: !openRouterKey,
          });

          try { fs.unlinkSync(audioFile.filepath); } catch { /* ignore */ }

          jsonResponse(res, 200, { success: true, ...result });
        } catch (err) {
          jsonResponse(res, 500, { error: err.message || 'STT failed' });
        }
        return true;
      }

      // --- X Spaces metadata lookup ---
      if (pathname === '/api/cashmir/spaces/lookup' && req.method === 'GET') {
        try {
          const id = new URL(req.url, `http://${req.headers.host}`).searchParams.get('id');
          if (!id) {
            jsonResponse(res, 400, { error: 'Missing id parameter' });
            return true;
          }
          const bearer =
            env.X_BEARER_TOKEN ||
            env.VITE_X_BEARER_TOKEN ||
            env.TWITTER_BEARER_TOKEN ||
            '';
          const info = await lookupSpace(id, bearer);
          jsonResponse(res, 200, { success: true, ...info });
        } catch (err) {
          jsonResponse(res, 500, { error: err.message || 'Spaces lookup failed' });
        }
        return true;
      }

      return false;
    },

    /** TTS helper exposed for broadcast integration */
    async synthesize(text, voiceId) {
      const config = getConfig();
      return generateTts({
        text,
        voiceId,
        config,
        ttsDir,
        distTtsDir,
        apiKey: getEnv().ELEVENLABS_API_KEY,
      });
    },
  };
}

export { createHistoryStore, consultCouncil, consolidateAnswers, generateTts, transcribeAudio };