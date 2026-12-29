// Où en est le joueur : la leçon à reprendre depuis l'accueil, et l'avancement dans un thème.
import { construireChemin, type LeconDuChemin } from './chemin';
import type { Etat } from '../stockage/local';

export type LeconConnue = LeconDuChemin & { theme: string };

/**
 * La leçon à proposer : celle qui est en cours, sinon la suivante du dernier thème joué
 * (ou son épreuve quand les leçons de l'étape sont faites). Null pour un nouveau joueur ou un thème fini.
 */
export function prochaineLecon(etat: Etat, lecons: readonly LeconConnue[], enCoursId: string | null = null): string | null {
  if (enCoursId && lecons.some((l) => l.id === enCoursId)) return enCoursId;
  let dernier: { theme: string; jour: string } | null = null;
  for (const [id, f] of Object.entries(etat.leconsFaites)) {
    const l = lecons.find((x) => x.id === id);
    if (l && (!dernier || f.derniereFois >= dernier.jour)) dernier = { theme: l.theme, jour: f.derniereFois };
  }
  if (!dernier) return null;
  const { theme } = dernier;
  const grade = etat.grades[theme] ?? 1;
  const etape = construireChemin(lecons.filter((l) => l.theme === theme), new Set(Object.keys(etat.leconsFaites)), grade).find((e) => e.etape === grade);
  return etape?.lecons.find((l) => l.etat === 'suivante')?.id ?? (etape?.epreuve?.etat === 'ouverte' ? etape.epreuve.id : null);
}

/** Leçons réussies sur le total du thème, épreuves comprises. */
export function avancement(etat: Etat, lecons: readonly LeconConnue[], theme: string): { faites: number; total: number } {
  const ici = lecons.filter((l) => l.theme === theme);
  return { faites: ici.filter((l) => l.id in etat.leconsFaites).length, total: ici.length };
}
