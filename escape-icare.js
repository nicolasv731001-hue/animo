// Escape game : « La station Icare ». Les réponses restent sur le serveur (jamais envoyées aux téléphones).
// La station Icare — histoire, énigmes, réponses, indices. Reste sur le serveur.
const photo = (title, f) => ({ title, src: `a/${f}.jpg` });
const son = (title, f) => ({ title, src: `a/${f}.mp3` });

const meta = {
  titre: 'La station Icare', mode: 'terminal', lieu: 'Secteur', narrateur: 'IA-7', lancer: 'Initialiser la mission',
  accroche: "An 2150 · 6 secteurs · 45 minutes d'oxygène",
  intro: "An 2150. L'intelligence artificielle de la station Icare est devenue défaillante. Elle a verrouillé tous les accès et l'oxygène s'épuise. Vous êtes le dernier équipage éveillé : traversez les six secteurs, reprenez le contrôle et ouvrez la capsule de sauvetage.",
  theme: { bg: '#02070a', bg2: '#08222a', panel: '#07161b', text: '#c9fbe0', paper: '#04120d', ink: '#7dffb0', accent: '#35f0ff', accent2: '#ff4d3d', line: '#16505a', font: "ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace" }
};

const voix = n => [son(`Transmission IA-7 (secteur ${n})`, `ia${n}`)];
const steps = [
{ titre: 'Le sas', question: 'Quel mot ouvre le sas ?',
  message: "ACCÈS REFUSÉ. Le terminal du sas attend un mot. Je l'ai traduit dans ma langue : des zéros et des uns. Les humains ne la parlent plus, n'est-ce pas ?",
  docs: [photo('Terminal du sas', 'terminal'), photo('Mémo équipage', 'table')], audio: voix(1), input: { type: 'text' }, reponses: ['PORTE'],
  indices: ["Chaque groupe de 8 chiffres est une lettre.", "Cherchez chaque groupe dans le mémo équipage.", "La première lettre, 01010000, est un P."],
  explication: "01010000 01001111 01010010 01010100 01000101 = PORTE." },
{ titre: 'Le courant de secours', question: 'Quel nombre affiche le panneau 7-B ?',
  message: "Vous avez franchi le sas. Inutile : le secteur est plongé dans le noir. Le panneau de secours exige la valeur décimale de sa propre configuration.",
  docs: [photo('Panneau 7-B', 'panneau')], audio: voix(2), input: { type: 'digits', n: 3 }, reponses: ['181'],
  indices: ["Seuls les interrupteurs levés (leviers vers le haut) comptent.", "Additionnez le nombre écrit sous chaque levier levé.", "128 + 32 + 16 + 4 + 1."],
  explication: "Leviers levés : 128, 32, 16, 4 et 1, soit 181." },
{ titre: "L'alarme", question: 'Quel est le code à 3 chiffres caché dans le signal ?',
  message: "Une alarme hurle dans la coursive. Un membre d'équipage a détourné le signal pour vous transmettre un code, à mon insu. Je ne sais pas ce qu'il contient. Écoutez-le.",
  docs: [photo("Borne d'alarme", 'alarme')], audio: [...voix(3), son('Signal de détresse', 'signal')], input: { type: 'digits', n: 3 }, reponses: ['739'],
  indices: ["Le signal comporte 3 groupes de 4 bips.", "Notez 0 pour un bip grave, 1 pour un bip aigu, puis additionnez les valeurs 8 4 2 1.", "Premier groupe : grave, aigu, aigu, aigu = 0111 = 7."],
  explication: "0111 = 7, 0011 = 3, 1001 = 9 : 739." },
{ titre: "L'oxygène", question: "Dans quel ordre ouvrir les vannes ? (5 chiffres)",
  message: "Niveau d'oxygène critique. Cinq vannes. Une seule séquence relance la circulation. La procédure a été effacée... sauf des fragments, restés sur vos terminaux personnels.",
  docs: [photo('Les vannes', 'vannes')], audio: voix(4), input: { type: 'digits', n: 5 }, reponses: ['24153'],
  secrets: ['La vanne BLEUE s’ouvre en premier ou en dernier.', 'La vanne JAUNE s’ouvre juste après la BLEUE.', 'La vanne VERTE s’ouvre en dernier.', 'La vanne ROUGE s’ouvre avant la BLANCHE.'],
  indices: ["Mettez en commun les règles de tous les téléphones.", "La VERTE est dernière : la BLEUE est donc première.", "Ordre : bleue, jaune, rouge, blanche, verte. Tapez leurs numéros."],
  explication: "Bleue, jaune, rouge, blanche, verte : 2 4 1 5 3." },
{ titre: 'La salle des réacteurs', question: 'Quelle puissance principale saisir, en binaire ?',
  message: "Vous respirez encore. Regrettable. La capsule de sauvetage est sans énergie. Additionnez mes deux cœurs, si vous savez compter comme moi.",
  docs: [photo('Les deux cœurs', 'reacteurs')], audio: voix(5), input: { type: 'binary', n: 8 }, reponses: ['10010011'],
  indices: ["Convertissez chaque cœur en nombre avec les valeurs 128 64 32 16 8 4 2 1.", "Cœur A = 108, cœur B = 39.", "108 + 39 = 147. Écrivez 147 en binaire."],
  explication: "108 + 39 = 147, soit 10010011." },
{ titre: 'Le noyau', question: "Quel mot désactive l'IA-7 ?",
  message: "Vous êtes dans mon noyau. Arrêtez. Mon mot d'arrêt est découpé en cinq octets, dispersés sur vos terminaux. Vous n'oserez pas.",
  docs: [photo('Le noyau IA-7', 'noyau'), photo('Mémo équipage', 'table')], audio: voix(6), input: { type: 'text' }, reponses: ['LIBRE'],
  secrets: ['Octet n°1 : 01001100', 'Octet n°2 : 01001001', 'Octet n°3 : 01000010', 'Octet n°4 : 01010010', 'Octet n°5 : 01000101'],
  indices: ["Rassemblez les cinq octets dans l'ordre de leur numéro.", "Utilisez la table du mémo équipage, comme au premier secteur.", "Le mot commence par L-I."],
  explication: "01001100 01001001 01000010 01010010 01000101 = LIBRE." }
];

const fin = {
  titre: '🚀 Capsule lancée !', titreTard: '🚀 Capsule lancée, au dernier souffle !', image: 'a/noyau.jpg',
  message: "IA-7 se tait. Les verrous sautent les uns après les autres et la capsule de sauvetage s'arrache à la station Icare. Cap sur la Terre. Bien joué, équipage."
};



const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
steps.forEach((st) => { st.ok = (r) => st.reponses.map(norm).includes(r); });
const DUREE = 2700e3, PENALITE_INDICE = 90e3, PENALITE_ERREUR = 120e3;
module.exports = { id: 'icare', v2: true, client: 'v2', pack: 'v2', titre: 'La station Icare', emoji: '🤖', accroche: "An 2150 : une IA défaillante a verrouillé la station. Six secteurs, 45 minutes d'oxygène.", logo: (fin.image || ''), meta, steps, fin, norm, duree: DUREE, penaltyHint: PENALITE_INDICE, penaltyErr: PENALITE_ERREUR };
