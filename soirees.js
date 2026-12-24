/* Animo — soirées à thème prêtes à l'emploi : programme chronométré, questions, réglages, carte de la buvette. */
const Q = (q, opts, correct, level) => ({ q, opts, correct, level: level || 'moyen' });
const TF = (q, vrai) => ({ q, correct: vrai ? 0 : 1 });
const V = (q, ...opts) => ({ q, opts });
const SONG = (q, ...answers) => ({ q, answers });
const EMO = (q, ...answers) => ({ q, answers });
const T5 = (q, ...items) => ({ q, items });
const AOV = (type, q) => ({ type, q });
const bar = (...a) => a.map(([emoji, name, price, jt, stock, noMinor]) => ({ emoji, name, price, jt, stock, noMinor: !!noMinor }));
const SOFT = [['🥤', 'Soda', 2, 1, 60], ['💧', 'Eau', 1, 1, 80], ['🧃', 'Jus de fruits', 2, 1, 40]];
const BEER = [['🍺', 'Bière', 3, 2, 80, 1], ['🍷', 'Verre de vin', 3, 2, 50, 1], ['🍹', 'Cocktail maison', 5, 3, 40, 1]];
const SNACK = [['🍟', 'Chips', 2, 1, 40], ['🍕', 'Part de pizza', 3, 2, 40]];

const T = [
  { id: 'rich-anniv', name: 'Anniversaire (adultes)', emoji: '🎂', theme: 'anniv', teams: 2, startAt: '20:30', desc: 'Quiz sur le héros du jour, blind test, défis, karaoké, tombola, finale. 3 h.',
    bar: bar(...BEER, ...SOFT, ...SNACK),
    items: [
      ['anim', 'predictions', 'Pronostics : qui fera quoi ce soir ?', 4],
      ['game', 'quiz', 'Quiz « Tout sur le héros du jour »', 12, { time: 20 }, [Q('Quel est le prénom de la personne qu\'on fête ? (À toi de remplacer cette question !)', ['Le bon', 'Un autre', 'Un troisième', 'Un quatrième'], 0, 'facile'), Q('Quel gâteau est le plus souvent servi aux anniversaires ?', ['Le gâteau au chocolat', 'Le baba au rhum', 'La tarte aux pommes', 'Le far breton'], 0, 'facile'), Q('Combien de bougies pour fêter ses 40 ans ?', ['4', '14', '40', '44'], 2, 'facile'), Q('Dans quelle chanson chante-t-on « Joyeux anniversaire » en version originale anglaise ?', ['Happy Birthday to You', 'Birthday Song', 'Many Happy Returns', 'Blow the Candles'], 0, 'moyen'), Q('Quel pays offre traditionnellement un gâteau avec une pièce cachée dedans ?', ['Brésil', 'Danemark', 'Mexique', 'Japon'], 1, 'difficile')]],
      ['game', 'blindtest', 'Blind test : les tubes de nos années', 10, { time: 25 }, [SONG('Le roi de la pop (Thriller)', 'Billie Jean', 'Thriller', 'Michael Jackson'), SONG('Elle chante « Like a Prayer »', 'Madonna'), SONG('« We will rock you » : quel groupe ?', 'Queen'), SONG('« Les Champs-Élysées »', 'Joe Dassin'), SONG('« Gangnam Style »', 'Psy')]],
      ['game', 'tupreferes', 'Tu préfères… (version soirée)', 6, null, [V('Tu préfères…', 'Ne plus jamais pouvoir danser', 'Ne plus jamais pouvoir chanter'), V('Tu préfères…', 'Voyager dans le passé', 'Voyager dans le futur'), V('Tu préfères…', 'Une soirée pizza tous les jours', 'Un dîner gastronomique par an')]],
      ['game', 'chaises', 'Chaises musicales', 6],
      ['anim', 'break', 'Pause gâteau 🎂', 20, { minutes: 20, text: 'Pause gâteau et bougies — on chante tous ensemble !' }],
      ['game', 'actionverite', 'Action ou vérité (soft)', 10, { rounds: 8 }, [AOV(0, 'Fais ton meilleur pas de danse pendant 20 secondes'), AOV(1, 'Quel est ton plus beau souvenir avec la personne qu\'on fête ?'), AOV(0, 'Imite quelqu\'un de la salle, on doit deviner qui'), AOV(1, 'Quelle est la chose la plus folle que tu aies faite pour un anniversaire ?')]],
      ['game', 'karaoke', 'Karaoké général', 12],
      ['anim', 'raffle', 'Tombola', 5, { prizes: ['Bouteille de champagne 🍾', 'Bon cadeau 🎁', 'Dîner pour deux 🍽'] }],
      ['anim', 'finale', 'Podium & diaporama', 5]] },

  { id: 'rich-enfants', name: 'Anniversaire enfants', emoji: '🎈', theme: 'kids', teams: 2, startAt: '14:30', kids: true, desc: 'Jeux simples et rigolos, sans alcool, 2 équipes. 2 h.',
    bar: bar(['🧃', 'Jus de fruits', 1, 1, 60], ['💧', 'Eau', 0, 0, 80], ['🍪', 'Gâteau', 1, 1, 60], ['🍬', 'Bonbons', 1, 1, 80]),
    items: [
      ['game', 'vraifaux', 'Vrai ou faux ? Les animaux', 6, { time: 8 }, [TF('Les girafes ont le cou plus court que les éléphants.', false), TF('Les pingouins vivent au pôle Nord.', false), TF('Un chat peut ronronner.', true), TF('Les abeilles fabriquent du miel.', true), TF('Les poissons respirent avec des poumons.', false)]],
      ['game', 'quiz', 'Quiz des petits (facile)', 8, { time: 20 }, [Q('De quelle couleur est le ciel par beau temps ?', ['Vert', 'Bleu', 'Rouge', 'Noir'], 1, 'facile'), Q('Combien de pattes a une araignée ?', ['4', '6', '8', '10'], 2, 'facile'), Q('Quel animal fait « miaou » ?', ['Le chien', 'Le chat', 'La vache', 'Le cheval'], 1, 'facile'), Q('Que boit un bébé ?', ['Du lait', 'Du café', 'Du thé', 'Du vin'], 0, 'facile'), Q('Quelle saison vient après l\'été ?', ['Le printemps', 'L\'hiver', 'L\'automne', 'Encore l\'été'], 2, 'facile')]],
      ['game', 'chaises', 'Chaises musicales', 8],
      ['game', 'dessine', 'Dessine et devine', 10, null, [{ word: 'Maison' }, { word: 'Soleil' }, { word: 'Chat' }, { word: 'Voiture' }, { word: 'Fleur' }, { word: 'Poisson' }]],
      ['anim', 'break', 'Goûter 🍰', 20, { minutes: 20, text: 'Goûter et gâteau d\'anniversaire !' }],
      ['game', 'mime', 'Mime des animaux', 8, null, [{ word: 'Éléphant' }, { word: 'Kangourou' }, { word: 'Singe' }, { word: 'Grenouille' }, { word: 'Lion' }]],
      ['game', 'memorysoiree', 'Memory des invités', 8],
      ['anim', 'wheel', 'Roue des défis', 5, { segs: ['+10 points|10', 'Fais le cri d\'un animal|0', 'Danse 10 secondes|0', '+20 points|20', 'Un bonbon 🍬|0', 'Rejoue|0'], target: 'random' }],
      ['anim', 'finale', 'Podium', 5]] },

  { id: 'rich-mariage', name: 'Mariage', emoji: '💍', theme: 'mariage', teams: 2, startAt: '21:00', desc: 'Les mariés, photos bébé, qui de nous, pronostics, karaoké, tombola. 3 h.',
    bar: bar(['🥂', 'Coupe de champagne', 4, 2, 100, 1], ...BEER, ...SOFT),
    items: [
      ['anim', 'predictions', 'Pronostics : durée du premier slow, du discours…', 4],
      ['game', 'maries', 'Qui a dit ça ? Les mariés répondent', 12, null, [{ q: 'Qui a fait le premier pas ?' }, { q: 'Qui dit « je t\'aime » en premier ?' }, { q: 'Qui range le moins bien ?' }, { q: 'Qui pleurera le plus pendant les discours ?' }]],
      ['game', 'photobebe', 'Photos bébé des mariés et invités', 8],
      ['game', 'quidenous', 'Qui de nous…', 8, null, [{ q: 'Qui de nous arrivera en retard à son propre anniversaire ?' }, { q: 'Qui de nous danse le mieux ?' }, { q: 'Qui de nous pleure devant les films romantiques ?' }, { q: 'Qui de nous a le plus d\'amis ?' }]],
      ['game', 'quiz', 'Quiz de l\'amour', 10, null, [Q('Quelle pierre précieuse orne souvent la bague de fiançailles ?', ['Rubis', 'Diamant', 'Émeraude', 'Saphir'], 1, 'facile'), Q('Que célèbre-t-on après 25 ans de mariage ?', ['Noces d\'argent', 'Noces d\'or', 'Noces de perle', 'Noces de cuivre'], 0, 'moyen'), Q('Quelle est la fleur traditionnelle du bouquet de mariée ?', ['Le tournesol', 'La rose', 'Le chrysanthème', 'La tulipe'], 1, 'facile'), Q('Quel jour de la semaine se marie-t-on le plus en France ?', ['Vendredi', 'Samedi', 'Dimanche', 'Mercredi'], 1, 'moyen')]],
      ['anim', 'break', 'Pause danse & buffet', 25, { minutes: 25, text: 'Ouverture de la piste de danse !' }],
      ['game', 'karaokebattle', 'Karaoké battle des témoins', 12],
      ['game', 'memereponse', 'Pensez comme les autres', 8, null, [{ q: 'Un mot qui évoque le mariage' }, { q: 'Un cadeau de mariage original' }, { q: 'Une chanson de slow' }]],
      ['anim', 'raffle', 'Tombola des mariés', 5, { prizes: ['Séjour surprise 🏝', 'Panier gourmand 🧺', 'Bouteille de champagne 🍾'] }],
      ['anim', 'finale', 'Podium & diaporama', 5]] },

  { id: 'rich-entreprise', name: 'Soirée d\'entreprise / team-building', emoji: '🏢', theme: 'entreprise', teams: 4, startAt: '19:00', desc: 'Équipes, quiz culture, enchères, Time\'s up, enquête de satisfaction. 2 h 30.',
    bar: bar(...SOFT, ['🍺', 'Bière', 3, 2, 60, 1], ['🍷', 'Verre de vin', 3, 2, 40, 1], ...SNACK),
    items: [
      ['anim', 'sponsors', 'Merci à nos partenaires', 3],
      ['game', 'quiz', 'Quiz culture générale', 12, { nEasy: 3, nMid: 4, nHard: 2, ptsEasy: 5, ptsMid: 10, ptsHard: 20 }, [Q('Quelle est la capitale du Canada ?', ['Toronto', 'Ottawa', 'Montréal', 'Vancouver'], 1, 'facile'), Q('Qui a peint La Joconde ?', ['Michel-Ange', 'Raphaël', 'Léonard de Vinci', 'Botticelli'], 2, 'facile'), Q('Combien de minutes dans une journée ?', ['1 240', '1 440', '1 640', '1 840'], 1, 'facile'), Q('Quel est le plus grand océan ?', ['Atlantique', 'Indien', 'Pacifique', 'Arctique'], 2, 'moyen'), Q('Quelle langue compte le plus de locuteurs natifs ?', ['Anglais', 'Mandarin', 'Espagnol', 'Hindi'], 1, 'moyen'), Q('En quelle année a été fondée l\'ONU ?', ['1919', '1945', '1957', '1969'], 1, 'moyen'), Q('Quel élément a pour symbole Au ?', ['Argent', 'Or', 'Aluminium', 'Argon'], 1, 'moyen'), Q('Quelle ville a accueilli les JO de 2000 ?', ['Athènes', 'Sydney', 'Atlanta', 'Pékin'], 1, 'difficile'), Q('Quel est le plus petit pays du monde ?', ['Monaco', 'Vatican', 'Saint-Marin', 'Liechtenstein'], 1, 'difficile')]],
      ['game', 'tupreferes', 'Tu préfères… (au bureau)', 6, null, [V('Tu préfères…', 'Télétravail toute la semaine', 'Bureau tous les jours'), V('Tu préfères…', 'Réunion à 8 h', 'Réunion à 18 h'), V('Tu préfères…', 'Plus jamais de mails', 'Plus jamais de réunions')]],
      ['game', 'majorite', 'Pensez comme la majorité', 6, null, [V('Le meilleur moment de la journée de travail ?', 'La pause café', 'Le déjeuner', 'Le départ', 'Le début')]],
      ['game', 'timesup', 'Time\'s up par équipes', 15],
      ['anim', 'break', 'Pause networking', 20, { minutes: 20, text: 'Pause buffet et discussions' }],
      ['game', 'encheres', 'Enchères de défis', 10, null, [{ q: 'Chanter un refrain devant tout le monde' }, { q: 'Imiter le chef de service (avec bienveillance !)' }, { q: 'Présenter son métier en 20 secondes sans dire un mot' }]],
      ['anim', 'survey', 'Enquête de satisfaction', 4, null, [{ q: 'Que pensez-vous de cette soirée ?', kind: 'stars' }]],
      ['anim', 'finale', 'Podium des équipes', 5]] },

  { id: 'rich-80s', name: 'Soirée années 80-90', emoji: '🪩', theme: 'annees80', teams: 2, startAt: '21:00', desc: 'Blind test tubes, quiz nostalgie, emojis films, karaoké, chaises musicales. 3 h.',
    bar: bar(['🍹', 'Cocktail néon', 5, 3, 60, 1], ...BEER, ...SOFT),
    items: [
      ['game', 'blindtest', 'Blind test : tubes des années 80', 12, { time: 25 }, [SONG('« Billie Jean »', 'Michael Jackson'), SONG('« Sweet Dreams »', 'Eurythmics'), SONG('« Girls Just Want to Have Fun »', 'Cyndi Lauper'), SONG('« Take On Me »', 'A-ha'), SONG('« Les Démons de minuit »', 'Images'), SONG('« Tainted Love »', 'Soft Cell')]],
      ['game', 'quiz', 'Quiz nostalgie', 10, null, [Q('Quel jouet cube multicolore a fait fureur en 1980 ?', ['Le Rubik\'s Cube', 'Le Tamagotchi', 'Le Yo-yo', 'Le Slime'], 0, 'facile'), Q('En quelle année est tombé le mur de Berlin ?', ['1985', '1989', '1991', '1993'], 1, 'moyen'), Q('Quel groupe chantait « Wonderwall » (1995) ?', ['Blur', 'Oasis', 'Pulp', 'Radiohead'], 1, 'moyen'), Q('Quelle console Nintendo est sortie en 1990 en Europe ?', ['Game Boy', 'Super Nintendo', 'N64', 'GameCube'], 1, 'difficile'), Q('Qui a gagné la Coupe du monde 1998 ?', ['Brésil', 'France', 'Italie', 'Allemagne'], 1, 'facile')]],
      ['game', 'emojis', 'Films en emojis', 8, null, [EMO('🦈🌊🚤', 'Les Dents de la mer'), EMO('👽📞🏠', 'E.T.', 'ET'), EMO('🕷🧑🏙', 'Spider-Man'), EMO('🚗⏱⚡', 'Retour vers le futur'), EMO('👻🔫🧑‍🔬', 'SOS Fantômes', 'Ghostbusters')]],
      ['game', 'chaises', 'Chaises musicales disco', 6],
      ['anim', 'break', 'Pause piste de danse', 15, { minutes: 15, text: 'La piste est à vous ! 🕺' }],
      ['game', 'karaoke', 'Karaoké des tubes', 15],
      ['game', 'top5', 'Top 5 : les années 80', 8, null, [T5('Citez un dessin animé des années 80', 'Goldorak = 40', 'Les Schtroumpfs = 30', 'Albator = 20', 'Ulysse 31 = 10')]],
      ['anim', 'raffle', 'Tombola', 5, { prizes: ['Vinyle collector 💿', 'Bon cadeau 🎁', 'Cocktails offerts 🍹'] }],
      ['anim', 'finale', 'Podium', 5]] },

  { id: 'rich-foot', name: 'Soirée foot / match', emoji: '⚽', theme: 'foot', teams: 0, startAt: '20:00', desc: 'Pronostics, tournoi, quiz foot, tableau de marque, buvette. 3 h.',
    bar: bar(...BEER, ...SOFT, ['🌭', 'Hot-dog', 3, 2, 50], ...SNACK),
    items: [
      ['anim', 'predictions', 'Pronostics du match', 5],
      ['game', 'quizsport', 'Quiz foot', 10, null, [Q('Combien de joueurs par équipe sur le terrain ?', ['9', '10', '11', '12'], 2, 'facile'), Q('Quel pays a gagné le plus de Coupes du monde ?', ['Allemagne', 'Argentine', 'Brésil', 'Italie'], 2, 'facile'), Q('Qui a marqué le « but du siècle » en 1986 ?', ['Pelé', 'Maradona', 'Cruyff', 'Platini'], 1, 'moyen'), Q('Quelle équipe a gagné l\'Euro 2016 ?', ['France', 'Portugal', 'Allemagne', 'Espagne'], 1, 'moyen'), Q('Combien de temps dure un match (hors prolongations) ?', ['80 min', '90 min', '100 min', '120 min'], 1, 'facile')]],
      ['anim', 'scoreboard', 'Tableau de marque', 30],
      ['anim', 'break', 'Mi-temps', 15, { minutes: 15, text: 'Mi-temps : buvette ouverte !' }],
      ['game', 'vraifaux', 'Vrai ou faux foot', 6, null, [TF('Un match de foot dure 90 minutes plus les arrêts de jeu.', true), TF('Le hors-jeu a été supprimé en 2020.', false), TF('La Coupe du monde a lieu tous les 4 ans.', true)]],
      ['anim', 'tournament', 'Mini-tournoi (baby-foot / penalties)', 30],
      ['anim', 'finale', 'Podium', 5]] },

  { id: 'rich-nouvelan', name: 'Réveillon du Nouvel An', emoji: '🎆', theme: 'nouvelan', teams: 2, startAt: '21:00', desc: 'Quiz de l\'année, prédictions, jeux, compte à rebours de minuit. 4 h.',
    bar: bar(['🥂', 'Coupe de champagne', 4, 2, 120, 1], ...BEER, ...SOFT, ['🍇', 'Douze grains de raisin', 0, 0, 100]),
    items: [
      ['anim', 'predfree', 'Prédictions pour l\'année', 5, { prompt: 'Ta prédiction pour l\'année qui vient (ex. : « Je vais enfin passer mon permis »)', max: 3 }],
      ['game', 'quiz', 'Quiz « Que s\'est-il passé cette année ? »', 12, null, [Q('Combien de mois compte une année ?', ['10', '11', '12', '13'], 2, 'facile'), Q('Quelle est la tradition du 31 décembre en Espagne ?', ['12 grains de raisin', '12 bougies', '12 pétards', '12 cadeaux'], 0, 'moyen'), Q('Quelle chanson chante-t-on à minuit en anglais ?', ['Auld Lang Syne', 'Jingle Bells', 'Happy New Year', 'We Are the Champions'], 0, 'moyen')]],
      ['game', 'tupreferes', 'Tu préfères…', 6, null, [V('Tu préfères…', 'Un réveillon calme', 'Un réveillon qui danse jusqu\'au matin'), V('Tu préfères…', 'Voyager toute l\'année', 'Rester chez toi, au chaud')]],
      ['game', 'actionverite', 'Résolutions ou vérité', 10, { rounds: 8 }, [AOV(1, 'Quelle est ta résolution pour l\'année prochaine ?'), AOV(0, 'Fais un vœu à voix haute pour la salle'), AOV(1, 'Quel est ton meilleur souvenir de l\'année ?')]],
      ['anim', 'break', 'Buffet', 25, { minutes: 25, text: 'Buffet du réveillon' }],
      ['game', 'karaoke', 'Karaoké de fin d\'année', 20],
      ['anim', 'daily', 'Défi du soir', 2, { text: 'Souhaite la bonne année à 5 personnes que tu ne connais pas', pts: 20 }],
      ['anim', 'finale', 'Compte à rebours & podium', 8]] },

  { id: 'rich-halloween', name: 'Soirée Halloween', emoji: '🎃', theme: 'halloween', teams: 2, startAt: '20:00', desc: 'Loup-garou, imposteur, quiz frissons, mimes, concours de costumes. 2 h 30.',
    bar: bar(['🧛', 'Cocktail sang', 5, 3, 50, 1], ...BEER, ...SOFT, ['🍬', 'Bonbons', 1, 1, 100]),
    items: [
      ['game', 'quiz', 'Quiz frissons', 10, null, [Q('Quel monstre se transforme les nuits de pleine lune ?', ['Le vampire', 'Le loup-garou', 'Le zombie', 'La momie'], 1, 'facile'), Q('De quel pays vient la fête d\'Halloween ?', ['USA', 'Irlande', 'Allemagne', 'Mexique'], 1, 'difficile'), Q('Quel légume creuse-t-on pour Halloween ?', ['Courgette', 'Citrouille', 'Navet', 'Poireau'], 1, 'facile'), Q('Quel écrivain a créé Dracula ?', ['Bram Stoker', 'Mary Shelley', 'Edgar Poe', 'Stephen King'], 0, 'moyen')]],
      ['game', 'imposteur', 'L\'imposteur', 10],
      ['game', 'mime', 'Mime des monstres', 8, null, [{ word: 'Vampire' }, { word: 'Fantôme' }, { word: 'Sorcière' }, { word: 'Zombie' }, { word: 'Momie' }]],
      ['anim', 'break', 'Pause bonbons', 10, { minutes: 10, text: 'Bonbons ou sort ? 🎃' }],
      ['game', 'loup', 'Loup-garou express', 20],
      ['game', 'actionverite', 'Action ou vérité (frissons)', 10, { rounds: 8 }, [AOV(0, 'Pousse un cri de fantôme'), AOV(1, 'Quelle est ta plus grande peur ?'), AOV(0, 'Marche comme un zombie jusqu\'au bout de la salle')]],
      ['anim', 'wheel', 'Roue du destin', 5, { segs: ['+10 points|10', 'Raconte une histoire qui fait peur|0', 'Passe ton tour|0', '+20 points|20', 'Un bonbon 🍬|0', '-5 points|-5'], target: 'random' }],
      ['anim', 'finale', 'Podium & costume du soir', 5]] },

  { id: 'rich-karaoke', name: 'Soirée karaoké & blind test', emoji: '🎤', theme: 'disco', teams: 2, startAt: '20:30', desc: 'Blind test, karaoké battle, bingo musical, chaises musicales. 3 h.',
    bar: bar(...BEER, ...SOFT, ...SNACK),
    items: [
      ['game', 'blindtest', 'Blind test pop & rock', 12, { time: 25 }, [SONG('« Bohemian Rhapsody »', 'Queen'), SONG('« Smells Like Teen Spirit »', 'Nirvana'), SONG('« Rolling in the Deep »', 'Adele'), SONG('« Uptown Funk »', 'Mark Ronson', 'Bruno Mars'), SONG('« Dancing Queen »', 'ABBA')]],
      ['game', 'karaokebattle', 'Karaoké battle', 15],
      ['game', 'bingomusical', 'Bingo musical', 12],
      ['anim', 'break', 'Pause', 15, { minutes: 15, text: 'Pause : choisis ta chanson de karaoké !' }],
      ['game', 'chaises', 'Chaises musicales', 6],
      ['game', 'karaoke', 'Karaoké libre', 25],
      ['anim', 'finale', 'Podium', 5]] },

  { id: 'rich-casino', name: 'Soirée casino', emoji: '🎰', theme: 'casino', teams: 0, startAt: '20:30', wallet: { start: 30 }, desc: 'Roulette, blackjack, paris rapides, roue de la chance et enchères avec des jetons (30 offerts à l\'arrivée). Les jetons s\'échangent contre des lots ou des consommations, jamais contre de l\'argent. Environ 1 h 45.',
    bar: bar(['🍸', 'Cocktail du croupier', 5, 8, 50, 1], ['🍺', 'Bière', 3, 5, 80, 1], ['🍷', 'Verre de vin', 3, 5, 50, 1], ['🥤', 'Soda', 2, 3, 60], ['💧', 'Eau', 1, 1, 80], ['🍟', 'Chips', 2, 3, 40], ['🍕', 'Part de pizza', 3, 5, 40], ['🎟️', 'Billet de tombola', 1, 5, 200]),
    items: [
      ['anim', 'casino-roulette', 'Roulette — 1re table', 12, { maxBet: 20 }],
      ['anim', 'casino-coin', 'Pile ou face', 5, { maxBet: 20 }],
      ['anim', 'casino-blackjack', 'Blackjack', 15, { maxBet: 20 }],
      ['anim', 'casino-hilo', 'Plus ou moins', 5, { maxBet: 20 }],
      ['anim', 'wheel', 'Roue de la fortune', 8, { target: 'random', segs: ['Un verre offert 🍹|0', 'Bravo ! +10 pts|10', 'Rien du tout 😅|0', 'Un jeton de plus ! 🪙|0', 'Défi : une danse 💃|0', 'Bonus +20 pts|20', 'Perdu ! -5 pts|-5', 'Un câlin au croupier 🤗|0'] }],
      ['anim', 'break', 'Pause buffet', 15, { minutes: 15, text: 'Pause — repasse à la caisse pour tes jetons !' }],
      ['anim', 'casino-dice', 'Dés', 5, { maxBet: 20 }],
      ['anim', 'casino-roulette', 'Roulette — grande finale', 12, { maxBet: 30 }],
      ['anim', 'casino-rich', 'Classement des fortunes', 4],
      ['anim', 'casino-auction', 'Enchères des lots', 15, { lots: ['Bouteille de champagne 🍾|10', 'Panier gourmand 🧺|8', 'Bon cadeau 🎁|6', 'Peluche du casino 🧸|4'], step: 1, secs: 25 }],
      ['anim', 'finale', 'Podium & photos', 5]] },

  { id: 'rich-pubquiz', name: 'Soirée quiz de bar', emoji: '🍻', theme: 'casino', teams: 6, startAt: '20:00', desc: 'Six manches thématiques par équipes, manche musique, manche images, finale. 2 h 30.',
    bar: bar(...BEER, ...SOFT, ...SNACK),
    items: [
      ['game', 'quizgeo', 'Manche 1 — Géographie', 10, null, [Q('Quelle est la capitale de l\'Australie ?', ['Sydney', 'Canberra', 'Melbourne', 'Perth'], 1, 'moyen'), Q('Quel fleuve traverse Paris ?', ['La Loire', 'La Seine', 'Le Rhône', 'La Garonne'], 1, 'facile'), Q('Quelle est la plus haute montagne d\'Europe de l\'Ouest ?', ['Mont Blanc', 'Cervin', 'Mont Rose', 'Etna'], 0, 'moyen')]],
      ['game', 'quizcine', 'Manche 2 — Cinéma', 10, null, [Q('Qui a réalisé Titanic ?', ['Spielberg', 'James Cameron', 'Scorsese', 'Nolan'], 1, 'facile'), Q('Quel film a gagné le plus d\'Oscars (11) avec Ben-Hur et Titanic ?', ['Le Seigneur des anneaux : le retour du roi', 'Avatar', 'Gladiator', 'Forrest Gump'], 0, 'difficile')]],
      ['game', 'blindtest', 'Manche 3 — Musique', 10, null, [SONG('« Let It Be »', 'The Beatles', 'Beatles'), SONG('« Hello »', 'Adele'), SONG('« Imagine »', 'John Lennon')]],
      ['anim', 'break', 'Pause', 15, { minutes: 15, text: 'Pause — re-remplis les verres !' }],
      ['game', 'quizhistoire', 'Manche 4 — Histoire', 10, null, [Q('En quelle année a débuté la Révolution française ?', ['1769', '1789', '1799', '1815'], 1, 'facile'), Q('Qui était le premier président de la Ve République ?', ['De Gaulle', 'Pompidou', 'Mitterrand', 'Coty'], 0, 'moyen')]],
      ['game', 'quizgourmand', 'Manche 5 — Gourmand', 10, null, [Q('De quel pays vient la pizza ?', ['Italie', 'Grèce', 'Espagne', 'France'], 0, 'facile'), Q('Quel fromage entre dans la fondue savoyarde ?', ['Beaufort', 'Camembert', 'Brie', 'Roquefort'], 0, 'moyen')]],
      ['game', 'ordre', 'Manche 6 — Remets dans l\'ordre', 8],
      ['anim', 'finale', 'Classement final', 5]] }
];

module.exports = { T, list: () => T.map((t) => ({ id: t.id, name: t.name, emoji: t.emoji, desc: t.desc, theme: t.theme, n: t.items.length, mins: t.items.reduce((a, i) => a + i[3], 0), rich: true })),
  build(X, id, name) {
    const t = T.find((x) => x.id === id); if (!t) return null; const ev = X.newEvent(name || t.name, t.theme);
    ev.program = t.items.map(([kind, key, title, mins, cfg, rounds]) => { const it = X.mkItem(kind, key); if (!it) return null; it.title = title; it.mins = mins; if (cfg) Object.assign(it.cfg, cfg); if (rounds) it.rounds = JSON.parse(JSON.stringify(rounds)); return it; }).filter(Boolean);
    ev.settings.teams = t.teams; if (t.startAt) ev.settings.startAt = t.startAt; if (t.kids) ev.settings.kids = true;
    if (t.wallet) ev.wallet = { on: true, start: t.wallet.start || 0, barTopup: true, log: [], staff: [], req: [] };
    ev.bar = { items: (t.bar || []).map((b) => ({ id: X.rid(3), name: b.name, price: b.price, jt: b.jt, stock: b.stock, low: 10, emoji: b.emoji, noMinor: !!b.noMinor })), sales: [], vouchers: [] };
    return ev;
  } };
