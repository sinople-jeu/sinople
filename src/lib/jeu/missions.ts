// Missions du jour : trois petits buts, tirés au sort chaque jour (heure de Paris), les mêmes toute la journée.
// Ce fichier ne fait que tirer et compter. La récompense n'est pas décidée : rien n'est donné au joueur.
import donnees from '../../data/missions.json';
import type { Etat } from '../stockage/local';
import { aReviser } from './revision';
import { jourParis } from './serie';
import { hasard } from './duel';

export type Mesure = 'justes' | 'reussies' | 'themes' | 'revues' | 'parties';
export type Mission = { id: string; groupe: string; mesure: Mesure; but: number; texte: string };
export const catalogue = donnees.catalogue as Mission[];

/** Ce qui a été fait un jour donné, et les missions tirées ce jour-là. */
export type SuiviDuJour = { jour: string; ids: string[]; justes: number; reussies: number; themes: string[]; revues: number; parties: number };
export type MissionDuJour = Mission & { fait: number; accomplie: boolean };

/**
 * Tirage du jour : une mission par groupe, jamais deux du même. Le hasard ne dépend que de la date.
 * Une mission de révision n'est proposée que s'il y a assez de questions à revoir ce jour-là.
 */
export function tirerMissions(jour: string, questionsARevoir: number): string[] {
  const alea = hasard(Number(jour.replaceAll('-', '')));
  const possibles = catalogue.filter((m) => m.mesure !== 'revues' || m.but <= questionsARevoir);
  const groupes = [...new Set(possibles.map((m) => m.groupe))];
  for (let i = groupes.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1));
    [groupes[i], groupes[j]] = [groupes[j], groupes[i]];
  }
  return groupes.slice(0, donnees.par_jour).map((g) => {
    const choix = possibles.filter((m) => m.groupe === g);
    return choix[Math.floor(alea() * choix.length)].id;
  });
}

/** Le suivi du jour : celui enregistré s'il date d'aujourd'hui, sinon un nouveau tirage. */
export function suiviDuJour(etat: Etat, maintenant: number): SuiviDuJour {
  const jour = jourParis(maintenant);
  if (etat.missions?.jour === jour) return etat.missions;
  return { jour, ids: tirerMissions(jour, aReviser(etat.revision, jour).length), justes: 0, reussies: 0, themes: [], revues: 0, parties: 0 };
}

const avance = (s: SuiviDuJour, m: Mesure) => (m === 'themes' ? s.themes.length : s[m]);

export function missionsDuJour(etat: Etat, maintenant: number): MissionDuJour[] {
  const s = suiviDuJour(etat, maintenant);
  return s.ids.flatMap((id) => {
    const m = catalogue.find((x) => x.id === id); // une mission retirée du catalogue disparaît sans erreur
    if (!m) return [];
    const fait = Math.min(m.but, avance(s, m.mesure));
    return [{ ...m, fait, accomplie: fait >= m.but }];
  });
}

export function compterLecon(s: SuiviDuJour, fin: { theme: string; reussie: boolean; interrompue?: boolean; justes: number }): SuiviDuJour {
  return {
    ...s,
    justes: s.justes + fin.justes,
    reussies: s.reussies + (fin.reussie ? 1 : 0),
    themes: s.themes.includes(fin.theme) ? s.themes : [...s.themes, fin.theme],
    parties: s.parties + (fin.interrompue ? 0 : 1),
  };
}

export const compterRevision = (s: SuiviDuJour, revues: number): SuiviDuJour => ({ ...s, revues: s.revues + revues });

/** Deux appareils le même jour : on garde le plus avancé de chaque compteur, sans jamais additionner deux fois. */
export function fusionnerSuivis(a?: SuiviDuJour, b?: SuiviDuJour): SuiviDuJour | undefined {
  if (!a || !b) return a ?? b;
  if (a.jour !== b.jour) return a.jour > b.jour ? a : b;
  return {
    jour: a.jour,
    ids: a.ids.join() <= b.ids.join() ? a.ids : b.ids,
    justes: Math.max(a.justes, b.justes),
    reussies: Math.max(a.reussies, b.reussies),
    themes: [...a.themes, ...b.themes.filter((t) => !a.themes.includes(t))],
    revues: Math.max(a.revues, b.revues),
    parties: Math.max(a.parties, b.parties),
  };
}
