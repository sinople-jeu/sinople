import { describe, expect, it } from 'vitest';
import { ordreChoix, ordreQuestions } from '../src/lib/jeu/melange';
import { avancement, prochaineLecon, type LeconConnue } from '../src/lib/jeu/prochaine';
import { ecrireEnCours, etatVide, idEnCours, lireEnCours, terminerLecon, DUREE_EN_COURS_MS, type Stockage } from '../src/lib/stockage/local';

const t0 = Date.parse('2026-12-29T18:00:00Z');
const qs = [...'abcdefgh'].map((id, i) => ({ id, niveau: i < 4 ? 'facile' : i < 6 ? 'moyen' : 'difficile' }));
const graines = Array.from({ length: 40 }, (_, i) => i * 7919 + 1);

describe('mélange', () => {
  it('garde toutes les questions, du plus facile au plus difficile', () => {
    for (const g of graines) {
      const m = ordreQuestions(qs, g);
      expect(m.map((q) => q.id).sort()).toEqual(qs.map((q) => q.id));
      expect(m.map((q) => q.niveau)).toEqual(qs.map((q) => q.niveau));
    }
    expect(new Set(graines.map((g) => ordreQuestions(qs, g).map((q) => q.id).join(''))).size).toBeGreaterThan(10);
  });
  it('rend le même ordre pour une même graine, et l’ordre écrit sans graine', () => {
    expect(ordreQuestions(qs, 42)).toEqual(ordreQuestions(qs, 42));
    expect(ordreQuestions(qs, null)).toEqual(qs);
    expect(ordreChoix(['a', 'b', 'c', 'd'], 'x', null)).toEqual([0, 1, 2, 3]);
  });
  it('déplace la bonne réponse d’une partie à l’autre, sans perdre de choix', () => {
    const places = new Set(graines.map((g) => {
      const o = ordreChoix(['a', 'b', 'c', 'd'], 'geo-1', g);
      expect([...o].sort()).toEqual([0, 1, 2, 3]);
      return o.indexOf(0);
    }));
    expect(places.size).toBe(4);
  });
  it('laisse en place les choix qui parlent des autres', () => {
    for (const g of graines) expect(ordreChoix(['Celui du haut', 'Celui du bas', 'Les deux', 'Aucun, la veste se porte ouverte'], 'x', g)).toEqual([0, 1, 2, 3]);
  });
});

describe('leçon reprise', () => {
  it('retrouve l’ordre mélangé, et refuse un autre ordre', () => {
    let d: string | null = null;
    const s: Stockage = { getItem: () => d, setItem: (_, v) => void (d = v) };
    const [un, deux] = ordreQuestions(qs, 77).map((q) => q.id);
    ecrireEnCours(s, { leconId: 'l', suivante: 2, reponses: { [un]: true, [deux]: false }, points: {}, graine: 77, le: t0 });
    expect(lireEnCours(s, 'l', (g) => ordreQuestions(qs, g).map((q) => q.id), t0)?.graine).toBe(77);
    expect(idEnCours(s, t0)).toBe('l');
    expect(idEnCours(s, t0 + DUREE_EN_COURS_MS + 1)).toBeNull();
  });
});

describe('leçon rejouée et révision', () => {
  const fin = (juste: boolean) => ({ theme: 'g', leconId: 'g-1-1', etape: 1, epreuve: false, reussie: juste, points: 0, score: 0, reponses: { a: juste } });
  it('un rejeu du même jour ne fait avancer la fiche qu’une fois', () => {
    let e = terminerLecon(etatVide(t0), fin(false), t0);
    e = terminerLecon(e, fin(true), t0);
    expect(e.revision.a).toEqual({ boite: 2, aRevoirLe: '2026-12-30' });
    e = terminerLecon(terminerLecon(e, fin(true), t0), fin(true), t0);
    expect(e.revision.a).toEqual({ boite: 2, aRevoirLe: '2026-12-30' });
  });
  it('une erreur renvoie toujours la fiche au début', () => {
    let e = terminerLecon(terminerLecon(etatVide(t0), fin(false), t0), fin(true), t0);
    e = terminerLecon(e, fin(false), t0);
    expect(e.revision.a.boite).toBe(1);
  });
});

describe('continuer', () => {
  const l = (theme: string, etape: number, lecon: number, epreuve = false): LeconConnue => ({ id: `${theme}-${etape}-${lecon}`, theme, etape, lecon, epreuve });
  const lecons = [l('geo', 1, 1), l('geo', 1, 2), l('geo', 1, 3, true), l('geo', 2, 1), l('art', 1, 1), l('art', 1, 2)];
  const faite = (derniereFois: string) => ({ meilleurScore: 100, nbParties: 1, derniereFois });
  it('rien pour un nouveau joueur, la leçon en cours d’abord', () => {
    expect(prochaineLecon(etatVide(t0), lecons)).toBeNull();
    expect(prochaineLecon(etatVide(t0), lecons, 'art-1-1')).toBe('art-1-1');
  });
  it('la suivante du dernier thème joué, puis l’épreuve, puis l’étape d’après', () => {
    const e = { ...etatVide(t0), leconsFaites: { 'geo-1-1': faite('2026-12-28'), 'art-1-1': faite('2026-12-27') } };
    expect(prochaineLecon(e, lecons)).toBe('geo-1-2');
    const f = { ...e, leconsFaites: { ...e.leconsFaites, 'geo-1-2': faite('2026-12-28') } };
    expect(prochaineLecon(f, lecons)).toBe('geo-1-3');
    expect(prochaineLecon({ ...f, grades: { geo: 2 } }, lecons)).toBe('geo-2-1');
    expect(avancement(f, lecons, 'geo')).toEqual({ faites: 2, total: 4 });
  });
});
