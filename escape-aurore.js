// Escape game n°2 : « Station Aurore ». Les réponses restent sur le serveur (jamais envoyées aux téléphones).
// Histoire, énigmes, réponses et indices. Reste sur le serveur.
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const one = (...v) => r => v.includes(r);
const doc = (file, title) => ({ title, src: `a/${file}.svg` });

const intro = "Année 2087. Vous sortez d'un sommeil artificiel à bord de la station Aurore. L'ordinateur de bord, ARIA, est à moitié hors service et l'oxygène baisse. Vous avez 60 minutes pour traverser la station et rejoindre la capsule de retour. Chaque indice coûte 2 minutes d'oxygène.";

const steps = [
{ titre: 'Le réveil', question: 'Quel code à 4 chiffres ouvre le sas ?',
  message: "Bonjour équipage. Vous avez dormi... plus longtemps que prévu. La porte du module de réveil est verrouillée. Mes mémoires sont abîmées, mais je sais une chose : la commandante adorait la hiérarchie.",
  docs: [doc('sas', 'Le sas'), doc('badges', 'Les badges')], ok: one('7294'),
  indices: ["Les numéros de cabine vous seront utiles.", "Comptez les galons sur chaque badge.", "Du plus grand nombre de galons au plus petit, lisez les numéros de cabine."],
  explication: "Commandante, pilote, ingénieure, médecin : 7 2 9 4." },
{ titre: 'La radio', question: 'Quel mot a été envoyé ?',
  message: "Le sas est ouvert. Un message arrive sur la radio, mais notre opérateur avait une manie pour protéger ses transmissions. Retrouvez le mot et gardez-le bien en tête.",
  docs: [doc('radio', 'Le récepteur'), doc('memo', "La note de l'opérateur")], ok: one('ORBITE'),
  indices: ["La note décrit un alphabet inversé.", "A devient Z, B devient Y : écrivez les deux alphabets l'un sous l'autre.", "L = O, I = R, Y = B..."],
  explication: "Avec l'alphabet miroir, LIYRGV se lit ORBITE." },
{ titre: 'Panne de courant', question: "Dans quel ordre réarmer les disjoncteurs ? (les 5 initiales)",
  message: "Coupure générale ! Les consignes de sécurité ont été réparties entre vos téléphones. Aucun de vous n'a tout : parlez-vous !",
  docs: [doc('tableau', 'Le tableau électrique')], ok: one('VBROJ', 'VERTBLEUROUGEORANGEJAUNE'),
  secrets: ['Le ROUGE se réarme juste après le BLEU.', 'Le VERT se réarme avant le BLEU.', "L'ORANGE se réarme après le ROUGE.", "Le JAUNE se réarme après l'ORANGE."],
  indices: ["Il y a 4 consignes en tout, réparties entre les joueurs.", "BLEU puis ROUGE se suivent forcément.", "La suite commence par VERT, BLEU..."],
  explication: "Vert, Bleu, Rouge, Orange, Jaune." },
{ titre: 'La serre', question: 'Quel est le code de la serre ?',
  message: "Le courant revient. La serre produit votre oxygène, mais l'arrosage automatique attend son code.",
  docs: [doc('serre', 'Le panneau de la serre')], ok: one('27'),
  indices: ["Chaque plante vaut un nombre.", "La première ligne donne la valeur de la fougère.", "Fougère = 6, tomate = 4."],
  explication: "Fougère 6, tomate 4, champignon 3 : 6 × 4 + 3 = 27." },
{ titre: 'La carte des étoiles', question: "Quelle étoile guide le retour ?",
  message: "Pour programmer la trajectoire, il me faut l'étoile de référence. Ses coordonnées ont été fragmentées et envoyées sur vos téléphones. Retenez bien son nom.",
  docs: [doc('carte', 'La carte stellaire')], ok: one('SIRIUS'),
  secrets: ['Lettre n° 1 : C2', 'Lettre n° 2 : E5', 'Lettre n° 3 : A4', 'Lettre n° 4 : F1', 'Lettre n° 5 : B6', 'Lettre n° 6 : D3'],
  indices: ["Une coordonnée = une colonne (lettre) et une ligne (chiffre).", "Lisez les lettres dans l'ordre des numéros.", "L'étoile commence par S, I, R..."],
  explication: "Les six coordonnées épellent SIRIUS." },
{ titre: 'Le signal', question: "Quel mot entendez-vous ?",
  message: "Une balise de détresse émet depuis le laboratoire. C'est un vieux système : des points et des traits. Écoutez bien.",
  docs: [doc('morse', 'Le code morse')], audio: [{ title: 'La balise', src: 'a/signal.mp3' }], ok: one('NOVA'),
  indices: ["Un son court est un point, un son long est un trait.", "Il y a 4 lettres, séparées par des silences.", "La première lettre est N (trait, point)."],
  explication: "La balise émet NOVA, le nom du laboratoire." },
{ titre: 'Contamination', question: 'Quel est le numéro de la fiole contaminée ?',
  message: "Alerte biologique au laboratoire NOVA. Une seule fiole est contaminée. Les résultats d'analyse sont éparpillés sur vos téléphones.",
  docs: [doc('fioles', 'Les fioles')], ok: one('6', 'N6', 'FIOLE6', 'NUMERO6'),
  secrets: ["Analyse : le liquide contaminé n'est PAS bleu.", 'Analyse : la fiole a un bouchon CARRÉ.', 'Analyse : la fiole porte un numéro PAIR.', 'Analyse : la fiole est remplie à PLUS de la moitié.'],
  indices: ["Éliminez les fioles une consigne après l'autre.", "Il faut les 4 analyses pour conclure.", "La fiole est verte."],
  explication: "Seule la fiole n° 6 remplit les quatre conditions." },
{ titre: 'La capsule', question: 'Quel est le mot de passe de la capsule ?',
  message: "Dernière porte. La capsule exige un mot de passe de cinq lettres, construit avec vos propres découvertes. Vite, l'oxygène baisse !",
  docs: [doc('capsule', 'La console de la capsule')], ok: one('TERRE'),
  indices: ["Retrouvez le mot de la radio (salle 2) et l'étoile (salle 5).", "R5 signifie : la 5e lettre du mot de la radio.", "Radio = ORBITE, étoile = SIRIUS."],
  explication: "5e, 6e et 2e lettres d'ORBITE, 3e de SIRIUS, puis 6e d'ORBITE : TERRE." }
];

const fin = "Mot de passe accepté. La capsule se détache de la station. Par le hublot, la Terre grandit. Ici ARIA : merci, équipage. Bon retour à la maison.";
module.exports = {
  id: 'aurore', common: 'vercors', titre: 'Station Aurore', emoji: '🚀', font: 'Share+Tech+Mono',
  accroche: "Année 2087 : réveillés à bord d'une station à moitié hors service, vous avez 60 minutes d'oxygène pour rejoindre la capsule de retour.",
  logo: 'a/terre.svg', finalImages: ['a/terre.svg'], intro, steps, fin, norm, duree: 3600e3, penalite: 120e3
};
