// Escape game n°1 : « L'Héritage de la Résistance ». Les réponses restent sur le serveur (jamais envoyées aux téléphones).
// Histoire, énigmes, réponses et indices. Ce fichier reste sur le serveur :
// les téléphones ne reçoivent jamais les réponses.

// Comparaison sans accents, espaces ni ponctuation
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const all = (...mots) => r => mots.every(m => r.includes(m));

const intro = "À la suite de la découverte d'archives familiales, Lilia a mis au jour le passé de son arrière-grand-père, le Capitaine Dax, figure de la Résistance dans le Vercors. Son réseau a caché un tableau de Van Gogh pour le soustraire à l'occupant, en laissant derrière lui une piste d'indices. Lilia a besoin de vous.";

const steps = [
{ titre: "L'ombre du maquis", question: "Décodez les chiffres en bas de la lettre. Que dit le message ?",
  message: "Salut ! Il faut absolument que je te raconte... Je profite d'un peu de calme pour m'attaquer au chantier du siècle : le vieux grenier de la maison familiale. Je déplaçais des caisses quand je suis tombée sur un coffre en bois massif. En fouillant, j'ai eu un choc : mon arrière-grand-père n'était pas juste un menuisier, c'était le Capitaine Dax, chef du secteur 6 de la Résistance dans le Vercors !\n\nEt le plus dingue : une lettre mentionne un tableau de Van Gogh que la Résistance aurait caché pour éviter le pillage nazi. Ils savaient que leurs jours étaient comptés. Regarde les documents : une « Clé », une « Table » et des chiffres griffonnés en bas d'une lettre. Et ce coffre cadenassé... Tu m'aides ?",
  ok: r => /16AOUT(19)?44/.test(r),
  indices: ["La clé est une suite de chiffres. Que peut-on en faire avec ceux du bas de la lettre ?", "Soustrayez la clé au code, chiffre par chiffre et sans retenue.", "Traduisez ensuite chaque nombre obtenu avec la table (37 = L, 31 = E...)."],
  explication: "Code moins clé, puis traduction avec la table : « LETTRE 16 AOÛT 44 ». Bonus : les premières lettres des lignes de la lettre donnent le tableau, « Les amants, le jardin du poète IV »." },
{ titre: "Le message sous la plume", question: "Que révèle la lettre du 16 août 44 ? Donnez les trois numéros.",
  message: "Bien joué ! C'était la bonne piste. En creusant dans le même dossier, j'ai trouvé une lettre datée du 16 août 1944. Regarde bien les lettres soulignées... ce n'est pas une maladresse, c'est un signal. Et ces trois groupes de lettres à la fin ? C'est forcément un code de maquisard.",
  ok: r => /37511.*37512.*37513/.test(r),
  indices: ["Ne gardez que les lettres soulignées qui ne sont pas au début d'un mot.", "Pour les groupes de lettres, remplacez chaque lettre par sa place dans l'alphabet.", "A = 1, C = 3, G = 7, E = 5. CGEAA devient 37511."],
  explication: "« L'info est dans l'air, feuilles num 37511, 37512, 37513 »." },
{ titre: "Les soldats de l'ombre", question: "Quel message cachent les trois ordres de mobilisation ?",
  message: "On forme une sacrée équipe ! Grâce à tes trouvailles, j'ai pu isoler trois feuilles dans la pile : des ordres de mobilisation originaux. Pour l'instant je ne vois rien de spécial dessus, mais ce serait une drôle de coïncidence qu'ils soient là. Regarde-les bien.",
  ok: all('SUSPECT', 'DANGEREUX'),
  indices: ["« L'info est dans l'air » : pensez à la lettre R.", "Regardez les grands R en filigrane, en zoomant fort.", "Lisez les inscriptions des feuilles dans l'ordre de leurs numéros."],
  explication: "Sur les R en filigrane : « Il faut observer / individus suspects / ou dangereux »." },
{ titre: "La liste noire", question: "Le cadenas du coffre a 4 lettres. Lesquelles ?",
  message: "Je viens de passer une heure à plat ventre pour atteindre une vieille sacoche... et ça valait le coup. J'ai trouvé des rapports sur des « personnes suspectes ». Il y a une liste de noms qui semble correspondre à ces dossiers. Regarde si quelque chose ressort.",
  ok: r => r === 'EICL',
  indices: ["Retrouvez chaque nom et son activité dans les documents.", "Sur la liste de noms, reliez chaque personne à son activité (utilisez le crayon).", "Les traits dessinent quatre lettres."],
  explication: "En reliant chaque personne à son activité, on trace les lettres E, I, C, L." },
{ titre: "Le cri du cadenas", question: "Que disent les chiffres trouvés dans le coffre ?",
  message: "ÇA Y EST ! Ton code a fonctionné ! Le cadenas a lâché avec un bruit métallique incroyable. À l'intérieur : un papier couvert de chiffres, et j'ai aussi des listings administratifs bizarres. Dis-moi si tu vois comment faire parler ces chiffres !",
  ok: r => r.includes('CONNAITLACHANSON'),
  indices: ["Chaque chiffre correspond à un numéro dans les listings.", "Trouvez le nom de famille associé, puis regardez sa dernière lettre.", "Le numéro 204 n'est pas dans les listes : devinez la lettre manquante."],
  explication: "La dernière lettre de chaque nom donne : « On connaît la chanson »." },
{ titre: "La mélodie du Vercors", question: "Quel résistant est décrit ? (nom de famille)",
  message: "Regarde ça : un vieux carnet de chansons. J'ai tout scanné, c'était long ! Au milieu des pages, il y avait des cartes FFI. Voir leurs visages décrits comme ça rend l'enquête tellement réelle. Cherche bien dans les paroles ou sur les cartes, l'indice est forcément là.",
  ok: r => r.includes('SERPOLET'),
  indices: ["Regardez attentivement la table des matières du carnet.", "Chaque ligne de trois chiffres : page, ligne, mot.", "Comparez la description obtenue (visage, cheveux, front...) avec les cartes FFI."],
  explication: "Le code de la table des matières décrit un visage. Seul Joseph Serpolet correspond." },
{ titre: "L'enveloppe 9665", question: "Quel est le message final ? (qui parle à qui ?)",
  message: "J'ai cherché avec le numéro de sa carte FFI : 9665. Et là, BINGO ! Une enveloppe avec ce numéro était cachée derrière une solive. Elle contenait une lettre et une vieille bande magnétique. J'ai enregistré le son avec mon téléphone. Écoute bien, c'est un message qui vient du passé !",
  ok: all('CESAR', 'PASSY', 'GASPARD'),
  indices: ["L'enregistrement est en morse.", "Le morse dit : « dos lettre Hoche escargot ».", "Écrivez les lettres dans la grille de haut en bas, puis lisez en spirale."],
  explication: "Morse, puis grille lue en escargot : « César parle à Passy et Gaspard »." },
{ titre: "Alias Passy et Gaspard", question: "Quels sont les deux mots cachés sur les cartes ?",
  message: "On avance ! J'ai trouvé les cartes de « Passy » et « Gaspard ». Leurs vrais noms étaient Freddy Salomon et René Garcin. Sur les cartes, il y a des mots qui semblent incohérents. C'est le langage des ombres. Tu as une idée ?",
  ok: all('LISTE', 'COURSE'),
  indices: ["« César » ne parle pas pour rien : pensez au code César.", "Décalez l'alphabet : A correspond à S.", "Trouvez le mot commun à chaque série (... électorale, ... hippique)."],
  explication: "Code César, puis un mot commun par série : « liste » et « courses »." },
{ titre: "Ici Londres...", question: "Quel message final obtenez-vous avec le carnet ?",
  message: "Regarde, un carnet de titres d'alimentation. Ça remet les idées en place sur la dureté de la vie à l'époque. Mais surtout, j'ai trouvé un deuxième enregistrement sonore ! On dirait un message codé. Utilise aussi les tickets pour filtrer ce que tu trouves.",
  ok: r => /1870VALEUR(ET)?DISCIPLINE/.test(r),
  indices: ["Dans la liste de courses, la quantité indique quelle lettre de l'aliment garder.", "Le message obtenu est le titre d'une chanson du carnet.", "Superposez les coupons sur le tableau de la p. 26 (atelier), puis lisez à l'envers."],
  explication: "« Le plus joli rêve », puis les coupons posés sur le tableau : « 1870 Valeur Discipline »." },
{ titre: "La valeur de 1870", question: "Quelle consigne donne la médaille ?",
  message: "Youpi, j'ai encore trouvé un truc ! Une médaille militaire avec l'inscription « Valeur et Discipline ». Elle date de 1870, c'est une pièce magnifique. J'ai aussi une table de correspondance avec la même devise. Il faut chercher comment cette médaille est constituée. Tu peux regarder sur le net ?",
  ok: all('ALIAS', 'CADENAS'),
  indices: ["Cherchez les éléments qui composent la médaille militaire.", "Il y a notamment une ancre, des canons, une cuirasse, des fusils...", "Ancre, canon, cuirasse, fusil, hache, sabre : traduisez avec la table."],
  explication: "« Trouver alias pour ouvrir cadenas coffre »." },
{ titre: "Le secret du second coffre", question: "Code à 4 lettres du second cadenas ?",
  message: "Tu ne vas pas le croire... Je suis tombée sur un deuxième coffre ! Le cadenas est identique au premier, mais le code de la dernière fois ne fonctionne pas. J'ai trouvé des documents à côté. Ces noms de guerre n'étaient pas pour rire. Je suis sûre que la clé est cachée dans ces identités secrètes.",
  ok: r => r === 'ATMU',
  indices: ["Trouvez l'alias de chaque nom écrit sous la grille (documents et internet).", "Cherchez ces alias dans la grille de mots mêlés (utilisez le crayon).", "Les alias trouvés dessinent quatre lettres."],
  explication: "Les alias, barrés dans la grille, dessinent A, T, M, U." },
{ titre: "Les phrases de l'ombre", question: "Quel message forment les lettres ? (deux mots)",
  message: "Le code ATMU a fonctionné !!! À l'intérieur, il y a une liste de phrases bizarres : « Le petit chat est mort », « Le chamois des Alpes bondit »... On dirait des messages de Radio Londres, qui n'ont aucun sens littéral. Qu'est-ce que tu en penses ?",
  ok: all('APPEL', 'DRAPEAU'),
  indices: ["Ces messages ont été diffusés par la BBC : cherchez leur date.", "Additionnez jour + mois + année (14/06/44 = 64), puis trouvez ce numéro dans les listings.", "Le chiffre après la phrase indique quelle lettre du nom garder."],
  explication: "Chaque phrase donne une lettre : « Appel drapeau »." },
{ titre: "L'appel aux armes", question: "Quel message cache l'ordre d'appel ?",
  message: "J'ai trouvé l'ordre d'appel sous les drapeaux de mon arrière-grand-père. J'ai les larmes aux yeux en le tenant... Analyse bien ce document, il doit receler une information capitale pour la suite.",
  ok: r => /15AOUT(19)?44/.test(r),
  indices: ["Observez les petits traits sur les bords, au recto et au verso.", "Il faut plier le document pour que les traits se complètent.", "Dans l'atelier, superposez les bords deux par deux."],
  explication: "Une fois le document plié, on lit : « Lettre 15 août 44 »." },
{ titre: "Le dernier signal", question: "Où est caché le tableau ? (nom du village)",
  message: "J'ai une lettre du 15 août 44. On y retrouve encore ces fameuses lettres soulignées ! Et regarde les petites marques en bas... il me semble en avoir vu sur d'autres documents. Tu es un as du décodage, je suis sûre que tu vas trouver la localisation exacte. Je prépare mes clés de voiture !",
  ok: r => r.includes('VALCHEVRIERE'),
  indices: ["Six documents portent des petites marques en bas.", "Superposez les marques 1, 3, 5 d'un côté et 2, 4, 6 de l'autre (atelier).", "Vous obtenez des coordonnées GPS : cherchez-les sur une carte."],
  explication: "45° 03′ 56″ N, 5° 29′ 23″ E : le village de Valchevrière. Et les lettres soulignées : « Carte Nice début, Nicolas milieu, Dax fin »." },
{ titre: "Le sanctuaire de Valchevrière", question: "Décrivez l'emplacement exact du tableau.",
  message: "Je suis sur place ! C'est un village fantôme, tout a été brûlé par les Allemands en juillet 44. Je suis devant les ruines, mais aucune trace visible du tableau. J'ai avec moi la carte FFI de « Nicolas » (Majer Mondersztejn). Elle doit indiquer l'endroit précis. On y est presque !",
  ok: all('ROCHER', 'MEULE'),
  indices: ["La lettre du 15 août dit : « Carte Nice début, Nicolas milieu, Dax fin ».", "Sur chaque carte, prenez dans chaque ligne les lettres 1-3, 4-6 ou 7-9.", "Assemblez les trois morceaux ligne par ligne : la phrase commence par « Le tableau est au pied... »."],
  explication: "« Le tableau est au pied du rocher qui est à 5 m au nord-est de la meule de pierre, en direction de l'arbre. »" }
];

const fin = "OH MON DIEU ! J'ai suivi tes indications... j'ai soulevé la pierre... ET IL ÉTAIT LÀ ! Un tube de transport parfaitement conservé. À l'intérieur, la toile de Van Gogh ! Je viens d'appeler le Musée de Grenoble. Ce tableau était porté disparu depuis 80 ans ! On a honoré la mémoire du Capitaine Dax. Merci infiniment, je ne l'aurais jamais trouvé sans vous.";

module.exports = {
  id: 'vercors', titre: "L'Héritage de la Résistance", emoji: '🕵️', font: 'Special+Elite',
  accroche: "Enquête dans le Vercors sur les traces du Capitaine Dax et d'un tableau de Van Gogh caché pendant la guerre.",
  logo: 'a/logo.png', intro, steps, fin, norm
};
