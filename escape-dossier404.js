// Escape game : « Le Dossier 404 ». Les réponses restent sur le serveur (jamais envoyées aux téléphones).
// Le Dossier 404 — histoire, énigmes, réponses, indices. Reste sur le serveur.
const photo = (title, f) => ({ title, src: `a/${f}.jpg` });
const son = (title, f) => ({ title, src: `a/${f}.mp3` });
const mail = (title, from, date, subject, body, to = 'marc@lenoir-enquetes.fr') => ({ title, mail: { from, to, date, subject, body } });

const meta = {
  titre: 'Le Dossier 404', mode: 'bureau', lieu: 'Pièce', narrateur: 'Inspectrice Morel', lancer: "Ouvrir l'enquête",
  accroche: '6 pièces à conviction · 60 minutes · 1 coupable',
  intro: "Le détective privé Marc Lenoir a disparu dans la nuit du jeudi 12 mars 2026. Il enquêtait sur des marchés truqués au port. Vous avez accès à son bureau : fouillez ses affaires, ouvrez ses cadenas et désignez le coupable. Zoomez sur les photos : chaque détail compte.",
  theme: { bg: '#0e0b09', bg2: '#2a1d14', panel: '#1d1612', text: '#f1e7d8', paper: '#f1e7d8', ink: '#1a120c', accent: '#d9a441', accent2: '#8f2d22', line: '#4a372a', font: 'Georgia, serif' }
};

const steps = [
{ titre: 'Le tiroir', question: 'Quel est le code du tiroir ?',
  message: "Voici le bureau de Lenoir, tel qu'il l'a laissé. Son tiroir est fermé par un cadenas à quatre chiffres. Lenoir notait tout : regardez bien ce qui traîne sur la table.",
  docs: [photo('Le bureau', 'bureau')], input: { type: 'digits', n: 4 }, reponses: ['1203'],
  indices: ["Le code est la date du grand rendez-vous, écrite JJMM (le jour puis le mois).", "Sur le calendrier, un rendez-vous est entouré en rouge.", "Jeudi 12 mars s'écrit JJMM : 12 puis 03."],
  explication: "Le rendez-vous est entouré au 12 mars : 1203." },
{ titre: 'Le répondeur', question: 'Composez le numéro du hangar puis l’heure du rendez-vous (5 chiffres).',
  message: "Dans le tiroir : la clé d'une armoire qui contient son répondeur. Un message n'a pas été effacé. Écoutez-le attentivement.",
  docs: [photo('Le répondeur', 'repondeur')], audio: [son('Message du 12 mars', 'repondeur')], input: { type: 'digits', n: 5 }, reponses: ['72315'],
  indices: ["Écoutez le message jusqu'au bout.", "Il faut un numéro de hangar et une heure.", "Hangar sept, puis vingt-trois heures quinze : 7, 2315."],
  explication: "Hangar 7, à 23 h 15 : 72315." },
{ titre: "L'ordinateur", question: 'Quel est le mot de passe de son ordinateur ?',
  message: "Le message vient d'une certaine Véronique. Pour en savoir plus, il faut entrer dans l'ordinateur de Lenoir. Sa bibliothèque semble avoir un intérêt... particulier.",
  docs: [photo('La bibliothèque', 'etagere')], input: { type: 'text' }, reponses: ['QUAI'],
  indices: ["Méthode : classez les livres du plus petit au plus grand.", "Le mot de passe est fait des initiales des titres (la première lettre de chaque titre).", "Le plus petit livre est « Quarante jours en mer » : Q."],
  explication: "Du plus petit au plus grand : Quarante jours, Un été, Archives, Insomnies → QUAI." },
{ titre: 'Le dossier confidentiel', question: 'Quel code à 3 chiffres ouvre le dossier confidentiel ?',
  message: "Vous êtes dans sa messagerie. Un dossier « Confidentiel » demande un code. Lisez ses e-mails et examinez ce qu'il a gardé.",
  docs: [
    photo('Le ticket de parking', 'ticket'),
    mail('Note pour moi', 'Marc Lenoir <marc@lenoir-enquetes.fr>', 'mercredi 11 mars 2026, 23:12', 'Ne pas oublier', "Si quelqu'un doit reprendre mon enquête :\n\nLe dossier confidentiel s'ouvre avec les trois chiffres de la plaque de la voiture qui me suit.\n\nJ'ai gardé son ticket de parking.\n\nM."),
    mail('Véronique', 'Véronique Salas <v.salas@mairie-port.fr>', 'mardi 10 mars 2026, 18:47', 'Je ne dors plus', "Marc,\n\nEn refaisant les comptes, j'ai trouvé des factures qui ne correspondent à aucun chantier. Quelqu'un à la mairie les valide quand même.\n\nJe ne peux pas en dire plus par écrit. Je vous appellerai.\n\nVéronique"),
    mail('Adjoint Mercier', 'Antoine Mercier <a.mercier@mairie-port.fr>', 'lundi 9 mars 2026, 09:05', 'Un conseil amical', "Monsieur Lenoir,\n\nOn me dit que vous posez beaucoup de questions sur les travaux du port. Ces dossiers sont parfaitement en règle.\n\nVous avez une réputation à préserver. Réfléchissez.\n\nBien à vous,\nAntoine Mercier"),
    mail('Hélène Vautrin', 'Hélène Vautrin <direction@vautrin-btp.fr>', 'vendredi 6 mars 2026, 14:22', 'Votre demande', "Monsieur Lenoir,\n\nNos factures sont à la disposition de la mairie, pas d'un détective privé. Je ne donnerai pas suite.\n\nH. Vautrin")
  ],
  input: { type: 'digits', n: 3 }, reponses: ['482'], indices: ["Commencez par la « Note pour moi ».", "Retrouvez le ticket de parking parmi les photos.", "La plaque est GH-482-KT."],
  explication: "La voiture GH-482-KT suivait Lenoir : 482." },
{ titre: 'Les fausses factures', question: 'Quel montant total a été payé pour des travaux jamais réalisés ?',
  message: "Le dossier contient quatre factures payées. Lenoir a vérifié chaque chantier, et ses notes de vérification sont maintenant sur vos téléphones. Additionnez les travaux fantômes.",
  docs: [photo('Les factures', 'factures')], input: { type: 'digits', n: 5 }, reponses: ['23500'],
  secrets: ['Vérification F-101 : le dragage a bien été fait.', "Vérification F-102 : AUCUN travail sur la digue.", 'Vérification F-103 : les bornes ont bien été repeintes.', "Vérification F-104 : la grue n'a JAMAIS été livrée."],
  indices: ["Seules les factures sans travaux comptent.", "Deux factures sont fausses : demandez à chacun sa vérification.", "F-102 et F-104 sont fausses."],
  explication: "8 500 € + 15 000 € = 23 500 € détournés." },
{ titre: "L'accusation", question: 'Qui a fait disparaître Marc Lenoir ?',
  message: "Voici ce que la police a trouvé au hangar 7, les documents saisis et les dépositions des quatre suspects. Lenoir est arrivé vers 23 h. L'un d'eux ment. Attention : une fausse accusation coûte cinq minutes.",
  docs: [photo('Le hangar 7', 'hangar'), photo('Parc automobile', 'flotte'), photo('Main courante du port', 'registre'), photo('Note de restaurant', 'resto'), photo('Reçu de taxi', 'taxi')],
  audio: [son('Déposition : Antoine Mercier', 'dep-mercier'), son('Déposition : Karim Haddad', 'dep-haddad'), son('Déposition : Hélène Vautrin', 'dep-vautrin'), son('Déposition : Véronique Salas', 'dep-salas')],
  input: { type: 'choice', options: ['Antoine Mercier', 'Karim Haddad', 'Hélène Vautrin', 'Véronique Salas'] }, reponses: ['Antoine Mercier'],
  indices: ["Comparez chaque déposition avec un document.", "Trois suspects ont un alibi prouvé par écrit.", "À qui appartient la voiture du ticket de 22 h 58 ?"],
  explication: "Mercier prétend être resté chez lui, mais sa voiture GH-482-KT était au quai 7 à 22 h 58, et son bouton de manchette « A.M. » gisait dans le hangar." }
];

const fin = {
  titre: '🏆 Affaire résolue !', titreTard: '🏆 Affaire résolue, de justesse !', image: 'a/hangar.jpg',
  message: "Antoine Mercier a été arrêté à l'aube. Marc Lenoir a été retrouvé vivant, enfermé dans un conteneur derrière le hangar 7. Grâce aux factures, tout le réseau des marchés truqués tombe. Beau travail, détectives."
};



const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
steps.forEach((st) => { st.ok = (r) => st.reponses.map(norm).includes(r); });
const DUREE = 3600e3, PENALITE_INDICE = 120e3, PENALITE_ERREUR = 300e3;
module.exports = { id: 'dossier404', v2: true, client: 'v2', pack: 'v2', titre: 'Le Dossier 404', emoji: '🕵️', accroche: 'Un détective a disparu. Fouillez son bureau, ouvrez ses cadenas et désignez le coupable (60 minutes).', logo: (fin.image || ''), meta, steps, fin, norm, duree: DUREE, penaltyHint: PENALITE_INDICE, penaltyErr: PENALITE_ERREUR };
