// Après une leçon, une révision ou le sacre : avance les missions du jour et décerne les blasons.
// `avant` sert au tirage : les questions ratées dans la leçon ne doivent pas changer les missions du matin.
import type { Etat } from '../stockage/local';
import { decernerBlasons } from './blasons';
import { compterLecon, compterRevision, missionsDuJour, suiviDuJour, type SuiviDuJour } from './missions';

export type Suivi = { etat: Etat; missionsAccomplies: string[]; blasonsGagnes: string[] };

function clore(avant: Etat, apres: Etat, missions: SuiviDuJour, maintenant: number): Suivi {
  const deja = new Set(missionsDuJour(avant, maintenant).filter((m) => m.accomplie).map((m) => m.id));
  const { etat, nouveaux } = decernerBlasons({ ...apres, missions }, maintenant);
  return {
    etat,
    missionsAccomplies: missionsDuJour(etat, maintenant).filter((m) => m.accomplie && !deja.has(m.id)).map((m) => m.id),
    blasonsGagnes: nouveaux,
  };
}

export function suivreLecon(avant: Etat, apres: Etat, fin: { theme: string; reussie: boolean; interrompue?: boolean; justes: number }, maintenant: number): Suivi {
  return clore(avant, apres, compterLecon(suiviDuJour(avant, maintenant), fin), maintenant);
}

export function suivreRevision(avant: Etat, apres: Etat, revues: number, maintenant: number): Suivi {
  return clore(avant, apres, compterRevision(suiviDuJour(avant, maintenant), revues), maintenant);
}
