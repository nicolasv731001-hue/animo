'use strict';
/* Bibliothèque de questions de quiz (faits courants et vérifiables) et modèles de soirée prêts à l'emploi.
   Format d'une question : [énoncé, bonne réponse, mauvaise 1, mauvaise 2, mauvaise 3]. Les réponses sont mélangées au moment de l'utilisation. */
const CATS = {
  culture: ['Culture générale', [
    ['Combien de jours compte une année bissextile ?', '366', '365', '364', '367'],
    ['Qui a peint la Joconde ?', 'Léonard de Vinci', 'Michel-Ange', 'Raphaël', 'Botticelli'],
    ['Combien de couleurs compte l’arc-en-ciel ?', '7', '5', '6', '8'],
    ['Qui a écrit « Les Misérables » ?', 'Victor Hugo', 'Émile Zola', 'Alexandre Dumas', 'Gustave Flaubert'],
    ['Combien de cordes a une guitare classique ?', '6', '4', '5', '7'],
    ['Quelle langue parle-t-on au Brésil ?', 'Le portugais', 'L’espagnol', 'L’anglais', 'Le français'],
    ['Combien de minutes y a-t-il dans une heure et demie ?', '90', '80', '100', '120'],
    ['Quel est le plus petit pays du monde ?', 'Le Vatican', 'Monaco', 'Saint-Marin', 'Le Liechtenstein'],
    ['Quelle monnaie utilise-t-on au Japon ?', 'Le yen', 'Le won', 'Le yuan', 'Le dollar'],
    ['Qui a écrit « Le Petit Prince » ?', 'Antoine de Saint-Exupéry', 'Jules Verne', 'Albert Camus', 'Marcel Pagnol'],
    ['Quel est l’animal terrestre le plus rapide ?', 'Le guépard', 'Le lion', 'L’antilope', 'Le cheval'],
    ['Quel mois compte 28 jours en année ordinaire ?', 'Février', 'Avril', 'Juin', 'Novembre'],
  ]],
  enfants: ['Pour les enfants', [
    ['Quelle couleur obtient-on en mélangeant du bleu et du jaune ?', 'Vert', 'Orange', 'Violet', 'Marron'],
    ['Combien de pattes a un chat ?', '4', '2', '6', '8'],
    ['Quel animal fait « meuh » ?', 'La vache', 'Le mouton', 'Le cheval', 'Le cochon'],
    ['Combien y a-t-il de jours dans une semaine ?', '7', '5', '6', '8'],
    ['Quel est le plus grand animal terrestre ?', 'L’éléphant', 'Le lion', 'La girafe', 'L’ours'],
    ['Quel animal est surnommé le roi de la jungle ?', 'Le lion', 'Le tigre', 'L’éléphant', 'Le singe'],
    ['Combien de doigts a une main ?', '5', '4', '6', '10'],
    ['Quel fruit jaune les singes adorent-ils ?', 'La banane', 'La pomme', 'La fraise', 'Le raisin'],
    ['Quelle saison vient après l’hiver ?', 'Le printemps', 'L’été', 'L’automne', 'Aucune'],
    ['Quel animal nous donne la laine ?', 'Le mouton', 'La vache', 'La poule', 'Le cochon'],
    ['Combien y a-t-il de lettres dans l’alphabet français ?', '26', '24', '25', '28'],
  ]],
};

/* Bibliothèque fournie par l'organisateur (fichiers CSV convertis) : [énoncé, réponses, index de la bonne, niveau 1-3]. */
let EXT = {};
try { EXT = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'soiree-bank-data.json'), 'utf8')); } catch (e) { EXT = {}; }

const LOTS = {
  gourmand: [['Panier garni', 1], ['Bouteille de champagne', 1], ['Coffret de chocolats', 2], ['Bon d’achat 20 €', 3]],
  loisirs: [['Entrée pour deux (cinéma ou spectacle)', 2], ['Coffret cadeau', 1], ['Bon d’achat 30 €', 2], ['Jeu de société', 2]],
  soiree: [['Gros lot : week-end ou dîner pour deux', 1], ['Bouteille de vin', 3], ['Panier garni', 1], ['Bon d’achat 15 €', 3]],
  famille: [['Peluche géante', 1], ['Jeu de société', 2], ['Bon d’achat jouets', 2], ['Panier de friandises', 3]],
};

/* Modèles : type, invités, durée, activités, catégories de questions, nombre de questions, lots types. */
const TEMPLATES = [
  { id: 'quiz-amis', name: 'Soirée quiz entre amis', icon: '🎯', desc: 'Quiz de 20 questions, photos et tirage au sort.', type: 'anniversaire', guests: 25, hours: 2, activities: ['quiz', 'photos', 'tirage'], cats: ['culture', 'cinema', 'geo', 'science', 'divertissement'], nq: 20, lots: 'gourmand' },
  { id: 'club', name: 'Soirée du club', icon: '🏆', desc: 'Tournoi, match au panneau, quiz sport, loto et tombola.', type: 'club', guests: 60, hours: 4, activities: ['tournoi', 'panneau', 'quiz', 'loto', 'tombola', 'photos', 'tirage'], cats: ['sports', 'football', 'culture'], nq: 15, lots: 'soiree' },
  { id: 'loto-asso', name: 'Loto de l’association', icon: '🎱', desc: 'Loto en trois phases, tombola et tirage au sort.', type: 'association', guests: 80, hours: 3, activities: ['loto', 'tombola', 'tirage'], cats: [], nq: 0, lots: 'soiree' },
  { id: 'entreprise', name: 'Team building d’entreprise', icon: '🏢', desc: 'Quiz de 25 questions, mur de photos et tirage.', type: 'entreprise', guests: 40, hours: 2, activities: ['quiz', 'photos', 'tirage'], cats: ['culture', 'geo', 'histoire', 'science', 'arts'], nq: 25, lots: 'loisirs' },
  { id: 'quartier', name: 'Fête de quartier ou de famille', icon: '🎈', desc: 'Quiz pour tous les âges, loto, tombola et photos.', type: 'quartier', guests: 70, hours: 3, activities: ['quiz', 'loto', 'tombola', 'photos'], cats: ['enfants', 'famille', 'animaux', 'cuisine'], nq: 15, lots: 'famille' },
  { id: 'tournoi', name: 'Tournoi sportif', icon: '⚽', desc: 'Tournoi, match au panneau de score et tirage.', type: 'club', guests: 40, hours: 4, activities: ['tournoi', 'panneau', 'tirage'], cats: [], nq: 0, lots: 'soiree' },
];

const shuffle = (a) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const poolOf = (c, level) => {
  if (EXT[c]) return EXT[c].q.filter((q) => !level || q[3] === level).map(([t, a, g]) => ({ c, t, a, g, ord: a.length === 2 }));
  if (CATS[c]) return CATS[c][1].map(([t, good, ...bad]) => ({ c, t, a: [good, ...bad], g: 0, ord: false }));
  return [];
};
const known = (c) => Object.prototype.hasOwnProperty.call(EXT, c) || Object.prototype.hasOwnProperty.call(CATS, c);
/** Tire n questions au hasard dans les catégories données (réparties), niveau facultatif (1 facile, 2 moyen, 3 difficile). */
function pick(cats, n, time, level) {
  const ids = (Array.isArray(cats) ? cats : []).filter(known), lv = [1, 2, 3].includes(+level) ? +level : 0;
  const pool = shuffle(ids.flatMap((c) => poolOf(c, lv))), out = [], per = {}, cap = Math.ceil(n / Math.max(1, ids.length));
  for (const x of pool) { if (out.length >= n) break; if ((per[x.c] || 0) >= cap) continue; per[x.c] = (per[x.c] || 0) + 1; out.push(x); }
  for (const x of pool) { if (out.length >= n) break; if (!out.includes(x)) out.push(x); }
  return shuffle(out).slice(0, n).map((x) => { const good = x.a[x.g], a = x.ord ? x.a.slice() : shuffle(x.a); return { text: x.t, a, good: a.indexOf(good), time: time || 20, cat: (EXT[x.c] ? EXT[x.c].name : CATS[x.c][0]) }; });
}
const catalogue = () => ({ cats: [...Object.entries(EXT).map(([id, c]) => ({ id, name: c.name, n: c.q.length })), ...Object.entries(CATS).map(([id, [name, qs]]) => ({ id, name, n: qs.length }))], templates: TEMPLATES.map((t) => ({ id: t.id, name: t.name, icon: t.icon, desc: t.desc, type: t.type, guests: t.guests, hours: t.hours, activities: t.activities })) });
const lotsOf = (key) => (LOTS[key] || LOTS.soiree).map(([name, qty]) => ({ name, qty }));
module.exports = { known, TEMPLATES, pick, catalogue, lotsOf, total: () => Object.values(EXT).reduce((n, c) => n + c.q.length, 0) + Object.values(CATS).reduce((n, c) => n + c[1].length, 0) };
