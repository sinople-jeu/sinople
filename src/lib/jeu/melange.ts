// L'ordre des questions et des choix change à chaque partie : rejouer une leçon ne revient pas à réciter des positions.
// Le mélange se déduit d'une graine, gardée avec la leçon en cours : une leçon reprise retrouve le même ordre.
// Les choix ne sont mélangés qu'à l'affichage : la réponse enregistrée (et corrigée par le serveur) reste le numéro d'origine.

const NIVEAUX: Record<string, number> = { facile: 0, moyen: 1, difficile: 2 };

/** Générateur pseudo-aléatoire à graine (mulberry32) : même graine, même suite. */
function tirage(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function melanger<T>(liste: readonly T[], graine: number): T[] {
  const alea = tirage(graine);
  const t = [...liste];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

export function nouvelleGraine(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

/** Questions mélangées à l'intérieur de chaque niveau : on va toujours du plus facile au plus difficile. */
export function ordreQuestions<Q extends { niveau: string }>(questions: readonly Q[], graine: number | null): Q[] {
  if (graine === null) return [...questions];
  return melanger(questions, graine).sort((a, b) => (NIVEAUX[a.niveau] ?? 0) - (NIVEAUX[b.niveau] ?? 0));
}

/** « Aucun », « Les deux »… n'ont de sens qu'après les autres choix : ces questions gardent leur ordre. */
const DEPEND_DES_AUTRES = /^(aucune?\b|les (deux|trois|quatre)\b|toujours les\b|il n.y a aucun|tout(es)? (ces|ça|cela)\b)/i;

/** Numéros d'origine des choix, dans l'ordre où les afficher. */
export function ordreChoix(choix: readonly string[], id: string, graine: number | null): number[] {
  const numeros = choix.map((_, k) => k);
  if (graine === null || choix.some((c) => DEPEND_DES_AUTRES.test(c.trim()))) return numeros;
  let h = graine >>> 0;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return melanger(numeros, h);
}
