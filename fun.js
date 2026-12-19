// Animations de soirée (partie téléphone, animateur et écran public)
var box = document.createElement('div'); box.id = 'extra'; app.after(box);
// Onglets de l'animateur
var nav = document.createElement('nav'); nav.hidden = true; app.before(nav);
const TABS = [['accueil', '🏠', 'Accueil'], ['jeux', '🎲', 'Jeux'], ['bonus', '⚡', 'Bonus'], ['soiree', '🗓️', 'Soirée'], ['joueurs', '👥', 'Joueurs'], ['reglages', '⚙️', 'Réglages'], ['aide', '❓', 'Aide']];
let tab = 'accueil';
document.body.dataset.tab = tab;
nav.innerHTML = TABS.map(([k, icon, label]) => `<button data-tab="${k}">${icon}<small>${label}</small><i></i></button>`).join('');
function showTab(name) {
  tab = name; document.body.dataset.tab = name;
  nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
}
nav.onclick = e => { const b = e.target.closest('button'); if (b) { showTab(b.dataset.tab); scrollTo(0, 0); } };
showTab(tab);
const style = document.createElement('style');
style.textContent = `#extra{max-width:980px;margin:auto}.xcard{background:rgba(20,0,50,.45);border-radius:20px;padding:10px;margin:10px 0}
#extra textarea{width:100%;box-sizing:border-box;height:110px;border-radius:12px;font-size:1rem;padding:8px}#extra input[type=text]{width:90%}
#extra canvas{background:#fff;border-radius:14px;width:100%;max-width:420px;touch-action:none}.grid{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}.grid img{width:140px;height:140px;object-fit:cover}
.fly{position:fixed;bottom:-40px;font-size:2.6rem;z-index:7;animation:vole 3s ease-out forwards;pointer-events:none}@keyframes vole{to{transform:translateY(-90vh);opacity:0}}
nav{position:sticky;top:0;z-index:6;display:flex;gap:4px;max-width:980px;margin:0 auto 10px;padding:6px;background:rgba(15,0,40,.85);border-radius:18px}nav[hidden]{display:none}
nav button{flex:1;min-width:0;margin:0;padding:8px 0;background:transparent;color:#fff;box-shadow:none;border-radius:12px;font-size:1.3rem}nav small{display:block;font-size:.68rem}nav button.on{background:var(--accent,#ffd60a);color:#2b0a4a}
nav i{font-style:normal;font-size:.7rem;background:#e0003c;color:#fff;border-radius:99px;padding:0 6px;position:absolute;margin-top:-34px}nav i:empty{display:none}
body.host [class*="p-"]{display:none}
body.host[data-tab=accueil] .p-accueil,body.host[data-tab=jeux].quizopen .p-quiz,body.host[data-tab=jeux] .p-jeux,body.host[data-tab=bonus] .p-bonus,body.host[data-tab=soiree] .p-soiree,body.host[data-tab=joueurs] .p-joueurs,body.host[data-tab=reglages] .p-reglages,body.host[data-tab=aide] .p-aide{display:block}
body.host:not([data-tab=accueil]) .dash{display:block}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));grid-auto-rows:1fr;gap:10px}.tiles.petit button{min-height:0}.tiles[hidden]{display:none}.groupe{display:flex;width:100%;margin:8px 0;gap:8px;align-items:center;text-align:left}.groupe small{opacity:.7}.groupe span{margin-left:auto}.tiles i{display:block;font-style:normal;font-size:.72rem;margin-top:4px}.tiles i.manque{color:#c4002f;font-weight:700}h4{margin:16px 0 8px;text-align:left}.tiles button{margin:0;border-radius:18px;min-height:86px;font-size:1rem}.tiles b{display:block;font-size:2rem}
.bingo{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.bingo button{margin:0;min-height:80px;font-size:.8rem;padding:4px;overflow-wrap:anywhere}
.tiles em{display:block;font-style:normal;font-weight:400;font-size:.75rem;margin-top:4px;line-height:1.2}
.baby{max-width:100%;max-height:50vh;border-radius:16px}.jauge{height:18px;background:rgba(255,255,255,.2);border-radius:9px}.jauge div{height:100%;background:#ffd60a;border-radius:9px;transition:width .3s}
.tap{width:100%;min-height:200px;font-size:2rem;touch-action:manipulation;user-select:none}.piste{position:relative;height:44px;border-bottom:2px dashed #fff8}.piste span{position:absolute;font-size:2rem;transition:left .3s}.piste small{position:absolute;right:4px;top:12px}
.bombe{animation:gigote .35s ease-in-out infinite}
#quick{position:fixed;left:0;right:0;bottom:0;z-index:6;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px;padding:6px;background:rgba(15,0,40,.92);color:#fff}#quick[hidden]{display:none}#quick .plus{max-height:45vh;overflow:auto;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px;width:100%}#quick .plus[hidden]{display:none}#popup{position:fixed;z-index:8;top:12px;left:50%;transform:translateX(-50%);width:min(92vw,380px);max-height:80vh;overflow:auto;box-sizing:border-box;padding:12px;text-align:center;background:#2b0a4a;color:#fff;border:3px solid #ffd60a;border-radius:20px;box-shadow:0 10px 40px #000a}#popup[hidden]{display:none}#popup img{max-width:100%;max-height:40vh;border-radius:12px}#popup h2{overflow-wrap:anywhere}
.xcard[hidden]{display:none!important}#deroule{max-width:980px;margin:auto;display:none}#deroule:not([hidden]){display:block}body:not([data-tab=accueil]) #deroule{display:none}.ligne{display:flex;align-items:center;gap:8px;text-align:left;padding:4px 0}.ligne span{flex:1;overflow-wrap:anywhere}.ligne button{margin:0;padding:6px 14px}.ligne.suivante{font-weight:700}
.carte{width:110px;height:160px;margin:auto;display:flex;align-items:center;justify-content:center;background:#fff;color:#2b0a4a;border-radius:14px;font-size:3.5rem;font-weight:900}.pendu{letter-spacing:2px;overflow-wrap:anywhere}
.etape{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px;padding:8px 0;border-bottom:1px solid #fff3}.etape span{width:100%;overflow-wrap:anywhere}.etape button{margin:0;padding:8px 12px;font-size:.9rem}
.toast{position:fixed;z-index:8;bottom:20px;left:50%;transform:translateX(-50%);width:max-content;max-width:90vw;padding:12px 18px;background:#00a152;color:#fff;border-radius:99px;font-weight:700}#bigqr{position:fixed;inset:0;z-index:9;background:#2b0a4a;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:auto;text-align:center}#bigqr img{width:min(80vw,55vh);border-radius:16px}
.invite{border:3px solid #ffd60a}.memo{display:grid;grid-template-columns:1fr 1fr;gap:8px}.memo button{margin:0;height:110px;opacity:.45}.memo button.lit{opacity:1;transform:scale(1.05)}.tap.vert{background:#00c853}
.zoom{width:260px;height:260px;margin:auto;overflow:hidden;border-radius:16px;background:#fff;display:flex;align-items:center;justify-content:center}.zoom img{width:100%;height:100%;object-fit:cover}.zoom span{font-size:170px;line-height:1}.dezoom{animation:dezoom 20s linear forwards}@keyframes dezoom{from{transform:scale(7)}to{transform:scale(1)}}#quick button,#quick select{margin:0;padding:8px 12px;font-size:.9rem;width:auto}#quick small{width:100%;text-align:center}
.reveal{animation:devoile var(--d) linear forwards}@keyframes devoile{from{filter:blur(28px)}to{filter:blur(0)}}`;
document.head.append(style);
const ICONS = { quiz: '🎮', order: '🔢', who: '🫵', majority: '🗳️', bluff: '🤥', draw: '🎨', mime: '🤸', blind: '🎧', bingo: '🎼', duel: '⚔️', timesup: '⏳', dare: '🎯', closest: '📏', baby: '👶', rather: '🤔', bac: '🔤', bomb: '💣', race: '🏁', emoji: '😀', zoom: '🔍', memory: '🧠', reflex: '⚡', chrono: '⏱️', impostor: '🕵️', forbidden: '🙊', before: '📜', couple: '💞', karaoke: '🎤', highlow: '🃏', anagram: '🔠', intruder: '❌', hangman: '🧩', pairs: '🤝', double: '💰', wolf: '🐺', whois: '🕵️' };
const KINDS = { quiz: 'Quiz', order: 'Remettre dans l’ordre', who: 'Qui de nous… ?', majority: 'Majorité', bluff: 'Bluff', draw: 'Dessine et devine', mime: 'Défi mime', blind: 'Blind test DJ', bingo: 'Bingo musical', duel: 'Duel 1 contre 1', timesup: 'Time’s up en équipes', dare: 'Action ou vérité', closest: 'Le plus proche', baby: 'Photo bébé', rather: 'Tu préfères… ?', bac: 'Petit bac', bomb: 'La bombe', race: 'Course de tapotage', emoji: 'Devine en émojis', zoom: 'Image zoomée', memory: 'Memory géant', reflex: 'Réflexe', chrono: 'Chrono mental', impostor: 'L’imposteur', forbidden: 'Mot interdit', before: 'Avant ou après', couple: 'Les mariés', karaoke: 'Karaoké battle', highlow: 'Plus ou moins', anagram: 'Mot mêlé', intruder: 'L’intrus', hangman: 'Pendu collectif', pairs: 'Même réponse', double: 'Quitte ou double', wolf: 'Loup-garou express', whois: 'Qui est-ce ?' };
const HELP = { order: 'Une ligne par élément, dans le BON ordre', who: 'Titre seulement, ex. : Qui arrive toujours en retard ?', majority: 'Une ligne par choix', bluff: 'Titre = question, 1re ligne = la vraie réponse', draw: 'Un mot par ligne (un sera tiré au sort)', mime: 'Un mot par ligne (un sera tiré au sort)',
  blind: 'Choisis au moins 4 morceaux sur ton ordinateur (nommés « Artiste - Titre »)', bingo: 'Au moins 9 titres, un par ligne. Vide = les morceaux de ta bibliothèque', duel: 'Titre = question, 1re ligne = la bonne réponse, puis les fausses', timesup: 'Un mot ou personnage par ligne. Compose d’abord 2 équipes (onglet Joueurs)',
  dare: 'Rien à remplir. Ou tes propres défis, un par ligne', closest: 'Titre = question, 1re ligne = le bon nombre', baby: 'Choisis la photo, puis qui est dessus (cette personne doit avoir rejoint la salle)',
  rather: 'Deux lignes : les deux choix', bac: 'Rien à remplir. Ou tes catégories, une par ligne (6 maximum)', bomb: 'Rien à remplir, ou un paquet. Format : question|bonne|fausse|fausse', race: 'Rien à remplir : lance la course',
  emoji: 'Titre = les émojis, 1re ligne = la bonne réponse, puis les fausses', zoom: 'Choisis une photo (ou un émoji en titre). 1re ligne = la bonne réponse, puis les fausses',
  memory: 'Rien à remplir', reflex: 'Rien à remplir', chrono: 'Rien à remplir', impostor: 'Rien à remplir, ou par ligne : mot|mot de l’imposteur (3 joueurs minimum)',
  forbidden: 'Un par ligne : mot|interdit|interdit|interdit', before: 'Titre = événement et année, 1re ligne = Avant ou Après, 2e ligne = l’autre', couple: 'Titre = la question. Choisis le couple. Choix facultatifs, un par ligne (sinon leurs prénoms)',
  karaoke: 'Titre = la chanson (facultatif). Choisis les deux chanteurs ou laisse au hasard', highlow: 'Rien à remplir', anagram: 'Un mot par ligne', intruder: '1re ligne = l’intrus, puis au moins 2 autres',
  hangman: 'Un mot ou une expression par ligne', pairs: 'Titre = la question, ex. : Un fruit jaune', double: 'Rien à remplir, ou un paquet. Format : question|bonne|fausse|fausse', wolf: 'Rien à remplir. Les rôles arrivent en secret sur les téléphones', whois: 'Un personnage par ligne : réponse|indice 1|indice 2|indice 3 (du plus dur au plus facile)' };
const RULES = {
  quiz: 'Questions A B C D, buzzer ou réponse écrite : plus on répond vite, plus on gagne de points.',
  order: 'Chacun remet les éléments dans l’ordre : 200 points par élément bien placé.', who: 'Chacun vote pour un joueur. Pour rire, sans points.',
  majority: 'Ceux qui votent comme la majorité gagnent 500 points.', bluff: 'Chacun invente une fausse réponse, puis cherche la vraie.',
  draw: 'Un joueur dessine sur son téléphone, les autres devinent.', mime: 'Un joueur mime, les autres le notent sur 5 étoiles.',
  blind: '30 secondes de musique, 4 titres proposés : le plus rapide marque le plus.', bingo: 'Chacun a 9 titres et touche ceux qu’il entend : ligne puis carte pleine.',
  duel: 'Deux joueurs s’affrontent : la première bonne réponse gagne 1000 points.', timesup: 'Un joueur fait deviner à son équipe en 30 s, sur 3 manches.',
  dare: 'Un joueur tiré au sort choisit Action ou Vérité. Réussi : 300 points.', closest: 'Chacun propose un nombre : le plus proche gagne 1000 points.', baby: 'Retrouver qui est sur la photo : 500 points.',
  rather: 'Deux choix, les pourcentages s’affichent en direct.', bac: 'Une lettre, 60 secondes : 100 points par mot unique, 50 si partagé.', bomb: 'Bonne réponse = tu passes la bombe. Celui qui la tient à l’explosion perd 500 points.', race: 'Chacun tape vite pour avancer : les 3 premiers à 100 gagnent.',
  emoji: 'Deviner un film ou une chanson : le plus rapide marque le plus.', zoom: 'Reconnaître une image vue de très près, qui dézoome peu à peu.', memory: 'Retenir une suite de couleurs de plus en plus longue.',
  reflex: 'Toucher dès que ça passe au vert. Avant : faux départ.', chrono: 'Arrêter le chrono à 10 secondes sans le voir.', impostor: 'Tous ont le même mot sauf un : trouvez-le au vote.',
  forbidden: 'Faire deviner un mot à voix haute sans dire les mots interdits.', before: 'L’événement a-t-il eu lieu avant ou après l’année ?', couple: 'Le couple répond, les invités devinent s’ils sont d’accord.',
  karaoke: 'Deux chanteurs, la salle vote : 1000 au vainqueur, 300 à l’autre.', highlow: 'La carte suivante sera-t-elle plus haute ? 200 points par bonne réponse, 8 cartes.',
  anagram: 'Retrouver le mot aux lettres mélangées.', intruder: 'Trouver l’élément qui ne va pas avec les autres.', hangman: 'Tous ensemble, lettre par lettre : 8 erreurs possibles.',
  pairs: 'Par binôme secret : 500 points si vous écrivez la même chose.', double: 'La cagnotte double à chaque bonne réponse : garde-la ou risque tout.', wolf: 'La nuit les loups choisissent, le jour tous votent. L’animateur passe les phases.', whois: 'Des indices un par un : plus tu trouves tôt, plus tu gagnes de points.' };
// Paquets prêts à jouer : 5 paquets de 20 (une ligne par question : question|réponse|réponse…)
const PACKS = {};
PACKS.who = {
'Soirée entre amis': `arrive toujours en retard ?
s’endort en premier en soirée ?
chante le plus faux ?
danse sur les tables ?
raconte les meilleures blagues ?
perd tout le temps ses clés ?
répond à ses messages trois jours après ?
mange la dernière part sans demander ?
rit le plus fort ?
part sans dire au revoir ?
est le plus mauvais perdant ?
parle le plus ?
prend le plus de selfies ?
oublie tous les anniversaires ?
pourrait survivre sur une île déserte ?
deviendra célèbre ?
fait semblant d’avoir compris ?
pleure devant un dessin animé ?
commande toujours à manger la nuit ?
sera le dernier sur la piste ?`,
'Famille': `cuisine le mieux ?
ronfle le plus fort ?
monopolise la télécommande ?
reste le plus longtemps dans la salle de bain ?
raconte toujours la même histoire ?
gâte le plus les enfants ?
est le plus têtu ?
conduit le plus mal ?
se perd même avec un GPS ?
a toujours froid ?
prend les photos floues ?
est le roi du bricolage raté ?
fait la sieste partout ?
triche aux jeux de société ?
connaît tous les potins ?
est le plus gourmand ?
perd ses lunettes sur sa tête ?
dit « c’était mieux avant » ?
appelle tout le monde par le mauvais prénom ?
a le meilleur cœur ?`,
'Au travail': `boit le plus de café ?
arrive juste à l’heure pile ?
a le bureau le plus en désordre ?
envoie des mails à minuit ?
oublie de couper son micro ?
connaît tous les raccourcis clavier ?
apporte les meilleurs gâteaux ?
parle le plus en réunion ?
disparaît à l’heure de la vaisselle ?
pourrait devenir le patron ?
fait rire toute l’équipe ?
casse toujours l’imprimante ?
dit « petite question » pour une longue question ?
pense aux vacances dès janvier ?
a toujours un chargeur à prêter ?
mange à son bureau ?
sait tout avant tout le monde ?
organise les pots ?
répond « je regarde ça » et oublie ?
partira vivre à l’étranger ?`,
'Anniversaire': `connaît le héros du jour depuis le plus longtemps ?
a offert le cadeau le plus bizarre ?
va finir le gâteau ?
chantera le plus fort « joyeux anniversaire » ?
a oublié d’apporter un cadeau ?
fera le plus beau discours ?
a le plus de dossiers sur le héros du jour ?
restera pour ranger ?
partira le premier ?
renversera son verre ?
lancera la chenille ?
fera pleurer le héros du jour ?
a la plus belle tenue ?
a le moins changé depuis l’enfance ?
cache son âge ?
ferait le meilleur DJ ?
prendra toutes les photos ?
voudra souffler les bougies à la place des autres ?
racontera une anecdote gênante ?
organisera la prochaine fête ?`,
'Futur': `gagnera au loto ?
se mariera le plus vite ?
aura le plus d’enfants ?
vivra jusqu’à 100 ans ?
écrira un livre ?
passera à la télé ?
élèvera des poules ?
fera le tour du monde ?
deviendra maire ?
ouvrira un bar ?
courra un marathon ?
adoptera dix chats ?
ira dans l’espace ?
changera complètement de métier ?
vivra à la campagne ?
sera le grand-parent le plus cool ?
inventera quelque chose d’utile ?
montera un groupe de musique ?
dépensera tout en voyages ?
n’aura jamais l’air vieux ?`};
for (const k in PACKS.who) PACKS.who[k] = PACKS.who[k].split('\n').map(q => 'Qui de nous ' + q).join('\n');
PACKS.majority = {
'Nourriture': `Plutôt…|sucré|salé
Le meilleur plat ?|pizza|raclette|sushis|burger
Au petit-déjeuner ?|café|thé|chocolat
Le fromage préféré ?|comté|camembert|chèvre|roquefort
La pizza à l’ananas ?|oui|jamais
Le dessert idéal ?|mousse au chocolat|tarte|glace|crème brûlée
Pain au chocolat ou chocolatine ?|pain au chocolat|chocolatine
Les frites avec…|ketchup|mayonnaise|moutarde|rien
Le meilleur fruit ?|fraise|mangue|banane|pêche
Apéro préféré ?|chips|olives|charcuterie|houmous
Cuisine du monde ?|italienne|japonaise|mexicaine|indienne
Parfum de glace ?|vanille|chocolat|pistache|citron
La viande ?|saignante|à point|bien cuite|je n’en mange pas
Boisson d’été ?|limonade|thé glacé|eau|sirop
Au cinéma ?|pop-corn salé|pop-corn sucré|rien
Le légume détesté ?|chou-fleur|endive|épinard|courgette
Crêpes avec…|sucre|pâte à tartiner|confiture|caramel
Brunch ou dîner ?|brunch|dîner
Pâtes préférées ?|bolognaise|carbonara|pesto|4 fromages
Qui cuisine ?|moi|les autres|livraison`,
'Vacances': `Plutôt…|mer|montagne
Été ou hiver ?|été|hiver
Voyager en…|avion|train|voiture|bateau
Dormir à…|l’hôtel|camping|chez des amis|location
Destination de rêve ?|Japon|Canada|Maldives|Australie
À la plage ?|bronzer|nager|lire|dormir
Valise faite…|une semaine avant|la veille|au dernier moment
Vacances…|reposantes|sportives|culturelles|festives
Au réveil en vacances ?|tôt|tard
Souvenir rapporté ?|magnet|nourriture|vêtement|rien
Côté hublot ou couloir ?|hublot|couloir
Avec qui partir ?|en couple|entre amis|en famille|seul
Ville ou campagne ?|ville|campagne
Sport d’hiver ?|ski|snowboard|luge|chocolat au chalet
Le pire en voyage ?|retard|moustiques|pluie|coup de soleil
Piscine ou mer ?|piscine|mer
Visiter un musée ?|avec joie|une heure max|jamais
En voiture je suis…|conducteur|copilote|dormeur
Budget vacances ?|tout prévu|au feeling
Retour au travail ?|reposé|épuisé|déprimé`,
'Vie quotidienne': `Chien ou chat ?|chien|chat
Matin ou soir ?|matin|soir
Douche…|le matin|le soir|les deux
Au réveil ?|je me lève|je repousse le réveil
Le téléphone d’abord pour…|messages|réseaux|météo|actualités
Rangement ?|maniaque|ça va|chaos
Le ménage avec…|musique|podcast|silence
Papier toilette…|vers l’avant|vers l’arrière
Appeler ou écrire ?|appeler|écrire
Les messages vocaux ?|j’adore|je déteste
Films en…|VF|VO
Lire ou regarder ?|lire|regarder
Courses…|en magasin|au drive|livrées
Température idéale ?|18°|21°|24°
Dimanche parfait ?|sortie|canapé|sport|famille
Dormir avec…|chaussettes|sans chaussettes
Fenêtre la nuit ?|ouverte|fermée
En retard ?|souvent|parfois|jamais
Argent trouvé ?|je garde|je rends
Série préférée ?|une d’affilée|un épisode à la fois`,
'Loisirs': `Musique préférée ?|pop|rock|rap|électro
Soirée idéale ?|boîte|bar|maison|restaurant
Sport à regarder ?|football|rugby|tennis|aucun
Film préféré ?|comédie|action|horreur|romance
Au karaoké je…|chante|écoute|fuis
Jeu de soirée ?|cartes|quiz|mime|jeu de plateau
Danser ?|toute la nuit|après deux verres|jamais
Concert ou festival ?|concert|festival
Années musicales ?|70|80|90|2000
Jeux vidéo ?|passionné|parfois|jamais
Activité du week-end ?|randonnée|shopping|cinéma|sieste
Plutôt…|intérieur|extérieur
Instrument rêvé ?|guitare|piano|batterie|saxophone
Super-pouvoir ?|voler|être invisible|lire les pensées|arrêter le temps
Parc d’attractions ?|grands huit|manèges calmes|je tiens les sacs
Cadeau préféré ?|expérience|objet|argent|surprise
Animal exotique ?|panda|dauphin|lion|paresseux
Couleur ?|bleu|rouge|vert|noir
Saison ?|printemps|été|automne|hiver
Cette soirée ?|géniale|excellente|inoubliable`,
'Dilemmes': `Tu préfères…|toujours chaud|toujours froid
Tu préfères…|sans internet|sans télé
Tu préfères…|être riche|être célèbre
Tu préfères…|voyager dans le passé|dans le futur
Tu préfères…|ne plus manger de fromage|ne plus manger de chocolat
Tu préfères…|parler toutes les langues|jouer de tous les instruments
Tu préfères…|vivre sans musique|vivre sans films
Tu préfères…|10 minutes d’avance|10 minutes de retard
Tu préfères…|chanter en parlant|danser en marchant
Tu préfères…|une grande maison isolée|un petit studio en ville
Tu préfères…|ne jamais dormir|ne jamais travailler
Tu préfères…|respirer sous l’eau|voler
Tu préfères…|perdre ton téléphone|perdre tes clés
Tu préfères…|dire tout ce que tu penses|ne plus parler
Tu préfères…|un chien qui parle|un chat qui fait le ménage
Tu préfères…|toujours en pyjama|toujours en costume
Tu préfères…|connaître l’avenir|changer le passé
Tu préfères…|la ville la nuit|la nature à l’aube
Tu préfères…|gagner 1000 € maintenant|10 000 € dans 10 ans
Tu préfères…|recommencer la soirée|aller dormir`};
PACKS.duel = {
'Culture générale': `Capitale de l’Australie ?|Canberra|Sydney|Melbourne
Combien de côtés a un hexagone ?|6|5|8
Le plus grand océan ?|Pacifique|Atlantique|Indien
Qui a peint la Joconde ?|Léonard de Vinci|Michel-Ange|Raphaël
Année de la prise de la Bastille ?|1789|1815|1914
Symbole chimique de l’or ?|Au|Ag|Or
Combien de joueurs au football par équipe ?|11|9|13
La planète la plus proche du Soleil ?|Mercure|Vénus|Mars
Capitale du Canada ?|Ottawa|Toronto|Montréal
Qui a écrit Les Misérables ?|Victor Hugo|Émile Zola|Balzac
Combien d’os chez l’adulte ?|206|150|300
Le plus grand mammifère ?|baleine bleue|éléphant|girafe
Monnaie du Japon ?|yen|yuan|won
7 × 8 ?|56|54|64
Quel gaz les plantes absorbent-elles ?|dioxyde de carbone|oxygène|hélium
Capitale de l’Espagne ?|Madrid|Barcelone|Séville
Combien de couleurs dans l’arc-en-ciel ?|7|5|9
Qui a formulé la relativité ?|Einstein|Newton|Darwin
La mer au sud de la France ?|Méditerranée|Manche|mer du Nord
Combien de minutes dans un jour ?|1440|1240|2400`,
'Géographie': `Capitale de l’Italie ?|Rome|Milan|Naples
Capitale du Portugal ?|Lisbonne|Porto|Faro
Capitale de la Suisse (ville fédérale) ?|Berne|Zurich|Genève
Plus haut sommet des Alpes ?|mont Blanc|Cervin|Eiger
Fleuve qui traverse Paris ?|Seine|Loire|Rhône
Pays en forme de botte ?|Italie|Grèce|Portugal
Capitale de l’Égypte ?|Le Caire|Alexandrie|Louxor
Plus grand pays du monde ?|Russie|Canada|Chine
Capitale du Brésil ?|Brasilia|Rio de Janeiro|São Paulo
Désert d’Afrique du Nord ?|Sahara|Gobi|Kalahari
Capitale de la Belgique ?|Bruxelles|Anvers|Liège
Où se trouve le Machu Picchu ?|Pérou|Mexique|Chili
Plus haut sommet du monde ?|Everest|K2|Kilimandjaro
Capitale de la Grèce ?|Athènes|Thessalonique|Sparte
Île de beauté ?|Corse|Sardaigne|Sicile
Capitale du Maroc ?|Rabat|Casablanca|Marrakech
Pays du sirop d’érable ?|Canada|Norvège|Suède
Capitale de la Norvège ?|Oslo|Bergen|Stockholm
Combien de pays touche la Suisse ?|5|4|6
Plus petit État du monde ?|Vatican|Monaco|Saint-Marin`,
'Sport': `Tous les combien les JO d’été ?|4 ans|2 ans|5 ans
Combien de joueurs au rugby à XV ?|15|13|11
Sport de Roland-Garros ?|tennis|golf|squash
Combien de joueurs au basket sur le terrain par équipe ?|5|6|7
Couleur du maillot du leader du Tour de France ?|jaune|vert|rose
Pays vainqueur du Mondial de foot 2018 ?|France|Croatie|Brésil
Distance d’un marathon ?|42,195 km|40 km|45 km
Combien d’anneaux olympiques ?|5|4|6
Sport avec un volant ?|badminton|tennis|hockey
Joueurs au volley par équipe ?|6|5|7
Pays d’origine du judo ?|Japon|Chine|Corée
Points d’un essai au rugby à XV ?|5|3|7
Où marque-t-on un « strike » avec des quilles ?|bowling|pétanque|billard
Durée d’un match de foot ?|90 min|80 min|100 min
Sport de Teddy Riner ?|judo|boxe|lutte
Le cochonnet sert à…|la pétanque|le golf|le tir
Combien de trous sur un parcours de golf classique ?|18|12|20
Nage la plus rapide ?|crawl|papillon|brasse
Pays du sumo ?|Japon|Mongolie|Thaïlande
Valeur maximale d’un panier à distance au basket ?|3 points|2 points|4 points`,
'Nature et animaux': `Combien de pattes a une araignée ?|8|6|10
Le plus grand animal terrestre ?|éléphant|rhinocéros|girafe
Petit de la grenouille ?|têtard|alevin|larve de mouche
Quel animal fait le miel ?|abeille|guêpe|frelon
Cri du cerf ?|brame|hennit|barrit
Combien de cœurs a une pieuvre ?|3|1|2
Animal terrestre le plus rapide ?|guépard|lion|antilope
La chauve-souris est un…|mammifère|oiseau|reptile
Femelle du sanglier ?|laie|truie|biche
Que mange surtout le panda ?|bambou|fruits|poisson
Le dauphin est un…|mammifère|poisson|amphibien
Arbre qui donne des glands ?|chêne|hêtre|sapin
Petit du mouton ?|agneau|chevreau|veau
Oiseau qui ne vole pas ?|autruche|aigle|hirondelle
Combien de bosses a un dromadaire ?|1|2|3
Animal symbole de la sagesse ?|chouette|paon|renard
La tomate est botaniquement…|un fruit|une racine|une feuille
Combien de pattes a un insecte ?|6|8|4
Cri de l’éléphant ?|barrit|blatère|rugit
Saison où les feuilles tombent ?|automne|printemps|été`,
'Cinéma et musique': `Le lion héros du Roi Lion ?|Simba|Mufasa|Scar
Combien de Beatles ?|4|3|5
Combien de cordes a une guitare classique ?|6|4|7
Réalisateur de Titanic ?|James Cameron|Spielberg|Nolan
Chanteur surnommé le King ?|Elvis Presley|Michael Jackson|Prince
Ville du festival de la Palme d’or ?|Cannes|Venise|Berlin
Instrument à touches noires et blanches ?|piano|harpe|flûte
Sorcier à lunettes de Poudlard ?|Harry Potter|Ron Weasley|Merlin
Groupe de Freddie Mercury ?|Queen|U2|ABBA
Pays d’origine d’ABBA ?|Suède|Norvège|Angleterre
Récompense du cinéma français ?|César|Molière|Victoire
Combien de notes dans la gamme (sans répétition) ?|7|8|6
Chanteuse de « Pour que tu m’aimes encore » ?|Céline Dion|Lara Fabian|Mylène Farmer
Acteur d’Intouchables avec François Cluzet ?|Omar Sy|Jamel Debbouze|Dany Boon
Film avec Jack et Rose ?|Titanic|Grease|Ghost
Danse typique d’Argentine ?|tango|valse|salsa
Compositeur devenu sourd ?|Beethoven|Mozart|Bach
Surnom de Johnny Hallyday ?|le Taulier|le Boss|le Patron
Genre musical de Bob Marley ?|reggae|blues|jazz
Réalisateur des Dents de la mer ?|Spielberg|Lucas|Hitchcock`};
const WORDS = {
'Animaux': 'girafe,éléphant,pingouin,kangourou,serpent,crocodile,papillon,singe,grenouille,lion,tortue,chauve-souris,escargot,requin,poule,araignée,cheval,hibou,dauphin,flamant rose',
'Métiers': 'pompier,boulanger,dentiste,coiffeur,facteur,pilote,jardinier,chirurgien,photographe,serveur,astronaute,magicien,plombier,professeur,policier,cuisinier,peintre,maçon,vétérinaire,chef d’orchestre',
'Objets': 'parapluie,brosse à dents,aspirateur,échelle,lunettes,réveil,fer à repasser,tire-bouchon,valise,marteau,télécommande,bougie,ciseaux,appareil photo,miroir,casserole,vélo,ballon,guitare,clé',
'Actions': 'pêcher,faire du ski,tricoter,se raser,nager,faire la sieste,jongler,changer un bébé,faire du surf,traire une vache,monter une tente,éternuer,faire la cuisine,promener un chien,laver la voiture,se maquiller,escalader,ramer,déboucher une bouteille,faire un selfie',
'Fête': 'gâteau,confettis,cotillon,champagne,discothèque,karaoké,cadeau,feu d’artifice,déguisement,piste de danse,bougies,ballon gonflable,DJ,cocktail,mariage,photomaton,serpentin,boule à facettes,toast,chenille'};
for (const kind of ['draw', 'mime', 'timesup']) PACKS[kind] = Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [k, v.split(',').join('\n')]));

PACKS.who.Mariage = ['connaît les mariés depuis le plus longtemps ?', 'va pleurer pendant les discours ?', 'attrapera le bouquet ?', 'sera le prochain à se marier ?', 'dansera jusqu’au matin ?', 'reprendra trois fois du gâteau ?', 'lancera la chenille ?', 'fera le discours le plus long ?', 'a la plus belle tenue ?', 'a les chaussures les moins confortables ?', 'perdra sa veste ?', 'chantera au micro sans y être invité ?', 'prendra le plus de photos ?', 'connaît le mieux la mariée ?', 'connaît le mieux le marié ?', 'organiserait le meilleur mariage ?', 'oublierait son alliance ?', 'arriverait en retard à son propre mariage ?', 'sera le dernier à partir ?', 'racontera l’anecdote la plus gênante ?'].map(q => 'Qui de nous ' + q).join('\n');
PACKS.majority.Mariage = ['Mariage idéal ?|à la plage|au château|à la campagne|en ville', 'Saison pour se marier ?|printemps|été|automne|hiver', 'Gâteau ?|pièce montée|wedding cake|desserts variés', 'Voyage de noces ?|îles|road trip|montagne|grande ville', 'Première danse ?|slow|rock|chorégraphie surprise', 'Qui dira « oui » le plus fort ?|la mariée|le marié', 'Qui gère le budget ?|elle|lui|les deux|personne', 'Qui cuisine ?|elle|lui|le livreur', 'Qui est le plus romantique ?|elle|lui', 'Qui a fait le premier pas ?|elle|lui', 'Qui est le plus en retard ?|elle|lui', 'Qui ronfle ?|elle|lui|les deux', 'Qui a toujours raison ?|elle|lui', 'Combien d’enfants ?|0|1|2|3 ou plus', 'Animal du couple ?|chien|chat|aucun', 'Cadeau idéal ?|argent|voyage|objet|surprise', 'Musique de la soirée ?|années 80|actuelle|latino|variété', 'Moment préféré ?|cérémonie|repas|soirée', 'Dress code ?|chic|champêtre|coloré|libre', 'Brunch du lendemain ?|évidemment|je dormirai'].join('\n');
PACKS.majority.Anniversaire = ['Gâteau préféré ?|chocolat|fruits|glacé|fromage', 'Meilleur cadeau ?|voyage|argent|objet|soirée', 'Fêter son anniversaire…|en grand|en petit comité|pas du tout', 'Les bougies ?|toutes|des chiffres|aucune', 'Chanter joyeux anniversaire ?|avec joie|en play-back|je fuis', 'Meilleur âge ?|10 ans|20 ans|30 ans|maintenant', 'Fête surprise ?|j’adore|je déteste', 'Boisson de fête ?|bulles|cocktail|jus|eau', 'Lieu idéal ?|maison|restaurant|boîte|plein air', 'Thème ?|années 80|disco|chic|déguisé', 'Heure de fin ?|minuit|3 h|au petit-déjeuner', 'Qui range ?|moi|les autres|demain', 'À offrir ?|fleurs|bouteille|livre|bon cadeau', 'Photos de la soirée ?|beaucoup|quelques-unes|surtout pas', 'Discours ?|obligatoire|court|interdit', 'Salé ou sucré ?|salé|sucré', 'Jeux en soirée ?|oui|un seul|non', 'DJ ou playlist ?|DJ|playlist', 'Vieillir c’est…|super|normal|chut', 'Cette fête ?|top|légendaire|à refaire'].join('\n');
PACKS.rather = { 'Dilemmes': PACKS.majority.Dilemmes.split('\n').map(r => r.split('|').join('|')).join('\n') };
PACKS.bomb = PACKS.duel; PACKS.double = PACKS.duel;
PACKS.anagram = PACKS.hangman = { 'Fête': 'confettis\nbougie\nchampagne\ncadeau\ndiscothèque\nkaraoké\nmusique\ndanseur\nserpentin\ncotillon', 'Animaux': 'girafe\néléphant\ncrocodile\npapillon\nkangourou\npingouin\ngrenouille\nhérisson\ndauphin\nécureuil' };
PACKS.intruder = { 'Facile': ['carotte|pomme|poire|banane', 'baleine|truite|saumon|sardine', 'violon|trompette|flûte|clarinette', 'Londres|Lyon|Nice|Lille', 'carré|rouge|bleu|vert', 'avion|voiture|vélo|train', 'araignée|fourmi|abeille|mouche', 'Soleil|Mars|Vénus|Jupiter', 'fourchette|marteau|tournevis|scie', 'pingouin|aigle|hirondelle|moineau'].join('\n') };
PACKS.whois = { 'Célébrités et personnages': ['Napoléon|Je suis né sur une île|J’ai vécu un exil|Je suis un empereur français', 'Mozart|J’ai commencé très jeune|Je suis né à Salzbourg|J’ai composé La Flûte enchantée', 'Einstein|J’ai travaillé dans un bureau des brevets|J’ai reçu un prix Nobel|E = mc²', 'Cléopâtre|J’ai parlé plusieurs langues|J’ai connu Jules César|J’étais reine d’Égypte', 'Zidane|Je suis né à Marseille|J’ai marqué deux fois de la tête en finale|Je suis footballeur, champion du monde 1998', 'Père Noël|Je travaille surtout une nuit par an|J’ai une barbe blanche|Je voyage en traîneau', 'Sherlock Holmes|Je joue du violon|J’habite Baker Street|Je suis un célèbre détective', 'Marie Curie|Je suis née à Varsovie|J’ai reçu deux prix Nobel|J’ai découvert le radium', 'Charlie Chaplin|Je suis né à Londres|J’ai fait rire sans parler|J’ai une canne et un chapeau melon', 'Pinocchio|J’ai été fabriqué par un menuisier|J’ai un ami grillon|Mon nez s’allonge quand je mens'].join('\n') };
PACKS.pairs = { 'Questions': ['Un fruit jaune', 'Une couleur', 'Un animal de la ferme', 'Une capitale', 'Un dessert', 'Un sport', 'Un chiffre entre 1 et 10', 'Un métier', 'Un pays de vacances', 'Une boisson'].join('\n') };
const rows = list => list.join('\n');
PACKS.bluff = {
  'Animaux étonnants': rows(['Combien de cœurs a une pieuvre ?|trois', 'De quelle couleur est la peau de l’ours polaire ?|noire', 'Comment appelle-t-on le petit du kangourou ?|joey', 'De quelle forme sont les crottes du wombat ?|en cubes', 'De quelle couleur est la langue de la girafe ?|bleu-violet', 'Quel animal dort en se tenant la patte avec ses voisins ?|la loutre de mer', 'Quel animal a des empreintes digitales très proches des nôtres ?|le koala', 'Quel mammifère pond des œufs et a un bec de canard ?|l’ornithorynque', 'Quel oiseau peut voler en arrière ?|le colibri', 'Quel est le seul mammifère capable de vrai vol ?|la chauve-souris']),
  'Culture surprenante': rows(['Quel fruit flotte parce qu’il contient environ un quart d’air ?|la pomme', 'Quel aliment retrouvé dans des tombes antiques se conserve presque indéfiniment ?|le miel', 'Quelle planète tourne couchée sur le côté ?|Uranus', 'Sur quelle planète un jour dure-t-il plus qu’une année ?|Vénus', 'Quel pays a un drapeau qui n’est pas rectangulaire ?|le Népal', 'Quelle couleur avaient les carottes cultivées avant l’orange ?|violette', 'Quel instrument se joue sans le toucher ?|le thérémine', 'Quel est le métal liquide à température ambiante ?|le mercure', 'Dans quelle ville se trouve la tour penchée ?|Pise', 'Quel est le plus long os du corps humain ?|le fémur'])
};
PACKS.order = { 'Classer dans l’ordre': rows(['Du plus petit au plus grand|souris|chat|cheval|éléphant', 'Les planètes depuis le Soleil|Mercure|Vénus|Terre|Mars', 'De la plus ancienne à la plus récente|roue|imprimerie|téléphone|internet', 'Les repas de la journée|petit-déjeuner|déjeuner|goûter|dîner', 'Du plus court au plus long|seconde|minute|heure|jour', 'Les saisons à partir de janvier|hiver|printemps|été|automne', 'Du nord au sud|Lille|Paris|Lyon|Marseille', 'Chronologie|prise de la Bastille|tour Eiffel|premier pas sur la Lune|euro en pièces', 'Du moins peuplé au plus peuplé|Suisse|France|États-Unis|Inde', 'Les âges de la vie|bébé|enfant|adolescent|adulte']) };
PACKS.closest = { 'Estimations': rows(['Hauteur de la tour Eiffel en mètres (avec antennes)|330', 'Nombre de touches d’un piano classique|88', 'Nombre d’os chez l’adulte|206', 'Nombre de cartes d’un jeu classique sans les jokers|52', 'Distance d’un marathon en km|42', 'Année du premier pas sur la Lune|1969', 'Nombre de cases d’un échiquier|64', 'Altitude de l’Everest en mètres|8849', 'Nombre de départements en France|101', 'Température d’ébullition de l’eau en °C au niveau de la mer|100']) };
PACKS.emoji = {
  'Films': rows(['🦁👑|Le Roi Lion|Madagascar|Narnia', '🚢🧊💔|Titanic|La Reine des neiges|Pirates des Caraïbes', '🐠🔍|Le Monde de Nemo|Les Dents de la mer|La Petite Sirène', '🕷️🧑|Spider-Man|Batman|Ant-Man', '👻🚫|SOS Fantômes|Casper|Beetlejuice', '🐀👨‍🍳|Ratatouille|Stuart Little|Chocolat', '🎈🏠👴|Là-haut|Mary Poppins|Dumbo', '🧙‍♂️💍🌋|Le Seigneur des anneaux|Harry Potter|Merlin', '🦖🏝️|Jurassic Park|King Kong|Godzilla', '❄️👸⛄|La Reine des neiges|Cendrillon|Anastasia']),
  'Chansons': rows(['🌹👓|La Vie en rose|Les Roses blanches|Mon amie la rose', '🌧️💜|Purple Rain|Singin’ in the Rain|Umbrella', '💃👸|Dancing Queen|Like a Virgin|Diva', '🟡🚢|Yellow Submarine|La Mer|Titanic', '👁️🐅|Eye of the Tiger|Roar|Jungle Fever', '🇫🇷🛣️☀️|Nationale 7|Douce France|Les Champs-Élysées', '🔔🎄|Jingle Bells|Petit Papa Noël|Last Christmas'])
};
PACKS.zoom = { 'Objets en émoji': rows(['🍍|ananas|maïs|pomme de pin', '🎸|guitare|violon|raquette', '🐘|éléphant|rhinocéros|souris', '🍕|pizza|tarte|fromage', '⚽|ballon de foot|dalmatien|dé', '🦒|girafe|léopard|vache', '🌵|cactus|concombre|sapin', '🎂|gâteau|bougie|cadeau', '🚲|vélo|lunettes|moto', '🐙|pieuvre|méduse|crabe']) };
PACKS.impostor = { 'Mots proches': rows(['Plage|Piscine', 'Pizza|Quiche', 'Chat|Chien', 'Avion|Hélicoptère', 'Café|Thé', 'Ski|Snowboard', 'Mariage|Anniversaire', 'Guitare|Violon', 'Cinéma|Théâtre', 'Pompier|Policier']) };
PACKS.forbidden = { 'Facile': rows(['plage|sable|mer|vacances', 'gâteau|anniversaire|sucre|bougie', 'football|ballon|but|stade', 'avion|voler|pilote|aéroport', 'chocolat|cacao|noir|sucré', 'école|professeur|classe|élève', 'pluie|eau|nuage|parapluie', 'téléphone|appeler|portable|numéro', 'mariage|église|alliance|robe', 'chien|aboyer|os|animal']) };
PACKS.before = { 'Dates': rows(['Premier pas sur la Lune : avant ou après 1975 ?|Avant|Après', 'Chute du mur de Berlin : avant ou après 1985 ?|Après|Avant', 'Inauguration de la tour Eiffel : avant ou après 1900 ?|Avant|Après', 'Naufrage du Titanic : avant ou après 1905 ?|Après|Avant', 'Premier iPhone : avant ou après 2010 ?|Avant|Après', 'Pièces et billets en euros : avant ou après 2000 ?|Après|Avant', 'Révolution française : avant ou après 1800 ?|Avant|Après', 'Premier Mondial de foot gagné par la France : avant ou après 1990 ?|Après|Avant', 'Tunnel sous la Manche : avant ou après 2000 ?|Avant|Après', 'Découverte de l’Amérique par Colomb : avant ou après 1500 ?|Avant|Après']) };
PACKS.couple = { 'Questions du couple': rows(['Qui a dit « je t’aime » en premier ?', 'Qui cuisine le mieux ?', 'Qui est le plus souvent en retard ?', 'Qui ronfle ?', 'Qui dépense le plus ?', 'Qui conduit le mieux ?', 'Qui a toujours le dernier mot ?', 'Qui est le plus jaloux ?', 'Qui range le plus ?', 'Qui a fait le premier pas ?']) };
// Paquets complétés pour atteindre 20 questions
const more = (kind, name, list) => { PACKS[kind][name] = PACKS[kind][name] + '\n' + rows(list); };
more('hangman', 'Fête', ['anniversaire', 'guirlande', 'ballon', 'gâteau', 'invités', 'carnaval', 'banquet', 'trinquer', 'réveillon', 'déguisement']);
more('hangman', 'Animaux', ['hippopotame', 'flamant', 'chimpanzé', 'coccinelle', 'tortue', 'rhinocéros', 'perroquet', 'escargot', 'panthère', 'hirondelle']);
more('intruder', 'Facile', ['tomate|chien|chat|lapin|cheval', 'Lyon|Paris|Berlin|Madrid|Rome', 'janvier|lundi|mardi|jeudi|samedi', 'sapin|rose|tulipe|marguerite|tournesol', 'échecs|football|tennis|rugby|handball', 'pain|lait|jus|eau|soda', 'crayon|piano|guitare|batterie|violon', 'Alpes|Seine|Loire|Rhône|Garonne', 'triangle|bleu|rouge|jaune|vert', 'marteau|cuillère|couteau|fourchette|assiette']);
more('whois', 'Célébrités et personnages', ['Louis Pasteur|J’ai étudié les microbes|J’ai inventé un vaccin contre la rage|On a donné mon nom à un procédé qui chauffe le lait', 'Victor Hugo|J’ai été exilé à Guernesey|J’ai écrit Les Misérables|J’ai aussi écrit Notre-Dame de Paris', 'Léonard de Vinci|Je suis né près de Florence|J’étais aussi inventeur et ingénieur|J’ai peint la Joconde', 'Molière|Je suis mort peu après une représentation|J’ai écrit Le Malade imaginaire|J’étais un auteur de comédies du XVIIe siècle', 'Neil Armstrong|Je suis né aux États-Unis|J’ai voyagé avec Apollo 11|J’ai posé le pied sur la Lune en 1969', 'Astérix|Je vis en Gaule|Mon meilleur ami livre des menhirs|Je bois une potion magique', 'Jeanne d’Arc|Je viens de Domrémy|J’ai entendu des voix|J’ai délivré Orléans', 'Superman|Je viens d’une autre planète|Je travaille dans un journal|Je porte une cape et un S sur la poitrine', 'Harry Potter|J’ai une cicatrice sur le front|Je vais à Poudlard|Je suis un jeune sorcier à lunettes', 'Lionel Messi|Je suis né en Argentine|J’ai joué à Barcelone|Je suis footballeur et champion du monde 2022']);
more('pairs', 'Questions', ['Un légume vert', 'Un instrument de musique', 'Un prénom féminin', 'Une ville française', 'Un animal sauvage', 'Un film d’animation', 'Un jour de la semaine', 'Un moyen de transport', 'Un objet de cuisine', 'Un cadeau d’anniversaire']);
more('bluff', 'Animaux étonnants', ['Combien de compartiments a l’estomac d’une vache ?|quatre', 'Quel est le seul mammifère capable de voler vraiment ?|la chauve-souris', 'Quel oiseau peut voler en arrière ?|le colibri', 'De quelle couleur est le sang de la pieuvre ?|bleu', 'Quel animal a les plus grands yeux du monde animal ?|le calmar colossal', 'Combien de bosses a un dromadaire ?|une', 'Quel animal marin n’a pas de cerveau ?|la méduse', 'Quel est l’animal terrestre le plus rapide ?|le guépard', 'Quel animal a la langue la plus longue par rapport à son corps ?|le caméléon', 'Combien de temps un escargot peut-il dormir d’affilée, au maximum ?|trois ans']);
more('bluff', 'Culture surprenante', ['Quel métal est liquide à température ambiante ?|le mercure', 'Quel est le plus petit pays du monde ?|le Vatican', 'Combien de cordes a un violon ?|quatre', 'Quel est l’os le plus long du corps humain ?|le fémur', 'Quelle est la capitale de l’Australie ?|Canberra', 'Dans quel pays se trouve la ville de Tombouctou ?|le Mali', 'Quel est le plus grand désert chaud du monde ?|le Sahara', 'Quel gaz les plantes absorbent-elles pour la photosynthèse ?|le dioxyde de carbone', 'Quelle langue compte le plus de locuteurs au total dans le monde ?|l’anglais', 'Quel océan est le plus grand ?|le Pacifique']);
more('order', 'Classer dans l’ordre', ['Du plus léger au plus lourd|plume|pomme|brique|voiture', 'Les jours de la semaine|lundi|mardi|mercredi|jeudi', 'Les premiers mois de l’année|janvier|février|mars|avril', 'Du moins chaud au plus chaud|glace|eau tiède|café|four', 'Du plus petit au plus grand nombre|3|12|47|100', 'Les étapes de la vie|bébé|enfant|adolescent|adulte', 'Du plus proche au plus lointain du Soleil|Mars|Jupiter|Saturne|Neptune', 'Du plus lent au plus rapide|escargot|piéton|voiture|avion', 'Les notes de musique|do|ré|mi|fa', 'Les couleurs de l’arc-en-ciel|rouge|orange|jaune|vert']);
more('closest', 'Estimations', ['Nombre de joueurs d’une équipe de football sur le terrain|11', 'Hauteur du mont Blanc en mètres|4806', 'Nombre de pays membres de l’ONU|193', 'Nombre de dents d’un adulte, dents de sagesse comprises|32', 'Distance Terre-Lune en milliers de kilomètres|384', 'Année de la Révolution française|1789', 'Vitesse du son dans l’air en mètres par seconde|343', 'Nombre de lettres de l’alphabet français|26', 'Longueur de la Seine en kilomètres|777', 'Population de la France en millions d’habitants (environ)|68']);
more('emoji', 'Films', ['🧞‍♂️🪔|Aladdin|Shrek|Le Livre de la jungle', '🐻🍯|Winnie l’ourson|Le Livre de la jungle|Kung Fu Panda', '👽📞🏠|E.T.|Men in Black|Independence Day', '🤖🌱🚀|WALL-E|Terminator|Iron Man', '🐼🥋|Kung Fu Panda|Madagascar|Ratatouille', '🏴‍☠️🦜|Pirates des Caraïbes|Peter Pan|L’Île au trésor', '🧸🤠|Toy Story|Cars|Les Indestructibles', '🦇🃏|Batman|Superman|Spider-Man', '🐟💁‍♀️🌊|La Petite Sirène|Vaiana|Le Monde de Nemo', '👹💚🏰|Shrek|Aladdin|Raiponce']);
more('emoji', 'Chansons', ['🌈🎵|Somewhere Over the Rainbow|Rainbow in the Dark|Purple Rain', '🖤🎨|Paint It Black|Back in Black|Black or White', '👩🔴👗|Lady in Red|Red Red Wine|Roxanne', '🔥🏠|Burning Down the House|House of the Rising Sun|Set Fire to the Rain', '🚶‍♀️☀️|Walking on Sunshine|Here Comes the Sun|Sunshine of Your Love', '🧊🧊👶|Ice Ice Baby|Baby One More Time|Cold Cold Heart', '🕯️🌬️|Candle in the Wind|Let It Be|Wind of Change', '🛣️😈🔥|Highway to Hell|Hell’s Bells|Sympathy for the Devil', '⏰🎸🕺|Rock Around the Clock|Time After Time|Clocks']);
more('zoom', 'Objets en émoji', ['🍌|banane|croissant|lune', '🚀|fusée|stylo|crayon', '🦋|papillon|oiseau|feuille', '🎹|piano|clavier|accordéon', '🍄|champignon|parapluie|tabouret', '🌻|tournesol|soleil|marguerite', '🐢|tortue|casque|pierre', '🔑|clé|cuillère|épingle', '🥕|carotte|piment|radis', '🕯️|bougie|crayon|torche']);
more('impostor', 'Mots proches', ['Tigre|Lion', 'Football|Rugby', 'Train|Métro', 'Chocolat|Caramel', 'Orange|Citron', 'Piano|Orgue', 'Lac|Rivière', 'Stylo|Crayon', 'Neige|Pluie', 'Boulangerie|Pâtisserie']);
more('forbidden', 'Facile', ['pizza|italie|fromage|tomate', 'vélo|roue|pédale|guidon', 'neige|hiver|froid|ski', 'médecin|hôpital|soigner|docteur', 'piscine|nager|eau|maillot', 'pirate|bateau|trésor|mer', 'cinéma|film|écran|salle', 'café|tasse|noir|caféine', 'girafe|cou|long|afrique', 'vampire|sang|dent|nuit']);
more('before', 'Dates', ['Début de la Première Guerre mondiale : avant ou après 1900 ?|Après|Avant', 'Premier vol des frères Wright : avant ou après 1910 ?|Avant|Après', 'Mort de Napoléon : avant ou après 1800 ?|Après|Avant', 'Naissance de Facebook : avant ou après 2010 ?|Avant|Après', 'Première Coupe du monde de football : avant ou après 1920 ?|Après|Avant', 'Sortie du film Titanic : avant ou après 2000 ?|Avant|Après', 'Premiers euros en poche : avant ou après 2005 ?|Avant|Après', 'Fin de la Seconde Guerre mondiale : avant ou après 1950 ?|Avant|Après', 'Naissance de YouTube : avant ou après 2003 ?|Après|Avant', 'Invention du web grand public : avant ou après 1985 ?|Après|Avant']);
more('couple', 'Questions du couple', ['Qui pleure le plus devant un film ?', 'Qui s’endort le premier ?', 'Qui chante le plus faux ?', 'Qui est le plus bordélique ?', 'Qui met le plus de temps à se préparer ?', 'Qui est le plus gourmand ?', 'Qui a le plus peur des araignées ?', 'Qui fait le plus de câlins ?', 'Qui oublie le plus les anniversaires ?', 'Qui est le plus têtu ?']);
// Paquets importés depuis Excel, gardés dans ce navigateur
try { const mine = JSON.parse(localStorage.getItem('packsPerso') || '{}'); for (const k in mine) PACKS[k] = { ...(PACKS[k] || {}), ...mine[k] }; } catch {}

let babyImg = '', babyWho = '', taps = 0;
let pack = '', num = 0;
const SINGLE = ['who', 'majority', 'duel', 'rather', 'bluff', 'order', 'closest', 'emoji', 'zoom', 'before', 'couple', 'intruder', 'pairs', 'whois'];
const COLORS = ['#e53935', '#1e88e5', '#43a047', '#fdd835'];
let zoomImg = '', mem = {}, startAt = 0; // une question à la fois
const packSize = () => (((PACKS[kind] || {})[pack] || '').split('\n')).length;
function loadPack() {
  const rows = ((PACKS[kind] || {})[pack] || '').split('\n');
  if (!pack) return;
  zoomImg = '';
  if (!SINGLE.includes(kind)) form = { title: '', lines: rows.join('\n') };
  else if (kind === 'intruder') form = { title: '', lines: rows[num].split('|').join('\n') };
  else if (kind === 'whois') form = { title: '', lines: rows[num] };
  else { const [title, ...choices] = rows[num].split('|'); form = { title, lines: choices.join('\n') }; }
  lastHtml = '';
}
function packPicker() {
  if (!PACKS[kind]) return '';
  const single = SINGLE.includes(kind);
  return `<p>📦 Paquet prêt à jouer : <select id="pack"><option value="">Mes propres textes</option>${Object.keys(PACKS[kind]).map(k => `<option ${k === pack ? 'selected' : ''}>${k}</option>`).join('')}</select></p>`
    + (pack && single ? `<p><button data-num="-1">◀</button> Question ${num + 1} / ${packSize()} <button data-num="1">▶</button></p>` : '');
}
// Bibliothèque musicale : les fichiers restent sur l'appareil de l'animateur
let editStep = null, openCard = '';
// Déroulé de la soirée, en tête de l'onglet Accueil
const head = document.createElement('div'); head.id = 'deroule'; head.hidden = true; app.before(head);
head.onclick = e => {
  if (e.target.closest('[data-prepare]')) { openCard = 'Programme'; showTab('soiree'); return extraRender(); }
  return box.onclick(e);
};
let headHtml = '';
function drawHead() {
  const h = '<div class="xcard"><h3>🗓️ ' + (s.title ? esc(s.title) : 'Déroulé de la soirée') + '</h3>' + (program.length
    ? program.map((p, i) => `<div class="ligne ${i === step ? 'suivante' : ''}"><span>${i === step ? '👉 ' : ''}${i + 1}. ${esc(p.label)}</span><button data-play="${i}">▶</button></div>`).join('')
    : '<p>Rien au programme pour l’instant</p>') + '<button data-prepare>✏️ Préparer le programme</button>' + (program.length ? `<button data-autoparty class="${autoOn ? 'sel' : ''}">${autoOn ? '⏸ Arrêter la soirée automatique' : '🤖 Soirée automatique'}</button><p><small>${autoOn ? 'Les étapes s’enchaînent seules, avec 20 s de pause et un décompte.' : 'Lance les étapes seul, avec 20 s de pause entre chacune. Les jeux trop longs sont terminés après 90 s. Les quiz restent à lancer à la main.'}</small></p>` : '') + '</div>';
  if (h !== headHtml) head.innerHTML = headHtml = h;
}
// Ajoute une étape, ou remplace celle qu'on est en train de modifier
function addStep(entry) {
  if (editStep !== null && program[editStep]) { program[editStep] = entry; editStep = null; showTab('soiree'); }
  else { program.push(entry); const d = document.createElement('div'); d.className = 'toast'; d.textContent = '✔ Ajouté au programme'; document.body.append(d); setTimeout(() => d.remove(), 2000); }
}
let showGames = false, lib = [], heard = [], duo = ['', ''], stopAt = 0;
const dj = new Audio();
function playTitle(title) {
  const track = lib.find(t => t.title === title); if (!track) return;
  clearTimeout(stopAt); if (dj.src) URL.revokeObjectURL(dj.src);
  dj.src = URL.createObjectURL(track.file);
  dj.onloadedmetadata = () => { dj.currentTime = Math.min(30, Math.max(0, dj.duration - 35)) || 0; };
  dj.play().catch(() => {}); stopAt = setTimeout(() => dj.pause(), 30000);
}
const mix = a => [...a].sort(() => Math.random() - 0.5);
async function blindRound() {
  if (lib.length < 4) return alert('Choisis au moins 4 morceaux');
  let rest = lib.filter(t => !heard.includes(t.title));
  if (!rest.length) { heard = []; rest = lib; }
  const good = rest[Math.floor(Math.random() * rest.length)].title; heard.push(good); playTitle(good);
  return post({ type: 'x:start', kind: 'blind', lines: [good, ...mix(lib.map(t => t.title).filter(t => t !== good)).slice(0, 3)] });
}
// Compteurs rafraîchis sans redessiner la page
const ends = {}; let rang = 0;
const clockText = ms => { const t = Math.ceil(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
setInterval(() => {
  document.querySelectorAll('[data-clock]').forEach(e => {
    const left = Math.max(0, (ends[e.dataset.clock] || 0) - Date.now());
    if (!left && e.dataset.clock === 'bac') document.querySelector('[data-bac]')?.click();
    e.textContent = left ? clockText(left) : e.dataset.clock === 'bac' ? 'Temps écoulé !' : e.dataset.clock === 'turn' ? 'Temps écoulé !' : e.dataset.clock === 'tf' || e.dataset.clock === 'chain' ? '⏰' : '🎉 C’est l’heure ! 🎉';
  });
  const c = s && s.x && s.x.count;
  if (c && ends.count && Date.now() >= ends.count && rang !== c.id) { rang = c.id; if (c.left) { confetti(150); if (!s.me) sound('tada'); } }
}, 250);
let lastKind = null, kind = 'who', form = { title: '', lines: '' }, picked = [], lastHtml = '', lastAct = 0, seen = {}, showFun = false, program = [], step = 0;
try { program = JSON.parse(localStorage.getItem('program')) || []; } catch {}
const keepProgram = () => { try { localStorage.setItem('program', JSON.stringify(program)); } catch {} };
const xb = (label, body, cls = '') => `<button class="${cls}" data-x="${esc(JSON.stringify(body))}">${label}</button>`;

function sound(name) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const noise = (at, len, vol) => {
      const buf = audio.createBuffer(1, audio.sampleRate * len, audio.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = audio.createBufferSource(), g = audio.createGain(); src.buffer = buf; g.gain.value = vol; src.connect(g).connect(audio.destination); src.start(audio.currentTime + at);
    };
    if (name === 'claps') for (let i = 0; i < 160; i++) noise(Math.random() * 2.5, 0.04, 0.25);
    if (name === 'drum') for (let i = 0; i < 50; i++) noise(i * 0.045, 0.06, 0.1 + i / 150);
    if (name === 'horn') [0, 0.25, 0.5].forEach(at => { const o = audio.createOscillator(), g = audio.createGain(); o.type = 'sawtooth'; o.frequency.value = 440; g.gain.value = 0.15; o.connect(g).connect(audio.destination); o.start(audio.currentTime + at); o.stop(audio.currentTime + at + 0.18); });
    if (name === 'tada') beep([523, 659, 784, 1047]);
    if (name === 'fail') beep([300, 250, 180]);
  } catch {}
}
function diploma(name, score) {
  const c = document.createElement('canvas'); c.width = 1000; c.height = 700; const g = c.getContext('2d');
  g.fillStyle = '#fff8e1'; g.fillRect(0, 0, 1000, 700); g.strokeStyle = '#c79100'; g.lineWidth = 18; g.strokeRect(30, 30, 940, 640);
  g.fillStyle = '#4a148c'; g.textAlign = 'center';
  [['🏆 DIPLÔME 🏆', 70, 170], ['décerné à', 36, 270], [name, 80, 380], [`${score} points`, 44, 470], [new Date().toLocaleDateString('fr-FR'), 30, 590]]
    .forEach(([t, size, y]) => { g.font = `bold ${size}px sans-serif`; g.fillText(t, 500, y); });
  c.toBlob(async blob => {
    const file = new File([blob], 'diplome.png', { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file] }); } catch {}
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'diplome.png'; a.click();
  });
}

const nextLabel = a => ({ tf: '⏹ Terminer maintenant', chain: '⏭ Passer le tour (éliminer)', top5: '📊 Révéler le top 5', photodef: a.phase === 'send' ? '🗳️ Passer au vote' : '', quote: a.phase === 'write' ? '▶ Montrer les phrases' : a.phase === 'play' ? '👤 Révéler l’auteur' : '⏭ Phrase suivante', finale: '⏭ Terminer le diaporama', lyrics: '⏭ Ligne suivante', teamrace: '⏹ Terminer la course', taboo: '🏁 Terminer le jeu', liar: a.phase === 'choose' ? '🎲 Choisir au hasard' : '' }[a.kind] || '');
function teamBoard() {
  const sum = {};
  s.players.forEach(p => { if (p.team) { const t = sum[p.team] = sum[p.team] || { pts: 0, n: 0 }; t.pts += p.score; t.n++; } });
  const list = Object.entries(sum).sort((a, b) => b[1].pts - a[1].pts);
  return list.length ? '<div class="xcard"><h3>🏆 Équipes (points additionnés)</h3>' + list.map(([t, v], i) => `<p>${['🥇', '🥈', '🥉'][i] || i + 1 + '.'} ${esc(tname(t))} : <b>${v.pts}</b> pts <small>(${v.n} joueur${v.n > 1 ? 's' : ''})</small></p>`).join('') + '</div>' : '';
}
const activity = (a, role) => activity0(a, role) + (a.kind !== 'awards' && a.phase === 'done' ? teamBoard() : '');
let finIdx = 0, kioskIdx = 0, coInit = false; const flashAt = {};
const podiumHtml = () => '<h2>🏆 Le podium</h2>' + [...s.players].sort((x, y) => y.score - x.score).slice(0, 3).map((p, i) => `<h1>${['🥇', '🥈', '🥉'][i]} ${p.avatar || ''} ${esc(p.name)}</h1><h3>${p.score} points</h3>`).join('');
function finaleHtml() {
  const pics = s.x.photos.filter(f => f.ok), last = pics.length, i = Math.min(finIdx, last);
  return `<div class="xcard"><h2>🎬 Fin de soirée</h2>` + (i < last ? `<img src="${pics[i].url}" style="max-width:100%;max-height:60vh;border-radius:14px"><p>📸 ${esc(pics[i].by)} · ${i + 1} / ${last}</p>` : podiumHtml() + '<p>Merci à tous, à la prochaine ! 🎉</p>') + '</div>';
}
document.head.append(Object.assign(document.createElement('style'), { textContent: '.co [data-tab=accueil],.co [data-tab=bonus],.co [data-tab=joueurs],.co [data-tab=reglages],.co [data-tab=aide],.co #deroule{display:none!important}' }));
setInterval(() => { if (s && s.x && s.x.act && s.x.act.kind === 'finale') { const n = s.x.photos.filter(f => f.ok).length; if (finIdx < n) { finIdx++; extraRender(); if (finIdx === n && !s.me) confetti(150); } } }, 4500);
window.kioskHtml = () => {
  const ok = s.x.photos.filter(f => f.ok), words = s.x.book.filter(m => m.ok !== false).slice(-4);
  const panels = [
    () => `<h2>📱 Rejoins la partie !</h2><img class="qr big" src="/quiz/qr?code=${s.code}" alt="QR code"><h2>Scanne, ou va sur ${esc(s.address || location.host)} · salle ${s.code}</h2><h3>${s.players.length} joueur(s)</h3>`,
    () => '<h2>🏆 Le classement</h2>' + ([...s.players].sort((x, y) => y.score - x.score).slice(0, 8).map((p, i) => `<h2>${['🥇', '🥈', '🥉'][i] || i + 1 + '.'} ${p.avatar || ''} ${esc(p.name)} : <b>${p.score}</b></h2>`).join('') || '<p>Personne pour l’instant</p>'),
  ];
  if (s.x.pred) panels.push(() => { const pr = s.x.pred; return `<h2>🔮 ${esc(pr.title)}</h2><h3>${pr.n} pari(s) · ${pr.answer ? 'Résultat : ' + esc(pr.answer) : pr.open ? 'paris ouverts' : 'paris fermés'}</h3>` + (pr.counts ? pr.options.map((o, i) => `<h3>${esc(o)} : ${pr.counts[i]}</h3>`).join('') : ''); });
  if (ok.length) panels.push(() => '<h2>📸 Les photos de la soirée</h2><div class="grid">' + ok.slice(-6).map(f => `<img src="${f.url}">`).join('') + '</div>');
  if (words.length) panels.push(() => '<h2>📖 Livre d’or</h2>' + words.map(m => `<h3>« ${esc(m.text)} » — ${esc(m.by)}</h3>`).join(''));
  return panels[kioskIdx % panels.length]();
};
setInterval(() => { if (s && s.x && s.x.kiosk && !s.x.act && session && session.screen) { kioskIdx++; render(); } }, 8000);
function activity0(a, role) {
  const player = role === 'player';
  if (a.kind === 'finale') return finaleHtml();
  let h = `<div class="xcard"><h2>${a.kind === 'awards' ? '🏅 Remise des prix' : KINDS[a.kind]}</h2>` + (a.title ? `<h3>${esc(a.title)}</h3>` : '');
  if (a.kind === 'awards') return h + a.awards.map(([l, n]) => `<h2>${l} : ${esc(n)}</h2>`).join('') + '</div>';
  const choices = list => list.map(v => xb(esc(v), { type: 'x:play', value: v }, 'wide')).join('');
  const typing = label => `<input type="text" id="xval" maxlength="40" placeholder="${label}"><button data-xsend="${a.kind}">Envoyer</button>`;
  if (a.kind === 'karaoke') {
    h += `<h2>🎤 ${a.duo.map(n => esc(n || '?')).join(' contre ')}</h2>`;
    if (a.phase === 'talk') h += '<p>Place aux chanteurs !</p>';
    else if (a.phase === 'play') h += player && !a.isDuo && !a.played ? '<p>Qui a gagné ?</p>' + choices(a.items) : `<p>${a.count} vote(s)</p>`;
    else if (a.votes) h += a.duo.map((n, i) => `<h3>${esc(n)} : ${a.votes[i]} voix</h3>`).join('');
  } else if (a.kind === 'highlow') {
    h += `<div class="carte">${{ 1: 'As', 11: 'V', 12: 'D', 13: 'R' }[a.card] || a.card}</div><p>Carte ${Math.min(a.round + 1, 8)} / 8</p>`;
    if (a.winners) h += `<p>✅ ${a.winners.map(esc).join(', ') || 'personne'}</p>`;
    if (a.phase !== 'done') h += player && !a.played ? choices(['Plus', 'Moins']) : `<p>${a.count} réponse(s)</p>`;
  } else if (a.kind === 'whois') {
    h += a.clues.map((c, i) => `<h3>🔎 Indice ${i + 1} : ${esc(c)}</h3>`).join('');
    if (player && a.phase !== 'done') h += a.found.includes(s.me.name) ? '<p>✅ Trouvé !</p>' : typing('Qui est-ce ?');
    if (a.found.length) h += `<p>✅ ${a.found.map(esc).join(', ')}</p>`;
    if (a.word && (role === 'host' || a.phase === 'done')) h += `<h2>Réponse : ${esc(a.word)}</h2>`;
  } else if (a.kind === 'anagram') {
    h += `<h1>${esc(a.mixed)}</h1>`;
    if (player && !a.played && !a.found?.includes(s.me.name) && a.phase !== 'done') h += typing('Quel est ce mot ?');
    if (a.found?.length) h += `<p>✅ ${a.found.map(esc).join(', ')}</p>`;
    if (a.word && (role === 'host' || a.phase === 'done')) h += `<h3>Réponse : ${esc(a.word)}</h3>`;
  } else if (a.kind === 'hangman') {
    h += `<h1 class="pendu">${esc(a.masked)}</h1><p>${'❤️'.repeat(Math.max(0, a.lives))} · Lettres : ${a.letters.join(' ').toUpperCase() || '—'}</p>`;
    if (player && a.phase !== 'done') h += typing('Une lettre ou le mot');
    if (a.phase === 'done') h += `<h2>${a.won ? '🎉 Trouvé !' : '💀 Perdu'} : ${esc(a.word)}</h2>`;
  } else if (a.kind === 'pairs') {
    if (a.phase !== 'done') h += player ? `<p>Ton binôme : <b>${a.partners.map(esc).join(' et ') || '—'}</b> (sans parler !)</p>` + (a.played ? '<p>✔ Envoyé</p>' : typing('Ta réponse')) : `<p>${a.count} réponse(s)</p>`;
    else h += (a.results || []).map(([names, answers, same]) => `<p>${same ? '💚' : '💔'} ${names.map((n, i) => `${esc(n)} : ${esc(answers[i] || '—')}`).join(' | ')}</p>`).join('');
  } else if (a.kind === 'double') {
    if (player && a.run) {
      h += `<h2>Cagnotte : ${a.run.pot}</h2>`;
      if (a.run.end) h += `<h3>${a.run.end === 'perdu' ? '💥 Perdu !' : '💰 Gardé !'}</h3>`;
      else if (a.question && a.phase !== 'done') h += `<h3>${esc(a.question.q)}</h3>` + a.question.choices.map(v => xb(esc(v), { type: 'x:play', value: v, n: a.run.i }, 'wide')).join('') + (a.run.pot ? xb(`💰 Je garde ${a.run.pot}`, { type: 'x:keep' }, 'wide') : '');
    } else h += a.table.map(([n, r]) => `<p>${esc(n)} : ${r.pot} ${r.end || ''}</p>`).join('');
  } else if (a.kind === 'wolf') {
    const night = a.phase === 'night';
    if (a.phase !== 'done') h += `<h2>${night ? '🌙 La nuit tombe' : '☀️ Le jour se lève'}</h2>`;
    if (a.last) h += `<p>${esc(a.last)}</p>`;
    if (player && a.role) {
      h += `<h3>Ton rôle : ${a.role}</h3>` + (a.pack && a.pack.length ? `<p>Autres loups : ${a.pack.map(esc).join(', ')}</p>` : '') + (a.seen ? `<p>🔮 ${esc(a.seen)}</p>` : '');
      const others = a.alive.filter(n => n !== s.me.name);
      if (a.isDead) h += '<p>💀 Tu es éliminé(e). Chut !</p>';
      else if (a.phase === 'day' || (night && a.role === 'Loup')) h += `<p>${night ? 'Choisis ta victime' : 'Qui éliminer ?'}${a.myVote ? ' (voté : ' + esc(a.myVote) + ')' : ''}</p>` + choices(others);
      else if (night && a.role === 'Voyante' && !a.seen) h += '<p>🔮 Qui veux-tu observer ?</p>' + others.map(v => xb(esc(v), { type: 'x:peek', value: v }, 'wide')).join('');
      else if (night) h += '<p>😴 Tu dors…</p>';
    } else h += `<p>En vie : ${a.alive.map(esc).join(', ')}</p>`;
    if (a.phase === 'done') h += `<h2>🏆 ${a.winners} gagne${a.winners === 'Les loups' ? 'nt' : ''} !</h2>` + a.reveal.map(([n, r]) => `<p>${esc(n)} : ${r}</p>`).join('');
  } else if (a.kind === 'emoji' || a.kind === 'before' || a.kind === 'zoom' || a.kind === 'intruder') {
    if (a.kind === 'emoji') h += `<h1>${esc(a.title)}</h1>`;
    if (a.kind === 'zoom') h += `<div class="zoom">${a.url ? `<img class="dezoom" src="${a.url}">` : `<span class="dezoom">${esc(a.emoji)}</span>`}</div>`;
    if (a.phase !== 'done') h += player && !a.played ? a.items.map(v => xb(esc(v), { type: 'x:play', value: v }, 'wide')).join('') : (player ? '<p>✔ Réponse envoyée</p>' : a.items.map(v => `<p>• ${esc(v)}</p>`).join('') + `<p>${a.count} réponse(s)</p>`);
    else h += `<h2>Réponse : ${esc(a.truth)}</h2>`;
  } else if (a.kind === 'memory') {
    if (player && !a.lost && a.phase !== 'done') h += `<p>Retiens ${a.level} couleurs puis refais la suite</p><button data-show>👀 Montrer la suite</button><div class="memo">${COLORS.map((c, i) => `<button data-memo="${i}" style="background:${c}"></button>`).join('')}</div>`;
    else { if (player && a.lost) h += '<h3>Perdu ! Regarde les autres</h3>'; h += a.levels.map(([n, v, out]) => `<p>${out ? '❌' : '🧠'} ${esc(n)} : ${v < 3 ? 0 : v} couleurs</p>`).join(''); }
  } else if (a.kind === 'reflex') {
    if (a.phase !== 'done') h += player && !a.played ? '<button class="tap" id="reflex" data-reflex>⏳ Attends le vert…</button>' : `<p>${a.count} joueur(s) ont touché</p>`;
    else h += (a.rank || []).map(([n, v], i) => `<p>${i + 1}. ${esc(n)} : ${v < 0 ? 'faux départ' : v + ' ms'}</p>`).join('');
  } else if (a.kind === 'chrono') {
    h += '<p>Objectif : 10 secondes pile</p>';
    if (a.phase !== 'done') h += player && !a.played ? `<button class="tap" data-chrono>${startAt ? '⏹ STOP' : '▶ Démarrer'}</button>` : `<p>${a.count} joueur(s) ont arrêté</p>`;
    else h += (a.rank || []).map(([n, v], i) => `<p>${i + 1}. ${esc(n)} : ${(v / 1000).toFixed(2)} s</p>`).join('');
  } else if (a.kind === 'impostor') {
    if (player && a.phase !== 'done') h += `<h2>Ton mot : ${esc(a.myWord)}</h2>`;
    if (a.phase === 'talk') h += '<p>Chacun dit un indice à voix haute, sans dire son mot.</p>';
    else if (a.phase === 'play') h += player && !a.played ? a.items.map(v => xb(esc(v), { type: 'x:play', value: v }, 'wide')).join('') : `<p>${a.count} vote(s)</p>`;
    else h += `<h2>L’imposteur était ${esc(a.imposterName)} : ${a.caught ? 'démasqué !' : 'il s’en sort !'}</h2><p>Mots : ${a.words.map(esc).join(' / ')}</p>`;
  } else if (a.kind === 'forbidden') {
    h += `<h3>${esc(a.actor || '?')} fait deviner à voix haute</h3>`;
    if (a.banned && role !== 'screen') h += `<h2>Mot : ${esc(a.word)}</h2><p>🚫 ${a.banned.map(esc).join(', ')}</p>`;
    if (player && !a.isActor && a.phase !== 'done') h += '<input type="text" id="xval" placeholder="Ton idée" maxlength="40"><button data-xsend="forbidden">Proposer</button>';
    if (a.phase === 'done') h += `<h2>${a.found && a.found.length ? '✅ Trouvé par ' + a.found.map(esc).join(', ') : 'Raté'} : ${esc(a.word)}</h2>`;
  } else if (a.kind === 'couple') {
    h += `<h2>💞 ${a.duo.map(n => esc(n || '?')).join(' & ')}</h2>`;
    if (a.phase !== 'done') {
      if (player && !a.played) h += (a.isDuo ? '<p>Réponds sans regarder ton/ta partenaire</p>' : '<p>Vont-ils répondre pareil ?</p>') + (a.isDuo ? a.items : ['D’accord', 'Pas d’accord']).map(v => xb(esc(v), { type: 'x:play', value: v }, 'wide')).join('');
      else h += `<p>${a.count} réponse(s)</p>`;
    } else h += `<h2>${a.agree ? '💚 D’accord !' : '💔 Pas d’accord !'}</h2>` + a.duo.map((n, i) => `<p>${esc(n)} : ${esc(a.answers[i] || '—')}</p>`).join('');
  } else if (a.kind === 'dare') {
    h += `<h2>🎯 ${esc(a.actor || '?')}</h2>`;
    if (a.choice) h += `<h3>${a.choice}</h3><h2>${esc(a.prompt)}</h2>`;
    else h += player && a.isActor ? xb('Action', { type: 'x:choose', value: 'Action' }, 'wide') + xb('Vérité', { type: 'x:choose', value: 'Vérité' }, 'wide') : '<p>Action ou vérité ?</p>';
    if (a.phase === 'done') h += '<h3>✅ Défi réussi : +300</h3>';
  } else if (a.kind === 'tf') {
    if (a.phase === 'done') {
      h += '<h2>🏁 Résultats</h2>' + (a.table || []).map(([n, v], i) => `<p>${['🥇', '🥈', '🥉'][i] || ''} ${esc(n)} : <b>${v}</b> / ${a.n}</p>`).join('');
      if (player && a.rows) h += a.rows.map(([q, v, m]) => `<p>${m === v ? '✅' : '❌'} ${esc(q)} → <b>${v ? 'Vrai' : 'Faux'}</b></p>`).join('');
    } else if (a.tfWait > 0 || !a.q) h += '<h1>⚡ Prêts ?</h1><p>Les affirmations arrivent, réponds vite !</p>';
    else {
      h += `<p>${a.i + 1} / ${a.n} · <b data-clock="tf"></b></p><h2>${esc(a.q)}</h2>`;
      if (player) h += a.answered ? '<p>✔ Réponse enregistrée</p>' : xb('✅ VRAI', { type: 'x:play', n: a.i, value: true }, 'wide') + xb('❌ FAUX', { type: 'x:play', n: a.i, value: false }, 'wide');
      else h += `<p>${a.mineCount || 0} réponse(s) de toi</p>`;
    }
  } else if (a.kind === 'liar') {
    h += `<h2>🎭 ${esc(a.actor || '?')} raconte une histoire sur lui ou elle</h2>`;
    if (a.phase === 'choose') h += player && a.isActor ? '<p>Choisis en secret : ton histoire est…</p>' + xb('✅ Vraie', { type: 'x:play', value: 'Vérité' }, 'wide') + xb('🤥 Inventée', { type: 'x:play', value: 'Mensonge' }, 'wide') : '<p>Il ou elle prépare son histoire…</p>';
    else if (a.phase === 'play') h += player && !a.isActor && !a.played ? '<p>Alors, vérité ou mensonge ?</p>' + choices(a.items) : `<p>${a.isActor ? 'Garde ton sérieux 😏 ' : ''}${a.count} vote(s)</p>`;
    else h += `<h2>C’était ${a.truth === 'Vérité' ? 'VRAI ✅' : 'un MENSONGE 🤥'}</h2><p>${a.fooled || 0} personne(s) trompée(s)</p>`;
  } else if (a.kind === 'chain') {
    h += `<h3>${a.words.map(esc).join(' → ')}</h3><p>${a.total} mot(s) enchaîné(s)</p>`;
    if (a.phase === 'done') h += `<h2>🏆 ${esc(a.winnerName || '?')}</h2>`;
    else {
      h += `<h1>${esc(a.need)}</h1><h2>Au tour de ${esc(a.turnName || '?')} <span data-clock="chain"></span></h2>`;
      if (player && a.isTurn) h += typing('Un mot en ' + a.need) + '<p><small>2 lettres minimum, pas déjà dit</small></p>';
    }
    if (a.dead && a.dead.length) h += `<p>💀 ${a.dead.map(esc).join(', ')}</p>`;
  } else if (a.kind === 'top5') {
    if (a.phase === 'write') h += player && !a.played ? '<p>Écris la réponse que les autres donneront aussi !</p>' + typing('Ta réponse') : `<p>${a.count} réponse(s) reçue(s)</p>`;
    else h += '<h2>📊 Le top 5 de la salle</h2>' + (a.result || []).map(([v, n], i) => `<p>${i + 1}. ${esc(v)} <b>×${n}</b></p>`).join('') + '<p>200 points par personne qui a donné la même réponse que toi</p>';
  } else if (a.kind === 'quote') {
    if (a.phase === 'write') h += player && !a.played ? '<p>Écris une phrase (elle restera anonyme)</p><input type="text" id="xval" maxlength="120" placeholder="Ta phrase"><button data-xsend="quote">Envoyer</button>' : `<p>${a.count} phrase(s) reçue(s)</p>`;
    else if (a.phase === 'done') h += '<h2>🏁 Terminé !</h2>';
    else {
      h += `<p>Phrase ${a.n} / ${a.total}</p><h2>« ${esc(a.quote)} »</h2>`;
      if (a.phase === 'play') h += player && !a.isAuthor && !a.played ? '<p>Qui a dit ça ?</p>' + choices(a.items.filter(n => n !== s.me.name)) : `<p>${a.isAuthor ? 'C’est toi… ne dis rien 🤐 ' : ''}${a.count} vote(s)</p>`;
      else h += `<h2>👤 ${esc(a.author || '?')}</h2><p>${a.finders && a.finders.length ? '✅ Trouvé par ' + a.finders.map(esc).join(', ') : 'Personne n’a trouvé !'}</p>`;
    }
  } else if (a.kind === 'photodef') {
    if (a.phase === 'send') h += (player ? (a.sent ? '<p>✔ Photo envoyée</p>' : '<p>Prends ta photo !</p><label class="bouton">📸 Envoyer ma photo<input type="file" accept="image/*" id="defphoto" hidden></label>') : '') + `<p>${a.nsent} photo(s) reçue(s)</p>`;
    else h += (a.pics || []).map((u, i) => `<div><img src="${u}" style="max-width:100%;max-height:50vh;border-radius:12px"><p><b>Photo ${i + 1}</b>${a.phase === 'done' && a.tally ? ' — ' + esc(a.tally[i][0]) + ' : ' + a.tally[i][1] + ' voix' : ''}</p>${a.phase === 'play' && player && !a.played && i !== a.mineIdx ? xb('Voter pour la photo ' + (i + 1), { type: 'x:play', value: 'Photo ' + (i + 1) }, 'wide') : ''}</div>`).join('') + (a.phase === 'play' && a.played ? '<p>✔ Vote envoyé</p>' : '');
  } else if (a.kind === 'flash') {
    flashAt[a.id] = flashAt[a.id] || Date.now();
    const left = a.flash - (Date.now() - flashAt[a.id]), show = a.phase === 'done' || left > 0;
    if (left > 0 && a.phase !== 'done') setTimeout(() => extraRender(), left + 60);
    h += `<div class="zoom">${show ? (a.url ? `<img src="${a.url}">` : `<span>${esc(a.emoji)}</span>`) : '<span>❓</span>'}</div>`;
    if (a.phase === 'done') h += `<h2>${esc(a.truth)}</h2>`;
    else h += player && !a.played ? choices(a.items) : `<p>${a.count} réponse(s)</p>`;
  } else if (a.kind === 'taboo') {
    h += `<p>Tour ${Math.max(0, a.turn + 1)} / ${a.of}</p><p>` + Object.entries(a.points).map(([t, v]) => `${esc(tname(t))} : <b>${v}</b>`).join(' | ') + '</p>';
    if (a.phase === 'done') h += `<h2>🏁 ${a.winTeams && a.winTeams.length ? 'Victoire : ' + a.winTeams.map(t => esc(tname(t))).join(' et ') : 'Égalité'}</h2>`;
    else if (a.turn >= 0) {
      h += `<h3>${esc(tname(a.team))} : ${esc(a.actor || '?')}</h3><h2 data-clock="turn"></h2>`;
      if (a.card) {
        h += `<h1>${esc(a.card.word)}</h1><p>🚫 ${a.card.banned.map(esc).join(' · ')}</p>`;
        if (player && a.isActor) h += xb('✔ Trouvé', { type: 'x:found' }, 'wide') + xb('⏭ Passer', { type: 'x:pass' }, 'wide');
        else if (player && s.me.team && s.me.team !== a.team) h += '<p>👀 Tu surveilles : si un mot interdit est dit…</p>' + xb('🚫 BUZZ ! Mot interdit', { type: 'x:ban' }, 'wide');
      } else if (player && !a.isActor) h += '<p>Écoute ton coéquipier et devine !</p>';
    } else h += '<p>Le premier tour va commencer…</p>';
    if (role === 'host' && a.phase !== 'done') h += xb(a.turn + 1 >= a.of ? '🏁 Terminer le jeu' : '▶ Tour suivant (45 s)', { type: 'x:turn' }, 'wide');
  } else if (a.kind === 'teamrace') {
    if (player && a.phase !== 'done') h += s.me.team ? `<p>${esc(tname(s.me.team))}</p><button class="tap" data-tap>👆 TAPE !</button>` : '<p>Tu n’as pas d’équipe : tu regardes</p>';
    h += a.bars.map(([t, v]) => `<p>${esc(tname(t))} : <b>${v} %</b></p><div class="jauge"><div style="width:${v}%"></div></div>`).join('');
    if (a.phase === 'done') h += `<h2>🏆 ${esc(tname(a.winnerTeam))} !</h2>`;
  } else if (a.kind === 'lyrics') {
    const l = a.lyr;
    h += `<p style="opacity:.5">${esc(l.prev)}</p><h1 style="font-size:2.1rem">${esc(l.cur || '🎉')}</h1>` + l.next.map(v => `<p>${esc(v)}</p>`).join('') + `<p><small>${Math.min(l.i + 1, l.total)} / ${l.total}</small></p>`;
    if (role === 'host' && a.phase !== 'done') h += xb(l.auto ? '⏸ Arrêter le défilement' : `▶ Défilement automatique (${l.every / 1000} s par ligne)`, { type: 'x:auto' }, 'wide') + xb('⏩ Plus vite', { type: 'x:speed', dir: -1 }) + xb('⏪ Plus lent', { type: 'x:speed', dir: 1 });
  } else if (a.kind === 'closest' || a.kind === 'justprice') {
    if (a.phase !== 'done') h += (a.kind === 'justprice' ? '<p>Le plus proche… sans dépasser !</p>' : '') + (player && !a.played ? '<input type="number" id="xval" step="any" placeholder="Ton nombre"><button data-xsend="closest">Valider</button>' : `<p>${a.count} réponse(s)</p>`);
    else h += `<h2>Réponse : ${a.truth}</h2><h3>🏆 ${(a.winners || []).map(esc).join(', ') || (a.kind === 'justprice' ? 'tout le monde a dépassé !' : 'personne')}</h3>`;
  } else if (a.kind === 'baby') {
    h += `<img class="baby" src="${a.url}">`;
    if (a.phase === 'done') h += `<h2>C’était ${esc(a.truth)} !</h2>` + a.result?.map(([v, n]) => `<p>${esc(v)} : ${n}</p>`).join('') ;
    else h += player && !a.played ? a.items.map(v => xb(esc(v), { type: 'x:play', value: v }, 'wide')).join('') : `<p>${a.count} réponse(s)</p>`;
  } else if (a.kind === 'rather') {
    const total = a.live[0] + a.live[1];
    if (player && !a.played && a.phase !== 'done') h += a.items.map(v => xb(esc(v), { type: 'x:play', value: v }, 'wide')).join('');
    else h += a.items.map((v, i) => { const pc = total ? Math.round(a.live[i] * 100 / total) : 0; return `<p>${esc(v)} : <b>${pc} %</b></p><div class="jauge"><div style="width:${pc}%"></div></div>`; }).join('');
  } else if (a.kind === 'bac') {
    h += `<h1>Lettre ${a.letter}</h1>`;
    if (a.phase !== 'done') {
      h += '<h2 data-clock="bac"></h2>';
      h += player && !a.played ? a.cats.map((c, i) => `<input type="text" id="bac${i}" maxlength="30" placeholder="${esc(c)}">`).join('') + '<button data-bac>Envoyer</button>' : `<p>${a.cats.map(esc).join(' • ')}</p><p>${a.count} grille(s) reçue(s)</p>`;
    } else h += (a.sheet || []).map(([n, words, pts]) => `<p><b>${esc(n)}</b> +${pts} : ${words.map(w => esc(w || '—')).join(', ')}</p>`).join('');
  } else if (a.kind === 'bomb') {
    if (a.phase === 'done') h += `<h1>💥</h1><h2>Boum ! ${esc(a.loser || '?')} perd 500 points</h2>`;
    else {
      h += `<h1 class="bombe">💣</h1><h2>${esc(a.holder || '?')} a la bombe !</h2>`;
      if (player && a.question) h += `<h3>${esc(a.question.q)}</h3>` + a.question.choices.map(v => xb(esc(v), { type: 'x:play', value: v }, 'wide')).join('');
    }
  } else if (a.kind === 'race') {
    if (player && a.phase !== 'done') h += '<button class="tap" data-tap>👆 TAPE !</button>';
    else h += a.bars.map(([av, n, v]) => `<div class="piste"><span style="left:${v * 0.9}%">${av}</span><small>${esc(n)}</small></div>`).join('');
    if (a.podium.length) h += `<h2>🏆 ${a.podium.map((n, i) => `${i + 1}. ${esc(n)}`).join(' — ')}</h2>`;
  } else if (a.kind === 'bingo') {
    h += `<p>${a.calls} titre(s) joué(s)</p>`;
    if (role === 'host' && a.current && a.phase !== 'done') h += `<h2>🎵 ${esc(a.current)}</h2>`;
    if (player && a.card) h += '<p>Touche le titre quand tu l’entends</p><div class="bingo">' + a.card.map((t, i) => xb(esc(t), { type: 'x:mark', value: t }, a.marks.includes(i) ? 'sel' : '')).join('') + '</div>';
    if (a.lines.length) h += `<h3>📏 Ligne : ${a.lines.map(esc).join(', ')}</h3>`;
    if (a.full.length) h += `<h2>🏆 BINGO : ${a.full.map(esc).join(', ')}</h2>`;
    if (a.phase === 'done' && a.called) h += '<p>' + a.called.map(esc).join(' • ') + '</p>';
    if (role === 'host' && a.phase !== 'done') h += xb(a.left ? '🎲 Titre suivant' : 'Plus de titres', { type: 'x:call' }, 'wide');
  } else if (a.kind === 'duel') {
    h += `<h2>${esc(a.duo[0] || '?')} ⚔️ ${esc(a.duo[1] || '?')}</h2>`;
    if (player && a.isDuel && !a.played && a.phase !== 'done') h += a.items.map(v => xb(esc(v), { type: 'x:play', value: v }, 'wide')).join('');
    else h += a.items.map(v => `<p>• ${esc(v)}</p>`).join('');
    if (a.phase === 'done') h += (a.winner ? `<h2>🏆 ${esc(a.winner)} gagne le duel !</h2>` : '<h2>Personne ne gagne</h2>') + `<p>Réponse : ${esc(a.truth)}</p>`;
  } else if (a.kind === 'timesup') {
    h += `<p>Manche ${a.round}/3 : ${['décris librement', 'un seul mot', 'mime sans parler'][a.round - 1]} (${a.rest} mots restants)</p>`
      + '<p>' + Object.entries(a.points).map(([t, v]) => `${esc(t)} : <b>${v}</b>`).join(' | ') + '</p>';
    if (a.turn >= 0 && a.phase !== 'done') h += `<h3>Équipe ${esc(a.team)} : ${esc(a.actor || '?')}</h3><h2 data-clock="turn"></h2>`;
    if (player && a.word) h += `<h1>${esc(a.word)}</h1>` + xb('✔ Trouvé', { type: 'x:found' }, 'wide') + xb('⏭ Passer', { type: 'x:pass' }, 'wide');
    if (a.phase === 'done') h += '<h2>🏁 Terminé !</h2>';
    if (role === 'host' && a.phase !== 'done') h += xb('▶ Tour suivant (30 s)', { type: 'x:turn' }, 'wide');
  } else if (a.kind === 'draw' || a.kind === 'mime') {
    h += `<p>${a.teamName ? esc(tname(a.teamName)) + ' : ' : ''}${esc(a.actor || '?')} ${a.kind === 'draw' ? 'dessine' : 'mime'}</p>`;
    if (a.word && (role !== 'screen' || a.phase === 'done')) h += `<h2>Mot : ${esc(a.word)}</h2>`;
    if (a.kind === 'draw') h += '<canvas id="draw" width="300" height="300"></canvas>';
    if (a.found && a.found.length) h += `<p>✅ Trouvé par ${a.found.map(esc).join(', ')}</p>`;
    if (player && a.phase !== 'done') {
      if (a.isActor) h += a.kind === 'draw' ? '<br>' + xb('Effacer', { type: 'x:clear' }) : '<p>Mime sans parler !</p>';
      else if (a.kind === 'draw' && a.teamName && s.me.team !== a.teamName) h += `<p>👀 Tu regardes : c’est le tour de ${esc(tname(a.teamName))}</p>`;
      else if (a.kind === 'draw' && !a.played) h += '<input type="text" id="xval" placeholder="Ton idée" maxlength="40"><button data-xsend="draw">Proposer</button>';
      else if (a.kind === 'mime' && !a.played) h += '<p>Note la prestation</p>' + [1, 2, 3, 4, 5].map(v => xb('⭐'.repeat(v), { type: 'x:play', value: v }, 'wide')).join('');
    }
    if (a.kind === 'mime' && a.phase === 'done' && a.note) h += `<h2>Note : ${a.note.toFixed(1)} / 5</h2>`;
  } else if (a.phase === 'write') {
    if (player && !a.played) h += '<p>Invente une fausse réponse crédible</p><input type="text" id="xval" maxlength="60"><button data-xsend="fake">Envoyer</button>';
    else h += `<p>${a.count} fausse(s) réponse(s) reçue(s)</p>`;
  } else if (a.phase === 'play') {
    if (!player) h += (a.items || []).map(i => `<p>• ${esc(i)}</p>`).join('') + `<p>${a.count} réponse(s)</p>`;
    else if (a.played) h += '<p>✔ Réponse envoyée</p>';
    else if (a.kind === 'order') h += '<p>Touche dans le bon ordre</p>' + picked.map((v, i) => `<p>${i + 1}. ${esc(v)}</p>`).join('')
      + a.items.filter(i => !picked.includes(i)).map(i => `<button class="wide" data-pick="${esc(i)}">${esc(i)}</button>`).join('') + (picked.length ? '<button data-undo>↩ Annuler</button>' : '');
    else h += (a.kind === 'who' ? s.players.map(p => p.name) : a.items).map(v => xb(esc(v), { type: 'x:play', value: v }, 'wide')).join('');
  } else {
    if (a.good) h += '<h3>Le bon ordre</h3>' + a.good.map((v, i) => `<p>${i + 1}. ${esc(v)}</p>`).join('');
    if (a.truth) h += `<h2>La vraie réponse : ${esc(a.truth)}</h2>`;
    if (a.result) h += a.result.map(([v, n]) => `<p>${esc(v)} : <b>${n}</b> voix</p>`).join('') || '<p>Aucun vote</p>';
  }
  return h + '</div>';
}
function playerTools() {
  const x = s.x, me = x.me; let h = '';
  if (me.out) h += '<h2 class="off">💀 Éliminé (mort subite)</h2>';
  if (me.steal) h += '<div class="xcard"><h3>🦹 Vole 500 points à…</h3>' + s.players.filter(p => p.name !== s.me.name).map(p => xb(esc(p.name), { type: 'x:rob', name: p.name }, 'wide')).join('') + '</div>';
  if (s.q && s.open && s.me.answer === null && !s.paused) {
    if (x.bet) h += '<p>💰 Ta mise : ' + [0, 25, 50, 100].map(v => xb(v + ' %', { type: 'x:stake', stake: v }, me.stake === v ? 'sel' : '')).join('') + '</p>';
    h += '<div>' + (!me.half && s.q.a.length === 4 ? xb('✂️ 50/50', { type: 'x:joker', joker: 'half' }) : '') + (!me.double ? xb('✖️2 Points doublés', { type: 'x:joker', joker: 'double' }) : '') + '</div>';
  }
  if (me.doubled) h += '<p>✖️2 activé</p>';
  if (s.me.team) h += `<p><span class="chip ${s.me.team}">${esc(tname(s.me.team))}</span></p>`;
  if (x.pred) {
    const pr = x.pred;
    h += `<div class="xcard"><h3>🔮 ${esc(pr.title)}</h3>` + (pr.answer ? `<h2>Résultat : ${esc(pr.answer)}</h2><p>${pr.winners.includes(s.me.name) ? '🎉 Bravo, +1000 points !' : pr.mine ? 'Raté cette fois…' : 'Tu n’as pas parié'}</p>`
      : pr.open ? (pr.mine ? `<p>✔ Ton pari : <b>${esc(pr.mine)}</b> (tu peux changer)</p>` : '<p>Fais ton pronostic :</p>') + pr.options.map(o => xb(esc(o), { type: 'x:predvote', value: o }, pr.mine === o ? 'sel wide' : 'wide')).join('')
      : `<p>🔒 Paris fermés${pr.mine ? ' · ton pari : <b>' + esc(pr.mine) + '</b>' : ''}</p>` + (pr.counts ? pr.options.map((o, i) => `<p>${esc(o)} : ${pr.counts[i]}</p>`).join('') : '')) + '</div>';
  }
  if (x.cards) {
    const sorted = [...s.players].sort((p, q) => q.score - p.score), mine = sorted.findIndex(p => p.name === s.me.name), pts = (sorted[mine] || {}).score || 0;
    const text = `🎉 Ma soirée${s.title ? ' « ' + s.title + ' »' : ''}\n${['🥇', '🥈', '🥉'][mine] || '🎖️'} ${s.me.name} : ${pts} points, ${mine + 1}${mine ? 'e' : 'er'} sur ${sorted.length}\n🏆 Podium : ` + sorted.slice(0, 3).map((p, i) => `${i + 1}. ${p.name} (${p.score})`).join(', ') + (x.badges && x.badges.length ? '\n🏅 ' + x.badges.join(' · ') : '') + '\nMerci pour cette belle soirée !';
    h += `<div class="xcard"><h3>💌 Ma carte d’invité</h3><p>${text.split('\n').map(esc).join('<br>')}</p><button class="wide" data-mycard="mail">✉️ L’envoyer par e-mail</button>${navigator.share ? '<button class="wide" data-mycard="share">📤 Partager</button>' : ''}</div>`;
  }
  h += '<div class="xcard">' + ['👏', '😂', '🔥', '❤️', '😱'].map(e => `<button data-react="${e}">${e}</button>`).join('')
    + `<details ${showFun ? 'open' : ''}><summary data-fun>📸 Photo, 🎵 musique, 📖 livre d’or</summary>`
    + (me.photos < 3 ? '<p>Envoie un selfie <input type="file" accept="image/*" id="selfie"></p>' : '<p>3 photos envoyées</p>')
    + '<input type="text" id="song" maxlength="80" placeholder="Titre à demander au DJ"><button data-xsend="song">Demander</button>'
    + (x.myMsgs < 3 ? '<input type="text" id="msg" maxlength="200" placeholder="Un mot pour le livre d’or"><button data-xsend="book">Signer</button>' : '<p>Livre d’or signé ✔</p>') + '</details></div>';
  if (s.stopped || (s.q && s.correct && s.q.n === s.q.total) || (x.act && x.act.kind === 'awards')) h += '<button data-diploma>📜 Mon diplôme</button>';
  return h;
}
const GROUPS = [['🗳️ Votes et questions', ['quiz', 'who', 'majority', 'rather', 'closest', 'order', 'bluff', 'before', 'emoji', 'whois', 'intruder', 'zoom', 'anagram', 'hangman', 'pairs', 'baby', 'couple']], ['🎵 Musique', ['blind', 'bingo', 'karaoke']],
  ['🎭 Défis et ambiance', ['dare', 'draw', 'mime', 'forbidden', 'impostor', 'race', 'reflex', 'chrono', 'memory', 'highlow', 'wolf']], ['⚔️ Duels et équipes', ['duel', 'double', 'bomb', 'timesup', 'bac']]];
let unused = [];
try { unused = JSON.parse(localStorage.getItem('unused')) || []; } catch {}
// Nombre de joueurs conseillé au minimum (1 par défaut)
const MIN = { who: 2, majority: 3, closest: 2, bluff: 2, baby: 2, couple: 3, draw: 2, mime: 2, forbidden: 2, impostor: 3, karaoke: 3, pairs: 2, wolf: 4, race: 2, duel: 2, bomb: 2, timesup: 4 };

// Nouveaux jeux : tf, liar, chain, top5, quote, justprice, photodef
Object.assign(ICONS, { tf: '⚡', liar: '🎭', chain: '🔗', top5: '📊', quote: '💬', justprice: '💶', photodef: '📸' });
Object.assign(KINDS, { tf: 'Vrai ou faux express', liar: 'Mensonge ou vérité', chain: 'Chaîne de mots', top5: 'Top 5 sondage', quote: 'Qui a dit ça ?', justprice: 'Le juste nombre', photodef: 'Défi photo', zoom: 'Photo mystère (zoom)' });
Object.assign(HELP, {
  tf: 'Une affirmation par ligne, suivie de | V (vrai) ou | F (faux). 10 sont tirées au sort',
  liar: 'Titre = le thème de l’anecdote (ex. : un moment gênant). Un joueur est tiré au sort',
  chain: 'Facultatif : des mots de départ, un par ligne (un est tiré au sort)',
  top5: 'Titre = la question du sondage (ex. : un truc qu’on emporte en vacances)',
  quote: 'Titre = le thème des phrases (ex. : ta pire excuse pour être en retard)',
  justprice: 'Titre = question, 1re ligne = le bon nombre. Le plus proche SANS dépasser gagne',
  photodef: 'Titre = le thème de la photo (ex. : un objet rouge)' });
Object.assign(RULES, {
  tf: '10 affirmations, 4 secondes chacune : 100 points par bonne réponse.',
  liar: 'Un joueur raconte une histoire sur lui. Vraie ou inventée ? La salle vote : 500 aux bons, 300 par personne trompée.',
  chain: 'Chacun son tour, un mot qui commence par la dernière lettre du précédent (25 s). Le dernier en jeu gagne 500.',
  top5: 'Donne la réponse que les autres donneront aussi : 200 points par personne qui a écrit la même chose.',
  quote: 'Chacun écrit une phrase anonyme, puis on devine qui l’a écrite : 300 pour qui trouve, 500 si personne ne trouve l’auteur.',
  justprice: 'Le nombre le plus proche sans dépasser la bonne réponse gagne 1000 points.',
  photodef: 'Chacun envoie une photo sur le thème, la salle vote (pas pour soi) : 300 par voix, 500 de bonus au gagnant.',
  zoom: 'Photo mystère : une image qui se dévoile peu à peu. Plus tu trouves vite, plus tu marques.' });
Object.assign(MIN, { liar: 3, chain: 2, top5: 3, quote: 3, justprice: 2, photodef: 3 });
GROUPS[0][1].push('tf', 'justprice', 'top5'); GROUPS[2][1].push('liar', 'chain', 'quote', 'photodef');
SINGLE.push('justprice', 'top5', 'quote', 'photodef', 'liar');
const R = l => l.join('\n');
const stepOf = (k, packName, i = 0) => {
  const raw = ((PACKS[k] || {})[packName] || '').split('\n');
  let title = '', lines = raw;
  if (SINGLE.includes(k)) { const [t, ...c] = raw[i % raw.length].split('|'); title = t; lines = c; }
  return { label: `${KINDS[k]} ${title}`.trim(), body: { type: 'x:start', kind: k, title, lines } };
};
const custom = (k, title, lines = []) => ({ label: `${KINDS[k]} ${title}`, body: { type: 'x:start', kind: k, title, lines } });
const TOMBOLA = () => ({ label: 'Tombola', body: { type: 'x:tombola' } }), FIN = () => ({ label: '🎬 Fin de soirée (diaporama + podium)', body: { type: 'x:start', kind: 'finale', title: '', lines: [] } });
const TEMPLATES = {
  'Anniversaire': () => [stepOf('top5', 'Sondage de la salle', 16), stepOf('tf', 'Culture générale'), stepOf('justprice', 'Le juste nombre', 3), stepOf('quote', 'Phrases anonymes', 2), stepOf('photodef', 'Défis photo', 3), stepOf('liar', 'Anecdotes', 1), TOMBOLA(), FIN()],
  'Mariage': () => [custom('who', 'Qui pleurera le premier ?'), custom('rather', 'Tu préfères…', ['Voyage de noces à la plage', 'Voyage de noces à la montagne']), stepOf('top5', 'Sondage de la salle', 8), custom('quote', 'Ton conseil pour les mariés'), custom('photodef', 'Le plus beau détail de la décoration'), stepOf('tf', 'Culture générale'), custom('who', 'Qui dansera le plus ce soir ?'), TOMBOLA(), FIN()],
  'Soirée d’entreprise': () => [custom('top5', 'Un truc qu’on trouve dans un bureau'), stepOf('tf', 'Animaux et nature'), stepOf('quote', 'Phrases anonymes', 1), stepOf('chain', 'Mots de départ'), custom('who', 'Qui est toujours en retard en réunion ?'), stepOf('justprice', 'Le juste nombre', 7), stepOf('liar', 'Anecdotes', 9), TOMBOLA(), FIN()]
};
// Jeux d'équipe, flash, paroles
Object.assign(ICONS, { flash: '📷', taboo: '🚫', teamdraw: '✏️', teamrace: '🏃', lyrics: '🎤' });
Object.assign(KINDS, { flash: 'Image éclair', taboo: 'Tabous en équipes', teamdraw: 'Dessin en équipes', teamrace: 'Course en équipes', lyrics: 'Karaoké : paroles à l’écran' });
Object.assign(HELP, {
  flash: 'Choisis une photo, ou écris des émojis en titre. 1re ligne = la bonne réponse, puis les fausses. L’image ne reste que 3 secondes',
  taboo: 'Une carte par ligne : mot | interdit | interdit | interdit. Il faut 2 équipes (onglet Joueurs)',
  teamdraw: 'Un mot à dessiner par ligne. Il faut 2 équipes (onglet Joueurs)',
  teamrace: 'Rien à remplir. Il faut 2 équipes (onglet Joueurs)',
  lyrics: 'Titre = la chanson. Une ligne = une ligne de paroles, à écrire ou coller toi-même' });
Object.assign(RULES, {
  flash: 'Une image s’affiche 3 secondes puis disparaît : retrouve ce que c’était. Le plus rapide marque le plus.',
  taboo: 'À tour de rôle, une équipe fait deviner un mot sans dire les mots interdits. L’équipe adverse surveille et buzze. 3 tours par équipe.',
  teamdraw: 'Une équipe dessine à tour de rôle, seuls ses coéquipiers peuvent deviner. Points communs.',
  teamrace: 'Toute l’équipe tape sur son téléphone : la première à remplir sa barre gagne 1000 points chacun.',
  lyrics: 'Les paroles défilent sur tous les écrans, à ton rythme ou en automatique.' });
Object.assign(MIN, { flash: 2, taboo: 4, teamdraw: 4, teamrace: 4, lyrics: 1 });
GROUPS[0][1].push('flash'); GROUPS[1][1].push('lyrics'); GROUPS[3][1].push('taboo', 'teamdraw', 'teamrace');
SINGLE.push('flash');
PACKS.flash = { ...PACKS.emoji, ...PACKS.zoom };
PACKS.taboo = PACKS.forbidden; PACKS.teamdraw = PACKS.draw;
const tnote = t => ({ taboo: 4, teamrace: 4, teamdraw: 4 })[t];
const needTeams = () => new Set(s.players.map(p => p.team).filter(Boolean)).size < 2;

PACKS.tf = { 'Culture générale': R(['Paris est la capitale de la France|V', 'Le Soleil est une planète|F', 'L’eau bout à 100 °C au niveau de la mer|V', 'Un triangle a quatre côtés|F', 'La Terre tourne autour du Soleil|V', 'Les chauves-souris sont des oiseaux|F', 'Le mont Blanc est le plus haut sommet des Alpes|V', 'Le Nil traverse la France|F', 'Un kilo de plomb pèse plus qu’un kilo de plumes|F', 'Napoléon est né en Corse|V', 'L’araignée est un insecte|F', 'Les dauphins sont des mammifères|V', 'La Joconde est exposée au Louvre|V', 'Le Brésil est le plus grand pays d’Afrique|F', 'Le diamant est plus dur que l’or|V', 'Une année bissextile compte 366 jours|V', 'Le cœur humain a quatre cavités|V', 'Tokyo est la capitale de la Chine|F', 'La tomate est botaniquement un fruit|V', 'Louis XIV était surnommé le Roi-Soleil|V']),
  'Animaux et nature': R(['Les pieuvres ont trois cœurs|V', 'Les autruches enfouissent leur tête dans le sable|F', 'Le koala est un ours|F', 'Les chauves-souris sont aveugles|F', 'Le requin est un poisson|V', 'La baleine bleue est le plus gros animal connu|V', 'Les poissons rouges n’ont que 3 secondes de mémoire|F', 'Les chameaux stockent de l’eau dans leurs bosses|F', 'Le guépard est l’animal terrestre le plus rapide|V', 'Le bananier est une herbe géante et non un arbre|V', 'Le dauphin respire sous l’eau avec des branchies|F', 'Les escargots ont des dents|V', 'Un cheval peut dormir debout|V', 'Les vaches ont un estomac à quatre compartiments|V', 'Le papillon goûte avec ses pattes|V', 'Les manchots vivent au pôle Nord|F', 'Les lions vivent surtout dans la savane|V', 'Une girafe a autant de vertèbres du cou qu’un humain|V', 'Les tortues peuvent sortir de leur carapace|F', 'Les abeilles fabriquent le miel|V']) };
PACKS.justprice = { 'Le juste nombre': R(['Hauteur de la tour Eiffel en mètres|330', 'Nombre de marches jusqu’au sommet de la tour Eiffel|1665', 'Nombre de touches d’un piano|88', 'Année de la Révolution française|1789', 'Nombre d’os d’un adulte|206', 'Longueur de la Seine en km|777', 'Population de la France en millions|68', 'Nombre de pays dans l’Union européenne|27', 'Distance Terre-Lune en milliers de km|384', 'Vitesse de la lumière en milliers de km par seconde|300', 'Altitude du mont Blanc en mètres|4806', 'Nombre de départements français|101', 'Nombre de dents d’un adulte|32', 'Nombre de cartes d’un jeu de tarot|78', 'Nombre de pièces d’un jeu d’échecs au départ|32', 'Nombre de lettres de l’alphabet|26', 'Année du premier pas sur la Lune|1969', 'Nombre de cases d’un plateau de Monopoly|40', 'Nombre de pays membres de l’ONU|193', 'Nombre de joueurs sur le terrain pour une équipe de rugby à XV|15']) };
PACKS.top5 = { 'Sondage de la salle': R(['Un truc qu’on emporte en vacances', 'Un animal de compagnie', 'Un fruit rouge', 'Un métier qu’on trouve dans un hôpital', 'Une garniture de pizza', 'Un super-héros', 'Un sport d’équipe', 'Un truc qu’on trouve dans une trousse', 'Un plat de fête', 'Un dessert', 'Une couleur', 'Une marque de voiture', 'Un instrument de musique', 'Un légume', 'Une ville française', 'Un film Disney', 'Un cadeau d’anniversaire', 'Un truc qu’on trouve dans un frigo', 'Un truc qu’on fait le dimanche', 'Un cri d’animal']) };
PACKS.quote = { 'Phrases anonymes': R(['Une phrase que tu dis souvent', 'Ta pire excuse pour être en retard', 'Ce que tu ferais avec un million d’euros', 'Ta pire honte en soirée', 'Ton rêve secret', 'La première chose que tu dis le matin', 'Ton plus gros défaut, avec humour', 'Un truc bizarre que tu fais quand tu es seul(e)', 'Ton super-pouvoir idéal', 'Ta devise de vie', 'Ton talent caché', 'Ton plat préféré et pourquoi', 'Un souvenir d’enfance', 'Ton film culte en une phrase', 'Ce que tu dis quand tu perds à un jeu', 'Ton conseil pour réussir une soirée', 'Ton plus gros mensonge d’enfant', 'Un vœu pour l’année prochaine', 'Ce que tu dirais au maître de soirée', 'Ton pire cadeau reçu']) };
PACKS.photodef = { 'Défis photo': R(['Un objet rouge', 'La chose la plus bizarre autour de toi', 'Ta meilleure grimace', 'Un selfie avec un objet sur la tête', 'Un objet qui commence par la lettre B', 'Imite une statue', 'Une photo avec une peluche ou un animal', 'Ton plus beau sourire', 'Une ombre amusante', 'La plus belle chose de la pièce', 'Un gros plan d’un objet à deviner', 'Le plus grand objet que tu trouves', 'Un truc jaune', 'Fais semblant de dormir', 'Un objet qui sert à autre chose', 'Ta pose de super-héros', 'Ton verre le plus créatif', 'Un autoportrait avec les yeux fermés', 'Une photo à l’envers', 'Un objet qui te représente']) };
PACKS.liar = { 'Anecdotes': R(['Une anecdote de voyage', 'Un moment gênant', 'Une rencontre avec une célébrité', 'Un accident ridicule', 'Un exploit sportif', 'Un objet perdu', 'Une bêtise d’enfance', 'Une chose étonnante que tu as mangée', 'Un cadeau raté', 'Un métier étrange que tu as fait', 'Une peur bizarre', 'Un record personnel', 'Une coïncidence incroyable', 'Un animal que tu as rencontré', 'Une dispute ridicule', 'Un moment de gloire', 'Un endroit insolite visité', 'Un objet que tu gardes depuis toujours', 'Une erreur de la vie quotidienne', 'Une surprise reçue']) };
PACKS.chain = { 'Mots de départ': R(['soleil', 'chocolat', 'voiture', 'montagne', 'fromage', 'bateau', 'jardin', 'musique', 'cinéma', 'vacances', 'étoile', 'plage', 'ordinateur', 'fête', 'gâteau', 'avion', 'forêt', 'cuisine', 'danse', 'cadeau']) };
const minLabel = k => `👥 ${MIN[k] || 1} joueur${(MIN[k] || 1) > 1 ? 's' : ''} min.` + (k === 'timesup' ? ' (2 équipes)' : '');
let openGroup = '', chosen = false, quizOpen = false;
window.openQuiz = () => { quizOpen = true; chosen = false; extraRender(); };
function gameTiles() {
  const listed = GROUPS.flatMap(g => g[1]), rest = Object.keys(KINDS).filter(k => !listed.includes(k)); // un nouveau jeu n'est jamais oublié
  return [...GROUPS, ...(rest.length ? [['✨ Autres', rest]] : [])].map(([title, keys]) => [title, keys.filter(k => !unused.includes(k))]).filter(g => g[1].length).map(([title, keys]) => {
    const open = title === openGroup;
    return `<button class="groupe" data-group="${title}">${title} <small>${keys.length} jeux</small><span>${open ? '▲' : '▼'}</span></button><div class="tiles" ${open ? '' : 'hidden'}>`
      + keys.map(k => `<button data-kind="${k}" class="${k === 'quiz' ? (quizOpen ? 'sel' : '') : chosen && k === kind ? 'sel' : ''}"><b>${ICONS[k]}</b>${KINDS[k]}<i class="${s.players.length < (MIN[k] || 1) ? 'manque' : ''}">${minLabel(k)}</i><em>${RULES[k]}</em></button>`).join('') + '</div>';
  }).join('');
}
function hostTools() {
  const x = s.x, a = x.act;
  const evening = [];
  const card = (tabName, title, body) => {
    const html = `<div class="xcard p-${tabName}" ${tabName === 'soiree' && !window.toutVoir && openCard !== title ? 'hidden' : ''}><h3>${title}</h3>${body}</div>`;
    if (tabName !== 'soiree') return html;
    evening.push([title, html]); return '';
  };
  let h = '';
  const party = x.who;
  if (party) h += `<div class="xcard p-jeux"><h3>🙋 ${party.yes.length} participe(nt) · 👀 ${party.no.length} passe(nt) · ⏳ ${party.wait.length} sans réponse</h3>`
    + (party.no.length ? `<p>Passent : ${party.no.map(esc).join(', ')}</p>` : '') + (party.wait.length ? `<p>Pas encore répondu : ${party.wait.map(esc).join(', ')}</p>` : '') + '</div>';
  if (a) h += `<div class="p-jeux">${activity(a, 'host')}<div class="xcard">`
    + (a.kind === 'blind' ? '<button class="wide" data-replay>🔁 Réécouter</button><button class="wide" data-blind>⏭ Morceau suivant</button>' : '') + (pack && SINGLE.includes(a.kind) && a.kind === kind && num < packSize() - 1 ? '<button class="wide" data-nextq>⏭ Question suivante du paquet</button>' : '') + (a.kind === 'dare' ? '<button class="wide" data-redare>🎯 Joueur suivant</button>' : '') + (a.kind === 'draw' && a.teamName ? '<button class="wide" data-redraw>🎨 Équipe suivante</button>' : '') + (a.phase !== 'done' ? xb(a.kind === 'whois' && a.clues.length < a.total ? '🔎 Indice suivant' : a.kind === 'wolf' ? '➡️ Phase suivante' : a.kind === 'highlow' ? '🃏 Tirer la carte' : nextLabel(a) ||  a.phase === 'write' || a.phase === 'talk' ? '➡️ Passer au vote' : '✅ Révéler / terminer', { type: 'x:next' }, 'wide') : '') + xb('✖ Fermer le jeu', { type: 'x:close' }, 'wide') + '</div></div>';
  if (!(session && session.co)) h += card('jeux', 'Choisis un jeu', gameTiles());
  const picker = `<p>📁 Dossier : <input type="file" id="folder" webkitdirectory></p><p>🎵 Ou fichiers : <input type="file" id="files" accept="audio/*" multiple></p><p><b>${lib.length}</b> morceau(x) chargé(s)</p>`;
  const who = i => `<select id="duo${i}"><option value="">Au hasard</option>${s.players.map(p => `<option ${duo[i] === p.name ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`;
  if (!chosen) h += '';
  else if (kind === 'blind') h += card('jeux', `${ICONS[kind]} ${KINDS[kind]}`, `<p><b>${RULES[kind]}</b></p><p>${minLabel(kind)}</p><p>${HELP[kind]}</p>${picker}<button data-blind>▶ Lancer un morceau</button><button data-planblind>➕ Au programme</button>`);
  else h += card('jeux', `${ICONS[kind]} ${KINDS[kind]}`, `<p><b>${RULES[kind]}</b></p><p>${minLabel(kind)}</p><p>${HELP[kind]}</p>${packPicker()}${importPicker()}${kind === 'bingo' ? picker : ''}${kind === 'zoom' || kind === 'flash' ? `<p>📷 Photo (facultatif) <input type="file" accept="image/*" id="zoomfile">${zoomImg ? ' ✔ photo prête' : ''}</p>` : ''}${kind === 'couple' ? `<p>${who(0)} 💞 ${who(1)}</p>` : ''}${kind === 'karaoke' ? `<p>${who(0)} 🎤 ${who(1)}</p>` : ''}${kind === 'baby' ? `<p>📷 <input type="file" accept="image/*" id="babyfile">${babyImg ? ' ✔ photo prête' : ''}</p><p>Qui est-ce ? <select id="babywho"><option value="">…</option>${s.players.map(p => `<option ${babyWho === p.name ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></p>` : ''}${kind === 'duel' ? `<p>${who(0)} ⚔️ ${who(1)}</p>` : ''}<input type="text" id="xtitle" placeholder="Titre / question" value="${esc(form.title)}"><textarea id="xlines">${esc(form.lines)}</textarea>`
    + (editStep !== null ? `<p><b>✏️ Tu modifies l’étape ${editStep + 1}</b></p><button data-plan>💾 Enregistrer l’étape</button><button data-canceledit>✖ Annuler</button>` : '<button data-go>▶ Lancer</button><button data-plan>➕ Au programme</button>'));
  h += card('bonus', 'Surprises', '<p>Roue, tombola et prix : effet immédiat. Mise et mort subite : activer avant de lancer une question.</p><div class="tiles">' + xb('<b>🎡</b>Roue de la chance<em>Un seul joueur tiré au sort gagne ou perd des points</em>', { type: 'x:wheel' }) + xb('<b>🎟️</b>Tombola<em>1000 points pour les gagnants tirés au sort (nombre à choisir en bas)</em>', { type: 'x:tombola' }) + '<button data-awards><b>🏅</b>Remise des prix<em>Champion, plus rapide, tortue, séries, remontée</em></button>'
    + xb(`<b>💰</b>Mise : ${x.bet ? 'OUI' : 'non'}<em>Avant de répondre, chacun mise 25, 50 ou 100 % de ses points</em>`, { type: 'x:bet' }, x.bet ? 'sel' : '') + xb(`<b>💀</b>Mort subite : ${x.sudden ? 'OUI' : 'non'}<em>Une mauvaise réponse au quiz élimine le joueur</em>`, { type: 'x:sudden' }, x.sudden ? 'sel' : '') + '</div>'
    + (s.players.length ? `<p>🦹 Donner un vol (le joueur choisit à qui prendre 500 points) à <select id="thief"><option value="">…</option>${s.players.map(p => `<option>${esc(p.name)}</option>`).join('')}</select></p>` : ''));
  h += card('bonus', 'Boîte à sons', '<p>Le son sort de cet appareil : monte le volume.</p><div class="tiles">' + [['claps', '👏', 'Bravo'], ['drum', '🥁', 'Roulement'], ['horn', '📣', 'Corne'], ['tada', '🎺', 'Tada'], ['fail', '😢', 'Raté']].map(([k, e, l]) => `<button data-sound="${k}"><b>${e}</b>${l}</button>`).join('') + '</div>');
  const pr = x.pred;
  h += card('soiree', '🔮 Pronostics', !pr
    ? '<p>Les invités parient sur un résultat (match, concours…). Quand tu donnes la bonne réponse, les gagnants reçoivent 1000 points.</p><input type="text" id="predtitle" maxlength="100" placeholder="Ex. : Qui va gagner le match ?"><textarea id="predopts" rows="4" placeholder="Une option par ligne"></textarea><button data-predgo>🔮 Ouvrir les paris</button>'
    : `<h3>${esc(pr.title)}</h3><p>${pr.n} pari(s) · ${pr.answer ? 'terminé' : pr.open ? 'paris ouverts' : 'paris fermés'}</p>` + pr.options.map((o, i) => `<p>${esc(o)} : <b>${pr.counts ? pr.counts[i] : '?'}</b></p>`).join('')
      + (pr.answer ? `<h3>✅ Résultat : ${esc(pr.answer)}</h3><p>🎉 ${pr.winners.map(esc).join(', ') || 'Personne'}</p>`
        : xb(pr.open ? '🔒 Fermer les paris' : '🔓 Rouvrir les paris', { type: 'x:predclose' }, 'wide') + '<p>Quand c’est fini, touche le bon résultat :</p>' + pr.options.map(o => xb('✅ ' + esc(o), { type: 'x:predresolve', value: o }, 'wide')).join(''))
      + xb('🗑️ Effacer ces pronostics', { type: 'x:preddel' }, 'wide'));
  h += card('soiree', '🎬 Fin de soirée', '<p>Pour clôturer : tout se passe sur les téléphones et l’écran public.</p><div class="tiles">'
    + '<button data-finale><b>🎬</b>Diaporama + podium<em>Fait défiler les photos validées, puis affiche le podium. Active aussi les cartes d’invité</em></button>'
    + xb(`<b>💌</b>Cartes d’invité : ${x.cards ? 'OUI' : 'non'}<em>Chaque joueur reçoit un bouton pour s’envoyer son score et le podium par e-mail (avec sa propre appli mail)</em>`, { type: 'x:cards' }, x.cards ? 'sel' : '')
    + xb(`<b>📺</b>Mode kiosque : ${x.kiosk ? 'OUI' : 'non'}<em>Quand aucun jeu n’est lancé, l’écran public tourne seul : QR, classement, photos, livre d’or</em>`, { type: 'x:kiosk' }, x.kiosk ? 'sel' : '') + '</div>');
  h += card('soiree', 'Programme', '<p>Prépare le déroulé de ta soirée à l’avance.</p>' + (program.length ? program.map((p, i) => `<div class="etape"><span>${i === step ? '👉 ' : ''}${i + 1}. ${esc(p.label)}</span><button data-play="${i}">▶ Lancer</button>${p.quiz || (p.body && p.body.type === 'x:start') ? `<button data-modify="${i}">✏️ Modifier</button>` : ''}<button data-unplan="${i}">🗑️</button></div>`).join('') : '<p>Ajoute tes étapes, puis lance-les une à une</p>')
    + `<p>📋 Modèle de soirée : <select id="tplname"><option value="">Choisir…</option>${Object.keys(TEMPLATES).map(k => `<option>${k}</option>`).join('')}</select></p><button data-tpl>📋 Ajouter les étapes de ce modèle</button><p><small>Ajoute à la suite des jeux avec paquets prêts, une tombola et la fin de soirée. Tu peux ensuite modifier ou supprimer chaque étape.</small></p>`
    + `<button data-planquiz>➕ Quiz « ${esc(current)} »</button><button data-plantombola>➕ Tombola</button><p>Pour ajouter un jeu : onglet Jeux → Au programme</p>`
    + (program.length ? `<button class="wide" data-run>${step < program.length ? '▶ Étape suivante' : '🔁 Revenir au début'}</button>` : ''));
  h += card('soiree', '⏱️ Compte à rebours', '<input type="text" id="clabel" maxlength="40" placeholder="Ex. : Le gâteau arrive !"><p>Minutes <input type="number" id="cmin" min="1" max="1440" placeholder="5"> ou à l’heure <input type="time" id="chour"></p><button data-cstart>▶ Démarrer</button>'
    + (x.count ? '<button data-countstop>✖ Arrêter</button><h2 data-clock="count"></h2>' : ''));
  h += card('soiree', '📖 Livre d’or', (x.book.length ? x.book.map(m => `<p>${m.ok ? '✅' : '🕓'} « ${esc(m.text)} » (${esc(m.by)}) ${m.ok ? '' : xb('✅', { type: 'x:msgok', id: m.id, ok: true })}${xb('❌', { type: 'x:msgok', id: m.id, ok: false })}</p>`).join('') + '<button data-savebook>💾 Télécharger le livre d’or</button>' : '<p>Aucun message</p>'));
  h += card('aide', 'Guide de l’animateur', [
    ['1. Faire entrer les invités', 'En début de soirée, touche 📱 QR (barre du bas) : tout le monde scanne une seule fois et reçoit ensuite chaque quiz et jeu, avec le choix de participer. Pour un vidéoprojecteur, ouvre l’écran public.'],
    ['2. Former les équipes', 'Onglet Joueurs : au hasard, filles contre garçons ou à la main.'],
    ['3. Choisir l’ambiance', 'Onglet Réglages : thème, musique, fréquence du classement.'],
    ['4. Lancer un quiz', 'Onglet Quiz : choisis ton quiz et envoie les questions.'],
    ['5. Lancer un jeu', 'Onglet Jeux : touche un jeu, choisis un paquet ou écris tes textes, puis Lancer. Termine avec Fermer le jeu.'],
    ['6. Mariage ou anniversaire', 'Jeux Qui de nous ou Majorité : choisis le paquet Mariage ou Anniversaire.'],
    ['7. Relancer l’ambiance', 'La barre du bas lance la roue ou la tombola à tout moment, ou automatiquement toutes les X manches. Onglet Bonus : sons. Mise et mort subite s’activent avant une question.'],
    ['8. Gérer la soirée', 'Onglet Soirée : programme, compte à rebours, photos et messages à valider, demandes au DJ.'],
    ['9. Finir', 'Bonus : Remise des prix. Télécharge le livre d’or avant de fermer la salle.']
  ].map(([t, d]) => `<p><b>${t}</b><br>${d}</p>`).join(''));
  h += card('joueurs', '🚪 Exclure un joueur', s.players.length ? '<p>Le joueur est retiré et ne peut pas revenir avec le même pseudo.</p><div class="tiles petit">'
    + s.players.map(p => `<button data-kick="${esc(p.name)}"><b>${p.avatar}</b>${esc(p.name)}<em>Exclure</em></button>`).join('') + '</div>' : '<p>Aucun joueur</p>');
  h += card('reglages', '🧑‍🤝‍🧑 Co-animateur', '<p>Un second téléphone peut valider les photos, lire les demandes au DJ, passer à l’étape suivante ou fermer un jeu. Il n’a pas accès aux réglages.</p>' + (s.co ? `<h2>Code : ${s.co}</h2><p>Sur l’autre téléphone : page d’accueil, « Je suis co-animateur », salle ${s.code} et ce code.</p><button data-cocode>🔄 Nouveau code</button><button data-cooff>🚫 Désactiver</button>` : '<button data-cocode>➕ Créer un code</button>'));
  h += card('reglages', '🧹 Mes jeux', `<details ${showGames ? 'open' : ''}><summary data-games>Choisir les jeux affichés (${Object.keys(KINDS).length - unused.length} / ${Object.keys(KINDS).length})</summary><p>Touche un jeu pour le masquer ou le remettre.</p>`
    + Object.entries(KINDS).map(([k, v]) => `<button data-hide="${k}">${unused.includes(k) ? '🚫' : '✅'} ${ICONS[k]} ${v}</button>`).join('') + '</details>');
  const rank = palRank(), nights = palLoad();
  h += card('soiree', '🏆 Palmarès des habitués', '<p>Cumule les scores de toutes tes soirées (gardé dans ce navigateur, sans internet). La soirée est enregistrée toute seule quand tu fermes la salle.</p>'
    + (rank.length ? '<ol>' + rank.slice(0, 15).map(p => `<li>${esc(p.name)} : <b>${p.total}</b> pts · ${p.nights} soirée${p.nights > 1 ? 's' : ''}${p.wins ? ' · ' + p.wins + ' 🥇' : ''}</li>`).join('') + '</ol>' : '<p>Pas encore de soirée enregistrée</p>')
    + `<button data-palsave>💾 Enregistrer cette soirée</button>${rank.length ? '<button data-palcsv>📊 Exporter en Excel</button><button data-palreset>🗑️ Tout effacer</button>' : ''}<p><small>${nights.length} soirée(s) enregistrée(s)</small></p>`);
  h += card('soiree', '📊 Bilan de la soirée', '<p>Classement, prix, photos validées et livre d’or dans un seul fichier. À télécharger avant de fermer la salle.</p><button data-report>⬇️ Télécharger le bilan</button>');
  const waiting = x.photos.filter(f => !f.ok);
  h += card('soiree', '📸 Photos à valider', waiting.length ? '<div class="grid">' + waiting.map(f => `<div><img src="${f.url}"><br>${esc(f.by)}<br>${xb('✅', { type: 'x:photo', id: f.id, ok: true })}${xb('❌', { type: 'x:photo', id: f.id, ok: false })}</div>`).join('') + '</div>' : '<p>Aucune photo en attente</p>');
  h += card('soiree', '🎵 Demandes au DJ', x.songs.length ? x.songs.map(m => `<p>${esc(m.text)} (${esc(m.by)}) ${xb('✔', { type: 'x:song', id: m.id })}</p>`).join('') : '<p>Aucune demande</p>');
  const count = { '📖 Livre d’or': x.book.filter(m => !m.ok).length, '📸 Photos à valider': waiting.length, '🎵 Demandes au DJ': x.songs.length, 'Programme': program.length };
  const label = { '🔮 Pronostics': ['🔮', 'Pronostics'], '🎬 Fin de soirée': ['🎬', 'Fin de soirée'], 'Programme': ['🗓️', 'Programme'], '⏱️ Compte à rebours': ['⏱️', 'Compte à rebours'], '📖 Livre d’or': ['📖', 'Livre d’or'], '📸 Photos à valider': ['📸', 'Photos'], '🎵 Demandes au DJ': ['🎵', 'Demandes DJ'], '📊 Bilan de la soirée': ['📊', 'Bilan'], '🏆 Palmarès des habitués': ['🏆', 'Palmarès'] };
  h += '<div class="xcard p-soiree"><div class="tiles petit">' + evening.map(([t]) => { const [icon, name] = label[t] || ['✨', t];
    return `<button data-open-card="${t}" class="${openCard === t ? 'sel' : ''}"><b>${icon}</b>${name}${count[t] ? ` (${count[t]})` : ''}</button>`; }).join('') + '</div></div>' + evening.map(e => e[1]).join('');
  return h;
}
function drawStrokes() {
  const c = document.getElementById('draw'); if (!c || !s.x.act) return;
  const g = c.getContext('2d'); g.clearRect(0, 0, 300, 300); g.lineWidth = 4; g.lineCap = 'round';
  (s.x.act.strokes || []).forEach(l => { g.beginPath(); g.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) g.lineTo(l[i], l[i + 1]); g.stroke(); });
}
function announce() {
  for (const [key, icon] of [['wheel', '🎡'], ['tombola', '🎟️']]) {
    const v = s.x[key];
    if (!v || seen[key] === v.id) continue;
    seen[key] = v.id;
    if (Date.now() - v.at > 15000) continue;
    const d = document.createElement('div'); d.className = 'wrong'; d.style.background = 'rgba(60,0,110,.92)'; d.style.animationDuration = '5s';
    const label = document.createElement('div'); d.append(label); document.body.append(d);
    let i = 0; const spin = setInterval(() => { label.textContent = `${icon} ${s.players[i++ % s.players.length]?.name || ''}`; }, 90);
    setTimeout(() => { clearInterval(spin); if (v.shares) { label.style.cssText = 'font-size:1.6rem;animation:none'; label.innerHTML = '🎟️ Tombola<br>' + v.shares.map(([n, won], i) => `${['🥇', '🥈', '🥉'][i] || i + 1 + '.'} ${esc(n)} : +${won}`).join('<br>'); }
      else label.textContent = `${icon} ${v.name} : ${v.label}`;
      confetti(); if (!s.me) sound('tada'); }, 2000);
    setTimeout(() => d.remove(), 5000);
  }
}
function extraRender() {
  if (!s || !s.x) return;
  const role = s.me ? 'player' : session.screen ? 'screen' : 'host', a = s.x.act;
  if ((a && a.id) !== lastAct) { lastAct = a && a.id; picked = []; finIdx = 0; }
  if (typeof editing !== 'undefined' && editing) { box.hidden = true; quick.hidden = true; popup.hidden = true; head.hidden = true; app.hidden = false; return; }
  box.hidden = false;
  const co = role === 'host' && !!(session && session.co);
  document.body.classList.toggle('co', co);
  if (co && !coInit) { coInit = true; showTab('jeux'); }
  quick.hidden = role !== 'host' || co;
  document.body.style.paddingBottom = role === 'host' ? '110px' : '';
  if (role === 'host') { countRounds(); inbox(); drawHead(); drawQuick(); document.body.classList.toggle('quizopen', quizOpen || !!(s.q || s.solo || s.stopped || s.paused)); } else popup.hidden = true;
  head.hidden = role !== 'host';
  if (role === 'player') thank();
  app.hidden = role !== 'host' && !!a;
  nav.hidden = role !== 'host';
  if (role === 'host') {
    // pastilles : éléments à traiter
    nav.querySelector('[data-tab=soiree] i').textContent = s.x.photos.filter(f => !f.ok).length + s.x.songs.length + s.x.book.filter(m => !m.ok).length || '';
    nav.querySelector('[data-tab=joueurs] i').textContent = s.players.length || '';
    nav.querySelector('[data-tab=jeux] i').textContent = a && a.phase !== 'done' ? '●' : '';
  }
  // photo mystère : l'image se dévoile pendant la question
  const img = app.querySelector('img[src^="/quiz/img"]');
  if (img && s.q && s.q.blur && !s.correct && role !== 'host') { img.classList.add('reveal'); img.style.setProperty('--d', Math.max(1, s.left / 1000) + 's'); }
  // joker 50/50
  if (role === 'player') app.querySelectorAll('.abcd button').forEach((b, i) => { b.style.visibility = s.x.me.hide.includes('ABCD'[i]) ? 'hidden' : ''; });
  const c = s.x.count;
  if (c) ends.count = Date.now() + c.left;
  if (a && a.kind === 'reflex' && ends.reflexId !== a.id) { ends.reflexId = a.id; ends.reflex = Date.now() + a.wait; startAt = 0; }
  if (!a || a.kind !== 'chrono' || a.played) startAt = 0;
  if (a && a.kind === 'bac') ends.bac = Date.now() + a.left;
  if (a && (a.kind === 'timesup' || a.kind === 'taboo')) ends.turn = Date.now() + a.left;
  if (a && (a.kind === 'tf' || a.kind === 'chain')) ends[a.kind] = Date.now() + a.left;
  if (!a || a.kind !== 'blind' || a.phase === 'done') { if (role === 'host' && lastKind === 'blind') dj.pause(); }
  lastKind = a && a.phase !== 'done' ? a.kind : null;
  // participation au quiz ou au jeu en cours
  const key = a && (a.kind === 'awards' || a.kind === 'finale') ? null : s.x.launch, out = role === 'player' && key && s.x.choice === false;
  if (role === 'player') app.hidden = !!a || out;
  let h = c && role !== 'host' ? `<div class="xcard"><h3>${esc(c.label)}</h3><h1 data-clock="count"></h1></div>` : '';
  const title = a ? KINDS[a.kind] || '' : 'Le quiz';
  if (role === 'player' && key && s.x.choice === null) h += `<div class="xcard invite"><h2>🎉 ${title} : tu participes ?</h2>${xb('🙋 Je participe', { type: 'x:join', yes: true }, 'wide')}${xb('👀 Je passe', { type: 'x:join', yes: false }, 'wide')}</div>`;
  if (out) h += `<div class="xcard"><h2>👀 ${title} : tu regardes</h2>${xb('🙋 Finalement je joue', { type: 'x:join', yes: true }, 'wide')}</div>`;
  h += a && role !== 'host' && !out ? activity(a, role) : '';
  if (role === 'player') h += playerTools();
  if (role === 'host') h += hostTools();
  const approved = s.x.photos.filter(f => f.ok);
  if (role === 'screen') {
    const words = s.x.book.slice(-6);
    if (words.length) h += '<div class="xcard"><h3>📖 Livre d’or</h3>' + words.map(m => `<p>« ${esc(m.text)} » (${esc(m.by)})</p>`).join('') + '</div>';
    if (s.x.sudden) h += `<h2>💀 Mort subite : ${s.players.length} joueurs</h2>`;
    if (s.x.pred && !(s.x.kiosk && !a)) { const pr = s.x.pred; h += `<div class="xcard"><h3>🔮 ${esc(pr.title)}</h3><p>${pr.n} pari(s) · ${pr.answer ? 'Résultat : <b>' + esc(pr.answer) + '</b>' : pr.open ? 'paris ouverts, réponds sur ton téléphone' : 'paris fermés'}</p>${pr.counts ? pr.options.map((o, i) => `<p>${esc(o)} : ${pr.counts[i]}</p>`).join('') : ''}</div>`; }
    if (approved.length) h += '<div class="grid">' + approved.slice(-12).map(f => `<img src="${f.url}">`).join('') + '</div>';
  }
  announce();
  const sig = h;
  if (sig !== lastHtml) {
    // on garde le texte en cours de saisie
    const old = {}; box.querySelectorAll('input[type=text],input[type=number],input[type=time],textarea').forEach(e => old[e.id] = [e.value, e === document.activeElement]);
    box.innerHTML = h; lastHtml = sig;
    for (const [id, [value, focus]] of Object.entries(old)) { const e = document.getElementById(id); if (e && id !== 'xtitle' && id !== 'xlines') { e.value = value; if (focus) e.focus(); } }
  }
  drawStrokes();
}
const lines = () => form.lines.split('\n').map(l => l.trim()).filter(Boolean);
box.oninput = e => { if (e.target.id === 'xtitle') form.title = e.target.value; if (e.target.id === 'xlines') form.lines = e.target.value; };
box.onchange = async e => {
  const t = e.target;
  if (t.id === 'pack') { pack = t.value; num = 0; if (!pack) form = { title: '', lines: '' }; loadPack(); lastHtml = ''; return extraRender(); }
  if (t.id === 'ximport' && t.files[0]) return importPack(t.files[0]);
  if (t.id === 'zoomfile' && t.files[0]) { try { zoomImg = await shrink(t.files[0]); } catch { return alert('Photo illisible'); } return extraRender(); }
  if (t.id === 'defphoto' && t.files[0]) { try { post({ type: 'x:defphoto', img: await shrink(t.files[0]) }); } catch { alert('Photo illisible'); } return; }
  if (t.id === 'babywho') { babyWho = t.value; return; }
  if (t.id === 'babyfile' && t.files[0]) { try { babyImg = await shrink(t.files[0]); } catch { return alert('Photo illisible'); } return extraRender(); }
  if (t.id === 'duo0' || t.id === 'duo1') { duo[t.id.slice(-1)] = t.value; return; }
  if ((t.id === 'folder' || t.id === 'files') && t.files.length) {
    lib = [...t.files].filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name))
      .map(file => ({ file, title: file.name.replace(/\.[^.]+$/, '').replace(/^\d+[\s._-]+/, '').slice(0, 60) }));
    heard = []; return extraRender();
  }
  if (t.id === 'thief' && t.value) return post({ type: 'x:steal', name: t.value });
  if (t.id === 'selfie' && t.files[0]) { try { await post({ type: 'x:photo', img: await shrink(t.files[0]) }); alert('Photo envoyée, l’animateur doit la valider'); } catch { alert('Photo illisible'); } }
};
let autoOn = false, autoAt = 0, actSeen = { id: 0, since: 0, nudge: 0 };
const toastAuto = t => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2500); };
async function runStep() {
  if (step >= program.length) { step = 0; return extraRender(); }
  const p = program[step++];
  if (p.blind) { showTab('jeux'); if (lib.length < 4) { kind = 'blind'; chosen = true; step--; return extraRender(); } await blindRound(); }
  else if (p.quiz) {
    if (!quizzes[p.quiz]) return alert('Quiz introuvable');
    current = p.quiz; list = quizzes[current]; n = 0; await post({ type: 'x:close' }); await post({ type: 'restart', keep: true }); showTab('jeux'); openQuiz();
  } else { await post(prepared(p.body)); if (p.body.type === 'x:start') showTab('jeux'); }
  return extraRender();
}
setInterval(async () => {
  if (!autoOn || !s || s.me || (session && session.screen)) return;
  const a = s.x.act;
  if (a && a.phase !== 'done') {
    if (actSeen.id !== a.id) actSeen = { id: a.id, since: Date.now(), nudge: Date.now() };
    if (Date.now() - actSeen.since > 90000 && Date.now() - actSeen.nudge > 25000) { actSeen.nudge = Date.now(); post({ type: 'x:next' }); }
    autoAt = 0; return;
  }
  if ((s.q || s.solo) && !s.stopped) { autoAt = 0; return; }
  if (step >= program.length) { autoOn = false; autoAt = 0; headHtml = ''; lastHtml = ''; toastAuto('🎉 Programme terminé'); return extraRender(); }
  if (!autoAt) { autoAt = Date.now() + 20000; post({ type: 'x:count', seconds: 20, label: 'Prochaine étape : ' + program[step].label }); return; }
  if (Date.now() >= autoAt) {
    autoAt = 0; await post({ type: 'x:count', seconds: 0, label: '' });
    const p = program[step];
    if (p.quiz || p.blind) { step++; toastAuto('Étape « ' + p.label + ' » à lancer à la main'); return; }
    await runStep();
  }
}, 1000);
box.onclick = async e => {
  const on = k => e.target.closest(`[data-${k}]`);
  if (on('kind') && on('kind').dataset.kind === 'quiz') { quizOpen = true; chosen = false; lastHtml = ''; extraRender(); app.scrollIntoView({ behavior: 'smooth' }); return; }
  if (on('kind')) { quizOpen = false; editStep = null; kind = on('kind').dataset.kind; pack = ''; num = 0; form = { title: '', lines: '' }; lastHtml = ''; chosen = true; extraRender(); box.querySelector('[data-go],[data-blind]')?.closest('.xcard').scrollIntoView({ behavior: 'smooth' }); return; }
  if (on('group')) { openGroup = openGroup === on('group').dataset.group ? '' : on('group').dataset.group; return extraRender(); }
  if (on('fun')) { showFun = !showFun; return; }
  const asked = on('x') ? JSON.parse(on('x').dataset.x).type : on('awards') ? 'x:start' : '';
  if (['x:wheel', 'x:tombola'].includes(asked) || on('awards')) {
    if (!s.players.length) return alert('Aucun joueur dans la salle : fais d’abord scanner le QR code (onglet Accueil).');
  }
  if (on('x')) {
    const body = JSON.parse(on('x').dataset.x);
    // la musique doit démarrer pendant le clic
    if (body.type !== 'x:call') return post(prepared(body));
    await post(body); setTimeout(() => s.x.act && playTitle(s.x.act.current), 500); return;
  }
  if (on('num')) { num = Math.min(packSize() - 1, Math.max(0, num + Number(on('num').dataset.num))); loadPack(); return extraRender(); }
  if (on('nextq')) {
    num++; loadPack(); extraRender();
    return post({ type: 'x:start', kind, title: form.title, lines: lines(), duo: [...duo], img: zoomImg });
  }
  if (on('kick')) { const name = on('kick').dataset.kick; if (confirm(`Exclure ${name} ?`)) return post({ type: 'kick', name }); return; }
  if (on('games')) { showGames = !showGames; return; }
  if (on('hide')) {
    const k = on('hide').dataset.hide;
    unused = unused.includes(k) ? unused.filter(v => v !== k) : [...unused, k];
    if (unused.includes(kind)) kind = Object.keys(KINDS).find(v => !unused.includes(v)) || 'who';
    try { localStorage.setItem('unused', JSON.stringify(unused)); } catch {}
    return extraRender();
  }
  if (on('palsave')) { palSave(); return extraRender(); }
  if (on('palcsv')) return palCsv();
  if (on('palreset')) { if (confirm('Effacer tout le palmarès ?')) { try { localStorage.removeItem('palmares'); } catch {} } return extraRender(); }
  if (on('report')) { palSave(true); return report(); }
  if (on('blind')) return blindRound();
  if (on('replay')) return playTitle(heard.at(-1));
  if (on('planblind')) { addStep({ label: 'Blind test DJ', blind: true }); keepProgram(); return extraRender(); }
  if (on('savebook')) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s.x.book.map(m => `« ${m.text} » (${m.by})`).join('\n\n')], { type: 'text/plain' })); a.download = 'livre-d-or.txt'; return a.click();
  }
  if (on('cstart')) {
    let seconds = Number(document.getElementById('cmin').value) * 60;
    const hour = document.getElementById('chour').value;
    if (hour) { const d = new Date(); d.setHours(...hour.split(':').map(Number), 0, 0); if (d <= Date.now()) d.setDate(d.getDate() + 1); seconds = (d - Date.now()) / 1000; }
    if (!seconds) return alert('Indique des minutes ou une heure');
    return post({ type: 'x:count', seconds, label: document.getElementById('clabel').value });
  }
  if (on('countstop')) return post({ type: 'x:count', seconds: 0 });
  if (on('pick')) { picked.push(on('pick').dataset.pick); if (picked.length === s.x.act.items.length) return post({ type: 'x:play', value: picked }); return extraRender(); }
  if (on('undo')) { picked.pop(); return extraRender(); }
  if (on('react')) return post({ type: 'react', emoji: on('react').dataset.react });
  if (on('xsend')) {
    const what = on('xsend').dataset.xsend, field = document.getElementById(what === 'song' ? 'song' : what === 'book' ? 'msg' : 'xval'), value = field.value.trim();
    if (!value) return; field.value = '';
    return post(what === 'book' ? { type: 'x:msg', text: value } : what === 'song' ? { type: 'x:song', text: value } : { type: 'x:play', value });
  }
  if (on('mycard')) {
    const t = box.querySelector('[data-mycard]').closest('.xcard').querySelector('p').innerText;
    if (on('mycard').dataset.mycard === 'share' && navigator.share) return navigator.share({ title: 'Ma carte d’invité', text: t }).catch(() => {});
    location.href = 'mailto:?subject=' + encodeURIComponent('Ma carte d’invité') + '&body=' + encodeURIComponent(t); return;
  }
  if (on('tpl')) {
    const name = document.getElementById('tplname').value;
    if (!name || !TEMPLATES[name]) return alert('Choisis d’abord un modèle de soirée');
    TEMPLATES[name]().forEach(e => program.push(e)); keepProgram(); lastHtml = ''; return extraRender();
  }
  if (on('finale')) { await post({ type: 'x:start', kind: 'finale' }); return showTab('jeux'); }
  if (on('predgo')) {
    const t = document.getElementById('predtitle').value.trim(), o = document.getElementById('predopts').value.split('\n').map(v => v.trim()).filter(Boolean);
    if (!t || o.length < 2) return alert('Il faut une question et au moins 2 options');
    return post({ type: 'x:pred', title: t, lines: o });
  }
  if (on('cocode')) return post({ type: 'cocode' });
  if (on('cooff')) return post({ type: 'cocode', off: true });
  if (on('autoparty')) { autoOn = !autoOn; autoAt = 0; lastHtml = ''; headHtml = ''; if (autoOn) toastAuto('🤖 Soirée automatique activée'); return extraRender(); }
  if (on('redraw')) return post(window.lastDraw || { type: 'x:start', kind: 'draw', teams: true, lines: (Object.values(PACKS.draw)[0] || '').split('\n') });
  if (on('redare')) return post({ type: 'x:start', kind: 'dare', lines: kind === 'dare' ? lines() : [] });
  if (on('bac')) return post({ type: 'x:play', value: s.x.act.cats.map((c, i) => document.getElementById('bac' + i).value) });
  if ((on('go') || on('plan')) && ['dare', 'closest', 'justprice', 'baby', 'rather', 'bac', 'bomb', 'race'].includes(kind)) {
    const item = { type: 'x:start', kind, title: form.title.trim(), lines: lines() };
    if ((kind === 'closest' || kind === 'justprice') && (!item.title || !Number.isFinite(parseFloat((item.lines[0] || '').replace(',', '.'))))) return alert(HELP[kind]);
    if (kind === 'rather' && item.lines.length < 2) return alert(HELP[kind]);
    if (kind === 'baby') {
      if (on('plan')) return alert('Photo bébé se lance directement, pas depuis le programme');
      if (!babyImg || !babyWho) return alert(HELP[kind]);
      item.img = babyImg; item.answer = babyWho;
    }
    if (on('plan')) { addStep({ label: `${KINDS[kind]} ${item.title}`, body: item }); keepProgram(); lastHtml = ''; return extraRender(); }
    if (s.players.length < (kind === 'bomb' ? 2 : 1)) return alert('Pas assez de joueurs dans la salle');
    return post(item);
  }
  if (on('show')) {
    const pads = box.querySelectorAll('[data-memo]');
    mem.input = [];
    s.x.act.sequence.forEach((c, i) => { setTimeout(() => pads[c]?.classList.add('lit'), i * 700); setTimeout(() => pads[c]?.classList.remove('lit'), i * 700 + 450); });
    return;
  }
  if (on('memo')) {
    const pad = on('memo'); pad.classList.add('lit'); setTimeout(() => pad.classList.remove('lit'), 200);
    mem.input = [...(mem.input || []), Number(pad.dataset.memo)];
    const i = mem.input.length - 1;
    if (mem.input[i] !== s.x.act.sequence[i] || mem.input.length === s.x.act.level) { const value = mem.input; mem.input = []; return post({ type: 'x:play', value }); }
    return;
  }
  if (on('reflex')) { const wait = ends.reflex - Date.now(); return post({ type: 'x:play', value: wait > 0 ? -1 : -wait }); }
  if (on('chrono')) {
    if (!startAt) { startAt = Date.now(); on('chrono').textContent = '⏹ STOP'; return; }
    const value = Date.now() - startAt; startAt = 0; return post({ type: 'x:play', value });
  }
  const NEW = ['emoji', 'zoom', 'memory', 'reflex', 'chrono', 'impostor', 'forbidden', 'before', 'couple', 'karaoke', 'highlow', 'anagram', 'intruder', 'hangman', 'pairs', 'double', 'wolf', 'whois', 'tf', 'liar', 'chain', 'top5', 'quote', 'photodef', 'flash', 'taboo', 'teamrace', 'lyrics'];
  if ((on('go') || on('plan')) && NEW.includes(kind)) {
    const item = { type: 'x:start', kind, title: form.title.trim(), lines: lines() };
    if ((kind === 'emoji' || kind === 'before') && (!item.title || item.lines.length < 2)) return alert(HELP[kind]);
    if (kind === 'zoom' || kind === 'flash') { item.img = zoomImg; if (item.lines.length < 2 || (!zoomImg && !item.title)) return alert(HELP[kind]); }
    if (kind === 'taboo' && !item.lines.some(l => l.includes('|'))) return alert(HELP[kind]);
    if (kind === 'lyrics' && item.lines.length < 2) return alert(HELP[kind]);
    if (kind === 'forbidden' && !item.lines.length) return alert(HELP[kind]);
    if (kind === 'couple') { item.duo = [...duo]; if (!item.title) return alert(HELP[kind]); }
    if (kind === 'karaoke') item.duo = [...duo];
    if (kind === 'whois' && !item.lines.some(l => l.split('|').length > 2)) return alert(HELP[kind]);
    if (kind === 'intruder' && item.lines.length < 3) return alert(HELP[kind]);
    if ((kind === 'anagram' || kind === 'hangman') && !item.lines.length) return alert(HELP[kind]);
    if (kind === 'pairs' && !item.title) return alert(HELP[kind]);
    if (kind === 'tf' && item.lines.filter(l => l.includes('|')).length < 3) return alert(HELP[kind]);
    if (['top5', 'quote', 'photodef'].includes(kind) && !item.title) return alert(HELP[kind]);
    if (on('plan')) {
      if (item.img) return alert('Un jeu avec photo se lance directement, pas depuis le programme');
      addStep({ label: `${KINDS[kind]} ${item.title}`, body: item }); keepProgram(); lastHtml = ''; return extraRender();
    }
    if (['taboo', 'teamrace'].includes(kind) && needTeams()) return alert('Compose d’abord 2 équipes (onglet Joueurs)');
    const need = { taboo: 4, teamrace: 4, impostor: 3, couple: 3, forbidden: 2, karaoke: 3, pairs: 2, wolf: 4, liar: 3, chain: 2, top5: 2, quote: 2, photodef: 2 }[kind] || 1;
    if (s.players.length < need) return alert(`Il faut au moins ${need} joueur(s) dans la salle`);
    return post(item);
  }
  if (on('go') || on('plan')) {
    const item = { type: 'x:start', kind, title: form.title.trim(), lines: lines() };
    if (kind === 'teamdraw') { item.kind = 'draw'; item.teams = true; window.lastDraw = item; }
    if (on('go') && kind === 'teamdraw' && needTeams()) return alert('Compose d’abord 2 équipes (onglet Joueurs)');
    if (kind === 'bingo' && !item.lines.length) item.lines = lib.map(t => t.title);
    if (kind === 'duel') item.duo = [...duo];
    if (kind === 'bingo' && new Set(item.lines).size < 9) return alert(HELP[kind]);
    if (kind === 'duel' && (!item.title || item.lines.length < 2)) return alert(HELP[kind]);
    if (on('go') && kind === 'duel' && s.players.length < 2) return alert('Il faut au moins 2 joueurs');
    if (on('go') && kind === 'timesup' && new Set(s.players.map(p => p.team).filter(Boolean)).size < 2) return alert('Compose d’abord 2 équipes (onglet Joueurs)');
    const need = kind === 'bingo' || kind === 'duel' ? true : kind === 'timesup' ? item.lines.length > 1 : kind === 'who' ? item.title : kind === 'draw' || kind === 'mime' || kind === 'teamdraw' ? item.lines.length : kind === 'bluff' ? item.title && item.lines.length : item.lines.length > 1 && (kind === 'order' || item.title);
    if (!need) return alert(HELP[kind]);
    if (on('go')) { if ((kind === 'draw' || kind === 'mime') && s.players.length < 2) return alert('Il faut au moins 2 joueurs'); return post(item); }
    addStep({ label: `${KINDS[kind]} ${item.title}`, body: item }); keepProgram(); form = { title: '', lines: '' }; lastHtml = ''; return extraRender();
  }
  if (on('awards')) { await post({ type: 'x:start', kind: 'awards' }); return showTab('jeux'); }
  if (on('sound')) return sound(on('sound').dataset.sound);
  if (on('planquiz')) { program.push({ label: `Quiz ${current}`, quiz: current }); keepProgram(); return extraRender(); }
  if (on('plantombola')) { program.push({ label: 'Tombola', body: { type: 'x:tombola' } }); keepProgram(); return extraRender(); }
  if (on('unplan')) { editStep = null; program.splice(on('unplan').dataset.unplan, 1); step = 0; keepProgram(); return extraRender(); }
  if (on('open-card')) { const t = on('open-card').dataset.openCard; openCard = openCard === t ? '' : t; return extraRender(); }
  if (on('canceledit')) { editStep = null; form = { title: '', lines: '' }; lastHtml = ''; showTab('soiree'); return extraRender(); }
  if (on('modify')) {
    const i = Number(on('modify').dataset.modify), p = program[i];
    if (p.quiz) {
      if (!quizzes[p.quiz]) return alert('Quiz introuvable');
      current = p.quiz; list = quizzes[current]; n = 0; showTab('jeux'); openQuiz(); app.querySelector('[data-edit]').click(); return;
    }
    editStep = i; kind = p.body.kind; chosen = true; pack = ''; num = 0; form = { title: p.body.title || '', lines: (p.body.lines || []).join('\n') };
    if (p.body.duo) duo = [p.body.duo[0] || '', p.body.duo[1] || ''];
    openGroup = (GROUPS.find(g => g[1].includes(kind)) || [''])[0]; lastHtml = ''; showTab('jeux'); extraRender();
    box.querySelector('#xtitle')?.closest('.xcard').scrollIntoView(); return;
  }
  if (on('run') || on('play')) { if (on('play')) step = Number(on('play').dataset.play); return runStep(); }
  if (false) {
    const p = program[step++];
    if (p.blind) { showTab('jeux'); if (lib.length < 4) { kind = 'blind'; chosen = true; step--; return extraRender(); } await blindRound(); }
    else if (p.quiz) {
      if (!quizzes[p.quiz]) return alert('Quiz introuvable');
      current = p.quiz; list = quizzes[current]; n = 0; await post({ type: 'x:close' }); await post({ type: 'restart', keep: true }); showTab('jeux'); openQuiz();
    } else { await post(prepared(p.body)); if (p.body.type === 'x:start') showTab('jeux'); }
    return extraRender();
  }
  if (on('diploma')) return diploma(s.me.name, s.me.score);
};
setInterval(() => { if (taps) { const n = Math.min(8, taps); taps = 0; post({ type: 'x:tap', n }); } }, 350);
setInterval(() => {
  const b = document.getElementById('reflex');
  if (b && Date.now() >= ends.reflex) { b.textContent = '👆 TOUCHE !'; b.classList.add('vert'); }
}, 30);
// dessin au doigt
let stroke = null;
const point = e => { const r = e.target.getBoundingClientRect(); return [(e.clientX - r.left) * 300 / r.width, (e.clientY - r.top) * 300 / r.height]; };
box.onpointerdown = e => {
  if (e.target.closest('[data-tap]')) taps++; if (e.target.id === 'draw' && s.x.act.isActor) { stroke = point(e); e.target.setPointerCapture(e.pointerId); } };
box.onpointermove = e => {
  if (!stroke) return;
  const [x, y] = point(e), g = e.target.getContext('2d'); g.lineWidth = 4; g.beginPath(); g.moveTo(stroke.at(-2), stroke.at(-1)); g.lineTo(x, y); g.stroke(); stroke.push(x, y);
};
box.onpointerup = () => { if (stroke && stroke.length > 2) post({ type: 'x:line', line: stroke.map(Math.round) }); stroke = null; };
// Bilan de la soirée : une page autonome, photos incluses
async function report() {
  const photos = [];
  for (const f of s.x.photos.filter(f => f.ok)) try {
    const blob = await (await fetch(f.url)).blob();
    if (!blob.size) continue;
    photos.push([await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); }), f.by]);
  } catch {}
  const rank = [...s.players].sort((a, b) => b.score - a.score);
  const html = `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(s.title || 'Bilan de la soirée')}</title>
<style>body{font-family:sans-serif;max-width:700px;margin:auto;padding:16px}img{width:210px;border-radius:12px;margin:4px}li{margin:4px 0}</style>
<h1>🎉 ${esc(s.title || 'Bilan de la soirée')}</h1><p>${new Date().toLocaleDateString('fr-FR')} · ${rank.length} participant(s)</p>
<h2>Classement</h2><ol>${rank.map(p => `<li>${p.avatar} ${esc(p.name)} : <b>${p.score}</b> points</li>`).join('')}</ol>
<h2>Les prix</h2>${s.x.awards.map(([l, n]) => `<p>${l} : ${esc(n)}</p>`).join('') || '<p>Aucun</p>'}
<h2>Les jeux de la soirée</h2>${(s.x.log || []).map(l => `<p>${esc(KINDS[l.kind] || l.kind)} ${esc(l.title)} : ${l.top.map(([n, v]) => esc(n) + ' +' + v).join(', ') || 'personne'}</p>`).join('') || '<p>Aucun jeu</p>'}
${s.x.pred ? `<h2>Pronostics</h2><p>${esc(s.x.pred.title)} : ${esc(s.x.pred.answer || 'pas de résultat')}</p>` : ''}
<h2>Livre d’or</h2>${s.x.book.filter(m => m.ok).map(m => `<p>« ${esc(m.text)} » (${esc(m.by)})</p>`).join('') || '<p>Aucun message</p>'}
<h2>Photos</h2>${photos.map(([src, by]) => `<img src="${src}" alt="${esc(by)}">`).join('') || '<p>Aucune photo</p>'}`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = 'bilan-soiree.html'; a.click();
}
// Envois des invités : une fenêtre s'ouvre chez l'animateur, il touche OK pour dire qu'il a vu
const popup = document.createElement('div'); popup.id = 'popup'; popup.hidden = true; document.body.append(popup);
let shown = null; const closed = new Set(), thanked = new Set();
function inbox() {
  const waiting = [...s.x.songs.map(i => ({ ...i, what: 'song' })), ...s.x.photos.map(i => ({ ...i, what: 'photo' })), ...s.x.book.map(i => ({ ...i, what: 'book' }))]
    .filter(i => !i.seen && !i.ok && !closed.has(i.id)).sort((a, b) => a.id - b.id);
  const next = waiting[0];
  popup.hidden = !next;
  if (!next) { shown = null; return; }
  const key = next.id + ':' + waiting.length;
  if (shown === key) return;
  if (!shown) beep([880, 1175]);
  shown = key;
  const title = { song: '🎵 Demande au DJ', photo: '📸 Nouvelle photo', book: '📖 Mot pour le livre d’or' }[next.what];
  popup.innerHTML = `<h3>${title}</h3><p><b>${esc(next.by)}</b></p>` + (next.what === 'photo' ? `<img src="${next.url}">` : `<h2>${esc(next.text)}</h2>`)
    + (next.what === 'song' ? '' : '<button data-answer="yes">✅ Afficher</button><button data-answer="no">❌ Refuser</button>')
    + `<button data-answer="seen">👍 OK, vu</button>` + (waiting.length > 1 ? `<p>${waiting.length - 1} autre(s) en attente</p>` : '');
  popup.onclick = e => {
    const b = e.target.closest('[data-answer]'); if (!b) return;
    closed.add(next.id); popup.hidden = true; shown = null;
    const answer = b.dataset.answer;
    post({ type: 'x:seen', id: next.id }).then(() => { if (answer !== 'seen') post({ type: next.what === 'photo' ? 'x:photo' : 'x:msgok', id: next.id, ok: answer === 'yes' }); });
    inbox();
  };
}
function thank() {
  for (const k of s.x.acks || []) {
    const key = s.code + ':' + k.id;
    if (thanked.has(key)) continue;
    thanked.add(key);
    const d = document.createElement('div'); d.className = 'toast'; d.textContent = `👍 L’animateur a vu ${k.what === 'message' ? 'ton message' : 'ta ' + (k.what === 'photo' ? 'photo' : 'demande de musique')}`;
    document.body.append(d); setTimeout(() => d.remove(), 4000);
  }
}
function hideExtra() { head.hidden = true; popup.hidden = true; s = null; quick.hidden = true; box.hidden = true; nav.hidden = true; app.hidden = false; }
// Barre rapide de l'animateur : roue et tombola, à la main ou toutes les X manches
var quick = document.createElement('div'); quick.id = 'quick'; quick.hidden = true; document.body.append(quick);
let winners = 3;
try { winners = Number(localStorage.getItem('winners')) || 3; } catch {}
const prepared = body => body.type === 'x:tombola' ? { ...body, winners } : body;
let auto = { every: 0, what: 'wheel' }, played = new Set(), rounds = 0, turn = 0, autoTimer = 0;
try { auto = { ...auto, ...JSON.parse(localStorage.getItem('auto')) }; } catch {}
const option = (value, label, now) => `<option value="${value}" ${String(now) === String(value) ? 'selected' : ''}>${label}</option>`;
quick.innerHTML = '<button data-qr>📱 QR</button><button data-run id="nextstep" hidden></button><button data-quick="x:wheel">🎡 Roue</button><button data-quick="x:tombola">🎟️ Tombola</button><button data-undo hidden></button><button data-more>⚙️</button><div class="plus" hidden>'
  + `<label>Gagnants <select id="winners">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => option(n, n, winners)).join('')}</select></label>`
  + `<label>Auto <select id="autoevery">${[0, 1, 2, 3, 5, 10].map(n => option(n, n ? `toutes les ${n}` : 'non', auto.every)).join('')}</select></label>`
  + `<select id="autowhat">${option('wheel', 'Roue', auto.what)}${option('tombola', 'Tombola', auto.what)}${option('both', 'En alternance', auto.what)}</select><small id="autoinfo"></small>`
  + `<label>🤖 Faux joueurs (répétition) <select id="botn">${[0, 3, 5, 8, 10, 15].map(n => option(n, n || 'aucun', 0)).join('')}</select></label>`
  + '<button data-screen2>📺 Écran public</button><button data-check>🩺 Vérifier la soirée</button>'
  + '<small>Clavier PC : Espace = suivant · P = pause · Q = QR · R = roue · T = tombola · U = annuler · E = écran public</small></div>';
function drawQuick() {
  const next = quick.querySelector('#nextstep');
  next.hidden = !program.length;
  if (program.length) next.textContent = step < program.length ? `▶ ${step + 1}. ${String(program[step].label || '').slice(0, 20)}` : '🔁 Début';
  const undo = quick.querySelector('[data-undo]');
  undo.hidden = !s.undo; if (s.undo) undo.textContent = '↩ Annuler ' + s.undo;
  const bots = s.players.filter(p => p.bot).length, pick = quick.querySelector('#botn');
  if ([...pick.options].some(o => o.value === String(bots)) && document.activeElement !== pick) pick.value = String(bots);
}
function autoInfo() {
  quick.querySelector('#autoinfo').textContent = auto.every ? `Questions et jeux terminés : ${rounds}/${auto.every}` : '';
}
quick.onclick = e => {
  if (e.target.closest('[data-run]')) return box.onclick(e);
  if (e.target.closest('[data-undo]')) return post({ type: 'undo' });
  if (e.target.closest('[data-screen2]')) return window.open('/?ecran=' + s.code, 'ecran-public') || alert('Autorise les fenêtres pop-up, ou ouvre ' + location.host + '/?ecran=' + s.code);
  if (e.target.closest('[data-check]')) return checkup();
  if (e.target.closest('[data-more]')) { const more = quick.querySelector('.plus'); more.hidden = !more.hidden; return; }
  if (e.target.closest('[data-qr]')) {
    const d = document.createElement('div'); d.id = 'bigqr';
    d.innerHTML = `<h1>${s.title ? esc(s.title) : '📱 Scanne pour rejoindre la soirée'}</h1><img src="/quiz/qr?code=${s.code}" alt="QR code"><h2>Salle ${s.code} · ${esc(s.address || location.host)}</h2><p>${s.players.length} invité(s) connecté(s)</p><button>✖ Fermer</button>`;
    d.querySelector('button').onclick = () => d.remove(); document.body.append(d); return;
  }
  const b = e.target.closest('[data-quick]'); if (!b) return;
  if (!s.players.length) return alert('Aucun joueur dans la salle : fais d’abord scanner le QR code (onglet Accueil).');
  post(prepared({ type: b.dataset.quick }));
};
quick.onchange = e => {
  if (e.target.id === 'botn') return post({ type: 'bots', n: Number(e.target.value) });
  if (e.target.id === 'winners') { winners = Number(e.target.value); try { localStorage.setItem('winners', winners); } catch {} return; }
  auto = { every: Number(quick.querySelector('#autoevery').value), what: quick.querySelector('#autowhat').value };
  rounds = 0; clearTimeout(autoTimer); autoInfo();
  try { localStorage.setItem('auto', JSON.stringify(auto)); } catch {}
};
// Raccourcis clavier de l'animateur (PC)
document.addEventListener('keydown', e => {
  if (!s || s.me || (typeof session !== 'undefined' && session && session.screen) || e.ctrlKey || e.metaKey || e.altKey || (typeof editing !== 'undefined' && editing)) return;
  const key = e.key.toLowerCase(), typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (key === 'escape') { document.getElementById('bigqr')?.remove(); document.getElementById('checkup')?.remove(); return; }
  if (typing || document.getElementById('bigqr') || document.getElementById('checkup')) return;
  const seen = el => el && el.offsetParent !== null && !el.disabled;
  const go = el => { if (!seen(el)) return false; e.preventDefault(); el.click(); return true; };
  const a = s.x.act;
  if (key === ' ' || key === 'arrowright') return void (go(a && a.phase !== 'done' ? box.querySelector('[data-x*="x:next"]') : null) || go(app.querySelector('[data-ask]')) || go(quick.querySelector('#nextstep')));
  if (key === 'p') return void go(app.querySelector('[data-a*=\'"pause"\'],[data-a*=\'"resume"\']'));
  const map = { q: '[data-qr]', r: '[data-quick="x:wheel"]', t: '[data-quick="x:tombola"]', u: '[data-undo]', e: '[data-screen2]' };
  if (map[key]) go(quick.querySelector(map[key]));
});
// Vérification avant la soirée
const checkStyle = document.createElement('style');
checkStyle.textContent = '#checkup{position:fixed;inset:0;z-index:9;background:rgba(10,0,30,.97);color:#fff;overflow:auto;padding:16px;text-align:left;font-size:1.05rem}#checkup p{margin:8px 0}label.bouton{display:inline-block;background:#fff;color:#2b0a4a;border-radius:99px;padding:8px 14px;font-weight:700;cursor:pointer}';
document.head.append(checkStyle);
async function checkup() {
  const d = document.createElement('div'); d.id = 'checkup'; document.body.append(d);
  const rows = [];
  const paint = () => d.innerHTML = '<h2>🩺 Vérification de la soirée</h2>' + rows.join('') + '<p><button data-test-sound>🔊 Tester le son</button> <button data-check-close>✖ Fermer</button></p>';
  const add = (ok, text) => { rows.push(`<p>${ok === true ? '✅' : ok === false ? '❌' : '⚠️'} ${text}</p>`); paint(); };
  d.onclick = e => { if (e.target.closest('[data-check-close]')) d.remove(); if (e.target.closest('[data-test-sound]')) sound('tada'); };
  paint();
  try { const t = performance.now(); await fetch('/quiz/ping', { cache: 'no-store' }); add(true, `Serveur joignable (${Math.round(performance.now() - t)} ms)`); } catch { add(false, 'Serveur injoignable : vérifie la connexion'); }
  const addr = s.address || location.host;
  add(/^(localhost|127\.)/.test(addr) ? null : true, /^(localhost|127\.)/.test(addr) ? `Adresse « ${esc(addr)} » : les téléphones ne pourront pas rejoindre. Utilise l’adresse réseau (fichier DEMARRER).` : `Les invités rejoignent sur ${esc(addr)} avec la salle ${s.code}`);
  const on = s.players.filter(p => p.online && !p.bot).length;
  add(on ? true : null, on ? `${on} invité(s) connecté(s) sur ${s.players.filter(p => !p.bot).length}` : 'Aucun invité connecté : fais scanner le QR code');
  add(list.length ? true : null, list.length ? `Quiz « ${esc(current)} » : ${list.length} question(s) prête(s)` : 'Aucune question de quiz préparée');
  add(program.length ? true : null, program.length ? `Programme : ${program.length} étape(s)` : 'Programme vide (facultatif)');
  add(lib.length >= 4 ? true : null, lib.length >= 4 ? `Bibliothèque DJ : ${lib.length} morceaux` : 'Bibliothèque DJ : moins de 4 morceaux (pour le blind test)');
  try { localStorage.setItem('t', '1'); localStorage.removeItem('t'); add(true, 'Sauvegarde automatique de la soirée dans ce navigateur'); } catch { add(false, 'Ce navigateur refuse la sauvegarde (navigation privée ?)'); }
  let net = false;
  try { await fetch('https://api.github.com/zen', { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(4000) }); net = true; } catch {}
  add(net ? true : null, net ? 'Internet disponible' : 'Pas d’internet : tu peux jouer en local, sans sauvegarde en ligne');
  try {
    const c = await api({ op: 'health' });
    add(!c.ready ? null : c.ok ? true : false, !c.ready ? 'Sauvegarde en ligne non configurée (facultatif)' : c.ok ? 'Sauvegarde en ligne : dépôt GitHub trouvé' : 'Sauvegarde en ligne : ' + esc(c.cause));
  } catch { add(null, 'Sauvegarde en ligne : pas de réponse'); }
  add(null, 'Son : touche « Tester le son » et vérifie que tu entends bien');
}
// Palmarès : cumul des soirées, gardé dans ce navigateur
const palLoad = () => { try { return JSON.parse(localStorage.getItem('palmares')) || []; } catch { return []; } };
function palSave(silent) {
  const real = s.players.filter(p => !p.bot);
  if (!real.length || !real.some(p => p.score > 0)) return silent ? null : alert('Aucun point à enregistrer pour l’instant');
  const date = new Date().toISOString().slice(0, 10), id = date + '-' + s.code, list = palLoad().filter(x => x.id !== id);
  list.push({ id, date, name: s.title || 'Soirée du ' + date.split('-').reverse().join('/'), scores: Object.fromEntries(real.map(p => [p.name, p.score])) });
  try { localStorage.setItem('palmares', JSON.stringify(list.slice(-100))); } catch {}
  if (!silent) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = '✔ Soirée enregistrée au palmarès'; document.body.append(t); setTimeout(() => t.remove(), 2200); }
}
function palRank() {
  const all = {};
  palLoad().forEach(night => {
    const best = Math.max(0, ...Object.values(night.scores));
    for (const [name, pts] of Object.entries(night.scores)) {
      const p = all[name] = all[name] || { name, nights: 0, total: 0, wins: 0, best: 0 };
      p.nights++; p.total += pts; p.best = Math.max(p.best, pts); if (best > 0 && pts === best) p.wins++;
    }
  });
  return Object.values(all).sort((a, b) => b.total - a.total);
}
function palCsv() {
  const lines = ['Nom;Soirées;Points;Moyenne;Victoires;Meilleur score', ...palRank().map(p => [p.name, p.nights, p.total, Math.round(p.total / p.nights), p.wins, p.best].join(';'))];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' })); a.download = 'palmares.csv'; a.click();
}
window.palAuto = () => { try { if (s && !s.me) palSave(true); } catch {} };
// Import Excel / CSV pour les jeux : crée un paquet perso
const NOFORM = ['highlow', 'wolf', 'blind', 'reflex', 'chrono', 'memory', 'race', 'baby', 'teamrace'];
const COLS = { whois: 'Réponse | indice 1 | indice 2 | indice 3', intruder: 'L’intrus | élément | élément | élément', double: 'Question | bonne réponse | fausse | fausse', bomb: 'Question | bonne réponse | fausse | fausse', duel: 'Question | bonne réponse | fausse | fausse',
  majority: 'Question | choix 1 | choix 2 | choix 3', rather: 'Question | choix 1 | choix 2', emoji: 'Émojis | bonne réponse | fausse | fausse', zoom: 'Émoji | bonne réponse | fausse | fausse', before: 'Question | bonne réponse | autre', order: 'Titre | 1er | 2e | 3e | 4e',
  closest: 'Question | nombre', bluff: 'Question | vraie réponse', who: 'Une question par ligne', pairs: 'Une question par ligne', couple: 'Une question par ligne', impostor: 'Mot | mot proche', forbidden: 'Mot | interdit | interdit | interdit' };
const importPicker = () => NOFORM.includes(kind) ? '' : `<p>📊 <label class="bouton">Importer un fichier Excel ou CSV<input type="file" id="ximport" accept=".xlsx,.csv,.txt" hidden></label><br><small>Colonnes : ${COLS[kind] || 'un mot ou une phrase par ligne'}</small></p>`;
async function readTable(file) {
  const buffer = await file.arrayBuffer();
  if (/\.xlsx$/i.test(file.name)) return xlsxRows(buffer);
  let src; try { src = new TextDecoder('utf-8', { fatal: true }).decode(buffer); } catch { src = new TextDecoder('windows-1252').decode(buffer); }
  return csvRows(src);
}
async function importPack(file) {
  let table;
  try { table = await readTable(file); } catch { return alert('Fichier illisible. Enregistre-le en .xlsx ou .csv.'); }
  const clean = table.map(r => Array.from(r || [], c => String(c ?? '').trim()).filter(Boolean)).filter(r => r.length);
  if (clean.length && /^(question|mot|mots|titre|réponse|reponse|indice|personnage|intrus|émojis|emojis)s?$/i.test(clean[0][0]) && clean.length > 1) clean.shift();
  const sample = Object.values(PACKS[kind] || {})[0] || '';
  const piped = SINGLE.includes(kind) || ['bomb', 'double'].includes(kind) || sample.includes('|');
  let out = piped ? clean.map(r => r.join('|')) : clean.flat();
  if (kind === 'who') out = out.map(l => /^qui/i.test(l) ? l : 'Qui de nous ' + l);
  out = out.filter(Boolean).slice(0, 200);
  if (!out.length) return alert('Aucune ligne trouvée dans ce fichier.');
  const name = '📊 ' + file.name.replace(/\.[^.]+$/, '').slice(0, 24);
  PACKS[kind] = { ...(PACKS[kind] || {}), [name]: out.join('\n') };
  try { const mine = JSON.parse(localStorage.getItem('packsPerso') || '{}'); mine[kind] = { ...(mine[kind] || {}), [name]: out.join('\n') }; localStorage.setItem('packsPerso', JSON.stringify(mine)); } catch {}
  pack = name; num = 0; loadPack(); lastHtml = ''; extraRender();
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = `✔ ${out.length} ligne(s) importée(s)`; document.body.append(t); setTimeout(() => t.remove(), 2500);
}
// Le panneau ⚙️ se referme quand on touche ailleurs
document.addEventListener('click', e => { const more = quick.querySelector('.plus'); if (!more.hidden && !e.target.closest('#quick')) more.hidden = true; }, true);
function countRounds() {
  const a = s.x.act, done = [];
  if (s.q && s.correct) done.push(`q ${s.q.n} ${s.q.text}`);
  if (a && a.phase === 'done' && a.kind !== 'awards') done.push(`a ${a.id}`);
  for (const key of done) {
    if (played.has(key)) continue;
    played.add(key);
    if (!auto.every || ++rounds < auto.every) continue;
    rounds = 0;
    const type = auto.what === 'both' ? ['x:wheel', 'x:tombola'][turn++ % 2] : 'x:' + auto.what;
    autoTimer = setTimeout(() => { if (s && s.players.length) post(prepared({ type })); }, 6000); // le temps de lire les résultats
  }
  // une nouvelle partie remet les questions à compter
  if (!s.q) played.forEach(k => { if (k.startsWith('q ')) played.delete(k); });
  autoInfo();
}
const tallies = {};
window.tally = e => {
  if (!(session && session.screen)) return;
  tallies[e] = (tallies[e] || 0) + 1;
  let el = document.getElementById('tally');
  if (!el) { el = document.createElement('div'); el.id = 'tally'; el.style.cssText = 'position:fixed;left:12px;bottom:12px;font-size:1.8rem;background:rgba(0,0,0,.45);border-radius:14px;padding:6px 12px;z-index:5'; document.body.append(el); }
  el.textContent = Object.entries(tallies).map(([k, v]) => `${k} ×${v}`).join('  ');
};
function fly(emoji) {
  const e = document.createElement('i'); e.className = 'fly'; e.textContent = emoji; e.style.left = Math.random() * 90 + '%';
  document.body.append(e); setTimeout(() => e.remove(), 3100);
}
