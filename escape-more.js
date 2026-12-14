// Escape games de la 2e génération (un seul fichier pour rester sous la limite de fichiers GitHub).
// Les réponses restent sur le serveur (jamais envoyées aux téléphones). Images et sons : paquet escape-v2.pack.
'use strict';
const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const MORE = {};
const def = (id, emoji, g) => {
  g.steps.forEach((st) => { st.ok = (r) => st.reponses.map(norm).includes(r); });
  const m = g.meta;
  MORE[id] = { id, v2: true, client: 'v2', pack: 'v2', titre: m.titre, emoji, accroche: (m.accroche || '') + '. ' + (m.intro || '').split('. ')[0] + '.', logo: (g.fin.image || ''), meta: m, steps: g.steps, fin: g.fin, norm, duree: g.DUREE, penaltyHint: g.PENALITE_INDICE, penaltyErr: g.PENALITE_ERREUR };
};
def('casse', '💾', (() => {
const photo = (title, f) => ({ title, src: `a/${f}.jpg` });
const son = (title, f) => ({ title, src: `a/${f}.mp3` });
const duo = (title, jour, nuit, labels = ['☀ Lumière du jour', '🌙 Lampe de nuit']) => ({ title, src: `a/${jour}.jpg`, src2: `a/${nuit}.jpg`, labels });
const meta = {
  titre: 'Casse numérique', mode: 'terminal', glitch: true, lieu: 'Couche', narrateur: 'Nyx', lancer: 'Lancer l’intrusion',
  accroche: '6 couches de sécurité · 45 minutes avant la traque',
  intro: "Néo-Lyon, 2089. La mégacorporation Helix a vidé les comptes de tout un quartier en cryptomonnaie. Votre équipe va la reprendre. Six couches de sécurité, 45 minutes avant qu'Helix ne remonte jusqu'à vous.",
  theme: { bg: '#07040f', bg2: '#2a0b45', panel: '#140a24', text: '#e8f7ff', paper: '#0c0618', ink: '#3df8ff', accent: '#2ff3ff', accent2: '#ff2bd0', line: '#4a2275', font: "ui-monospace, Consolas, monospace" }
};
const n = i => [son(`Nyx (couche ${i})`, `n${i}`)];
const led = [{ l: 'Rouge', c: '#d3202c' }, { l: 'Vert', c: '#1f9e46' }, { l: 'Bleu', c: '#2357d9' }, { l: 'Blanc', c: '#eee', t: '#111' }];
const cesar = (w, k) => [...w].map(c => String.fromCharCode((c.charCodeAt(0) - 65 + k) % 26 + 65)).join('');
const flux = { title: 'Le flux chiffré', flux: { titre: 'FLUX HELIX — chaque lettre est avancée de la valeur de la clé', periode: 12,
  trames: [3, 7, 11, 5, 9].map(k => ({ cle: '+' + k, texte: cesar('VECTEUR', k) })) } };
const steps = [
{ titre: 'Le pare-feu', question: 'Reliez chaque fil à son port.',
  message: "Première couche : le pare-feu. Quatre fils, quatre ports. J'ai intercepté des bribes, je les envoie sur vos terminaux.",
  docs: [photo('Le boîtier réseau', 'boitier')], audio: n(1),
  input: { type: 'cables', gauche: [{ l: 'Cyan', c: '#22d3ee' }, { l: 'Magenta', c: '#e335c4' }, { l: 'Jaune', c: '#e6c012' }, { l: 'Blanc', c: '#eeeeee' }], droite: ['Port 22', 'Port 80', 'Port 443', 'Port 8080'] }, reponses: ['0312'],
  secrets: ['Le fil magenta va sur le port 8080.', 'Le fil cyan est sur un port plus petit que le fil jaune.', 'Le fil jaune ne va pas sur le port 443.'],
  indices: ["Réunissez les trois bribes.", "Il reste les ports 22, 80 et 443 pour cyan, jaune et blanc.", "Cyan 22, magenta 8080, jaune 80, blanc 443."],
  explication: "Cyan 22, magenta 8080, jaune 80, blanc 443." },
{ titre: 'Le badge', question: 'Quel est le code PIN du badge ?',
  message: "Nous avons le badge d'un employé. Son bureau est plein d'indices : il n'a aucune mémoire.",
  docs: [photo('Le bureau de l’employé', 'badge')], audio: n(2), input: { type: 'digits', n: 4 }, reponses: ['7304'],
  indices: ["Lisez le post-it.", "Il faut le matricule du badge, lu à l'envers.", "Matricule 4037, à l'envers : 7304."],
  explication: "Le matricule 4037 à l'envers : 7304." },
{ titre: 'Le déchiffrement', question: 'Quel mot se cache dans le flux ?',
  message: "Le mot de passe maître circule, chiffré, et la clé change toutes les douze secondes. Ouvrez le flux et déchiffrez en direct.",
  docs: [flux], audio: n(3), input: { type: 'text' }, reponses: ['VECTEUR'],
  indices: ["Notez le texte et sa clé au même moment.", "Reculez chaque lettre de la valeur de la clé ; après A vient Z.", "Le mot commence par V-E-C."],
  explication: "Quelle que soit la clé, le mot clair est VECTEUR." },
{ titre: 'Les serveurs', question: 'Entrez la couleur du voyant de chaque baie, dans l’ordre des numéros.',
  message: "Salle des serveurs. Les baies ne sont pas rangées dans l'ordre. Le système veut la couleur du voyant de la baie 1, puis 2, 3 et 4.",
  docs: [photo('La salle des serveurs', 'serveurs')], audio: n(4), input: { type: 'symboles', n: 4, options: led }, reponses: ['1320'],
  indices: ["Lisez le numéro inscrit sous chaque baie.", "Commencez par la baie numéro 1, où qu'elle soit.", "Vert, blanc, bleu, rouge."],
  explication: "Baie 1 verte, 2 blanche, 3 bleue, 4 rouge." },
{ titre: 'La clé maîtresse', question: 'Quelle clé décimale saisir ? (3 chiffres)',
  message: "La console réclame une clé. Helix la note en hexadécimal. Convertissez et additionnez.",
  docs: [photo('La console', 'console')], audio: n(5), input: { type: 'digits', n: 3 }, reponses: ['135'],
  indices: ["En hexadécimal, A vaut 10 et F vaut 15.", "2A = 2 × 16 + 10 = 42.", "42 + 93 = 135."],
  explication: "0x2A = 42, 0x5D = 93, total 135." },
{ titre: 'Le transfert', question: 'Sur quel portefeuille les fonds volés ont-ils fini ?',
  message: "Dernière couche. Suivez l'argent du quartier à travers le journal des transferts. Une erreur et Helix nous repère.",
  docs: [photo('Le journal des transferts', 'journal')], audio: n(6), input: { type: 'choice', options: ['ORION', 'KAPPA', 'DELTA', 'SIGMA'] }, reponses: ['SIGMA'],
  indices: ["Partez du compte QUARTIER.", "Suivez chaque transfert, de compte en compte, jusqu'au bout.", "Quartier, Orion, Delta, puis Sigma."],
  explication: "QUARTIER → ORION → DELTA → SIGMA." }
];
const fin = { titre: '💾 Fonds récupérés', titreTard: '💾 Récupérés à la dernière seconde !', image: 'a/serveurs.jpg',
  message: "Les portefeuilles du quartier se remplissent un à un. Chez Helix, les écrans virent au rouge : trop tard. Nyx coupe la ligne. « Beau travail. On ne s'est jamais vus. »" };
return { meta, steps, fin, DUREE: 2700e3, PENALITE_INDICE: 90e3, PENALITE_ERREUR: 120e3 };

})());
def('labyrinthe', '🧠', (() => {
const photo = (title, f) => ({ title, src: `a/${f}.jpg` });
const son = (title, f) => ({ title, src: `a/${f}.mp3` });
const duo = (title, jour, nuit, labels = ['☀ Lumière du jour', '🌙 Lampe de nuit']) => ({ title, src: `a/${jour}.jpg`, src2: `a/${nuit}.jpg`, labels });
const meta = {
  titre: 'Le labyrinthe des souvenirs', mode: 'memoire', lieu: 'Souvenir', narrateur: 'La petite voix', lancer: 'Fermer les yeux',
  accroche: "6 souvenirs · 60 minutes pour retrouver qui vous êtes",
  intro: "Vous ne savez plus rien. Ni votre nom, ni comment vous êtes arrivés ici. Vous êtes à l'intérieur de votre propre mémoire. Passez d'un souvenir à l'autre sur vos téléphones, observez, écoutez, et retrouvez qui vous êtes avant de vous réveiller.",
  theme: { bg: '#07090f', bg2: '#232a47', panel: '#141a2c', text: '#e8e9f5', paper: '#e8e9f5', ink: '#141a2c', accent: '#a8b8ff', accent2: '#b0567f', line: '#38416b', font: 'Georgia, serif' }
};
const n = i => [son(`La petite voix (souvenir ${i})`, `n${i}`)];
const R = {
  chambre: { nom: 'La chambre', src: 'a/chambre.jpg', son: 'a/amb-chambre.mp3', texte: "Une boîte à musique, un dessin au mur. L'odeur des draps propres. Vous avez été petit ici." },
  cuisine: { nom: 'La cuisine', src: 'a/cuisine.jpg', son: 'a/amb-cuisine.mp3', texte: "L'horloge fait tic-tac. Un gâteau attend sur la table. Quelqu'un vous appelait pour le goûter." },
  plage: { nom: 'La plage', src: 'a/plage.jpg', son: 'a/amb-plage.mp3', texte: "Le bruit des vagues. Le sable chaud sous les pieds. Vous avez construit quelque chose ici." },
  gare: { nom: 'La gare', src: 'a/gare.jpg', son: 'a/amb-gare.mp3', texte: "Une annonce grésille. Un billet froissé dans votre main. Vous êtes parti. Ou vous alliez partir." },
  hopital: { nom: "La chambre d'hôpital", src: 'a/hopital.jpg', son: 'a/amb-hopital.mp3', texte: "Un bip régulier. Une lumière blanche. C'est le dernier souvenir avant le noir." }
};
const carte = (title, ids) => ({ title, explore: { start: ids[0], pieces: Object.fromEntries(ids.map(id => [id, { ...R[id], portes: ids.filter(x => x !== id).map(x => ({ to: x, label: R[x].nom })) }])) } });
const coul = [{ l: 'Rouge', c: '#b81d1d' }, { l: 'Bleu', c: '#1d4fb8' }, { l: 'Jaune', c: '#e6c012', t: '#111' }, { l: 'Vert', c: '#2a8a3a' }];
const steps = [
{ titre: 'Le compagnon', question: 'Comment s’appelait votre chien ?',
  message: "Dans la chambre, un dessin montre un chien. Son nom vous échappe... mais il mangeait forcément quelque part.",
  docs: [carte('Explorer : chambre et cuisine', ['chambre', 'cuisine'])], audio: n(1), input: { type: 'text' }, reponses: ['PLUME'],
  indices: ["Passez d'un souvenir à l'autre avec les portes sous l'image.", "Regardez la gamelle dans la cuisine.", "Le nom est PLUME."],
  explication: "La gamelle portait son nom : PLUME." },
{ titre: "L'anniversaire", question: 'En quelle année avez-vous eu ce gâteau ? (4 chiffres)',
  message: "Le gâteau de la cuisine... Comptez. Et retrouvez l'année de votre naissance quelque part dans la chambre.",
  docs: [carte('Explorer : la cuisine et la chambre', ['cuisine', 'chambre'])], audio: n(2), input: { type: 'digits', n: 4 }, reponses: ['1998'],
  indices: ["Combien de bougies sur le gâteau ?", "Le cadre de naissance, au mur de la chambre, donne l'année.", "Né en 1990, huit bougies."],
  explication: "1990 + 8 bougies = 1998." },
{ titre: 'Les drapeaux', question: 'De quelle couleur étaient les drapeaux, de gauche à droite ?',
  message: "La mer. Vous aviez planté quatre drapeaux sur votre château de sable. Il fallait se souvenir de l'ordre, c'était important.",
  docs: [carte('Explorer : la plage', ['plage', 'cuisine', 'chambre'])], audio: n(3), input: { type: 'symboles', n: 4, options: coul }, reponses: ['2031'],
  indices: ["Retournez à la plage.", "Observez le château de sable.", "Jaune, rouge, vert, bleu."],
  explication: "Jaune, rouge, vert, bleu." },
{ titre: 'Le train', question: 'Sur quel quai était votre train ? Et à quelle heure ? (5 chiffres)',
  message: "La gare. Vous avez couru pour attraper un train. Composez le numéro du quai, puis son heure de départ.",
  docs: [carte('Explorer : la gare', ['gare', 'plage', 'cuisine', 'chambre'])], audio: n(4), input: { type: 'digits', n: 5 }, reponses: ['31742'],
  indices: ["Votre billet donne la destination.", "Cherchez cette destination sur le panneau des départs.", "Lyon : quai 3, 17 h 42."],
  explication: "Le billet pour Lyon : quai 3, 17 h 42." },
{ titre: 'Le fil du temps', question: 'Remettez vos souvenirs dans l’ordre de votre vie.',
  message: "Les pièces se mélangent. Chacune porte une date. Du plus ancien au plus récent.",
  docs: [carte('Explorer tous les souvenirs', ['hopital', 'gare', 'plage', 'cuisine', 'chambre'])], audio: n(5),
  input: { type: 'placer', items: ['La gare', 'La chambre', "L'hôpital", 'La plage'], slots: ['1er', '2e', '3e', '4e'] }, reponses: ['1302'],
  indices: ["Chaque souvenir a une date : dessin, photo, billet, bracelet.", "La chambre est le plus ancien, l'hôpital le plus récent.", "Chambre, plage, gare, hôpital."],
  explication: "Chambre (1995), plage (2004), gare (2019), hôpital (2026)." },
{ titre: 'Qui êtes-vous ?', question: 'Quel est votre prénom ?',
  message: "Chaque grand souvenir a gardé une lettre de vous. Prenez-les dans l'ordre de votre vie : chambre, plage, gare, hôpital.",
  docs: [carte('Explorer tous les souvenirs', ['chambre', 'plage', 'gare', 'hopital', 'cuisine'])], audio: n(6), input: { type: 'text' }, reponses: ['LENA'],
  indices: ["Cherchez une grande lettre dans chacun des quatre souvenirs.", "Cube, coquillage, autocollant de valise, bracelet.", "L, É, N, A."],
  explication: "L, E, N, A : vous êtes Léna." }
];
const fin = { titre: '👁 Vous ouvrez les yeux', titreTard: '👁 Réveil de justesse !', image: 'a/hopital.jpg',
  message: "Une lumière blanche, un bip régulier, une main dans la vôtre. « Léna ? Léna, tu m'entends ? » Oui. Vous vous souvenez de tout." };
return { meta, steps, fin, DUREE: 3600e3, PENALITE_INDICE: 120e3, PENALITE_ERREUR: 120e3 };

})());
def('templiers', '⚔️', (() => {
const photo = (title, f) => ({ title, src: `a/${f}.jpg` });
const son = (title, f) => ({ title, src: `a/${f}.mp3` });
const duo = (title, jour, nuit, labels = ['☀ Lumière du jour', '🌙 Lampe de nuit']) => ({ title, src: `a/${jour}.jpg`, src2: `a/${nuit}.jpg`, labels });
const meta = {
  titre: 'Le trésor des Templiers', mode: 'templier', lieu: 'Épreuve', narrateur: 'Frère Aymeric', lancer: 'Ouvrir la commanderie',
  accroche: "6 épreuves · 60 minutes · un trésor scellé depuis sept siècles",
  intro: "Sous la vieille commanderie, vous venez de découvrir le testament d'un frère du Temple. Il promet un trésor à ceux qui sauront lire ses parchemins, sa carte et ses pierres. Les bougies ne dureront pas éternellement.",
  theme: { bg: '#120d07', bg2: '#3a2a14', panel: '#21180c', text: '#f0e3c2', paper: '#f0e3c2', ink: '#2a1c08', accent: '#d4a84b', accent2: '#8c1c13', line: '#5b4522', font: 'Georgia, serif' }
};
const n = i => [son(`Frère Aymeric (épreuve ${i})`, `n${i}`)];
const gl = [{ g: '✚', l: 'Croix' }, { g: '♔', l: 'Couronne' }, { g: '★', l: 'Étoile' }, { g: '♥', l: 'Cœur' }, { g: '☾', l: 'Lune' }];
const steps = [
{ titre: 'Le parchemin chiffré', question: 'Où devez-vous descendre ?',
  message: "Le premier parchemin indique un lieu, mais ses lettres ont été déplacées. Un frère instruit connaissait le code de César.",
  docs: [photo('Le parchemin', 'parchemin')], audio: n(1), input: { type: 'text' }, reponses: ['CRYPTE'],
  indices: ["Lisez la note en bas du parchemin.", "Reculez chaque lettre de 3 rangs dans l'alphabet : D devient A.", "F devient C, U devient R..."],
  explication: "FUBSWH, reculé de trois lettres : CRYPTE." },
{ titre: "L'alphabet des frères", question: 'Quel mot est gravé sur la dalle ?',
  message: "Dans la crypte, une dalle porte des signes inconnus. Les frères avaient leur propre alphabet.",
  docs: [photo('La dalle gravée', 'dalle'), photo("L'alphabet secret", 'alphabet')], audio: n(2), input: { type: 'text' }, reponses: ['CHAPELLE'],
  indices: ["Chaque signe correspond à une lettre.", "Comparez les signes un par un, avec les points.", "Le mot commence par C-H."],
  explication: "La dalle disait : CHAPELLE." },
{ titre: 'La carte', question: 'Réglez la boussole : le cap de chacune des 4 étapes.',
  message: "De la CHAPELLE, rends-toi au PUITS. Du puits, marche jusqu'au CHÊNE. Du chêne, gagne la TOUR. De la tour, enfin, va à la GROTTE.",
  docs: [photo('La vieille carte', 'carte')], audio: n(3), input: { type: 'boussole', n: 4 }, reponses: ['2076'],
  indices: ["Repérez la rose des vents : le nord est en haut.", "Première étape : de la chapelle au puits, on va plein est.", "Est, Nord, Nord-Ouest, Ouest."],
  explication: "Est, Nord, Nord-Ouest, Ouest." },
{ titre: 'La pierre scellée', question: 'Composez le code de la pierre.',
  message: "Dans la grotte, une pierre scellée réclame quatre chiffres. « L'année où le roi fit saisir nos frères. »",
  docs: [photo('La pierre scellée', 'pierre')], audio: n(4), input: { type: 'digits', n: 4 }, reponses: ['1307'],
  indices: ["La pierre est gravée en chiffres romains.", "M = 1000, C = 100, V = 5, I = 1.", "MCCCVII = 1000 + 300 + 7."],
  explication: "MCCCVII : 1307, l'année de l'arrestation des Templiers." },
{ titre: 'Les quatre gisants', question: "Gravez les symboles des quatre tombeaux, de gauche à droite.",
  message: "Quatre chevaliers reposent côte à côte. Chacun avait un symbole. Leurs compagnons ont laissé des témoignages, que vous avez entre les mains.",
  docs: [photo('Les quatre tombeaux', 'gisants')], audio: n(5), input: { type: 'symboles', n: 4, options: gl }, reponses: ['2013'],
  secrets: ['La Croix ne repose à aucune des deux extrémités.', 'La Couronne repose juste à gauche du Cœur.', "L'Étoile repose quelque part à gauche de la Couronne.", "La Lune n'appartient à aucun des quatre gisants."],
  indices: ["Lisez tous les témoignages à voix haute.", "Couronne et Cœur se suivent, dans cet ordre.", "Étoile, Croix, Couronne, Cœur."],
  explication: "Étoile, Croix, Couronne, Cœur." },
{ titre: 'Les trois coffres', question: 'Quel coffre contient le trésor ?',
  message: "Trois coffres, trois inscriptions. « Une seule dit la vérité. Ouvrez le mauvais, et la voûte s'écroule. »",
  docs: [photo('Les trois coffres', 'coffres')], audio: n(6), input: { type: 'choice', options: ["Le coffre d'or", "Le coffre d'argent", 'Le coffre de bois'] }, reponses: ["Le coffre d'argent"],
  indices: ["Supposez que le trésor est dans un coffre, puis comptez les phrases vraies.", "S'il était dans l'or, deux phrases seraient vraies.", "Dans l'argent, seule la phrase du coffre de bois est vraie."],
  explication: "Avec le trésor dans l'argent, seule l'inscription du bois est vraie." }
];
const fin = { titre: '⚔ Le trésor est à vous', titreTard: '⚔ Trouvé à la dernière bougie !', image: 'a/coffres.jpg',
  message: "Le coffre d'argent s'ouvre sur sept siècles de silence : pièces d'or, sceaux et une dernière lettre. « Gardez-le mieux que nous. »" };
return { meta, steps, fin, DUREE: 3600e3, PENALITE_INDICE: 120e3, PENALITE_ERREUR: 180e3 };

})());
def('archimage', '🧙', (() => {
const photo = (title, f) => ({ title, src: `a/${f}.jpg` });
const son = (title, f) => ({ title, src: `a/${f}.mp3` });
const duo = (title, jour, nuit, labels = ['☀ Lumière du jour', '🌙 Lampe de nuit']) => ({ title, src: `a/${jour}.jpg`, src2: `a/${nuit}.jpg`, labels });
const meta = {
  titre: "L'archimage disparu", mode: 'magie', lieu: 'Leçon', narrateur: 'Élise, apprentie', lancer: "Entrer à l'Académie",
  accroche: '6 leçons · 60 minutes avant le grand examen',
  intro: "À l'Académie des Arcanes, l'archimage Orendal a disparu la veille de l'examen final. Son laboratoire est fermé par des sortilèges. Potions, miroirs et incantations : prouvez que vous avez appris vos leçons et retrouvez-le.",
  theme: { bg: '#0a0a1c', bg2: '#272560', panel: '#161538', text: '#ece9ff', paper: '#ece9ff', ink: '#17153a', accent: '#9be8ff', accent2: '#8a3ffc', line: '#3d3a7a', font: 'Georgia, serif' }
};
const n = i => [son(`Élise (leçon ${i})`, `n${i}`)];
const el4 = [{ g: '🔥', l: 'Feu' }, { g: '💧', l: 'Eau' }, { g: '🌱', l: 'Terre' }, { g: '💨', l: 'Air' }];
const steps = [
{ titre: 'La potion de clairvoyance', question: 'Quels ingrédients, et dans quel ordre ?',
  message: "La porte du laboratoire ne cède qu'à la potion de clairvoyance. Le grimoire explique la recette à sa façon. Attention, un ingrédient est de trop.",
  docs: [photo('Le grimoire', 'grimoire'), photo('Les ingrédients', 'ingredients')], audio: n(1),
  input: { type: 'placer', items: ['Mandragore', 'Plume', 'Larme', 'Écaille', 'Racine noire'], slots: ['1er', '2e', '3e', '4e'], bouton: '⚗ Verser' }, reponses: ['0312'],
  indices: ["La larme termine toujours.", "La plume suit immédiatement l'écaille.", "Mandragore, écaille, plume, larme."],
  explication: "Mandragore, écaille, plume, larme." },
{ titre: "L'antidote", question: "Quelle fiole est l'antidote ?",
  message: "La potion a réveillé un nuage empoisonné ! Quatre fioles sont posées sur l'étagère, une seule est l'antidote. L'étiquette du maître vous guide.",
  docs: [photo('Les quatre fioles', 'fioles')], audio: n(2), input: { type: 'choice', options: ['La rouge', 'La verte', 'La bleue', 'La dorée'] }, reponses: ['La verte'],
  indices: ["Observez la hauteur des fioles.", "Seules la verte et la bleue sont plus basses que la rouge.", "La bleue touche la dorée."],
  explication: "Plus basse que la rouge et loin de la dorée : la verte." },
{ titre: 'Le miroir', question: 'Quel mot le miroir attend-il ?',
  message: "Orendal écrivait ses mots de passe pour qu'on ne les lise que dans un miroir. Son miroir enchanté attend ce mot.",
  docs: [photo('Le miroir', 'miroir')], audio: n(3), input: { type: 'text' }, reponses: ['ASTRE'],
  indices: ["Les lettres sont retournées.", "Lisez de droite à gauche.", "Le mot commence par A."],
  explication: "Dans le miroir, on lit ASTRE." },
{ titre: 'Les chandelles', question: 'Quel est le code du coffret ? (3 chiffres)',
  message: "« Compte mes flammes, de la gauche vers la droite. Les mèches éteintes ne comptent pas. »",
  docs: [photo('Les trois chandeliers', 'chandelles')], audio: n(4), input: { type: 'digits', n: 3 }, reponses: ['352'],
  indices: ["Un chandelier = un chiffre.", "Ne comptez que les bougies allumées.", "3, puis 5, puis 2."],
  explication: "3, 5 et 2 flammes : 352." },
{ titre: "L'incantation", question: "Tracez les quatre sceaux dans l'ordre de l'incantation.",
  message: "La voix de l'archimage résonne encore dans le cristal. Écoutez son incantation, puis traduisez-la en sceaux grâce au traité des éléments.",
  docs: [photo('Le traité des éléments', 'elements')], audio: [...n(5), son('Le cristal de l’archimage', 'incantation')], input: { type: 'symboles', n: 4, options: el4 }, reponses: ['3021'],
  indices: ["Chaque mot latin désigne un élément.", "Ventus = air, Ignis = feu.", "Air, feu, terre, eau."],
  explication: "Ventus, Ignis, Terra, Aqua : air, feu, terre, eau." },
{ titre: 'La porte des étoiles', question: "Combien d'étoiles dans chaque constellation, dans le bon ordre ? (4 chiffres)",
  message: "Le plafond de l'observatoire montre quatre constellations. La porte du ciel s'ouvre avec leur nombre d'étoiles, dans l'ordre qu'Orendal vous a soufflé à chacun.",
  docs: [photo("Le plafond de l'observatoire", 'constellations')], audio: n(6), input: { type: 'digits', n: 4 }, reponses: ['6543'],
  secrets: ['La Coupe ouvre ou ferme la marche.', 'Le Dragon vient juste après la Coupe.', 'Le Cerf brille après la Clé.'],
  indices: ["Mettez vos trois souvenirs ensemble.", "La Coupe est première, le Dragon deuxième.", "Coupe, Dragon, Clé, Cerf."],
  explication: "Coupe 6, Dragon 5, Clé 4, Cerf 3." }
];
const fin = { titre: "✨ L'archimage est retrouvé !", titreTard: "✨ Retrouvé juste avant l'examen !", image: 'a/constellations.jpg',
  message: "La porte des étoiles s'ouvre : Orendal était prisonnier de son propre sortilège. « Excellent, dit-il en époussetant sa robe. Considérez l'examen comme réussi. »" };
return { meta, steps, fin, DUREE: 3600e3, PENALITE_INDICE: 120e3, PENALITE_ERREUR: 180e3 };

})());
def('bunker', '☢️', (() => {
const photo = (title, f) => ({ title, src: `a/${f}.jpg` });
const son = (title, f) => ({ title, src: `a/${f}.mp3` });
const duo = (title, jour, nuit, labels = ['☀ Lumière du jour', '🌙 Lampe de nuit']) => ({ title, src: `a/${jour}.jpg`, src2: `a/${nuit}.jpg`, labels });
const meta = {
  titre: 'Le dernier bunker', mode: 'terminal', lieu: 'Module', narrateur: 'Radio de secours', lancer: 'Lancer la réparation',
  accroche: '6 modules · 45 minutes pour relancer la ventilation',
  intro: "Le générateur du bunker vient de lâcher. Sans ventilation, l'air ne tiendra que 45 minutes. Une voix à la radio peut vous guider. Fusibles, câbles, filtre, pressions : remettez tout en marche.",
  theme: { bg: '#0b0d09', bg2: '#28301a', panel: '#171b10', text: '#e8ecd2', paper: '#10150a', ink: '#c9f27a', accent: '#c9e24a', accent2: '#c2571a', line: '#45502c', font: "ui-monospace, Consolas, monospace" }
};
const n = i => [son(`Message radio ${i}`, `n${i}`)];
const col = [{ l: 'Rouge', c: '#b81d1d' }, { l: 'Jaune', c: '#e6c012', t: '#111' }, { l: 'Bleu', c: '#1d4fb8' }, { l: 'Orange', c: '#e2701a' }, { l: 'Vert', c: '#2a8a3a' }, { l: 'Violet', c: '#6d2f99' }];
const steps = [
{ titre: 'Les fusibles', question: 'Quelle couleur de fusible dans chacun des 3 logements ?',
  message: "La notice murale n'indique que des mélanges. Vous n'avez que des fusibles d'une seule couleur : trouvez laquelle donne chaque mélange.",
  docs: [photo('Le boîtier à fusibles', 'fusibles')], audio: n(1), input: { type: 'symboles', n: 3, options: col }, reponses: ['345'],
  indices: ["C'est comme en peinture.", "Rouge et jaune donnent de l'orange.", "Orange, vert, violet."],
  explication: "Orange, vert, violet." },
{ titre: 'Le tableau électrique', question: 'Branchez chaque fil sur sa borne.',
  message: "Quatre fils pendent du tableau. Le schéma a brûlé ; des bribes sont restées en mémoire sur vos terminaux.",
  docs: [photo('Le tableau électrique', 'tableau')], audio: n(2),
  input: { type: 'cables', gauche: [{ l: 'Fil rouge', c: '#d92c2c' }, { l: 'Fil bleu', c: '#2c6bd9' }, { l: 'Fil vert', c: '#2ca44a' }, { l: 'Fil jaune', c: '#e6c012' }], droite: ['Borne A', 'Borne B', 'Borne C', 'Borne D'] }, reponses: ['2031'],
  secrets: ["Le fil rouge ne va ni sur A ni sur B.", 'La borne du fil bleu est avant celle du jaune dans l’alphabet.', 'Le fil vert va sur la borne D.'],
  indices: ["Réunissez les trois bribes.", "Vert sur D, donc rouge sur C.", "Rouge C, bleu A, vert D, jaune B."],
  explication: "Rouge C, bleu A, vert D, jaune B." },
{ titre: 'Le filtre à air', question: 'Combien de grammes de charbon faut-il ?',
  message: "Le filtre est saturé. La fiche de fabrication est sur l'établi. Préparez exactement la quantité demandée.",
  docs: [photo("L'établi", 'filtre')], audio: n(3), input: { type: 'digits', n: 3 }, reponses: ['450'],
  indices: ["Comptez d'abord le nombre total de mesures.", "3 + 1 + 2 = 6 mesures pour 900 g.", "Une mesure pèse 150 g, il en faut 3 de charbon."],
  explication: "900 g ÷ 6 mesures = 150 g ; 3 mesures de charbon = 450 g." },
{ titre: 'La radio', question: 'Quel mot la radio répète-t-elle ?',
  message: "La radio capte un signal en morse. Il donne le nom de la commande à activer. Une affiche de l'alphabet morse est punaisée à côté.",
  docs: [photo("L'affiche morse", 'morse')], audio: [...n(4), son('Signal morse', 'morse')], input: { type: 'text' }, reponses: ['VENT'],
  indices: ["Bip court = point, bip long = trait. Une pause sépare les lettres.", "Il y a 4 lettres. La deuxième n'est qu'un seul point : E.", "...-  .  -.  -"],
  explication: "...-  .  -.  - : VENT." },
{ titre: 'Les manomètres', question: 'Entrez le code de la vanne. (3 chiffres)',
  message: "Trois cuves, trois manomètres. La plaque indique comment composer le code.",
  docs: [photo('Les manomètres', 'manometres')], audio: n(5), input: { type: 'digits', n: 3 }, reponses: ['257'],
  indices: ["Lisez la pointe de chaque aiguille.", "Rangez les pressions de la plus faible à la plus forte.", "Cuve B = 2, cuve C = 5, cuve A = 7."],
  explication: "B = 2, C = 5, A = 7 : 257." },
{ titre: 'Le redémarrage', question: "Dans quel ordre relancer les machines ?",
  message: "Dernière étape. Une mauvaise séquence grillerait tout. Chacun de vous connaît une règle.",
  docs: [photo('La salle des machines', 'machines')], audio: n(6),
  input: { type: 'placer', items: ['Ventilateur', 'Pompe', 'Générateur', 'Filtre', 'Vanne'], slots: ['1er', '2e', '3e', '4e', '5e'], bouton: '⚡ Redémarrer' }, reponses: ['23041'],
  secrets: ['Le générateur démarre en premier.', 'La vanne s’ouvre juste avant la pompe.', 'Le filtre s’enclenche avant le ventilateur.', 'Le ventilateur ne démarre jamais en dernier.'],
  indices: ["Partagez vos règles.", "La vanne et la pompe se suivent : elles ferment la marche.", "Générateur, filtre, ventilateur, vanne, pompe."],
  explication: "Générateur, filtre, ventilateur, vanne, pompe." }
];
const fin = { titre: '💨 L’air revient !', titreTard: '💨 L’air revient, de justesse !', image: 'a/machines.jpg',
  message: "Le ventilateur gronde, les voyants passent au vert. À la radio, une voix rit : « On pensait vous avoir perdus. Les secours sont en route. »" };
return { meta, steps, fin, DUREE: 2700e3, PENALITE_INDICE: 90e3, PENALITE_ERREUR: 120e3 };

})());
def('vapeur', '⚙️', (() => {
const photo = (title, f) => ({ title, src: `a/${f}.jpg` });
const son = (title, f) => ({ title, src: `a/${f}.mp3` });
const duo = (title, jour, nuit, labels = ['☀ Lumière du jour', '🌙 Lampe de nuit']) => ({ title, src: `a/${jour}.jpg`, src2: `a/${nuit}.jpg`, labels });
const meta = {
  titre: 'La machine à remonter le temps', mode: 'vapeur', lieu: 'Atelier', narrateur: 'Professeur Ashford', lancer: 'Allumer la chaudière',
  accroche: '6 réparations · 60 minutes pour sauver une ville',
  intro: "Londres, 1888. La machine du professeur Ashford est en panne. Si elle ne repart pas, impossible de retourner prévenir la ville avant la grande catastrophe de son histoire. Engrenages, vapeur et cadrans : à vos outils.",
  theme: { bg: '#130c06', bg2: '#47290f', panel: '#24170c', text: '#f4e3c3', paper: '#f4e3c3', ink: '#2b1a0a', accent: '#e0a44a', accent2: '#9c4a1a', line: '#6b4a24', font: 'Georgia, serif' }
};
const n = i => [son(`Professeur Ashford (atelier ${i})`, `n${i}`)];
const sens = [{ g: '↻', l: 'Horaire' }, { g: '↺', l: 'Inverse' }];
const steps = [
{ titre: 'Les engrenages', question: 'Quelle roue sur chacun des trois axes ?',
  message: "Trois axes sont nus. Le plan indique les proportions à respecter. Vous avez cinq roues dans la caisse, deux sont de trop.",
  docs: [photo('Le plan des axes', 'plan'), photo('La caisse de roues', 'roues')], audio: n(1),
  input: { type: 'placer', items: ['8 dents', '16 dents', '24 dents', '32 dents', '40 dents'], slots: ['Axe A', 'Axe B', 'Axe C'], bouton: '⚙ Monter les roues' }, reponses: ['102'],
  indices: ["A a deux fois plus de dents que B.", "C doit avoir autant de dents que A et B réunis.", "A = 16, B = 8, C = 24."],
  explication: "A = 16, B = 8, C = 24." },
{ titre: 'La transmission', question: 'Dans quel sens tournent les roues 4, 5 et 8 ?',
  message: "La première roue tourne dans le sens des aiguilles d'une montre. Réglez les trois clapets sur le sens des roues 4, 5 et 8.",
  docs: [photo('Le train de roues', 'train')], audio: n(2), input: { type: 'symboles', n: 3, options: sens }, reponses: ['101'],
  indices: ["Deux roues qui se touchent tournent en sens contraire.", "Les roues impaires tournent comme la première.", "Roue 4 : inverse. Roue 5 : horaire. Roue 8 : inverse."],
  explication: "Roues impaires : horaire ; roues paires : sens inverse." },
{ titre: 'La pression', question: 'Sur quelle pression régler la soupape ? (2 chiffres)',
  message: "Les trois manomètres sont encore bons. La formule gravée sur la plaque donne la pression à régler.",
  docs: [photo('Les manomètres', 'manometres')], audio: n(3), input: { type: 'digits', n: 2 }, reponses: ['19'],
  indices: ["Lisez la valeur de chaque aiguille.", "Commencez par la multiplication.", "6 × 4 − 5."],
  explication: "6 × 4 − 5 = 19." },
{ titre: 'Le sifflet', question: 'Quel est le code de la valve ? (3 chiffres)',
  message: "La chaudière communique par coups de sifflet. Comptez les coups de chaque série et composez le code.",
  docs: [photo('La chaudière', 'chaudiere')], audio: [...n(4), son('Les coups de sifflet', 'sifflets')], input: { type: 'digits', n: 3 }, reponses: ['314'],
  indices: ["Les séries sont séparées par un long jet de vapeur.", "Trois séries, donc trois chiffres.", "Trois coups, un coup, quatre coups."],
  explication: "3, puis 1, puis 4 : 314." },
{ titre: 'Le cadran du temps', question: "Réglez la date d'arrivée (JJMMAAAA).",
  message: "Il faut arriver la veille de la catastrophe. Le professeur a gardé le journal qui la raconte, avec une note.",
  docs: [photo('Le journal', 'journal')], audio: n(5), input: { type: 'digits', n: 8 }, reponses: ['01091666'],
  indices: ["Cherchez la date où le feu a commencé.", "L'incendie a débuté le 2 septembre 1666 : il faut arriver la veille.", "1er septembre 1666 : 01 09 1666."],
  explication: "La veille du 2 septembre 1666 : 01091666." },
{ titre: 'Le départ', question: 'Dans quel ordre lancer la machine ?',
  message: "Tout est réparé ! Il reste à lancer la machine dans le bon ordre. Le professeur vous a confié à chacun une consigne.",
  docs: [photo('Les commandes', 'commandes')], audio: n(6),
  input: { type: 'placer', items: ['Levier', 'Chaudière', 'Volant', 'Soupape'], slots: ['1er', '2e', '3e', '4e'], bouton: '🚀 Partir' }, reponses: ['2130'],
  secrets: ["Le levier s'actionne en tout dernier.", "La soupape s'ouvre juste après l'allumage de la chaudière.", 'Le volant se tourne avant la chaudière.'],
  indices: ["Partagez vos consignes.", "Chaudière puis soupape, sans rien entre elles.", "Volant, chaudière, soupape, levier."],
  explication: "Volant, chaudière, soupape, levier." }
];
const fin = { titre: '⚙ La machine s’élance !', titreTard: '⚙ Partis à la dernière seconde !', image: 'a/commandes.jpg',
  message: "Un éclair de cuivre et de vapeur : vous voilà à Londres, la veille de l'incendie. Il ne reste plus qu'à convaincre un boulanger de Pudding Lane de bien éteindre son four." };
return { meta, steps, fin, DUREE: 3600e3, PENALITE_INDICE: 120e3, PENALITE_ERREUR: 120e3 };

})());
def('orsatech', '🕶️', (() => {
const photo = (title, f) => ({ title, src: `a/${f}.jpg` });
const son = (title, f) => ({ title, src: `a/${f}.mp3` });
const duo = (title, jour, nuit, labels = ['☀ Lumière du jour', '🌙 Lampe de nuit']) => ({ title, src: `a/${jour}.jpg`, src2: `a/${nuit}.jpg`, labels });
const mail = (title, from, date, subject, body) => ({ title, mail: { from, to: 'v.orsa@orsatech.example', date, subject, body } });
const meta = {
  titre: 'Opération Orsatech', mode: 'espion', lieu: 'Objectif', narrateur: 'Votre contact', lancer: 'Lancer l’infiltration',
  accroche: '6 objectifs · 45 minutes avant la ronde de sécurité',
  intro: "Le PDG d'Orsatech détourne l'argent de ses salariés. La preuve est dans son bureau. Vous avez 45 minutes avant la ronde : entrez, fouillez, copiez le dossier Sirius et sortez sans vous faire prendre.",
  theme: { bg: '#06090d', bg2: '#132236', panel: '#0f1824', text: '#e3ecf5', paper: '#e3ecf5', ink: '#0d1622', accent: '#46c2ff', accent2: '#d93b4a', line: '#243a55', font: 'system-ui, sans-serif' }
};
const n = i => [son(`Votre contact (objectif ${i})`, `n${i}`)];
const site = { title: 'Le site d’Orsatech', site: { url: 'www.orsatech.example', nom: 'ORSATECH', pages: [
  { id: 'a', titre: 'Accueil', blocs: [{ p: "Orsatech, des solutions qui inspirent confiance." }, { p: "Notre siège accueille 120 collaborateurs passionnés." }] },
  { id: 'e', titre: 'Notre équipe', menu: 'Équipe', blocs: [{ h: 'Victor Orsa, président-directeur général' }, { p: 'Bureau 14, au dernier étage.' }, { h: 'Nadia Ferrand, directrice financière' }, { p: 'Bureau 22.' }, { h: 'Paul Rey, sécurité' }, { p: 'Bureau 3.' }] },
  { id: 'n', titre: 'Actualités', menu: 'Actus', blocs: [{ h: 'Une nouvelle recrue à quatre pattes' }, { p: "Biscuit, le beagle de notre président, est officiellement la mascotte de l'entreprise !" }, { h: 'Séminaire de printemps' }, { p: 'Un grand moment de cohésion, merci à tous.' }] }
] } };
const steps = [
{ titre: "L'ascenseur", question: 'Quel code appelle l’ascenseur privé ?',
  message: "Vous voilà dans le hall. L'ascenseur de la direction demande quatre chiffres. Quelqu'un a laissé des indices sur le bureau d'accueil.",
  docs: [photo("Le bureau d'accueil", 'accueil')], audio: n(1), input: { type: 'digits', n: 4 }, reponses: ['2009'],
  indices: ["Lisez le post-it, puis regardez la tasse.", "La tasse indique depuis quand l'entreprise existe.", "Depuis 2009."],
  explication: "La tasse : « depuis 2009 »." },
{ titre: "L'ordinateur", question: 'Quel est le mot de passe du PDG ?',
  message: "Bureau du PDG. Son écran de connexion affiche un aide-mémoire. Le site public de l'entreprise devrait vous aider.",
  docs: [photo("L'écran de connexion", 'ecran'), site], audio: n(2), input: { type: 'text' }, reponses: ['BISCUIT14'],
  indices: ["Le mot de passe a deux parties.", "La mascotte est citée dans les actualités, le bureau dans la page équipe.", "Biscuit, puis 14."],
  explication: "Mascotte et numéro de bureau : BISCUIT14." },
{ titre: 'Le tiroir', question: 'Quel est le code du tiroir ?',
  message: "Il faut le badge enfermé dans le tiroir. Un cadre photo trône à côté. Les PDG sont parfois sentimentaux.",
  docs: [duo('Le cadre photo', 'cadre-recto', 'cadre-verso', ['↩ Côté photo', '↪ Retourner le cadre']), photo('Le tiroir', 'tiroir')], audio: n(3), input: { type: 'digits', n: 4 }, reponses: ['1806'],
  indices: ["Retournez le cadre avec le bouton sous la photo.", "Il faut le jour puis le mois de naissance.", "18 juin : 1806."],
  explication: "Léa est née le 18 juin : 1806." },
{ titre: 'La salle des coffres', question: "À quelle heure aura réellement lieu le rendez-vous ? (HHMM)",
  message: "Le coffre est synchronisé avec l'agenda : son code est l'heure définitive du rendez-vous « Sirius ». Fouillez la messagerie.",
  docs: [
    mail('Premier message', 'Nadia Ferrand <n.ferrand@orsatech.example>', 'lundi, 09:12', 'Sirius — rendez-vous', "Victor,\n\nJe propose que nous voyions le banquier jeudi à 14 h 30 pour Sirius.\n\nNadia"),
    mail('Le banquier', 'M. Lange <lange@banque.example>', 'mardi, 11:40', 'Re : Sirius — rendez-vous', "Cher Monsieur,\n\n14 h 30 est impossible pour moi. Disons plutôt 16 h 00.\n\nLange"),
    mail('Dernière minute', 'Nadia Ferrand <n.ferrand@orsatech.example>', 'mercredi, 18:03', 'Sirius : on avance', "Victor,\n\nLe banquier vient d'appeler : il faut avancer le rendez-vous de 45 minutes par rapport à l'heure qu'il avait proposée.\n\nNadia")
  ], audio: n(4), input: { type: 'digits', n: 4 }, reponses: ['1515'],
  indices: ["Lisez les trois messages dans l'ordre.", "On part de 16 h 00, pas de 14 h 30.", "16 h 00 moins 45 minutes."],
  explication: "16 h 00 moins 45 minutes : 15 h 15." },
{ titre: 'Les caméras', question: 'Branchez chaque caméra sur la bonne sortie.',
  message: "Pour sortir sans être filmé, redirigez les quatre caméras. Le gardien a affiché ses consignes ; chacun de vous en a retenu une.",
  docs: [photo('Le boîtier des caméras', 'cameras')], audio: n(5),
  input: { type: 'cables', gauche: [{ l: 'Cam. hall', c: '#d92c2c' }, { l: 'Cam. couloir', c: '#2c6bd9' }, { l: 'Cam. coffre', c: '#2ca44a' }, { l: 'Cam. parking', c: '#e6c012' }], droite: ['Sortie 1', 'Sortie 2', 'Sortie 3', 'Sortie 4'] }, reponses: ['1230'],
  secrets: ["La caméra du hall va sur une sortie paire.", "La caméra du coffre va sur la sortie juste après celle du couloir.", "La caméra du hall ne va pas sur la sortie 4."],
  indices: ["Réunissez les trois consignes.", "Le hall va sur la sortie 2.", "Hall 2, couloir 3, coffre 4, parking 1."],
  explication: "Hall 2, couloir 3, coffre 4, parking 1." },
{ titre: 'La sortie', question: 'Quel est le mot de passe de la porte de service ?',
  message: "Le dossier Sirius est copié. La ronde arrive ! La porte de service attend un mot. Le tableau blanc de la salle de réunion n'a pas été effacé.",
  docs: [photo('Le tableau blanc', 'tableau')], audio: n(6), input: { type: 'text' }, reponses: ['PORTE'],
  indices: ["Ne lisez pas les phrases en entier.", "Regardez la première lettre de chaque ligne.", "P, O, R..."],
  explication: "Les initiales des cinq lignes : PORTE." }
];
const fin = { titre: '🕶 Mission accomplie', titreTard: '🕶 Sortis de justesse !', image: 'a/tableau.jpg',
  message: "La porte de service claque derrière vous au moment où la lampe du gardien balaie le couloir. Demain matin, le dossier Sirius sera sur le bureau de la justice." };
return { meta, steps, fin, DUREE: 2700e3, PENALITE_INDICE: 90e3, PENALITE_ERREUR: 120e3 };

})());
def('statuette', '🗿', (() => {
const photo = (title, f) => ({ title, src: `a/${f}.jpg` });
const son = (title, f) => ({ title, src: `a/${f}.mp3` });
const duo = (title, jour, nuit, labels = ['☀ Lumière du jour', '🌙 Lampe de nuit']) => ({ title, src: `a/${jour}.jpg`, src2: `a/${nuit}.jpg`, labels });
const meta = {
  titre: 'La statuette maudite', mode: 'musee', lieu: 'Salle', narrateur: 'La conservatrice', lancer: 'Entrer dans le musée',
  accroche: '6 salles · 60 minutes · une malédiction à lever',
  intro: "Depuis que la statuette du prêtre Néfer a quitté son socle, le musée est hanté : lumières qui vacillent, pas dans les galeries, portes verrouillées. Le professeur Delorme, qui l'a découverte, a laissé des messages que seule la nuit révèle. Remettez la statuette à sa place avant l'aube.",
  theme: { bg: '#0b0814', bg2: '#241a3d', panel: '#171128', text: '#efe6d0', paper: '#efe6d0', ink: '#1b1430', accent: '#d8b25a', accent2: '#7a3fa0', line: '#43346a', font: 'Georgia, serif' }
};
const n = i => [son(`La conservatrice (salle ${i})`, `n${i}`)];
const gl = [{ g: '☉', l: 'Soleil' }, { g: '☾', l: 'Lune' }, { g: '★', l: 'Étoile' }, { g: '≋', l: 'Nil' }, { g: '▲', l: 'Pyramide' }];
const steps = [
{ titre: 'La plaque du hall', question: 'En quelle année le professeur a-t-il fouillé ?',
  message: "La porte de la galerie est verrouillée par un code à quatre chiffres. Le professeur Delorme signait tout avec son année de fouille. La plaque du hall semble muette... en plein jour.",
  docs: [duo('La plaque du hall', 'plaque-jour', 'plaque-nuit')], audio: n(1), input: { type: 'digits', n: 4 }, reponses: ['1922'],
  indices: ["Ouvrez la photo et changez la lumière.", "Le bouton « Lampe de nuit » est sous la photo.", "L'encre invisible donne l'année 1922."],
  explication: "Sous la lampe de nuit, l'encre invisible indiquait 1922." },
{ titre: 'Les vitrines', question: 'Replacez les quatre trésors dans les bonnes vitrines.',
  message: "Les trésors ont été déplacés ! Le carnet du professeur a été déchiré en plusieurs morceaux, maintenant sur vos téléphones.",
  docs: [photo('Les quatre trésors', 'tresors')], audio: n(2),
  input: { type: 'placer', items: ['Masque', 'Scarabée', 'Vase', 'Papyrus'], slots: ['Vitrine I', 'Vitrine II', 'Vitrine III', 'Vitrine IV'] }, reponses: ['2031'],
  secrets: ['Le masque et le scarabée ne sont jamais voisins.', 'Le vase occupe une vitrine au bout de la rangée.', 'Le papyrus est juste à droite du masque.', 'Le scarabée est quelque part à droite du vase.'],
  indices: ["Mettez en commun les phrases de tous les téléphones.", "Le vase est en vitrine I.", "Vase, masque, papyrus, scarabée."],
  explication: "Vase, masque, papyrus, scarabée." },
{ titre: 'Le portrait', question: 'Quel mot le professeur a-t-il caché ?',
  message: "Le portrait du professeur semble vous suivre des yeux. Il a toujours écrit ses secrets à l'envers, comme dans un miroir.",
  docs: [duo('Le portrait', 'portrait-jour', 'portrait-nuit')], audio: n(3), input: { type: 'text' }, reponses: ['LUNE'],
  indices: ["Éteignez la lumière du jour.", "Le mot est écrit comme dans un miroir : lisez de droite à gauche.", "Le mot est LUNE."],
  explication: "ƎNUL, lu dans un miroir : LUNE." },
{ titre: 'Les signes sacrés', question: 'Quel mot est gravé sur la pierre ?',
  message: "Une pierre gravée bloque la réserve. Le professeur avait commencé à déchiffrer l'alphabet des prêtres.",
  docs: [photo('La pierre gravée', 'pierre'), photo('Le carnet de déchiffrement', 'alphabet')], audio: n(4), input: { type: 'text' }, reponses: ['SOCLE'],
  indices: ["Chaque signe est une lettre.", "Cherchez chaque signe de la pierre dans le carnet.", "Le mot commence par S-O."],
  explication: "La pierre disait : SOCLE." },
{ titre: 'Les gardiens', question: 'Quel est le code du coffre ? (3 chiffres)',
  message: "Le phonographe du professeur fonctionne encore. Écoutez-le, puis inspectez l'étagère des gardiens.",
  docs: [photo("L'étagère des gardiens", 'gardiens')], audio: [...n(5), son('Le phonographe du professeur', 'phonographe')], input: { type: 'digits', n: 3 }, reponses: ['325'],
  indices: ["Comptez les statuettes de chaque sorte.", "L'ordre est donné par l'enregistrement : chats, ibis, scarabées.", "3 chats, 2 ibis, 5 scarabées."],
  explication: "3 chats, 2 ibis, 5 scarabées : 325." },
{ titre: 'Le socle', question: "Composez les quatre signes dans l'ordre de la course du soleil.",
  message: "Voici la salle du socle. Quatre colonnes l'entourent. « Le soleil se lève, monte au milieu du ciel, se couche, puis disparaît dans la nuit » : lisez les colonnes dans cet ordre.",
  docs: [duo('Les quatre colonnes', 'colonnes-jour', 'colonnes-nuit')], audio: n(6), input: { type: 'symboles', n: 4, options: gl }, reponses: ['0213'],
  indices: ["Les signes n'apparaissent que la nuit.", "La course du soleil : Est, Sud, Ouest, puis Nord.", "Soleil, Étoile, Lune, Nil."],
  explication: "Est, Sud, Ouest, Nord : Soleil, Étoile, Lune, Nil." }
];
const fin = { titre: '🏺 La malédiction est levée', titreTard: "🏺 Levée juste avant l'aube !", image: 'a/colonnes-jour.jpg',
  message: "La statuette retrouve son socle. Les lumières cessent de vaciller et les pas se taisent. Au matin, le gardien jurera qu'il a entendu quelqu'un murmurer « merci »." };
return { meta, steps, fin, DUREE: 3600e3, PENALITE_INDICE: 120e3, PENALITE_ERREUR: 120e3 };

})());
module.exports = MORE;
