import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function useSpeechSynthesisFr() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const stop = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  const toggleSpeak = useCallback(
    (id: string, text: string) => {
      setSpeechError(null);
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setSpeechError('La synthèse vocale n’est pas disponible sur ce navigateur.');
        return;
      }

      if (speakingId === id) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        return;
      }

      const cleaned = text.trim();
      if (!cleaned) {
        setSpeechError('Aucun texte à écouter pour le moment.');
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = 'fr-FR';
      utterance.rate = 0.95;

      const voices = window.speechSynthesis.getVoices();
      const frenchVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('fr-fr')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('fr'));
      if (frenchVoice) {
        utterance.voice = frenchVoice;
      }

      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => {
        setSpeakingId(null);
      };

      setSpeakingId(id);
      window.speechSynthesis.speak(utterance);
    },
    [speakingId]
  );

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return { speakingId, speechError, toggleSpeak, stop };
}

export function useSpeechDictationFr() {
  const [listeningId, setListeningId] = useState<string | null>(null);
  const [dictationError, setDictationError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const stopDictation = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors when already inactive
      }
      recognitionRef.current = null;
    }
    setListeningId(null);
  }, []);

  const toggleDictation = useCallback(
    (id: string, onTranscript: (spokenText: string) => void) => {
      setDictationError(null);

      if (listeningId === id) {
        stopDictation();
        return;
      }

      stopDictation();

      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setDictationError(
          'La dictée vocale n’est pas prise en charge par ce navigateur. Vous pouvez saisir votre texte directement.'
        );
        return;
      }

      try {
        const recognition = new Ctor();
        recognition.lang = 'fr-FR';
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
          let finalText = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const res = event.results[i];
            if (res.isFinal && res[0]) {
              finalText += res[0].transcript;
            }
          }
          if (finalText.trim()) {
            onTranscript(finalText.trim());
          }
        };

        recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setDictationError('Accès au microphone refusé. Autorisez le micro dans votre navigateur.');
          } else if (event.error === 'no-speech') {
            setDictationError('Aucune voix détectée. Essayez de parler un peu plus près du micro.');
          } else {
            setDictationError('La dictée vocale a été interrompue.');
          }
          setListeningId(null);
          recognitionRef.current = null;
        };

        recognition.onend = () => {
          setListeningId(null);
          recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        setListeningId(id);
        recognition.start();
      } catch {
        setDictationError('Impossible de démarrer la dictée vocale sur cet appareil.');
        setListeningId(null);
      }
    },
    [listeningId, stopDictation]
  );

  useEffect(() => {
    return () => {
      stopDictation();
    };
  }, [stopDictation]);

  return { listeningId, dictationError, toggleDictation, stopDictation };
}
