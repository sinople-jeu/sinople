// Blasons : des distinctions gagnées une fois pour toutes. La liste est dans src/data/blasons.json.
// Un blason gagné est enregistré avec sa date : perdre sa série ne le reprend pas.
import donnees from '../../data/blasons.json';
import type { Etat } from '../stockage/local';
import { GRADE_DE_DEPART } from './grades';
import { regles } from './regles';
import { jourParis, serieDuJour } from './serie';

export type Blason = { id: string; nom: string; mesure: string; but: number; texte: string; theme?: string };
export const blasons: Blason[] = donnees;
export type BlasonVu = Blason & { avance: number; gagneLe: string | null };

function mesurer(b: Blason, etat: Etat, maintenant: number): number {
  switch (b.mesure) {
    // Une leçon n'est notée comme faite qu'une fois réussie.
    case 'lecons': return Object.keys(etat.leconsFaites).length;
    case 'conjures': return etat.conjures.length;
    case 'serie': return serieDuJour(etat.profil.serie, maintenant);
    case 'memoire': return Object.values(etat.revision).filter((f) => f.boite >= regles.revision.delais_jours.length).length;
    case 'grade': return etat.grades[b.theme!] ?? GRADE_DE_DEPART;
    case 'regne': return etat.regne ? 1 : 0;
    default: return 0;
  }
}

/** Enregistre les blasons nouvellement mérités. Rattrape aussi ceux d'une partie commencée avant leur création. */
export function decernerBlasons(etat: Etat, maintenant: number): { etat: Etat; nouveaux: string[] } {
  const deja = etat.blasons ?? {};
  const nouveaux = blasons.filter((b) => !deja[b.id] && mesurer(b, etat, maintenant) >= b.but).map((b) => b.id);
  if (!nouveaux.length) return { etat, nouveaux };
  const jour = jourParis(maintenant);
  return { etat: { ...etat, blasons: { ...deja, ...Object.fromEntries(nouveaux.map((id) => [id, jour])) } }, nouveaux };
}

export function tousLesBlasons(etat: Etat, maintenant: number): BlasonVu[] {
  return blasons.map((b) => {
    const gagneLe = etat.blasons?.[b.id] ?? null;
    return { ...b, avance: gagneLe ? b.but : Math.min(b.but, mesurer(b, etat, maintenant)), gagneLe };
  });
}

/** Tous les blasons des deux appareils, chacun à sa date la plus ancienne. */
export function fusionnerBlasons(a?: Record<string, string>, b?: Record<string, string>): Record<string, string> | undefined {
  if (!a || !b) return a ?? b;
  const r = { ...a };
  for (const [id, jour] of Object.entries(b)) r[id] = r[id] && r[id] <= jour ? r[id] : jour;
  return r;
}
