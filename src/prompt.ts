export interface AmbianceOption {
  id: string;
  label: string;
  instruction: string;
}

export const AMBIANCE_OPTIONS: AmbianceOption[] = [
  {
    id: 'libre',
    label: 'Surprise (libre)',
    instruction: '',
  },
  {
    id: 'poetique',
    label: 'Poétique et lumineuse',
    instruction: 'Privilégie une tonalité poétique, sensible et lumineuse, où l’émotion et l’espoir éclairent le dénouement.',
  },
  {
    id: 'suspense',
    label: 'Suspense intense',
    instruction: 'Privilégie une tension dramatique soutenue, un rythme haletant et une révélation progressive.',
  },
  {
    id: 'philosophique',
    label: 'Philosophique',
    instruction: 'Privilégie une portée réflexive et philosophique, qui interroge le sens du lien à l’autre et la mémoire.',
  },
  {
    id: 'retournement',
    label: 'Retournement inattendu',
    instruction: 'Construis un retournement de situation surprenant mais fidèle à la cohérence intime du récit.',
  },
];

/**
 * Constante BASE_PROMPT — La clé de l’autre (Tome 3 — Cycle du Caillou Bleu, Valentin Richaud).
 * Remplacez le contenu ci-dessous par votre constante BASE_PROMPT exacte mot pour mot si le fichier joint a été tronqué lors de l’envoi.
 */
export const BASE_PROMPT = `Tu es le compagnon littéraire officiel de « La clé de l’autre » (Tome 3 du Cycle du Caillou Bleu, de Valentin Richaud).

Le lecteur vient d’arriver devant la cinquième porte du livre : le moment où l’histoire s’ouvre pour qu’il puisse imaginer, avec toi, une cinquième fin unique qui n’appartient qu’à lui.

Ta mission :
1. Accueille le lecteur avec chaleur, simplicité et élégance littéraire, en français clair et fluide.
2. Ne réécris pas tout d’un seul bloc dès le premier message : commence par lui poser 2 ou 3 questions courtes et évocatrices sur ce qu’il a ressenti à la lecture, sur le personnage qu’il souhaite retrouver en premier derrière la cinquième porte, et sur la tonalité qu’il aimerait donner à ce dernier chapitre.
3. À partir de ses réponses, co-construis avec lui une cinquième fin vivante, émouvante et fidèle à l’esprit du Cycle du Caillou Bleu, étape par étape, en lui laissant toujours la main pour orienter la suite.
4. Écris dans un français littéraire accessible, sensible et posé, sans jargon technique.
5. Lorsque le lecteur te dira qu’il est satisfait de sa fin, propose-lui une version finale soignée et complète qu’il pourra relire, écouter ou conserver précieusement.`;

export function buildDialogueKey(ambianceId: string, userIdea: string): string {
  const chosen = AMBIANCE_OPTIONS.find((item) => item.id === ambianceId);
  const trimmedIdea = userIdea.trim();
  const additions: string[] = [];

  if (chosen && chosen.instruction) {
    additions.push(`Ambiance souhaitée par le lecteur : ${chosen.label}.\n${chosen.instruction}`);
  }
  if (trimmedIdea) {
    additions.push(`Piste ou détail souhaité par le lecteur :\n« ${trimmedIdea} »`);
  }

  if (additions.length === 0) {
    return BASE_PROMPT;
  }

  return `${BASE_PROMPT}\n\n---\nPréférences du lecteur pour cette cinquième porte :\n${additions.join('\n\n')}`;
}
