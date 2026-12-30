// Fin d'une leçon jouée dans le navigateur : calcule le bilan et l'enregistre sur l'appareil.
import { bilanLecon, pointsQcm, type Bilan } from '../lib/jeu/points';
import { serieDuJour, jourParis } from '../lib/jeu/serie';
import { aReviser } from '../lib/jeu/revision';
import { lireEtat, ecrireEtat, stockageNavigateur, terminerLecon, terminerRevision } from '../lib/stockage/local';
import { viesActuelles } from '../lib/jeu/vies';
import { suivreLecon, suivreRevision } from '../lib/jeu/suivi';
import { compterPartie, idVisiteur } from '../lib/stats/compteur';

export function enregistrerFin(fin: {
  theme: string;
  leconId: string;
  etape: number;
  epreuve: boolean;
  reponses: Record<string, boolean>;
  /** Points gagnés par question (une liste à taper rapporte au prorata) ; à défaut, les points d'un QCM. */
  points?: Record<string, number>;
  /** Faux pour le quiz d'exemple, dont les questions n'entrent pas en révision. */
  reviser?: boolean;
  /** Vrai quand le feu s'est éteint en cours de partie : on garde ce qui a été joué, mais la leçon est ratée. */
  interrompue?: boolean;
}): { bilan: Bilan; gradeAvant: number; gradeApres: number; aReviser: number; arrive: boolean; missionsAccomplies: string[]; blasonsGagnes: string[] } {
  const maintenant = Date.now();
  const stockage = stockageNavigateur();
  const etat = lireEtat(stockage, maintenant);
  const resultats = Object.entries(fin.reponses).map(([id, juste]) => ({ juste, points: fin.points?.[id] ?? pointsQcm(juste) }));
  const bilan = bilanLecon(resultats, { epreuve: fin.epreuve, joursSerie: serieDuJour(etat.profil.serie, maintenant) });
  if (fin.interrompue) bilan.reussie = false;
  const score = bilan.total ? Math.round((bilan.bonnes / bilan.total) * 100) : 0;
  const joue = terminerLecon(
    etat,
    { ...fin, reponses: fin.reviser === false ? {} : fin.reponses, reussie: bilan.reussie, points: bilan.totalPoints, score },
    maintenant,
  );
  const suivi = suivreLecon(etat, joue, { theme: fin.theme, reussie: bilan.reussie, interrompue: fin.interrompue, justes: bilan.bonnes }, maintenant);
  const apres = suivi.etat;
  ecrireEtat(stockage, apres);
  // Pour les stats du site : le thème, la leçon et le score, sans rien d'autre sur le joueur.
  void compterPartie({ theme: fin.theme, lecon: fin.leconId, score, reussie: bilan.reussie, visiteur: idVisiteur(stockage) });
  return {
    bilan,
    gradeAvant: etat.grades[fin.theme] ?? 1,
    gradeApres: apres.grades[fin.theme] ?? 1,
    aReviser: aReviser(apres.revision, jourParis(maintenant)).length,
    // L'animal vient de rejoindre le feu ; missions et blasons gagnés par cette partie (pas encore affichés).
    arrive: !etat.conjures.includes(fin.theme) && apres.conjures.includes(fin.theme),
    missionsAccomplies: suivi.missionsAccomplies,
    blasonsGagnes: suivi.blasonsGagnes,
  };
}

/** Fin d'une révision : met à jour les fiches et rend une bûche si assez de questions ont été revues. */
export function enregistrerRevision(reponses: Record<string, boolean>): { viesAvant: number; viesApres: number } {
  const maintenant = Date.now();
  const stockage = stockageNavigateur();
  const etat = lireEtat(stockage, maintenant);
  const { etat: apres } = suivreRevision(etat, terminerRevision(etat, reponses, maintenant), Object.keys(reponses).length, maintenant);
  ecrireEtat(stockage, apres);
  return { viesAvant: viesActuelles(etat.profil.vies, maintenant).vies, viesApres: apres.profil.vies.vies };
}
