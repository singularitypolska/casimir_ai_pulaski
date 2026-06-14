import { useState, useCallback, useRef, useEffect } from 'react';
import { synthesizeSpeech, transcribeUpload } from '../api';

function getSpeechRecognition(): (new () => SpeechRecognition) | null {
  const w = window as Window & {
    SpeechRecognition?: new () => SpeechRecognition;
    webkitSpeechRecognition?: new () => SpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useSpeech() {
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const startListening = useCallback(
    (onResult: (text: string) => void) => {
      const SR = getSpeechRecognition();
      if (!SR) {
        setSpeechError('Przeglądarka nie obsługuje rozpoznawania mowy. Użyj Chrome lub nagraj audio.');
        return;
      }

      setSpeechError(null);
      const recognition = new SR();
      recognition.lang = 'pl-PL';
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let interim = '';
        let final = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) final += t;
          else interim += t;
        }
        setInterimTranscript(interim);
        if (final.trim()) {
          onResult(final.trim());
          stopListening();
        }
      };

      recognition.onerror = () => {
        setSpeechError('Błąd rozpoznawania mowy');
        setIsListening(false);
      };

      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    },
    [stopListening],
  );

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setSpeechError(null);
    } catch {
      setSpeechError('Brak dostępu do mikrofonu');
    }
  }, []);

  const stopRecordingAndTranscribe = useCallback(async (): Promise<string | null> => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return null;

    return new Promise((resolve) => {
      recorder.onstop = async () => {
        setIsRecording(false);
        recorder.stream.getTracks().forEach((t) => t.stop());

        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (blob.size < 100) {
          setSpeechError('Nagranie za krótkie');
          resolve(null);
          return;
        }

        try {
          const result = await transcribeUpload(blob);
          resolve(result.text);
        } catch (e: unknown) {
          setSpeechError((e as Error).message || 'Transkrypcja nieudana');
          resolve(null);
        }
      };
      recorder.stop();
    });
  }, []);

  const playTts = useCallback(async (text: string) => {
    if (!text.trim()) return;

    setSpeechError(null);

    try {
      const { audioPath } = await synthesizeSpeech(text);
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(audioPath);
      audioRef.current = audio;
      audio.onended = () => setIsPlaying(false);
      audio.onerror = () => {
        setIsPlaying(false);
        fallbackBrowserTts(text);
      };
      setIsPlaying(true);
      await audio.play();
    } catch {
      fallbackBrowserTts(text);
    }
  }, []);

  const fallbackBrowserTts = (text: string) => {
    if (!window.speechSynthesis) {
      setSpeechError('TTS niedostępne');
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pl-PL';
    u.onend = () => setIsPlaying(false);
    setIsPlaying(true);
    window.speechSynthesis.speak(u);
  };

  const stopPlayback = useCallback(() => {
    audioRef.current?.pause();
    window.speechSynthesis?.cancel();
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      mediaRecorderRef.current?.stream?.getTracks().forEach((t) => t.stop());
      audioRef.current?.pause();
    };
  }, []);

  return {
    isListening,
    interimTranscript,
    isRecording,
    isPlaying,
    speechError,
    startListening,
    stopListening,
    startRecording,
    stopRecordingAndTranscribe,
    playTts,
    stopPlayback,
    hasWebSpeech: !!getSpeechRecognition(),
  };
}