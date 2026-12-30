// Le récit : ce que disent les animaux, l'accueil du nouveau joueur et les morales. Les textes sont dans
// src/data/recit.json : pour changer une réplique, on modifie ce fichier, pas le code.
import donnees from '../../data/recit.json';
import type { Etat } from '../stockage/local';
import { GRADE_DE_DEPART } from './grades';

export type Repliques = {
  /** Première leçon réussie : l'animal vient s'asseoir. */
  arrivee: string;
  /** Au coin du feu : une réplique différente chaque jour. */
  feu: string[];
  /** Après une leçon ratée. */
  rate: string[];
  /** À chaque montée, du grade 2 au grade 6. */
  grades: string[];
  /** Au dernier grade : deux vers séparés par un retour à la ligne. */
  morale: string;
};

export const recit: {
  accueil: { bienvenue: string };
  duel: { ferme: string; rugit: string[]; morale: string };
  animaux: Record<string, Repliques>;
} = donnees;

/** Une réplique par jour, la même toute la journée. `decalage` évite que tous les animaux tournent ensemble. */
export function duJour(liste: string[], jour: string, decalage = 0): string {
  const n = Math.round(Date.parse(`${jour}T00:00:00Z`) / 86_400_000) + decalage;
  return liste[((n % liste.length) + liste.length) % liste.length];
}

export function repliqueAuFeu(theme: string, jour: string): string | null {
  const r = recit.animaux[theme];
  return r ? duJour(r.feu, jour, Object.keys(recit.animaux).indexOf(theme)) : null;
}

/** Jamais joué : ni leçon, ni point, ni animal au feu. */
export function estNouveau(etat: Etat): boolean {
  return etat.profil.points === 0 && etat.conjures.length === 0 && Object.keys(etat.leconsFaites).length === 0 && !etat.regne;
}

/** Le conjuré qui parle ce jour-là à l'accueil : chacun son tour. Le renard ne se parle pas à lui-même. */
export function conjureDuJour(etat: Etat, jour: string): string | null {
  const venus = etat.conjures.filter((t) => t !== 'generale' && t in recit.animaux);
  return venus.length ? duJour(venus, jour) : null;
}

/** Ce que dit l'animal à la fin d'une leçon. Null quand il n'a rien de neuf à dire (leçon réussie de plus). */
export function repliqueDeFin(theme: string, fin: { arrive: boolean; reussie: boolean; gradeAvant: number; gradeApres: number }, jour: string): string | null {
  const r = recit.animaux[theme];
  if (!r) return null;
  if (fin.gradeApres > fin.gradeAvant) return r.grades[fin.gradeApres - GRADE_DE_DEPART - 1] ?? null;
  if (fin.arrive) return r.arrivee;
  return fin.reussie ? null : duJour(r.rate, jour);
}

/** Typographie française des textes du récit : guillemets et signes doubles ne partent pas seuls à la ligne. */
export const typoRecit = (t: string) => t.replace(/\s+([?!:;»])/g, '\u202f$1').replace(/«\s+/g, '«\u202f');
