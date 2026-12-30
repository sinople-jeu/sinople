import { describe, expect, it } from 'vitest';
import themes from '../src/data/themes.json';
import { conjureDuJour, duJour, estNouveau, recit, repliqueAuFeu, repliqueDeFin } from '../src/lib/jeu/recit';
import { catalogue, compterLecon, fusionnerSuivis, missionsDuJour, suiviDuJour, tirerMissions } from '../src/lib/jeu/missions';
import { blasons, decernerBlasons, fusionnerBlasons, tousLesBlasons } from '../src/lib/jeu/blasons';
import { suivreLecon, suivreRevision } from '../src/lib/jeu/suivi';
import { fusionnerEtats } from '../src/lib/compte/fusion';
import { couronner, etatVide, terminerLecon, terminerRevision, type Etat } from '../src/lib/stockage/local';

const T = Date.parse('2026-12-31T10:00:00Z');
const JOUR = '2026-12-31';
const jours = Array.from({ length: 200 }, (_, i) => new Date(T + i * 86_400_000).toISOString().slice(0, 10));

/** Joue une leçon entière, comme fin-de-lecon.ts. */
function jouer(etat: Etat, leconId: string, reponses: Record<string, boolean>, theme = 'geographie', quand = T) {
  const reussie = Object.values(reponses).every(Boolean);
  const apres = terminerLecon(etat, { theme, leconId, etape: 1, epreuve: false, reussie, points: 10, score: 0, reponses }, quand);
  return suivreLecon(etat, apres, { theme, reussie, justes: Object.values(reponses).filter(Boolean).length }, quand);
}
const toutes = (n: number, juste = true) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${i}`, juste]));

describe('récit', () => {
  it('chaque thème a son arrivée, ses répliques, une phrase par grade et une morale en deux vers', () => {
    expect(Object.keys(recit.animaux).sort()).toEqual(themes.map((t) => t.id).sort());
    for (const r of Object.values(recit.animaux)) {
      expect(r.arrivee).toBeTruthy();
      expect(r.feu.length).toBeGreaterThanOrEqual(3);
      expect(r.rate.length).toBeGreaterThanOrEqual(2);
      expect(r.grades).toHaveLength(5);
      expect(r.morale.split('\n')).toHaveLength(2);
    }
  });

  it('une réplique tient la journée et change le lendemain', () => {
    expect(repliqueAuFeu('sport', jours[0])).toBe(repliqueAuFeu('sport', jours[0]));
    expect(repliqueAuFeu('sport', jours[0])).not.toBe(repliqueAuFeu('sport', jours[1]));
    expect(repliqueAuFeu('inconnu', JOUR)).toBeNull();
    expect(['a', 'b']).toContain(duJour(['a', 'b'], '1960-01-01'));
  });

  it('le nouveau joueur est accueilli, puis plus jamais', () => {
    expect(estNouveau(etatVide(T))).toBe(true);
    expect(estNouveau(jouer(etatVide(T), 'geographie-1-1', toutes(5, false)).etat)).toBe(false);
  });

  it('le renard ne se parle pas à lui-même à l’accueil', () => {
    expect(conjureDuJour({ ...etatVide(T), conjures: ['generale'] }, JOUR)).toBeNull();
    expect(conjureDuJour({ ...etatVide(T), conjures: ['generale', 'sport'] }, JOUR)).toBe('sport');
  });

  it('fin de leçon : le grade passe avant l’arrivée, et une réussite de plus ne dit rien', () => {
    const base = { arrive: false, reussie: true, gradeAvant: 1, gradeApres: 1 };
    const h = recit.animaux.geographie;
    expect(repliqueDeFin('geographie', base, JOUR)).toBeNull();
    expect(repliqueDeFin('geographie', { ...base, arrive: true }, JOUR)).toBe(h.arrivee);
    expect(repliqueDeFin('geographie', { ...base, arrive: true, gradeApres: 2 }, JOUR)).toBe(h.grades[0]);
    expect(repliqueDeFin('geographie', { ...base, gradeAvant: 5, gradeApres: 6 }, JOUR)).toBe(h.grades[4]);
    expect(h.rate).toContain(repliqueDeFin('geographie', { ...base, reussie: false }, JOUR));
  });
});

describe('missions du jour', () => {
  it('trois missions de groupes différents, toujours les mêmes pour une date', () => {
    for (const j of jours) {
      const ids = tirerMissions(j, 10);
      expect(ids).toEqual(tirerMissions(j, 10));
      expect(new Set(ids.map((id) => catalogue.find((m) => m.id === id)!.groupe)).size).toBe(3);
    }
    expect(new Set(jours.flatMap((j) => tirerMissions(j, 10))).size).toBe(catalogue.length);
  });

  it('pas de mission de révision impossible', () => {
    for (const j of jours) {
      expect(tirerMissions(j, 0).some((id) => id.startsWith('revision'))).toBe(false);
      expect(tirerMissions(j, 4)).not.toContain('revision-5');
      expect(tirerMissions(j, 0)).toHaveLength(3);
    }
  });

  it('les questions ratées pendant la journée ne changent pas le tirage', () => {
    const avant = missionsDuJour(etatVide(T), T).map((m) => m.id);
    const { etat } = jouer(etatVide(T), 'geographie-1-1', toutes(8, false));
    expect(missionsDuJour(etat, T).map((m) => m.id)).toEqual(avant);
  });

  it('compte les parties, et repart de zéro le lendemain', () => {
    const s = compterLecon(suiviDuJour(etatVide(T), T), { theme: 'sport', reussie: true, justes: 7 });
    expect(s).toMatchObject({ justes: 7, reussies: 1, themes: ['sport'], parties: 1 });
    expect(compterLecon(s, { theme: 'sport', reussie: false, interrompue: true, justes: 2 })).toMatchObject({ justes: 9, reussies: 1, themes: ['sport'], parties: 1 });
    expect(suiviDuJour({ ...etatVide(T), missions: s }, T + 86_400_000)).toMatchObject({ justes: 0, parties: 0 });
  });

  it('une mission accomplie n’est annoncée qu’une fois', () => {
    const ids = ['justes-10', 'lecon-1', 'parties-2'];
    const depart = { ...etatVide(T), missions: { ...suiviDuJour(etatVide(T), T), ids } };
    const un = jouer(depart, 'geographie-1-1', toutes(10));
    expect(un.missionsAccomplies).toEqual(['justes-10', 'lecon-1']);
    expect(jouer(un.etat, 'geographie-1-2', toutes(10)).missionsAccomplies).toEqual(['parties-2']);
  });

  it('la révision avance sa mission', () => {
    const depart = { ...etatVide(T), missions: { ...suiviDuJour(etatVide(T), T), ids: ['revision-3'] } };
    const r = suivreRevision(depart, terminerRevision(depart, toutes(3), T), 3, T);
    expect(r.missionsAccomplies).toEqual(['revision-3']);
  });
});

describe('blasons', () => {
  it('ids uniques et un blason de carrière par thème', () => {
    expect(new Set(blasons.map((b) => b.id)).size).toBe(blasons.length);
    expect(blasons.filter((b) => b.mesure === 'grade').map((b) => b.theme).sort()).toEqual(themes.map((t) => t.id).sort());
  });

  it('gagné à la première leçon réussie, pas à une leçon ratée', () => {
    expect(jouer(etatVide(T), 'geographie-1-1', toutes(5, false)).blasonsGagnes).toEqual([]);
    const r = jouer(etatVide(T), 'geographie-1-1', toutes(5));
    expect(r.blasonsGagnes).toEqual(['premiere-lecon']);
    expect(r.etat.blasons).toEqual({ 'premiere-lecon': JOUR });
    expect(jouer(r.etat, 'geographie-1-2', toutes(5)).blasonsGagnes).toEqual([]);
  });

  it('une série perdue ne reprend pas le blason', () => {
    const e = { ...etatVide(T), profil: { ...etatVide(T).profil, serie: { jours: 7, dernierJour: JOUR, gels: 0 } } };
    const { etat } = decernerBlasons(e, T);
    expect(etat.blasons).toHaveProperty('serie-7');
    const plusTard = tousLesBlasons(etat, T + 30 * 86_400_000);
    expect(plusTard.find((b) => b.id === 'serie-7')).toMatchObject({ avance: 7, gagneLe: JOUR });
    expect(plusTard.find((b) => b.id === 'serie-30')).toMatchObject({ avance: 0, gagneLe: null });
  });

  it('rattrape une ancienne partie, et le sacre donne le sien', () => {
    const e = { ...etatVide(T), conjures: ['generale', 'sport', 'culture'], grades: { sport: 6 } };
    expect(decernerBlasons(e, T).nouveaux).toEqual(['conjures-3', 'carriere-sport']);
    expect(decernerBlasons(couronner(etatVide(T), T), T).nouveaux).toEqual(['sacre']);
  });
});

describe('deux appareils', () => {
  it('missions : le plus avancé, sans additionner ; un autre jour, le plus récent', () => {
    const s = suiviDuJour(etatVide(T), T);
    const a = { ...s, justes: 12, themes: ['sport'] };
    const b = { ...s, justes: 5, reussies: 1, themes: ['culture'] };
    expect(fusionnerSuivis(a, b)).toEqual({ ...s, justes: 12, reussies: 1, themes: ['sport', 'culture'] });
    expect(fusionnerSuivis({ ...a, jour: '2026-12-30' }, b)).toBe(b);
    expect(fusionnerSuivis(undefined, b)).toBe(b);
  });

  it('blasons : tous, à leur première date ; fusionner avec soi-même ne change rien', () => {
    expect(fusionnerBlasons({ x: '2026-12-30' }, { x: '2026-12-29', y: JOUR })).toEqual({ x: '2026-12-29', y: JOUR });
    const e = jouer(etatVide(T), 'geographie-1-1', toutes(5)).etat;
    expect(fusionnerEtats(e, e, T)).toEqual(e);
    expect(fusionnerEtats(etatVide(T), e, T).blasons).toEqual(e.blasons);
  });
});
