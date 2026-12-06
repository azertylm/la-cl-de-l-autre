import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AMBIANCE_OPTIONS, buildDialogueKey } from './prompt';
import { useAlphabetteSync } from './hooks/useAlphabetteSync';
import { useSpeechDictationFr, useSpeechSynthesisFr } from './hooks/useSpeech';
import {
  AI_PROVIDERS,
  type AIProviderId,
  type ChatMessage,
  sendRealAIRequest,
} from './services/aiProviders';

const STORAGE_KEYS = {
  ambiance: 'lcla_ambiance_v1',
  idea: 'lcla_idea_v1',
  souvenir: 'lcla_souvenir_v1',
  provider: 'lcla_api_provider_v1',
  model: 'lcla_api_model_v1',
  apiKey: 'lcla_api_key_v1',
  chat: 'lcla_api_chat_v1',
} as const;

function readStorage(key: string, fallback = ''): string {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (value === '') {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore quota or private-browsing storage restrictions
  }
}

function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 500);
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

const EXTERNAL_ASSISTANTS = [
  {
    name: 'Le Chat (Mistral)',
    subtitle: 'IA française · Recommandée',
    url: 'https://chat.mistral.ai/chat',
    recommended: true,
  },
  {
    name: 'Google Gemini',
    subtitle: 'Ouvrir dans un onglet',
    url: 'https://gemini.google.com/app',
    recommended: false,
  },
  {
    name: 'ChatGPT',
    subtitle: 'Ouvrir dans un onglet',
    url: 'https://chatgpt.com/',
    recommended: false,
  },
  {
    name: 'Claude',
    subtitle: 'Ouvrir dans un onglet',
    url: 'https://claude.ai/new',
    recommended: false,
  },
];

const SAGA_VOLUMES = [
  { tome: 'Tome 1', title: 'Le Miracle du Caillou Bleu', current: false },
  { tome: 'Tome 2', title: 'Le retour est un aller simple', current: false },
  { tome: 'Tome 3', title: 'La clé de l’autre', current: true },
];

export default function App() {
  const { isDark, isBig } = useAlphabetteSync();
  const { speakingId, speechError, toggleSpeak } = useSpeechSynthesisFr();
  const { listeningId, dictationError, toggleDictation } = useSpeechDictationFr();

  // Step 1: Optional customization
  const [ambiance, setAmbiance] = useState<string>(() => readStorage(STORAGE_KEYS.ambiance, 'libre'));
  const [userIdea, setUserIdea] = useState<string>(() => readStorage(STORAGE_KEYS.idea, ''));

  // Step 2: Key copy & spoiler-protected preview (CLOSED by default)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);

  // Step 3: Optional BYOK direct chat (CLOSED by default)
  const [isAdvancedOpen, setIsAdvancedOpen] = useState<boolean>(false);
  const [provider, setProvider] = useState<AIProviderId>(() => {
    const saved = readStorage(STORAGE_KEYS.provider, 'openrouter') as AIProviderId;
    return AI_PROVIDERS.some((p) => p.id === saved) ? saved : 'openrouter';
  });
  const [model, setModel] = useState<string>(() => {
    const saved = readStorage(STORAGE_KEYS.model, '');
    if (saved) return saved;
    const savedProv = readStorage(STORAGE_KEYS.provider, 'openrouter') as AIProviderId;
    return (AI_PROVIDERS.find((p) => p.id === savedProv) || AI_PROVIDERS[0]).defaultModel;
  });
  const [apiKey, setApiKey] = useState<string>(() => readStorage(STORAGE_KEYS.apiKey, ''));
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    try {
      const raw = readStorage(STORAGE_KEYS.chat, '');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [replyInput, setReplyInput] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Step 4: Private Souvenir
  const [souvenir, setSouvenir] = useState<string>(() => readStorage(STORAGE_KEYS.souvenir, ''));
  const [souvenirSavedNote, setSouvenirSavedNote] = useState<string>('');

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const fullDialogueKey = useMemo(
    () => buildDialogueKey(ambiance, userIdea),
    [ambiance, userIdea]
  );

  // Persist user preferences locally only
  useEffect(() => {
    writeStorage(STORAGE_KEYS.ambiance, ambiance);
  }, [ambiance]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.idea, userIdea);
  }, [userIdea]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.souvenir, souvenir);
  }, [souvenir]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.provider, provider);
  }, [provider]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.model, model);
  }, [model]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.apiKey, apiKey);
  }, [apiKey]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.chat, chatMessages.length > 0 ? JSON.stringify(chatMessages) : '');
  }, [chatMessages]);

  useEffect(() => {
    if (chatMessages.length > 0) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [chatMessages.length]);

  const activeProviderMeta = useMemo(
    () => AI_PROVIDERS.find((p) => p.id === provider) || AI_PROVIDERS[0],
    [provider]
  );

  const handleProviderChange = (nextProvider: AIProviderId) => {
    setProvider(nextProvider);
    const meta = AI_PROVIDERS.find((p) => p.id === nextProvider);
    if (meta) {
      setModel(meta.defaultModel);
    }
    setApiError(null);
  };

  const handleCopyKey = async () => {
    const ok = await copyToClipboard(fullDialogueKey);
    setCopyStatus(ok ? 'copied' : 'error');
    window.setTimeout(() => setCopyStatus('idle'), 3500);
  };

  const handleStartDirectChat = async () => {
    setApiError(null);
    setIsSending(true);
    const initialHistory: ChatMessage[] = [{ role: 'user', content: fullDialogueKey }];
    try {
      const assistantReply = await sendRealAIRequest({
        provider,
        model,
        apiKey,
        messages: initialHistory,
      });
      setChatMessages([...initialHistory, { role: 'assistant', content: assistantReply }]);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Impossible de contacter ce fournisseur d’IA pour le moment.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSendReply = async () => {
    const text = replyInput.trim();
    if (!text || isSending) return;

    setApiError(null);
    setIsSending(true);
    const nextHistory: ChatMessage[] = [...chatMessages, { role: 'user', content: text }];
    setChatMessages(nextHistory);
    setReplyInput('');

    try {
      const assistantReply = await sendRealAIRequest({
        provider,
        model,
        apiKey,
        messages: nextHistory,
      });
      setChatMessages([...nextHistory, { role: 'assistant', content: assistantReply }]);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Une erreur est survenue lors de l’envoi de votre réponse.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleResetChat = () => {
    setChatMessages([]);
    setReplyInput('');
    setApiError(null);
  };

  const latestAssistantMessage = useMemo(() => {
    for (let i = chatMessages.length - 1; i >= 0; i -= 1) {
      if (chatMessages[i].role === 'assistant') return chatMessages[i].content;
    }
    return '';
  }, [chatMessages]);

  const formatChatTranscript = () => {
    const header = [
      'LA CLÉ DE L’AUTRE — MA CINQUIÈME FIN',
      'Cycle du Caillou Bleu · Tome 3 · Valentin Richaud',
      '==================================================',
      '',
    ].join('\n');

    const body = chatMessages
      .slice(1)
      .map((msg) =>
        msg.role === 'assistant'
          ? `Récit :\n${msg.content}`
          : `Vous :\n${msg.content}`
      )
      .join('\n\n---\n\n');

    return `${header}${body}\n`;
  };

  const handleExportChat = () => {
    if (chatMessages.length < 2) return;
    const transcript = formatChatTranscript();
    downloadTextFile('la-cle-de-lautre-ma-5e-fin.txt', transcript);
    if (!souvenir.trim()) {
      setSouvenir(transcript);
      setSouvenirSavedNote('Copié aussi dans votre espace souvenir ci-dessous.');
      window.setTimeout(() => setSouvenirSavedNote(''), 4000);
    }
  };

  const handleDownloadSouvenir = () => {
    const content = souvenir.trim();
    if (!content) return;
    const fileContent = [
      'LA CLÉ DE L’AUTRE — MA CINQUIÈME FIN',
      'Cycle du Caillou Bleu · Tome 3 · Valentin Richaud',
      '==================================================',
      '',
      content,
      '',
    ].join('\n');
    downloadTextFile('la-cle-de-lautre-souvenir.txt', fileContent);
  };

  const visibleChatMessages = chatMessages.slice(1);

  return (
    <div
      id="top"
      data-literary-theme={isDark ? 'dark' : 'light'}
      data-literary-big={isBig ? 'true' : 'false'}
      className="min-h-screen w-full transition-colors duration-200"
      style={{ backgroundColor: 'var(--paper-bg)', color: 'var(--ink-primary)' }}
    >
      <main className="literary-main mx-auto w-full max-w-[780px] px-4 pt-8 pb-16 sm:px-6 sm:pt-12 sm:pb-20">
        {/* ============================================================
            OUVERTURE LITTÉRAIRE — HERO
        ============================================================ */}
        <header className="mb-10 text-center sm:mb-12">
          {/* Literary doorway emblem in antique gold #b8862b */}
          <div className="mb-5 flex justify-center" aria-hidden="true">
            <svg
              width="54"
              height="62"
              viewBox="0 0 54 62"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="opacity-90"
            >
              <path
                d="M9 58V24C9 14.0589 17.0589 6 27 6C36.9411 6 45 14.0589 45 24V58"
                stroke="#b8862b"
                strokeWidth="1.5"
              />
              <path
                d="M15 58V25C15 18.3726 20.3726 13 27 13C33.6274 13 39 18.3726 39 25V58"
                stroke="#b8862b"
                strokeWidth="1"
                strokeOpacity="0.55"
              />
              <line x1="4" y1="58" x2="50" y2="58" stroke="#b8862b" strokeWidth="1.2" />
              <circle cx="27" cy="29" r="3.5" stroke="#b8862b" strokeWidth="1.4" />
              <line x1="27" y1="32.5" x2="27" y2="45" stroke="#b8862b" strokeWidth="1.4" strokeLinecap="round" />
              <line x1="27" y1="39.5" x2="31" y2="39.5" stroke="#b8862b" strokeWidth="1.4" strokeLinecap="round" />
              <line x1="27" y1="43" x2="30" y2="43" stroke="#b8862b" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </div>

          <p
            className="mb-2 text-[0.82em] font-medium tracking-[0.14em] uppercase"
            style={{ color: 'var(--accent-ink-light)' }}
          >
            Tome 3 — Cycle du Caillou Bleu
          </p>

          <h1
            className="font-literary mx-auto max-w-xl text-[2.1em] leading-[1.15] font-semibold tracking-tight sm:text-[2.65em]"
            style={{ textWrap: 'balance' }}
          >
            La clé de l’autre
          </h1>

          <p
            className="font-literary mt-2 text-[1.08em] italic"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Valentin Richaud
          </p>

          {/* Ornamental fleuron */}
          <div className="my-6 flex items-center justify-center gap-4" aria-hidden="true">
            <span className="h-px w-16 sm:w-24" style={{ backgroundColor: 'var(--accent-border)' }} />
            <span className="text-[1.1em] leading-none" style={{ color: 'var(--accent)' }}>
              ✦
            </span>
            <span className="h-px w-16 sm:w-24" style={{ backgroundColor: 'var(--accent-border)' }} />
          </div>

          <p
            className="mx-auto max-w-[60ch] text-[1.02em]"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Bienvenue devant la cinquième porte. Copiez la clé de dialogue préparée pour ce livre,
            puis ouvrez l’intelligence artificielle de votre choix pour inventer ensemble une fin
            qui n’appartient qu’à vous.
          </p>
        </header>

        {/* Global accessible voice/dictation alerts if triggered */}
        {(speechError || dictationError) && (
          <div
            role="status"
            className="mb-6 rounded-xl px-4 py-3 text-[0.92em]"
            style={{
              backgroundColor: 'var(--accent-soft)',
              border: '1px solid var(--accent-border)',
              color: 'var(--ink-primary)',
            }}
          >
            {dictationError || speechError}
          </div>
        )}

        <div className="space-y-8 sm:space-y-10">
          {/* ============================================================
              ÉTAPE 1 · FACULTATIF
          ============================================================ */}
          <section
            aria-labelledby="step-1-heading"
            className="paper-surface rounded-2xl p-5 sm:p-8"
          >
            <p
              className="mb-1.5 text-[0.8em] font-semibold tracking-[0.12em] uppercase"
              style={{ color: 'var(--accent-ink-light)' }}
            >
              Étape 1 · Facultatif
            </p>
            <h2
              id="step-1-heading"
              className="font-literary text-[1.45em] leading-snug font-semibold"
              style={{ textWrap: 'balance' }}
            >
              Choisissez la couleur de votre cinquième fin
            </h2>
            <p className="mt-2 text-[0.96em]" style={{ color: 'var(--ink-secondary)' }}>
              Vous pouvez copier la clé telle quelle, ou ajouter vos envies ci-dessous : elles
              seront automatiquement intégrées dans votre clé de dialogue.
            </p>

            {/* Ambiance selector */}
            <fieldset className="mt-6">
              <legend className="mb-3 block text-[0.95em] font-semibold">
                Ambiance souhaitée
              </legend>
              <div className="flex flex-wrap gap-2.5">
                {AMBIANCE_OPTIONS.map((option) => {
                  const selected = ambiance === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setAmbiance(option.id)}
                      className="literary-focus inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl px-4 py-2.5 text-left text-[0.94em] font-medium transition-all duration-150"
                      style={
                        selected
                          ? {
                              backgroundColor: 'var(--accent)',
                              color: '#16110a',
                              border: '1.5px solid var(--accent)',
                              fontWeight: 700,
                            }
                          : {
                              backgroundColor: 'var(--paper-subtle)',
                              color: 'var(--ink-primary)',
                              border: '1.5px solid var(--paper-border)',
                            }
                      }
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Personal idea input */}
            <div className="mt-6">
              <label
                htmlFor="user-idea-input"
                className="mb-2.5 block text-[0.95em] font-semibold"
              >
                Une idée, un détail ou une piste qui vous trotte en tête ?
              </label>
              <textarea
                id="user-idea-input"
                rows={3}
                value={userIdea}
                onChange={(e) => setUserIdea(e.target.value)}
                placeholder="Par exemple : un lieu précis, un personnage que vous aimeriez retrouver, une question restée en suspens…"
                className="literary-focus w-full resize-y rounded-xl px-4 py-3.5 text-[0.98em] transition-colors"
                style={{
                  backgroundColor: 'var(--paper-bg)',
                  color: 'var(--ink-primary)',
                  border: '1.5px solid var(--paper-border)',
                }}
              />

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    toggleDictation('idea', (spoken) =>
                      setUserIdea((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                    )
                  }
                  aria-pressed={listeningId === 'idea'}
                  className="literary-focus inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-[0.94em] font-semibold transition-colors"
                  style={
                    listeningId === 'idea'
                      ? {
                          backgroundColor: 'var(--accent)',
                          color: '#16110a',
                          border: '1.5px solid var(--accent)',
                        }
                      : {
                          backgroundColor: 'var(--paper-subtle)',
                          color: 'var(--ink-primary)',
                          border: '1.5px solid var(--paper-border)',
                        }
                  }
                >
                  {listeningId === 'idea' ? (
                    <>
                      <MicOff className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>Arrêter la dictée</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-5 w-5 shrink-0" style={{ color: 'var(--accent-ink-light)' }} aria-hidden="true" />
                      <span>Dicter mon idée</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setUserIdea('')}
                  disabled={!userIdea.trim()}
                  className="literary-focus inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-[0.94em] font-medium transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
                  style={{
                    backgroundColor: 'transparent',
                    color: 'var(--ink-secondary)',
                    border: '1.5px solid var(--paper-border)',
                  }}
                >
                  <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Effacer</span>
                </button>
              </div>
            </div>
          </section>

          {/* ============================================================
              ÉTAPE 2 · LA CLÉ DE DIALOGUE (PRIMARY FOCAL ANCHOR)
          ============================================================ */}
          <section
            aria-labelledby="step-2-heading"
            className="paper-surface rounded-2xl p-5 sm:p-8"
            style={{ borderColor: 'var(--accent-border)' }}
          >
            <p
              className="mb-1.5 text-[0.8em] font-semibold tracking-[0.12em] uppercase"
              style={{ color: 'var(--accent-ink-light)' }}
            >
              Étape 2 · La clé de dialogue
            </p>
            <h2
              id="step-2-heading"
              className="font-literary text-[1.45em] leading-snug font-semibold"
              style={{ textWrap: 'balance' }}
            >
              Copiez la clé prête à l’emploi
            </h2>
            <p className="mt-2 text-[0.96em]" style={{ color: 'var(--ink-secondary)' }}>
              Tout le contexte du livre y est déjà préparé pour que votre IA sache exactement où
              l’histoire s’arrête et vous pose les bonnes questions.
            </p>

            {/* Primary CTA — Single Dominant Visual Anchor */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={handleCopyKey}
                className="gold-primary-btn literary-focus inline-flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl px-6 py-3.5 text-[1.03em] font-bold sm:w-auto sm:min-w-[280px]"
              >
                {copyStatus === 'copied' ? (
                  <>
                    <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Clé copiée !</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Copier la clé de dialogue</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => toggleSpeak('dialogue-key', fullDialogueKey)}
                aria-pressed={speakingId === 'dialogue-key'}
                className="literary-focus inline-flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 text-[0.95em] font-semibold transition-colors sm:w-auto"
                style={
                  speakingId === 'dialogue-key'
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--ink-primary)',
                        border: '1.5px solid var(--accent)',
                      }
                    : {
                        backgroundColor: 'var(--paper-subtle)',
                        color: 'var(--ink-primary)',
                        border: '1.5px solid var(--paper-border)',
                      }
                }
              >
                {speakingId === 'dialogue-key' ? (
                  <>
                    <VolumeX className="h-5 w-5 shrink-0" style={{ color: 'var(--accent-ink-light)' }} aria-hidden="true" />
                    <span>Arrêter la lecture</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-5 w-5 shrink-0" style={{ color: 'var(--accent-ink-light)' }} aria-hidden="true" />
                    <span>Écouter la clé</span>
                  </>
                )}
              </button>
            </div>

            {copyStatus === 'copied' && (
              <p
                role="status"
                aria-live="polite"
                className="mt-3 text-[0.92em] font-medium"
                style={{ color: 'var(--accent-ink-light)' }}
              >
                La clé est prête dans votre presse-papiers. Passez à l’étape 3 pour la coller dans
                votre IA.
              </p>
            )}
            {copyStatus === 'error' && (
              <p role="alert" className="mt-3 text-[0.92em] font-medium text-red-700 dark:text-red-400">
                La copie automatique a été bloquée par votre navigateur. Ouvrez le texte ci-dessous
                pour le sélectionner manuellement.
              </p>
            )}

            {/* Spoiler-protected accordion: STRICTLY CLOSED by default */}
            <div
              className="mt-6 rounded-xl"
              style={{
                backgroundColor: 'var(--paper-bg)',
                border: '1px solid var(--paper-border)',
              }}
            >
              <button
                type="button"
                aria-expanded={isPreviewOpen}
                aria-controls="prompt-preview-panel"
                onClick={() => setIsPreviewOpen((open) => !open)}
                className="literary-focus flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-[0.93em] font-medium"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <span className="flex items-center gap-2.5">
                  <Eye className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-ink-light)' }} aria-hidden="true" />
                  <span>Voir le texte de la clé (attention : contient le résumé du livre)</span>
                </span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 transition-transform duration-200 ${
                    isPreviewOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isPreviewOpen && (
                <div
                  id="prompt-preview-panel"
                  className="px-4 pb-4 pt-1"
                  style={{ borderTop: '1px solid var(--paper-border)' }}
                >
                  <pre
                    className="font-code mt-3 max-h-[340px] overflow-y-auto whitespace-pre-wrap break-words rounded-lg p-3.5 text-[0.84em] leading-relaxed"
                    style={{
                      backgroundColor: 'var(--paper-surface)',
                      color: 'var(--ink-primary)',
                      border: '1px solid var(--paper-border)',
                    }}
                  >
                    {fullDialogueKey}
                  </pre>
                </div>
              )}
            </div>
          </section>

          {/* ============================================================
              ÉTAPE 3 · OUVRIR LA PORTE
          ============================================================ */}
          <section
            aria-labelledby="step-3-heading"
            className="paper-surface rounded-2xl p-5 sm:p-8"
          >
            <p
              className="mb-1.5 text-[0.8em] font-semibold tracking-[0.12em] uppercase"
              style={{ color: 'var(--accent-ink-light)' }}
            >
              Étape 3 · Ouvrir la porte
            </p>
            <h2
              id="step-3-heading"
              className="font-literary text-[1.45em] leading-snug font-semibold"
              style={{ textWrap: 'balance' }}
            >
              Collez la clé dans l’IA de votre choix
            </h2>
            <p className="mt-2 text-[0.96em]" style={{ color: 'var(--ink-secondary)' }}>
              Choisissez l’assistant que vous utilisez habituellement, collez la clé dans une
              nouvelle conversation, puis laissez-vous guider.
            </p>

            {/* 4 External AI links */}
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {EXTERNAL_ASSISTANTS.map((ai) => (
                <a
                  key={ai.name}
                  href={ai.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="literary-focus group flex min-h-[68px] items-center justify-between gap-3 rounded-xl px-4 py-3.5 no-underline transition-all duration-150 hover:-translate-y-0.5"
                  style={
                    ai.recommended
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          border: '1.5px solid var(--accent)',
                          color: 'var(--ink-primary)',
                        }
                      : {
                          backgroundColor: 'var(--paper-subtle)',
                          border: '1.5px solid var(--paper-border)',
                          color: 'var(--ink-primary)',
                        }
                  }
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">{ai.name}</span>
                    <span
                      className="mt-0.5 block text-[0.84em]"
                      style={{
                        color: ai.recommended
                          ? 'var(--accent-ink-light)'
                          : 'var(--ink-secondary)',
                      }}
                    >
                      {ai.subtitle}
                    </span>
                  </span>
                  <ExternalLink
                    className="h-5 w-5 shrink-0 opacity-75 transition-transform duration-150 group-hover:translate-x-0.5"
                    style={{ color: ai.recommended ? 'var(--accent-ink-light)' : 'var(--ink-muted)' }}
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>

            {/* Option avancée : BYOK real API dialogue */}
            <div
              className="mt-7 pt-6"
              style={{ borderTop: '1px solid var(--paper-border)' }}
            >
              <button
                type="button"
                aria-expanded={isAdvancedOpen}
                aria-controls="advanced-byok-panel"
                onClick={() => setIsAdvancedOpen((open) => !open)}
                className="literary-focus flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-[0.95em] font-semibold transition-colors"
                style={{
                  backgroundColor: 'var(--paper-bg)',
                  color: 'var(--ink-primary)',
                  border: '1px solid var(--paper-border)',
                }}
              >
                <span>Option avancée : dialoguer directement ici (avec votre propre clé API)</span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 transition-transform duration-200 ${
                    isAdvancedOpen ? 'rotate-180' : ''
                  }`}
                  style={{ color: 'var(--accent-ink-light)' }}
                  aria-hidden="true"
                />
              </button>

              {isAdvancedOpen && (
                <div id="advanced-byok-panel" className="mt-5 space-y-5">
                  <p className="text-[0.93em]" style={{ color: 'var(--ink-secondary)' }}>
                    Si vous possédez votre propre clé API (OpenRouter, Mistral AI, Google Gemini ou
                    OpenAI), vous pouvez co-écrire votre cinquième fin directement sur cette page.
                    Votre clé reste enregistrée uniquement dans votre navigateur (localStorage) et
                    n’est jamais envoyée à Alphabette.
                  </p>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="ai-provider-select"
                        className="mb-1.5 block text-[0.9em] font-semibold"
                      >
                        Fournisseur d’IA
                      </label>
                      <select
                        id="ai-provider-select"
                        value={provider}
                        onChange={(e) => handleProviderChange(e.target.value as AIProviderId)}
                        className="literary-focus min-h-[48px] w-full rounded-xl px-3.5 py-2.5 text-[0.95em]"
                        style={{
                          backgroundColor: 'var(--paper-bg)',
                          color: 'var(--ink-primary)',
                          border: '1.5px solid var(--paper-border)',
                        }}
                      >
                        {AI_PROVIDERS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="ai-model-input"
                        className="mb-1.5 block text-[0.9em] font-semibold"
                      >
                        Modèle
                      </label>
                      <input
                        id="ai-model-input"
                        type="text"
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        placeholder={activeProviderMeta.defaultModel}
                        className="literary-focus min-h-[48px] w-full rounded-xl px-3.5 py-2.5 text-[0.95em]"
                        style={{
                          backgroundColor: 'var(--paper-bg)',
                          color: 'var(--ink-primary)',
                          border: '1.5px solid var(--paper-border)',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="ai-apikey-input"
                      className="mb-1.5 block text-[0.9em] font-semibold"
                    >
                      Votre clé API personnelle
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="ai-apikey-input"
                        type={showApiKey ? 'text' : 'password'}
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={activeProviderMeta.placeholderKey}
                        autoComplete="off"
                        className="literary-focus min-h-[48px] min-w-0 flex-1 rounded-xl px-3.5 py-2.5 text-[0.95em]"
                        style={{
                          backgroundColor: 'var(--paper-bg)',
                          color: 'var(--ink-primary)',
                          border: '1.5px solid var(--paper-border)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((v) => !v)}
                        aria-label={showApiKey ? 'Masquer la clé API' : 'Afficher la clé API'}
                        className="literary-focus inline-flex h-[48px] w-[48px] shrink-0 cursor-pointer items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: 'var(--paper-subtle)',
                          color: 'var(--ink-primary)',
                          border: '1.5px solid var(--paper-border)',
                        }}
                      >
                        {showApiKey ? (
                          <EyeOff className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-5 w-5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Launch / Reset controls */}
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleStartDirectChat}
                      disabled={isSending || !apiKey.trim()}
                      className="gold-primary-btn literary-focus inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-[0.95em] font-bold"
                    >
                      <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{isSending && chatMessages.length === 0 ? 'Ouverture en cours…' : 'Ouvrir la 5e porte ici'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResetChat}
                      disabled={isSending || chatMessages.length === 0}
                      className="literary-focus inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-[0.94em] font-medium disabled:cursor-not-allowed disabled:opacity-45"
                      style={{
                        backgroundColor: 'var(--paper-subtle)',
                        color: 'var(--ink-primary)',
                        border: '1.5px solid var(--paper-border)',
                      }}
                    >
                      <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Recommencer</span>
                    </button>
                  </div>

                  {apiError && (
                    <div
                      role="alert"
                      className="rounded-xl px-4 py-3 text-[0.92em] font-medium text-red-800 dark:text-red-300"
                      style={{
                        backgroundColor: 'rgba(185, 28, 28, 0.08)',
                        border: '1px solid rgba(185, 28, 28, 0.35)',
                      }}
                    >
                      {apiError}
                    </div>
                  )}

                  {/* Live real conversation */}
                  {visibleChatMessages.length > 0 && (
                    <div
                      className="space-y-4 rounded-xl p-4 sm:p-5"
                      style={{
                        backgroundColor: 'var(--paper-bg)',
                        border: '1px solid var(--paper-border)',
                      }}
                      aria-live="polite"
                    >
                      {visibleChatMessages.map((msg, idx) => (
                        <article
                          key={idx}
                          className="rounded-xl px-4 py-3.5"
                          style={
                            msg.role === 'assistant'
                              ? {
                                  backgroundColor: 'var(--paper-surface)',
                                  border: '1px solid var(--paper-border)',
                                }
                              : {
                                  backgroundColor: 'var(--accent-soft)',
                                  border: '1px solid var(--accent-border)',
                                }
                          }
                        >
                          <p
                            className="mb-1.5 text-[0.78em] font-semibold tracking-[0.08em] uppercase"
                            style={{ color: 'var(--accent-ink-light)' }}
                          >
                            {msg.role === 'assistant' ? 'La cinquième porte' : 'Votre réponse'}
                          </p>
                          <div className="font-literary whitespace-pre-wrap text-[1em] leading-relaxed">
                            {msg.content}
                          </div>
                        </article>
                      ))}
                      {isSending && (
                        <p className="text-[0.92em] italic" style={{ color: 'var(--ink-secondary)' }}>
                          L’histoire s’écrit…
                        </p>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                  )}

                  {/* Reply box */}
                  <div className="space-y-3">
                    <label
                      htmlFor="chat-reply-input"
                      className="block text-[0.92em] font-semibold"
                    >
                      Votre réponse à l’IA
                    </label>
                    <textarea
                      id="chat-reply-input"
                      rows={3}
                      value={replyInput}
                      onChange={(e) => setReplyInput(e.target.value)}
                      disabled={chatMessages.length === 0 || isSending}
                      placeholder={
                        chatMessages.length === 0
                          ? 'Cliquez d’abord sur « Ouvrir la 5e porte ici » pour lancer l’échange.'
                          : 'Écrivez ou dictez votre réponse pour orienter la suite…'
                      }
                      className="literary-focus w-full resize-y rounded-xl px-4 py-3 text-[0.96em] disabled:opacity-60"
                      style={{
                        backgroundColor: 'var(--paper-bg)',
                        color: 'var(--ink-primary)',
                        border: '1.5px solid var(--paper-border)',
                      }}
                    />

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleSendReply}
                        disabled={chatMessages.length === 0 || !replyInput.trim() || isSending}
                        className="gold-primary-btn literary-focus inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-[0.93em] font-bold"
                      >
                        <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Envoyer ma réponse</span>
                      </button>

                      <button
                        type="button"
                        disabled={chatMessages.length === 0 || isSending}
                        onClick={() =>
                          toggleDictation('chat-reply', (spoken) =>
                            setReplyInput((prev) =>
                              prev.trim() ? `${prev.trim()} ${spoken}` : spoken
                            )
                          )
                        }
                        aria-pressed={listeningId === 'chat-reply'}
                        className="literary-focus inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-[0.93em] font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                        style={{
                          backgroundColor:
                            listeningId === 'chat-reply' ? 'var(--accent)' : 'var(--paper-subtle)',
                          color: listeningId === 'chat-reply' ? '#16110a' : 'var(--ink-primary)',
                          border: '1.5px solid var(--paper-border)',
                        }}
                      >
                        {listeningId === 'chat-reply' ? (
                          <MicOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <Mic className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-ink-light)' }} aria-hidden="true" />
                        )}
                        <span>{listeningId === 'chat-reply' ? 'Arrêter' : 'Dicter'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!latestAssistantMessage}
                        onClick={() => toggleSpeak('chat-latest', latestAssistantMessage)}
                        aria-pressed={speakingId === 'chat-latest'}
                        className="literary-focus inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-[0.93em] font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                        style={{
                          backgroundColor: 'var(--paper-subtle)',
                          color: 'var(--ink-primary)',
                          border: '1.5px solid var(--paper-border)',
                        }}
                      >
                        {speakingId === 'chat-latest' ? (
                          <VolumeX className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-ink-light)' }} aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-ink-light)' }} aria-hidden="true" />
                        )}
                        <span>{speakingId === 'chat-latest' ? 'Arrêter' : 'Écouter'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={visibleChatMessages.length === 0}
                        onClick={handleExportChat}
                        className="literary-focus inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-[0.93em] font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                        style={{
                          backgroundColor: 'var(--paper-subtle)',
                          color: 'var(--ink-primary)',
                          border: '1.5px solid var(--paper-border)',
                        }}
                      >
                        <Download className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-ink-light)' }} aria-hidden="true" />
                        <span>Enregistrer ma fin (.txt)</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ============================================================
              VOTRE SOUVENIR · 100 % PRIVÉ
          ============================================================ */}
          <section
            aria-labelledby="souvenir-heading"
            className="paper-surface rounded-2xl p-5 sm:p-8"
          >
            <p
              className="mb-1.5 text-[0.8em] font-semibold tracking-[0.12em] uppercase"
              style={{ color: 'var(--accent-ink-light)' }}
            >
              Votre souvenir · 100 % privé
            </p>
            <h2
              id="souvenir-heading"
              className="font-literary text-[1.45em] leading-snug font-semibold"
              style={{ textWrap: 'balance' }}
            >
              Gardez votre cinquième fin
            </h2>
            <p className="mt-2 text-[0.96em]" style={{ color: 'var(--ink-secondary)' }}>
              Une fois votre fin imaginée avec votre IA, vous pouvez la coller ici pour la relire,
              l’écouter ou la télécharger. Elle reste uniquement sur votre appareil.
            </p>

            <div className="mt-5">
              <label htmlFor="souvenir-textarea" className="sr-only">
                Texte de votre cinquième fin
              </label>
              <textarea
                id="souvenir-textarea"
                rows={6}
                value={souvenir}
                onChange={(e) => setSouvenir(e.target.value)}
                placeholder="Collez ici le récit de votre cinquième fin pour le conserver précieusement sur cet appareil…"
                className="font-literary literary-focus w-full resize-y rounded-xl px-4 py-3.5 text-[1.02em] leading-relaxed"
                style={{
                  backgroundColor: 'var(--paper-bg)',
                  color: 'var(--ink-primary)',
                  border: '1.5px solid var(--paper-border)',
                }}
              />

              {souvenirSavedNote && (
                <p className="mt-2 text-[0.88em]" style={{ color: 'var(--accent-ink-light)' }}>
                  {souvenirSavedNote}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!souvenir.trim()}
                  onClick={() => toggleSpeak('souvenir-text', souvenir)}
                  aria-pressed={speakingId === 'souvenir-text'}
                  className="literary-focus inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-[0.94em] font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                  style={
                    speakingId === 'souvenir-text'
                      ? {
                          backgroundColor: 'var(--accent)',
                          color: '#16110a',
                          border: '1.5px solid var(--accent)',
                        }
                      : {
                          backgroundColor: 'var(--paper-subtle)',
                          color: 'var(--ink-primary)',
                          border: '1.5px solid var(--paper-border)',
                        }
                  }
                >
                  {speakingId === 'souvenir-text' ? (
                    <>
                      <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>Arrêter la lecture</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-5 w-5 shrink-0" style={{ color: 'var(--accent-ink-light)' }} aria-hidden="true" />
                      <span>Écouter ma fin</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!souvenir.trim()}
                  onClick={handleDownloadSouvenir}
                  className="literary-focus inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-[0.94em] font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--paper-subtle)',
                    color: 'var(--ink-primary)',
                    border: '1.5px solid var(--paper-border)',
                  }}
                >
                  <Download className="h-5 w-5 shrink-0" style={{ color: 'var(--accent-ink-light)' }} aria-hidden="true" />
                  <span>Télécharger (.txt)</span>
                </button>

                {souvenir.trim() && (
                  <button
                    type="button"
                    onClick={() => setSouvenir('')}
                    className="literary-focus inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-[0.92em] font-medium"
                    style={{
                      backgroundColor: 'transparent',
                      color: 'var(--ink-secondary)',
                      border: '1.5px solid var(--paper-border)',
                    }}
                  >
                    <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Effacer</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* ============================================================
              LE CYCLE DU CAILLOU BLEU — BIBLIOGRAPHIE
          ============================================================ */}
          <section aria-labelledby="saga-heading" className="pt-4">
            <p
              className="mb-1 text-[0.8em] font-semibold tracking-[0.12em] uppercase"
              style={{ color: 'var(--accent-ink-light)' }}
            >
              Le Cycle du Caillou Bleu
            </p>
            <h2
              id="saga-heading"
              className="font-literary text-[1.4em] font-semibold"
            >
              Les trois volets de la saga
            </h2>

            <ol
              className="mt-4 divide-y"
              style={{
                borderTop: '1px solid var(--paper-border)',
                borderBottom: '1px solid var(--paper-border)',
                borderColor: 'var(--paper-border)',
              }}
            >
              {SAGA_VOLUMES.map((vol) => (
                <li
                  key={vol.tome}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-4"
                  style={{ borderColor: 'var(--paper-border)' }}
                >
                  <span className="font-literary text-[1.06em]">
                    <span
                      className="font-sans text-[0.86em] font-semibold"
                      style={{
                        color: vol.current ? 'var(--accent-ink-light)' : 'var(--ink-muted)',
                      }}
                    >
                      {vol.tome}
                    </span>
                    <span className="mx-2" aria-hidden="true" style={{ color: 'var(--ink-muted)' }}>
                      —
                    </span>
                    <span className={vol.current ? 'font-semibold' : ''}>{vol.title}</span>
                  </span>
                  {vol.current && (
                    <span
                      className="text-[0.84em] font-semibold"
                      style={{ color: 'var(--accent-ink-light)' }}
                    >
                      vous êtes ici
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* ============================================================
            PIED DE PAGE SOBRE
        ============================================================ */}
        <footer
          className="mt-14 pt-6 text-center text-[0.86em]"
          style={{
            borderTop: '1px solid var(--paper-border)',
            color: 'var(--ink-muted)',
          }}
        >
          <p className="font-medium" style={{ color: 'var(--ink-secondary)' }}>
            © Valentin Richaud, 2026 · Écosystème{' '}
            <a
              href="https://alphabette.fr"
              target="_blank"
              rel="noopener noreferrer"
              className="literary-focus underline underline-offset-4"
              style={{ color: 'var(--accent-ink-light)' }}
            >
              alphabette.fr
            </a>
          </p>
          <p className="mt-1.5">
            Application 100 % statique · Zéro cookie · Zéro traceur · Vos textes restent sur votre
            appareil.
          </p>
        </footer>
      </main>
    </div>
  );
}
