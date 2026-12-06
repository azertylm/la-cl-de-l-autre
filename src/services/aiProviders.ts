export type AIProviderId = 'openrouter' | 'mistral' | 'gemini' | 'openai';

export interface AIProviderConfig {
  id: AIProviderId;
  label: string;
  defaultModel: string;
  placeholderKey: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const AI_PROVIDERS: AIProviderConfig[] = [
  {
    id: 'openrouter',
    label: 'OpenRouter (multi-modèles)',
    defaultModel: 'mistralai/mistral-small-3.1-24b-instruct:free',
    placeholderKey: 'sk-or-v1-...',
  },
  {
    id: 'mistral',
    label: 'Mistral AI (Europe)',
    defaultModel: 'mistral-large-latest',
    placeholderKey: 'Votre clé Mistral AI...',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    placeholderKey: 'AIza...',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    placeholderKey: 'sk-...',
  },
];

async function extractErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    const apiMsg =
      data?.error?.message ||
      data?.message ||
      (typeof data?.error === 'string' ? data.error : null);
    if (apiMsg) {
      if (res.status === 401 || res.status === 403) {
        return `Clé API refusée par le fournisseur (${apiMsg}). Vérifiez votre clé.`;
      }
      if (res.status === 429) {
        return `Quota atteint ou trop de demandes (${apiMsg}). Réessayez dans un instant.`;
      }
      return `Erreur du fournisseur (${res.status}) : ${apiMsg}`;
    }
  } catch {
    // Non-JSON response
  }
  if (res.status === 401 || res.status === 403) {
    return 'Clé API invalide ou non autorisée. Vérifiez votre clé personnelle.';
  }
  return `${fallback} (code ${res.status}).`;
}

export async function sendRealAIRequest(params: {
  provider: AIProviderId;
  model: string;
  apiKey: string;
  messages: ChatMessage[];
}): Promise<string> {
  const { provider, apiKey, messages } = params;
  const trimmedKey = apiKey.trim();
  const providerMeta = AI_PROVIDERS.find((p) => p.id === provider) || AI_PROVIDERS[0];
  const model = params.model.trim() || providerMeta.defaultModel;

  if (!trimmedKey) {
    throw new Error('Veuillez indiquer votre clé API personnelle avant d’ouvrir la porte ici.');
  }

  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(trimmedKey)}`;

    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents }),
    });

    if (!res.ok) {
      throw new Error(await extractErrorMessage(res, 'Impossible de joindre Google Gemini'));
    }

    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || '')
      .join('')
      .trim();

    if (!reply) {
      throw new Error('Google Gemini a renvoyé une réponse vide. Essayez de reformuler.');
    }
    return reply;
  }

  const endpointMap: Record<Exclude<AIProviderId, 'gemini'>, string> = {
    openrouter: 'https://openrouter.ai/api/v1/chat/completions',
    mistral: 'https://api.mistral.ai/v1/chat/completions',
    openai: 'https://api.openai.com/v1/chat/completions',
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${trimmedKey}`,
  };

  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = window.location.origin || 'https://alphabette.fr/la-cle-de-lautre';
    headers['X-Title'] = 'La clé de l’autre — 5e porte (Alphabette)';
  }

  const res = await fetch(endpointMap[provider], {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    }),
  });

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, `Impossible de joindre ${providerMeta.label}`));
  }

  const data = await res.json();
  const reply = data?.choices?.[0]?.message?.content?.trim();

  if (!reply) {
    throw new Error('Le modèle a renvoyé une réponse vide. Réessayez ou vérifiez le nom du modèle.');
  }

  return reply;
}
