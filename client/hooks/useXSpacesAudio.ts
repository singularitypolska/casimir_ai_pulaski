import { useState, useCallback, useRef, useEffect } from 'react';
import { transcribeUpload } from '../api';

export interface SpacesTranscriptLine {
  id: string;
  text: string;
  timestamp: string;
  source: 'tab-capture' | 'mic';
}

const CHUNK_MS = 12_000;
const MIN_BLOB_BYTES = 2000;

/**
 * Capture audio from an X Spaces browser tab (getDisplayMedia) or operator mic,
 * chunk it, and transcribe via Whisper STT.
 */
export function useXSpacesAudio() {
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureMode, setCaptureMode] = useState<'tab' | 'mic' | null>(null);
  const [transcript, setTranscript] = useState<SpacesTranscriptLine[]>([]);
  const [livePartial, setLivePartial] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [chunksProcessed, setChunksProcessed] = useState(0);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunkTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const processingRef = useRef(false);

  const appendTranscript = useCallback((text: string, source: 'tab-capture' | 'mic') => {
    const cleaned = text.trim();
    if (!cleaned || cleaned.length < 4) return;

    setTranscript((prev) => {
      const last = prev[0]?.text;
      if (last && cleaned.startsWith(last.slice(0, 20))) return prev;
      return [
        {
          id: `sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          text: cleaned,
          timestamp: new Date().toISOString(),
          source,
        },
        ...prev,
      ].slice(0, 40);
    });
  }, []);

  const processChunk = useCallback(
    async (blob: Blob, source: 'tab-capture' | 'mic') => {
      if (blob.size < MIN_BLOB_BYTES || processingRef.current) return;
      processingRef.current = true;
      setLivePartial('Transkrybuję fragment Spaces…');

      try {
        const result = await transcribeUpload(blob, `spaces_chunk_${Date.now()}.webm`);
        if (result.text && result.text.length > 3) {
          appendTranscript(result.text, source);
          setChunksProcessed((n) => n + 1);
        }
      } catch (e: unknown) {
        setError((e as Error).message || 'STT chunk failed');
      } finally {
        processingRef.current = false;
        setLivePartial('');
      }
    },
    [appendTranscript],
  );

  const flushRecorder = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== 'recording') return;

    recorder.requestData();
    const blobs = [...chunksRef.current];
    chunksRef.current = [];
    if (blobs.length > 0) {
      const blob = new Blob(blobs, { type: 'audio/webm' });
      const mode = captureMode || 'tab';
      processChunk(blob, mode === 'mic' ? 'mic' : 'tab-capture');
    }
  }, [captureMode, processChunk]);

  const startCapture = useCallback(
    async (mode: 'tab' | 'mic') => {
      stopCapture();

      setError(null);
      setCaptureMode(mode);

      try {
        let stream: MediaStream;

        if (mode === 'tab') {
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: {
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            } as MediaTrackConstraints,
          });
          stream.getVideoTracks().forEach((t) => t.stop());
          if (stream.getAudioTracks().length === 0) {
            stream.getTracks().forEach((t) => t.stop());
            throw new Error('Brak audio z karty. Udostępnij kartę X Spaces i zaznacz „Udostępnij dźwięk karty”.');
          }
        } else {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
            },
          });
        }

        streamRef.current = stream;
        chunksRef.current = [];

        const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm';

        const recorder = new MediaRecorder(stream, { mimeType: mime });
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };

        recorderRef.current = recorder;
        recorder.start(1000);
        setIsCapturing(true);

        chunkTimerRef.current = setInterval(flushRecorder, CHUNK_MS);
      } catch (e: unknown) {
        setError((e as Error).message || 'Nie udało się przechwycić audio');
        setIsCapturing(false);
        setCaptureMode(null);
      }
    },
    [flushRecorder],
  );

  const stopCapture = useCallback(() => {
    if (chunkTimerRef.current) {
      clearInterval(chunkTimerRef.current);
      chunkTimerRef.current = null;
    }

    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        /* ignore */
      }
    }
    recorderRef.current = null;

    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    setIsCapturing(false);
    setCaptureMode(null);
    setLivePartial('');
  }, []);

  const clearTranscript = useCallback(() => setTranscript([]), []);

  useEffect(() => () => stopCapture(), [stopCapture]);

  return {
    isCapturing,
    captureMode,
    transcript,
    livePartial,
    error,
    chunksProcessed,
    startTabCapture: () => startCapture('tab'),
    startMicCapture: () => startCapture('mic'),
    stopCapture,
    clearTranscript,
    appendTranscript,
  };
}