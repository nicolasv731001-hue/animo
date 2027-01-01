# Animo — plateforme d'animation de soirée

Serveur Node ≥ 18 **sans aucune dépendance**. Un seul service Render. Tous les fichiers sont dans un dossier à plat (pas de sous-dossier).

## Simplifications (audit de décembre 2026)

- **Inscription** : un pseudo suffit. L'âge n'est demandé que si la buvette est ouverte et vend de l'alcool, fille / garçon que pour des équipes filles / garçons.
- **Catalogue** : 19 incontournables d'abord, le reste dans « Tous les jeux ». Un seul quiz, avec un choix de thème.
- **Fonctions avancées** (casino, missions, bataille navale, cagnotte, plan de table, menu) : à activer dans Avant › Réglages.
- **Loto papier** : Avant › Programme › Cartons de loto papier pour imprimer ; pendant le jeu, « Vérifier un carton ».
- **Prêt pour ce soir** : sauvegarde, programme, écran, son, téléphone et buvette en vert ou en rouge.
- **Escape games** : les fichiers `escape-*.pack` peuvent sortir du projet. Mets-les dans un autre dépôt public et donne son adresse dans `ESCAPE_PACKS_URL` sur Render (ex. `https://raw.githubusercontent.com/toi/animo-escape/main`).

## Styles de soirée

- 35 styles, choisis à la création de la soirée (rangés par occasion) et modifiables à tout moment dans Avant › Réglages › Style de la soirée.
- Le style proposé suit le nom de la soirée ou le modèle choisi (« Anniversaire de Vio » → Anniversaire). Ton choix l'emporte toujours.
- Les styles sont décrits dans `catalog.js` (une ligne par style) ; les contrastes sont calculés tout seuls.
- Polices livrées avec l'appli (`font-*.woff2`, licence SIL OFL) : aucun appel à un site extérieur.
- Régie sur un seul écran : `regie.js`. L'ancienne disposition libre reste disponible dans Menu › Tuiles.

## Rôles
- **Animateur** (`/host.html`) : tous les droits, prépare la soirée à l'avance.
- **Co-animateur** : lance et fait avancer les jeux, points, messages/sons/images/emojis, bandeau, tournoi/tableaux/sondages/classements, buvette, validation des scores proposés. Ne modifie ni programme ni réglages, ne change pas les codes, n'exclut personne.
- **Participants** (`/play.html`) : scannent le QR code de l'écran et jouent sur leur téléphone.
- **Arbitres** (`/ref.html`) : un QR code **par arbitre**, il ne voit et ne pilote que **ses** matchs attribués.
- **Capitaines / coachs** (`/team.html`) : un QR code par équipe et par rôle. Le capitaine propose les scores de ses matchs (validés par l'arbitre ou l'animateur), le coach consulte ; tous deux gèrent la composition et reçoivent l'alerte « ton match commence dans 5 min ».
- **Inscription d'équipes** (`/reg.html?e=CODE`) : formulaire public par QR code (nom, capitaine, logo, joueurs) à valider par l'animateur.
- **Écran projeté** (`/screen.html?e=CODE`) : tout tient sur un écran, sans barre de défilement (le contenu se réduit automatiquement).

## Lancer en local
```
node server.js        # http://localhost:3000   (HOST_LOGIN / HOST_CODE pour fixer le compte)
```

## Variables d'environnement
| Variable | Rôle |
|---|---|
| `HOST_LOGIN`, `HOST_CODE` | compte animateur |
| `COHOST_LOGIN`, `COHOST_CODE` | compte co-animateur |
| `SETUP_KEY` | (option) clé exigée pour créer le premier compte depuis l'interface |
| `DATA_DIR` | dossier de données (`data.json` + `media/`), `/data` sur Render |
| `GH_TOKEN`, `GH_REPO`, `GH_BRANCH`, `GH_FILE` | (option) sauvegarde GitHub de `data.json` **et des médias** (≤ 4 Mo chacun, restaurés au démarrage) |
| `PUSH_CONTACT` | (option) `mailto:` contact pour les notifications push |
| `PORT` | fourni par Render |

## Déploiement Render
1. Pousser ce dossier tel quel sur GitHub, puis New → Blueprint (`render.yaml`) ou Web Service (start : `node server.js`).
2. Renseigner les variables ci-dessus.
3. **Stockage** : le disque Render gratuit est éphémère. Attache un disque monté sur `/data` et mets `DATA_DIR=/data`, ou configure la sauvegarde GitHub. L'application affiche un avertissement tant que ce n'est pas fait (onglet Soirée / Direct).
4. Les notifications push exigent HTTPS (fourni par Render). Sur iPhone, l'invité doit d'abord ajouter la page à l'écran d'accueil.

## Fonctions
- **60+ jeux** (votes, musique, défis, duels/équipes), niveaux 1–4, équipes jusqu'à 6, mode automatique, **import CSV** des questions (+ modèle CSV), bibliothèque de morceaux.
- **Modèles de soirée** (mariage, anniversaire, entreprise, famille, tournoi sportif, grande soirée jeux).
- **Mode répétition** : faux joueurs qui répondent tout seuls, puis « fin de répétition » remet tout à zéro.
- **Jour J** : grand bouton Suivant, contrôles du jeu, planning avec retard en direct et recalage, raccourcis clavier (Espace, N, S, E, R, A) ; ouvrir `/host.html?e=CODE&tab=jj` sur un téléphone = télécommande.
- **Participants** : classement permanent, badges, récap + album de fin, réglages d'accessibilité (taille du texte, contraste, sons coupés, animations réduites), menus FR/EN/ES, notifications même téléphone fermé.
- **Clôture** : passer la soirée sur « Terminée » déconnecte tout le public (téléphones + écran), seul l'animateur reste.
- **Sport** : 35 sports avec règles, tournois (championnat, suisse, poules + phase finale, élimination, double élimination), tableaux de marque par terrain, gestion du temps (retard, recalage, pauses), statistiques (buteurs, fair-play), accès équipe par équipe imprimables (QR capitaine + coach), fiches arbitres, feuilles de match, diplômes, inscriptions par QR.
- **Buvette** : articles, caisse, ventes, bons avec QR imprimables, export CSV.
- **Sondages en direct**, **classements** libres, bandeau défilant (couleur, fond, taille, vitesse), pluie d'emojis.
- **Statistiques de soirée** (participation par jeu, badges) dans l'onglet Résultats.

## Tests
`node test.js` (tous les jeux), `node test_sport.js`, `node test_extra.js` (inclut l’ancien test_extra2), et `node loadtest.js 200 http://localhost:3999 LOGIN CODE` (200 joueurs simulés : latence, mémoire).


## Projection salle, objectifs, assistant, récap PDF
- **📺 Projection salle** (Soirée → Réglages) : entre les jeux, l'écran projeté fait défiler seul le QR d'inscription, le classement, le prochain jeu, les photos et les sponsors (9 s par vue). Le bandeau défilant reste affiché.
- **🎯 Objectifs en direct** (Direct et Jour J) : « 100 points avant la pause » pour toute la salle, une équipe précise, ou une course entre équipes (la première qui atteint). Limite : aucune, avant la prochaine pause (animation « Pause buffet ») ou dans N minutes. Bonus optionnel par joueur et récompense affichée. Barres de progression sur l'écran et sur les téléphones. Le co-animateur peut en créer. Pour une équipe, les points comptés sont la **somme** des points de ses joueurs depuis la création de l'objectif.
- **🧭 Assistant** : propose 3 jeux selon l'énergie de la salle (participation des derniers jeux, réactions des 2 dernières minutes, temps sans pause, variété de styles). Règles simples, pas d'IA : c'est une aide, tu décides.
- **📄 Récap PDF** (Résultats) : ouvre une page imprimable (classement, équipes, objectifs, jeux, buvette) → « Enregistrer au format PDF » dans la boîte d'impression du navigateur.

## Affichage, thèmes, sons, emojis
- **Aucune barre de défilement** : la régie s'organise en tuiles réparties en colonnes avec un zoom automatique pour tenir sur l'écran (ordinateur, tablette). L'écran projeté fait pareil.
- **Réponses** : une couleur et une lettre (A à F) ou un numéro par réponse, dans le style de la soirée (écran + téléphones).
- **27 thèmes** (dont Jour de l'an, Saint-Valentin, Pâques, Bleu blanc rouge, Carnaval, Fiesta, Hawaï, Western, Pirates, Espace, Gaming, Rock, Naissance, Soirée blanche, Fête de la bière), contraste vérifié.
- **40 sons** générés dans le navigateur (champagne, feu d'artifice, cloches de minuit, but, sifflet, etc.) et **13 catégories d'emojis** dans la régie.
- **📱 Écran QR seul** (Direct / Jour J) : plein écran avec uniquement le QR code et le code de la soirée, sans sponsors, ou avec bandeau de sponsors en haut, en bas, ou les deux (affiché quand aucun jeu n'est en cours).
- **Vrai / faux** : deux grandes réponses, dans le style de la soirée.

## Nouveautés (lot 3)
- **Reprise après coupure** : les téléphones se reconnectent seuls, les actions ratées sont renvoyées ; si le serveur redémarre en plein jeu, l'animateur peut relancer le jeu (scores gardés).
- **Mode secours** (Soirée) : télécharger / restaurer une sauvegarde complète d'une soirée (les photos et sons ne sont pas inclus).
- **Comptes** : l'animateur principal crée les comptes des autres animateurs (bouton « Comptes »). **Historique** des soirées sur l'accueil.
- **Quiz express** (Programme) : coller une liste de questions (formats libres) ; pour un thème, « Copier la consigne » puis la coller dans un assistant IA (Animo n'a pas d'IA intégrée).
- **Pauses intelligentes** (Programme) : une pause toutes les N activités, avec décompte et musique.
- **Écran & ambiance** (Direct → Plus d'outils) : mur de photos validé, livre d'or (export PDF), noms et cris d'équipes, missions secrètes, tirage au sort animé des poules, bande de résultats.
- **Télécommande tablette** : `/remote.html?e=CODE`. **Page publique du tournoi** : `/t.html?e=CODE` (à activer dans Soirée).
- **Mode entreprise** (Soirée) : thème sobre, couleur et logo de marque.
- Équipes de tournoi : effectifs, capitaine, remplaçant, postes, coachs, logo ; poules au choix manuel ou aléatoire.

## Loto, lots et livre d'or illustré
- **Loto** (jeu « Loto (boules et cartons) ») : boules 1–90 avec annonce vocale sur l'écran, cartons 3×9 de 15 numéros sur les téléphones (ou cartons papier : l'animateur tire juste les boules), quine / double quine / carton plein vérifiés par le serveur, tirage manuel ou automatique, nouvelle partie avec le lot suivant.
- **Lots** (onglet Programme) : nom, photo, donateur (« Merci à … pour ce lot »), pour la tombola ou pour le loto.
- **Livre d'or** : message au clavier, dessin au doigt ou envoi d'une image ; validation possible, export PDF avec les images.

## Portefeuille de jetons et buvette
- Chaque invité a un portefeuille (onglet « Moi ») avec un QR unique, son n° de ticket et son solde.
- L'animateur règle les jetons offerts à l'arrivée, peut en offrir à tous ou créditer une personne (onglet Buvette).
- L'animateur crée un accès par personne de la buvette (nom + lien + QR). Cette personne ouvre `/bar.html` : scan du QR (si le navigateur le permet) ou n° / nom, puis un clic sur « Bière » décompte les jetons. Recharge sur place, annulation, ventes par personne ; accès suspendable ou renouvelable.
- **Annulations** : un vendeur ne peut pas annuler seul. Il envoie une demande ; un accès « responsable » (ou l'animateur) la valide ou la refuse. Un responsable peut aussi annuler directement.

## Nouveautés : buvette avancée, entrée, karaoké, DJ, photo-booth

- **Stock buvette** : champ « Stock » par article (vide = illimité), bouton « +stock », alerte « il reste N » et « épuisé » grisé chez tous les barmans.
- **Clôture de caisse** (onglet Buvette) : tableau par barman, jetons non dépensés par invité, boutons Remboursé / Don (un par un ou tous), PDF via l'impression du navigateur.
- **Buvette hors-ligne** : la page `bar.html` garde le solde des invités en mémoire, continue à vendre/recharger sans Wi-Fi et synchronise au retour du réseau (opérations refusées → liste « conflits » chez l'animateur). Nécessite d'avoir ouvert la page une fois avec du réseau.
- **Check-in** (onglet Soirée) : lien/QR `checkin.html` pour le videur, import de liste « Nom;ticket », compteur de présents, invités non listés.
- **Points → jetons** (onglet Buvette) : « tous les X points = Y jeton(s) » (relançable sans doublon) ou « les N premiers reçoivent Y jetons ».
- **Karaoké** : l'animateur colle les paroles, les invités s'inscrivent depuis leur téléphone, défilement sur l'écran, applaudissements → points au chanteur.
- **Demandes DJ** : propositions + votes des invités, liste classée sur l'écran et chez l'animateur.
- **Photo-booth** : un téléphone « photographe », compte à rebours sur l'écran, photo envoyée sur le mur et affichée.
- **Messages modérés** : option « messages à valider » avant affichage.
- **Emojis** : le nom de l'envoyeur s'affiche, durée réglable (par envoi et par défaut).
- **Vérification avant la soirée** et **modèles de soirée** enregistrables (onglet Soirée).
- **Alerte match** : délai réglable (10 min par défaut). **Stats tournoi** : meilleure attaque / défense.

## Notifications
Elles sont activées d'office : à l'arrivée sur l'appli (au premier toucher, car les navigateurs l'exigent), l'invité reçoit la demande d'autorisation et s'abonne. Il peut les couper dans l'onglet « Moi » (ou dans les réglages du téléphone). Variable Render facultative `PUSH_CONTACT` (ex. `mailto:toi@tondomaine.fr`) : Apple peut refuser les notifications si l'adresse de contact est fictive. Sur iPhone, l'appli doit être ajoutée à l'écran d'accueil.

## Quiz en séries
Dans les réglages d'un quiz (et vrai/faux, A/B, nombres) : « Série » = nombre de questions à enchaîner avant un **point sur le score** (classement provisoire sur l'écran et les téléphones). Ex. 5 → 5 questions, pause classement, 5 questions, etc. 0 = pas de pause. En mode auto la pause dure « Durée du point sur le score » (12 s par défaut) ; sinon l'animateur clique « Enchaîner sur les questions suivantes ».

## Profil à l'inscription, interdit aux mineurs, exclusion
- À l'inscription, l'invité indique **fille / garçon / autre** et **majeur(e) / mineur(e)** (obligatoire). L'animateur les voit dans la liste (👧 👦 🧒).
- Buvette : case **« 🔞 Interdit aux mineurs »** sur chaque article (🔞 affiché sur la fiche). Le barman voit « MINEUR(E) : pas d'alcool », le bouton est grisé, et le serveur refuse aussi la vente (y compris en mode hors-ligne). C'est une déclaration de l'invité : le barman garde le droit de demander une pièce d'identité.
- **Exclure** : bouton ✕ dans la liste des joueurs (onglet Direct). L'invité est déconnecté, perd l'accès (jeux, notifications, buvette), son pseudo reste réservé. Une liste « 🚫 Exclu(e) » permet de **réintégrer**.

## Boîte « à valider »
Tout ce qu'un invité envoie pour être affiché (photo du mur, livre d'or écrit/dessiné/image, messages) arrive dans une boîte en bas à droite chez l'animateur : bip, vibration, compteur dans l'onglet du navigateur et, si autorisé, notification quand l'onglet est caché. Boutons ✔ Afficher / ✖ Refuser (ou « Tout valider »). La validation est activée par défaut pour les nouvelles soirées.

## Nouveautés (série 3)
- **Dernier tour & fermeture du bar** (Direct) : heure programmée → message plein écran « Dernier tour de bar ! », puis fermeture automatique après N minutes (ventes et recharges bloquées, y compris hors-ligne). Boutons « annoncer maintenant », « fermer », « rouvrir ».
- **Accès modérateur** (Soirée) : lien/QR `mod.html` pour une personne qui valide seulement mur, livre d'or, messages et dédicaces.
- **Boîte « à valider »** unifiée (photos, livre d'or, messages, dédicaces) chez l'animateur.
- **Bandeau des équipes** permanent sur l'écran géant (option).
- **Playlist du DJ** : « passer le plus voté », morceau en cours, historique ; un morceau déjà passé ne peut plus être redemandé.
- **Dédicaces & anniversaires** : demande depuis le téléphone → validation → gros message sur l'écran avec effet.
- **Photo-booth** : cadre aux couleurs du thème (nom de la soirée + date) sur l'écran ; zip de toutes les photos (photo-booth + mur) en un clic. Le zip contient les photos d'origine, sans cadre.
- **Récap public** `recap.html?e=CODE` (classement, photos, livre d'or, chiffres), ouvert à la fin de la soirée ou à la demande ; lien envoyé par notification à la clôture.
- **Bilan PDF** (Résultats) : fréquentation par heure, jeux joués, ventes par article, jetons non dépensés.
- **Tableau de bord des soirées** : groupées en direct / à venir / terminées, avec date prévue et totaux.
- **Invitation co-animateur** (Soirée) : lien à durée limitée et usage limité, révocable ; la personne choisit son prénom, sans mot de passe.

## Lot 6 : chasse QR, vote, questions, mini-jeux, équipes, navale… (extras6.js, host10.js)
- **Équipes** (Soirée → « Équipes ») : au hasard, filles/garçons (ex. 2 équipes de filles + 2 de garçons), jeunes/plus âgés (tranche d'âge demandée à l'inscription si activée), composées à la main (« Déplacer des joueurs »), ou **libres** : les invités créent leur équipe, la nomment et d'autres la rejoignent (jusqu'à 12 équipes). L'animateur peut aussi créer/nommer les équipes.
- **Rotation des affrontements** (Direct) : choisis A contre B ; un avertissement s'affiche si une équipe a déjà plus joué que les autres ou si le même duel revient ; bouton « conseillé ». La bataille navale enregistre automatiquement le match.
- **Bataille navale par équipes** : grilles 8×8, flottes aléatoires, vote de la case par l'équipe qui tire, touché = on rejoue, points pour l'équipe gagnante. Écran géant : les deux grilles.
- **Mini-jeux express** : Qui suis-je ?, Le prix juste, Pyramide des mots, Le mot commun, Vérité en carton, Course de doigts, Qui est le plus…, Pari (points). (Mime, Tapotage, Blind test audio et Défis photo existaient déjà.)
- **Chasse au trésor** : étapes avec QR imprimables (`/play.html?e=CODE&hunt=XXXXX`), points, finale à code, classement à l'écran.
- **Vote du public**, **questions à l'animateur** (validation dans « À valider », votes 👍, affichage sur l'écran), **cagnotte** (jauge en bandeau ou plein écran), **compte à rebours de minuit**, **plan de table** (import « Table 1;Vio;Tom », vu côté invité), **menu & allergies** (totaux par régime, impression traiteur), **billetterie légère** (`/ticket.html?e=CODE`, « payé » à la main, « à encaisser » au scan d'entrée), **script du micro** (carte par jeu, impression), **alertes animateur** (stock, à valider > 5 min, bar fermé > 10 min ; notification sur téléphone si activée), suggestion de raccourcir le jeu suivant en cas de retard.
- **Quiz** : chaque question peut avoir un thème et un niveau (facile/moyen/difficile) ; le jeu peut filtrer par thème/niveau et trier du plus facile au plus difficile ou mélanger.
- Tests : `node test_extra4.js`.

## Direct (animateur)
- Carte « Régie » collée en haut : jeu en cours, phase, manche X/Y, **bonne réponse** (visible seulement par l'animateur), nombre de réponses, qui a trouvé (bip + message à chaque nouvelle bonne réponse), gros bouton « Manche suivante », jeu suivant du programme. Programme, joueurs et outils sont dans la colonne de droite.
- Plus de zoom automatique : la mise en page est stable et la page défile normalement.
- **Temps de la manche** : dans la carte Régie, boutons 10/15/20/30/45/60/90 s ou valeur libre ; s'applique tout de suite et aux manches suivantes (« Selon la question » pour revenir au réglage de chaque question). Aussi réglable par jeu dans le programme (« Temps imposé par manche »).
- **Participation** : la case « Demander aux joueurs s'ils veulent participer » affiche à chaque jeu un Oui / Non sur les téléphones ; la Régie liste ceux qui participent, ceux qui refusent et ceux qui n'ont pas répondu.
- **Mise en page de l'écran projeté** (Soirée → première carte) : aperçu 16/9 où l'on glisse le QR code, l'horloge, le mini-classement et les bandeaux (sponsors, texte défilant, équipes, cagnotte, résultats) ; curseur de taille, afficher/masquer, remise par défaut. L'écran se met à jour tout de suite.

## Karaoké : vidéos stockées sur ton PC
Ouvre la page écran (/screen.html) sur le PC qui contient les vidéos, clique sur « 🎬 Vidéos karaoké » (en bas à gauche) et sélectionne les fichiers, nommés comme les chansons (ex. « Bohemian Rhapsody.mp4 »). Rien n'est envoyé au serveur ni à GitHub. À refaire à chaque soirée (les fichiers vivent dans la mémoire du navigateur). La vidéo remplace les paroles quand le titre correspond.

## VirtualDJ → Animo (morceau en cours)
Sur le PC de VirtualDJ : `node vdj-bridge.js --url https://TON-SITE.onrender.com --event CODE --login nico --code 1234` (Node 18+). Le script lit l'historique VirtualDJ (Documents/VirtualDJ/History, ou `--history "dossier"`), ou un fichier texte « Artiste - Titre » (`--file`). Le titre s'affiche sur l'écran projeté (en bas à gauche) et sur les téléphones, et marque « joué » la demande de morceau correspondante. Saisie manuelle possible dans Direct → « Musique en cours ». Endpoint : POST /api/np (authentifié animateur).

## Quiz : tirer X faciles / Y moyennes / Z difficiles
Dans les réglages d'un jeu à questions, « 🎲 Tirer au hasard » : indique par exemple 5 / 10 / 5. À chaque lancement, la plateforme tire au hasard dans ta banque de questions (filtre de thème appliqué) 5 faciles, 10 moyennes et 5 difficiles, rangées du plus facile au plus difficile (ou mélangées via « Ordre »). 0 partout = désactivé. Une question sans niveau compte comme « moyenne ».

Points par niveau : dans les mêmes réglages, « ⭐ Points d'une question FACILE / MOYENNE / DIFFICILE » (0 = points par défaut du jeu). Un nombre de points saisi sur une question précise reste prioritaire. Le bonus de rapidité s'applique par-dessus.

## Direct : « Qui a répondu quoi »
Dans la carte Régie, la liste des réponses des joueurs (✅/❌, réponse, temps de réponse) s'affiche en direct, plus les joueurs en ligne qui n'ont pas encore répondu. Visible seulement par l'animateur. Dans l'éditeur de questions, les boutons Ajouter / Importer CSV / Modèle / Enregistrer sont dans une colonne fixe à droite (en barre fixe en bas sur téléphone).

## Direct : tuiles libres
Chaque tuile a en permanence sa poignée ⠿ (déplacer) et son coin ◢ (taille) : glisse une tuile par sa poignée ⠿ pour la déplacer, tire le coin ◢ pour changer sa largeur (grille de 12 colonnes) et sa hauteur ; double-clic sur ◢ = taille automatique ; « ↺ Disposition par défaut » remet tout à zéro. La disposition est mémorisée dans le navigateur de l'ordinateur de l'animateur.

Tuiles libres : la disposition (« ✥ Disposer les tuiles ») est disponible sur TOUS les onglets de l'animateur (Direct, Jour J, Programme, Sport, Buvette, Soirée, Résultats) ; chaque onglet garde sa propre disposition.

Buvette : « 🖨 Imprimer les QR de tous les accès » (une carte par personne : nom, rôle, QR) ou « 🖨 Imprimer » sur un accès précis. Deux cartes par page A4, à découper.

## Portefeuilles : création manuelle + récompenses ciblées
- Buvette → Portefeuille : case « Création manuelle » : un invité n'a pas de portefeuille tant que l'animateur ou un accès buvette autorisé (« Création de portefeuille : oui ») ne l'a pas créé (bouton 🆕 Créer, ou « Créer tous les portefeuilles »). Les jetons offerts à l'arrivée sont donnés à la création. Sur la page buvette, une personne sans portefeuille affiche « 🆕 Créer le portefeuille ». Le téléphone de l'invité indique que le portefeuille n'est pas encore créé. Les crédits « pour tous » et les conversions de points sautent les portefeuilles non créés.
- Nouvelle tuile « 🏅 Récompenser des joueurs ou une équipe (jetons) » : tu coches les joueurs, ou tu choisis une équipe entière. La tuile « Points → jetons » (par points / top N) reste inchangée.

## Créer une personne + son portefeuille
Buvette → Portefeuille : « 🧑 Créer une personne et son portefeuille » (prénom, mineur ou non) : crée tout de suite un invité sans téléphone, avec son portefeuille et son n° de ticket, puis propose d'imprimer sa carte (QR). Les accès buvette autorisés (« Création de portefeuille : oui ») ont la même option sur leur page (« Personne sans portefeuille ? Crée-la ici »). Bouton 🖨 sur chaque invité de la liste pour imprimer sa carte portefeuille.

Mise en page libre (v2, verrouillable : bouton « Déverrouiller pour placer les tuiles » puis « Verrouiller », avec alertes de chevauchement et de contenu caché) : sur tous les onglets de l'animateur, chaque tuile se place où tu veux (glisser ⠿, position libre au pixel près) et se redimensionne avec le coin ◢ (largeur et hauteur libres). La disposition est mémorisée par onglet dans le navigateur ; sur petit écran (< 900 px) les tuiles s'empilent.

Création d'une personne : champ « Solde (jetons) » pour lui donner son solde de départ (en plus des jetons offerts à l'arrivée). Sur la page buvette, ce champ n'apparaît que pour les accès autorisés à recharger.

Buvette : 🗑 sur chaque invité de la liste du portefeuille = supprime la personne et son historique (confirmation). « ♻️ Remettre la buvette à zéro » : soit ventes + historique seulement (les soldes sont gardés), soit « 🧨 Tout remettre à zéro » (soldes inclus, double confirmation). Articles, stocks et accès buvette ne sont pas touchés.

Action ou vérité : réglage « Nombre de tours » (0 = automatique, une carte par tour, 12 maximum ; sinon jusqu'à 200 — les cartes déjà tirées reviennent quand toutes sont passées).

Nombre de manches : tous les jeux « par manches » (quiz, vote, défis, duels, dessin, réflexes, enchères…) ont un réglage « 🔢 Nombre de manches » (0 = tout le contenu). Si tu demandes moins de manches que de questions, les premières sont jouées (ou un tirage au hasard avec « Ordre : mélangé ») ; si tu en demandes plus, le contenu est rejoué en boucle.

## Reconnexion et sauvegardes
- **Reconnexion** : un invité qui a fermé son navigateur se reconnecte avec le même pseudo + son n° de ticket (champ « Tu reviens ? » du formulaire) et retrouve sa place, ses points et ses jetons.
- **Sauvegardes avant/après** (onglet Réglages › 💾) : « Sauvegarder maintenant », « Restaurer » en un clic (l'état actuel est sauvegardé avant), sauvegarde automatique toutes les 10 min en direct.

## Copie sur le PC, alertes GitHub, médiathèque du PC
- **Avant › Sécurité & checklists › 💻 Copie sur mon PC** (Chrome/Edge) : choisis un dossier ; toutes les photos envoyées par les invités y sont copiées (sous-dossiers par type) + `textes-invites.json` (livre d'or, mur, demandes, classement). Le serveur garde les envois tant qu'ils ne sont pas copiés : si la page était fermée, tout est récupéré à la reconnexion. Option « Ne plus mettre sur GitHub » : la photo copiée est supprimée de GitHub.
- **Alertes GitHub** à 75/80/85/90/95 % (limite par défaut 1000 Mo, réglable avec `GH_LIMIT_MB`), voyant dans le bandeau du haut.
- **Médiathèque du PC** : un seul dossier du PC pour tout : bouton « 📁 Choisir le dossier du PC » (Préparer › Sécurité › Copie sur mon PC, ou Animations › Médias du PC). Ce que les invités envoient y est enregistré automatiquement ; tout ce qu'il contient (y compris tes propres musiques/photos/vidéos) peut être diffusé. Aucun bouton sur l'écran projeté (même navigateur que la page Écran) ; l'animateur diffuse images, musiques et vidéos depuis Animations › Musique & médias (musique aléatoire, diaporama, arrêt). Les fichiers ne quittent jamais le PC.
- Espace animateur réorganisé : Direct · Préparer · Animations (4 parties) · Buvette (5 parties : caisse & carte, clients, équipe, jetons, clôture) · Après.

## Catalogue regroupé
Les jeux proches sont regroupés en une seule carte avec choix de la variante (Quiz : 8 thèmes + intrus + avant/après ; Petit bac ; Dessin ; Mime ; Mot interdit ; Karaoké ; Ordre ; Devinette de nombre ; Photos ; Deviner qui ; Réflexes ; Memory ; Duel) : 69 jeux → 43 cartes. Les clés d'origine restent valables (programmes et sauvegardes existants inchangés).
Sous-onglets : Préparer (Programme, Réglages, Équipes, Outils, Sécurité) · Animations (Jeux, Public, Musique, Accueil, Médias du PC) · Sport (Tournoi, Tableaux, Sondages, Classements, Inscriptions) · Buvette (Caisse, Carte, Clients, Personnel, Jetons, Clôture).

## Soirées à thème prêtes à l'emploi
À la création d'une soirée, choisis un modèle : Anniversaire adultes, Anniversaire enfants (sans alcool), Mariage, Entreprise / team-building, Années 80-90, Foot / match, Réveillon du Nouvel An, Halloween, Karaoké & blind test, Quiz de bar. Chacun apporte un programme chronométré, des questions et contenus déjà écrits (à adapter), l'heure de début, les équipes, le thème visuel et une carte de buvette avec prix, jetons et stocks. Fichier : `soirees.js`.

## Outils pratiques (lot 1)
- **Voyant santé** dans le bandeau (🟢/🟠/🔴 : réseau, téléphones, GitHub, copie PC, batterie du PC) ; clic = détail.
- **↩ Annuler** (bouton ou Ctrl+Z) : annule les 8 dernières actions de l'animateur (jeu suivant, arrêt, points, exclusion…).
- **Raccourcis** : Espace = étape suivante du jeu · N = jeu suivant · P = pause · S = stop · Ctrl+Z = annuler · ? = aide.
- **⚡ Messages rapides** (onglet Direct) : un clic envoie « Le bar ferme dans 15 min », « Photo de groupe »… ; liste modifiable.
- **✅ Checklist avant la soirée** (Préparer › Sécurité) : cases manuelles + vérifications automatiques.

## Lot 2 – Esthétique & ambiance
Effets d'écran (confettis, feux d'artifice, montée de classement), écran d'attente du lobby, tableau de carte de buvette projeté, sauvegardes automatiques et restauration, copie PC, médiathèque du PC, thèmes visuels.

## Lot 3 – Buvette
- **Commandes depuis le téléphone** : l'invité commande, le personnel voit le panneau (nouvelle → en préparation → prête → servie ; servie = débit des jetons ; annulation possible).
- **Happy hour** (Buvette › Carte) : plage horaire, réduction en %, prix spécial par article ou exclusion ; bandeau côté bar et tableau de carte sur l'écran.
- Carte projetée sur l'écran avec prix et prix happy hour.

## Soirée casino (lot 4a)
Jeux pilotés par l'animateur (aucune table à gérer), joués avec les **jetons du portefeuille** — jamais convertibles en argent : uniquement contre des lots ou des consommations.
- **🎰 Roulette** : tu lances la roue sur l'écran (37 cases, rouge/noir/vert) ; les invités misent sur rouge/noir, pair/impair, manque/passe (×2), douzaines (×3) ou un numéro plein (×36). « Rien ne va plus » ferme les mises.
- **🃏 Blackjack** : chaque invité joue contre la banque sur son téléphone (carte, rester, doubler ; blackjack payé 3 pour 2).
- **🪙 Pile ou face · 🔼 Plus ou moins · 🎲 Dés** : paris rapides entre deux jeux (tu lances, l'écran montre les mises et le résultat).
- **🔨 Enchères** : sur les lots de la tombola ou une liste « nom|mise de départ » ; une surenchère de dernière seconde prolonge le chrono ; « Adjugé ! » débite le gagnant.
- **💰 Classement des fortunes** : les portefeuilles les mieux garnis en direct.
- **Roue de la fortune** : l'animation « Roue de la chance » existante (cases libres).
- **Soirée prête à l'emploi « Soirée casino »** (Création d'une soirée) : programme, 30 jetons offerts à l'arrivée, carte de la buvette en jetons, billets de tombola.
- La mise maximale par pari se règle sur chaque jeu. Caisse : crédite les jetons depuis Buvette › Jetons (ou « crédit pour tous »).
- Correctif : la sauvegarde manuelle (Préparer › Sécurité) échouait sur un identifiant manquant ; et `test_extra4.js` exécute désormais tous ses blocs.

## QR codes partout
- Bouton **📱 QR** dans le bandeau du haut : liens et QR de toutes les pages (invités, écran projeté, télécommande tablette, pilotage complet sur téléphone, page publique du tournoi, billetterie, inscriptions des équipes, récap). Clic sur un QR = agrandi, avec copier / ouvrir.
- Chaque adresse affichée dans l'espace animateur (télécommande, page publique, etc.) a maintenant son petit bouton **📱 QR** à côté.

## Correctifs
- Les sous-onglets de Préparer (Réglages, Équipes, Outils, Sécurité…) ne réagissaient plus : une variable manquait dans la checklist. Corrigé (tous les sous-onglets testés, aucune erreur).
- Sport : la 2e ligne d'onglets en double (Tournoi / Tableaux de marque / …) est supprimée ; il ne reste que la barre du haut.

## 👁 Aperçu en direct
Bouton **👁 Aperçu** dans le bandeau du haut : un panneau flottant (déplaçable, agrandissable avec ⛶, fermable) montre en temps réel **l'écran géant** (le vrai écran, en muet) et **l'écran d'un téléphone invité** (ce que voient les joueurs pendant le jeu ou dans la salle d'attente). Ouvert par défaut ; il ne clignote pas quand l'écran se met à jour.

## Validation avant enregistrement
Quand un invité envoie une photo pour le mur ou le livre d'or, tu reçois l'alerte (bip + boîte « à valider »). La photo n'est copiée dans le dossier du PC (et le texte dans `textes-invites.json`) **qu'après ta validation** ; refusée, elle n'est jamais copiée. Une fois validée, elle est diffusée sur l'écran (mur, livre d'or) et copiée dans le dossier dans les secondes qui suivent.

## Livre d'or : valider, afficher, diaporama
- Chaque message (texte et/ou photo) arrive **en attente** : tu le **valides ou le refuses**. Validé, il est enregistré dans le dossier du PC.
- Ensuite tu décides s'il est **affiché sur l'écran** : bouton « 🙈 Masquer de l'écran / 📺 Afficher sur l'écran » sur chaque message (affiché par défaut une fois validé).
- **🎞 Diaporama du livre d'or** (Animations › Public / livre d'or) : un message à la fois, en grand, avec **l'auteur (avatar + nom), son texte et sa photo**, qui défile toutes les X secondes (réglable) ; boutons ◀ ▶ pour avancer à la main, ⏹ pour revenir à la liste.

## 📥 Envois des invités (tout passe par la même chaîne)
Animations › Public › **Envois des invités** : livre d'or, photos du mur et du photomaton, dessins et photos de jeux, dédicaces. Pour chacun : **✔ Valider / ✖ Refuser** (validé = enregistré dans le dossier du PC), puis **📺 Afficher / 🙈 Masquer** sur l'écran. **🎞 Diaporama** avec choix de la source (tout, ou un seul type) : un envoi à la fois, en grand, avec le type, l'avatar et le nom de l'auteur, le texte et la photo ; ◀ ▶ pour avancer à la main.

## Aperçu en direct : les vrais téléphones des joueurs
Dans le panneau 👁 Aperçu, les **téléphones réels** (en direct, comme les joueurs les voient) des personnes en action s'affichent à côté de l'écran géant : les deux joueurs d'un **duel**, le **dessinateur**, le joueur dont c'est le **tour**. Bouton **📱 Choisir les téléphones** : mode automatique ou sélection manuelle de 1 à 4 invités. Les téléphones d'aperçu sont muets et non cliquables.
Les dessins et photos faits **dans un jeu** n'ont jamais besoin de validation (seul le contenu libre — livre d'or, mur, dédicaces — passe par ta validation).

## 🔮 Prédictions libres (texte des invités en direct)
Nouvelle animation **Prédictions libres** (Animations › Jeux) : chaque invité écrit sa prédiction sur son téléphone (« Prédiction de Vio : … ») et elle apparaît **en direct sur l'écran comme un post-it**, avec l'auteur. Réglages : la consigne affichée, le nombre de prédictions par invité (3 par défaut), et « je valide chaque prédiction avant affichage » (désactivé par défaut puisque c'est dans un jeu). Dans la soirée « Réveillon », elle remplace le pronostic à choix.
- Pendant le jeu, boutons **➖ / ➕** pour changer le nombre de prédictions autorisées par invité (réglable aussi avant, dans les réglages de l'animation).

## 🧩 Animation sur mesure (jeux où les invités écrivent)
Un moteur générique pour créer tes propres jeux de réponses libres. Dans le programme : ajoute « Animation sur mesure » (ou un des modèles prêts : 📖 Histoire collective, 💬 Mur de mots, ❓ Question ouverte « Je n'ai jamais… », 📸 Défi photo libre, 🔮 Prédictions libres) puis ✏️ pour régler :
- **Emoji** au choix (ex. 🔮 pour les prédictions) — champ + boutons rapides, valable pour toute animation du programme ;
- **Consigne**, **libellé du champ** (`Prédiction de {nom} : …`), nombre de réponses par invité, longueur max ;
- **Type** : `text`, `choice` (un choix par ligne, résultats en barres) ou `photo` ;
- **Validation** avant affichage (option) et **anonymat** (option) ;
- **Affichage en direct** : `notes` (post-its), `list`, `story` (histoire collective), `slide` (une réponse à la fois avec l'auteur). Pendant le direct, les boutons de contrôle permettent de changer l'affichage, ➖/➕ le nombre de réponses, valider / tout valider, effacer.

**Formulaire simplifié** : l'écran de configuration des animations « invités » est maintenant guidé — gros boutons pour « Que font les invités ? » (écrire / choisir / photo) et « Comment ça s'affiche ? » (post-its, liste, une par une, histoire), question libre, cases à cocher en français (prénom de l'auteur, validation), et les réglages techniques rangés dans « Options avancées ».

**Emojis** : le sélecteur d'emoji de chaque animation propose maintenant ⭐ Favoris + 17 catégories (fête, visages, cœurs, sport, musique, food, animaux, Noël, mystère & magie, objets, symboles, trophées…), soit ~400 emojis, ou tape le tien.

**Planning** : l'heure de début s'enregistre dès qu'on la change (avant, il fallait cliquer sur Enregistrer, sinon la liste gardait l'ancienne heure) ; « Recaler » devient « Démarrer maintenant » avec confirmation ; la liste affiche le début enregistré et la fin prévue.

**Plusieurs questions + import** : dans l'animation sur mesure (et ses modèles), le champ « Plusieurs questions à la suite » accepte une question par ligne (« Question | choix A | choix B ») ou un import **Excel (.xlsx) / CSV** (colonne A = question, colonnes suivantes = choix ; modèle CSV téléchargeable). En direct : ◀ / ▶ pour passer d'une question à l'autre ; une question avec choix s'affiche en barres, sans choix les invités écrivent.

**Bandeaux** : le texte défilant a un champ « Durée d'un passage (s) » (0 = automatique) ; les sponsors ont un réglage « Logos fixes / Bandeau qui défile en continu » avec la durée d'un tour et le rythme de changement (onglet Préparer → Programme → Sponsors). **Correctif emojis** : les identifiants d'emojis ne repartent plus de zéro quand un jeu démarre (les pluies d'emojis envoyées après un jeu étaient ignorées par l'écran déjà ouvert).

**Aperçu de l'écran** : la carte « Aperçu de l'écran géant » (onglet Direct) affiche maintenant le vrai écran projeté en réduction (jeu, emojis, texte défilant, sponsors), comme l'aperçu flottant. Le message « Clique pour activer le son » n'apparaît plus dans les aperçus.

## ⏰ Planning calculé + moments libres
- **Durées calculées** : pour chaque jeu à manches (quiz, etc.), Animo calcule la durée = (nombre de questions × temps par question) + (pauses entre questions) + intro/fin, et le détail s'affiche sous chaque ligne (ex. « 15 manches × 20 s + 15 pauses de 10 s ≈ 7 min 46 »). Le bandeau du planning donne **début → fin prévue** et la durée totale. Tu peux forcer une durée à la main (par pas de 0,5 min) ; ↺ remet le calcul automatique.
- **Pause entre deux manches** : champ réglable dans chaque jeu (soirée automatique), 6 s par défaut.
- **Moments libres** (🎧 DJ, 💃 danse, 🎤 discours…) : « Ajouter un moment libre » dans le planning (emoji, message, durée). L'écran affiche le message avec un décompte ; en soirée automatique, la suite démarre toute seule à la fin du créneau (+5 min possible en direct).

**Sponsors (logos fixes)** : le logo, le nom et le texte du sponsor s'affichent ensemble (3 sponsors à la fois).

**Précision à la seconde** : plus aucun arrondi dans le planning — horaires affichés en hh:mm:ss (19:00:00 → 19:07:46), durées saisies en minutes:secondes (7:46) ou en minutes ; ↺ remet le calcul automatique.

## Lot « fiabiliser / planning / ambiance » (1re partie)
- **Retard en direct + ⚖️ Rattraper** : le bandeau du planning affiche le retard à la seconde ; « Rattraper » retire le temps de façon **équilibrée** (au prorata de la durée de chaque pause / moment libre à venir, jamais sous 40 % de la durée prévue) puis, s'il en manque, raccourcit les pauses entre manches des jeux (3 s minimum).
- **🔔 Alerte avant un moment libre** (réglable, 2 min par défaut) : bandeau orange + bip « Place au DJ dans 1 min 40 s — préviens la personne ! ».
- **📄 Exporter le déroulé (PDF)** : feuille imprimable minute par minute (début, fin, durée, détail du calcul) à donner au DJ / traiteur / co-animateur (Imprimer → Enregistrer en PDF).
- **Bataille navale** : chaque équipe **place ses bateaux** sur son téléphone (choisir un bateau, toucher une case, 🔄 pivoter, 🎲 au hasard), **valide**, et la partie démarre quand les deux équipes sont prêtes (ou « Lancer la partie maintenant »). **Taille de grille (4 à 10) et nombre/longueur des bateaux réglables** (ex. 5×5 avec « 3,2,2 »).
- **🕵️ Missions secrètes** : bouton rapide dans « Animations rapides » — chaque invité reçoit une mission secrète différente (missions par défaut, ou les tiennes dans Outils) et l'écran annonce « Regarde ton téléphone ».
- **Roue / Tombola / Loto** : formulaires expliqués (format « texte ; points » (le « ; » ou le « | » marchent), ordre des lots…) ; en haut de chaque animation, un bloc **ℹ️ Comment ça marche** ; survol des boutons « Animations rapides » = explication.
- La carte « Quiz express » (peu utile) a été retirée de l'onglet Programme ; l'import Excel/CSV reste dans chaque jeu.

## Lot « soirée complète » (2e partie)
- **Séparateur** : partout où l'on écrivait `texte | points` ou `Question | A | B | C`, on peut maintenant utiliser **« ; »** (le `|` marche toujours) — pratique si ton clavier n'a pas la barre verticale.
- **🧱 Mur de messages modéré**, **📸 Chasse photo avec votes** (1er/2e/3e = points), animations sur mesure (questions libres, histoire collective, prédictions…) : dans « Animations ».
- **Import Excel/CSV** pour tous les quiz, avec colonne **image** optionnelle.
- **📊 Statistiques de fin de soirée** (top, équipes, envois, durée totale) + export CSV.
- **💾 Mes mises en page** (onglet Préparer → Écran projeté) : enregistre la disposition de l'écran, ⭐ « par défaut » pour les nouvelles soirées.
- **🧒 Mode enfants** (Préparer) : la buvette refuse les articles « interdit aux mineurs » pour tous, « Action ou vérité » et le casino sont ignorés (sautés en soirée automatique).
- **🆘 Mode secours** (Direct → Animations rapides) : le jeu est **gelé**, écran et téléphones affichent « On revient » (message au choix) avec une musique douce sur l'écran ; **▶️ Reprendre** relance les chronos exactement là où ils étaient.
- **💝 Cagnotte en jetons** (Préparer → Cagnotte) : coche « Les invités peuvent donner leurs jetons » + valeur d'un jeton en € ; les invités donnent 1/2/5 🪙 directement depuis leur portefeuille, la jauge monte.
- **🎞️ Souvenir** : à la fin, chaque invité a un **lien personnel** (stats, ses photos du mur/photomaton, podium) et une **vidéo-souvenir** générée sur son téléphone (téléchargeable). L'animateur peut copier tous les liens (Liens & QR → Récap). Page générale : `/souvenir.html?e=CODE`.
- **Buvette hors ligne** : synchro idempotente testée (aucun double débit, conflits signalés, pas de solde négatif).
- **🎭 Répétition générale** : `node rehearsal.js 30 https://ton-service.onrender.com login code` simule 30 invités (inscription, quiz, mode secours, photos, dons, fin, souvenirs) et affiche ✅/❌ + latences. Crée puis supprime sa propre soirée.
- Tuiles du Direct : le bouton **« 🔓 Déplacer / redimensionner les tuiles »** (en haut à droite) est plus visible ; verrouillé par défaut.
- **Direct moins chargé** : l'onglet « En cours » ne garde que l'essentiel (régie, programme, écran, animations rapides, aperçu, joueurs, pronostics) ; messages, images, sons, emojis, défilement, notifications, karaoké, DJ et alertes sont dans le sous-onglet **📣 Envois & outils**. Et un clic sur un bouton ou une case **ne remonte plus en haut de l'écran** : la page reste où tu étais.
- **Tuiles** : en mode « 🔓 Déplacer », on peut aussi attraper une tuile **par son titre** (pas seulement la petite pastille ⠿) ; ça marche au doigt sur tablette et jusqu'à 620 px de large.
- **Barre du haut** : boutons **🤖 Auto : OUI/NON** (soirée automatique, un clic pour basculer) et **🔓 Tuiles** (déverrouiller le déplacement) à côté de « Écran ». Le panneau de contrôle du jeu affiche aussi « Automatique : OUI/Manuel ».
- **Mini-jeux express** : phrase d'explication en haut de la carte et courte description de chaque type de mini-jeu sous le choix.
- **Mini-jeux express** : si un jeu est en cours (il masquerait le mini-jeu), on te propose de l'arrêter ; un message confirme le lancement.
- **😈 Action ou vérité** : bouton rapide dans « Animations rapides » (tirage d'un invité, il choisit Action ou Vérité sur son téléphone, la carte du bon type s'affiche sur l'écran géant).

## 📖 Explication des jeux + manche d'exemple
- **Avant chaque jeu et mini-jeu**, l'écran géant et les téléphones affichent « 📖 Comment on joue » (règles + comment on marque) avec un compte à rebours. Les textes sont écrits pour tous les jeux, animations et mini-jeux.
- **Réglage général** : Préparer → « 📖 Explication des jeux » : durée de l'explication (secondes, 0 = aucune), « lancer automatiquement à la fin » (sinon l'animateur appuie sur ▶ Lancer, y compris en mode manuel), nombre de manches d'exemple (0 à 3).
- **Par jeu** : Programme → ouvrir le jeu → options avancées : « Explication affichée avant le jeu » et « Manches d'exemple » (vide = réglage général).
- **Pendant l'explication**, les contrôles proposent **+15 s d'explication** et **🧪 Faire un exemple d'abord** (même si rien n'était prévu).
- **Manche d'exemple** : bandeau « 🧪 EXEMPLE — ça ne compte pas », aucun point (ni individuel, ni d'équipe), n'entre pas dans les stats ; puis écran « Maintenant, on joue pour de vrai ! ». Elle utilise une manche supplémentaire des exemples du jeu (si le jeu n'en a pas d'autre, la dernière manche est rejouée).
- **Mini-jeux express** : même principe (explication, puis « ▶ Lancer maintenant » / « +15 s »), les réponses sont ignorées pendant l'explication.
- Le **planning** tient compte de l'explication et des manches d'exemple dans les durées calculées.

### 🎴 Imposteur / Menteur : carte découverte à son tour
Par défaut, chaque joueur découvre sa carte seulement à son tour (bouton « Découvrir ma carte »), le chrono (réglable, 20 s) démarre à ce moment, il dit son indice à voix haute ; les autres ne voient rien. L'imposteur voit « tu es l'imposteur » + son mot. Bouton animateur « Joueur suivant ». Décochable dans les réglages du jeu.
Le loup-garou fonctionne pareil : chacun découvre son rôle à son tour (8 s pour le mémoriser), puis la nuit commence.

### 🎲 Quiz : nombre de questions, % de difficulté, sans doublon
L'animateur fixe le nombre total de questions (ex. 20) et la répartition en % facile/moyen/difficile (ou des nombres précis par niveau). Une question déjà tirée dans un quiz de la soirée n'est pas retirée dans les suivants (sauf si la banque est épuisée). Questions sans niveau : tirage simple du nombre demandé.

### 🔮 Prévision de la soirée (onglet Programme)
En haut du Programme : un % de chances de réussite, l'ambiance prévue (courbe d'énergie élément par élément) et des conseils (démarrage, fin, jeux calmes d'affilée, pauses, variété, durée, contenu manquant, nombre de joueurs). Avant le début, l'indicateur d'ambiance en direct affiche « Soirée pas encore commencée » au lieu de « énergie 0/100 ». Estimation automatique, pas une garantie.

### 💡 Que mettre après ce jeu ?
Chaque ligne du Programme a un bouton « 💡 Après ? » : 5 propositions (contraste d'énergie, changement de style, pause si ça fait longtemps, finale en fin de programme…) avec « ➕ Ajouter après » pour l'insérer juste derrière.

### 📁 Buvette : catégories et sous-catégories
Onglet Buvette › Carte : « Catégories et sous-catégories » (créer, renommer, supprimer ; une sous-catégorie par catégorie) et un choix de catégorie à la création d'un article ; chaque article peut être déplacé depuis sa carte. La Caisse et le terminal du responsable de la buvette (bar.html) affichent les articles groupés (dossiers repliables dans la Caisse). Ces actions marchent aussi avec l'accès du responsable de la buvette.

### 🖨 Imprimer la carte de la buvette
Buvette › Carte › « Imprimer la carte… » : choix du titre, des prix (€ et/ou jetons), des emojis, 1 à 3 colonnes, et cases à cocher par catégorie, sous-catégorie ou article ; ouvre une page d'impression propre (catégories en titres, prix alignés).

### ✏️ / ↔ Buvette : modifier et glisser les articles
✏️ sur un article ouvre le formulaire pré-rempli (bouton « Modifier » / « Annuler »). Dans « Catégories et sous-catégories », glisse un article sur une catégorie, une sous-catégorie ou « Sans catégorie » pour le ranger (souris ; pas de glisser-déposer au doigt).

### ☕ Pause à l'endroit voulu
Chaque ligne du Programme a un bouton « ☕ Pause après » : durée en minutes, message oui/non (texte libre) et musique oui/non (morceau de la bibliothèque), insérée juste après cet élément. Les pauses automatiques (Outils) acceptent aussi plusieurs durées (10, 5, 15).

### 🎧 Piloter VirtualDJ depuis Animo
Prérequis : VirtualDJ 2023 ou plus récent (licence Pro) avec le plugin **Network Control** (Config › Extensions › Effets › Autres), dont tu notes le port et le mot de passe. Sur le PC de VirtualDJ :
`node vdj-bridge.js --url https://TON-SITE.onrender.com --event CODE --login nico --code 1234 --vdj-port 80 --vdj-pass MOTDEPASSE`
Le relais envoie toujours le titre en cours à Animo ET reçoit les ordres d'Animo (toutes les 1,5 s) pour les exécuter dans VirtualDJ. Dans Direct › Musique en cours : ▶ Lecture, ⏸ Pause, ⏹ Stop, ⏭ Suivant (automix_skip) et une commande VDJScript libre ; l'état du relais (🟢/🔴) et les derniers ordres s'affichent. Dans une pause (« ☕ Pause après » ou réglages de la pause) : « VirtualDJ au début / à la fin de la pause » = lancer, pause ou stop automatiquement.

### 💣 La bombe : manches avec mèche mini-maxi
Champ « Manches » : `5-90, 10-80, 2-60` = 3 manches ; la mèche de chaque bombe dure un temps aléatoire entre le mini et le maxi de la manche (secondes). Chaque manche = une bombe jusqu'à l'explosion ; le jeu s'arrête après la dernière manche (ou s'il ne reste qu'un joueur). Vide = comportement d'avant (un seul réglage mini/maxi, jusqu'au dernier survivant).

## ⏱ Manches et temps par manche

- **Jeux à manches** (quiz, vote, duel, etc.) : champ « Nombre de manches » + champ **« Temps manche par manche »** (ex. `30, 20, 15` : manche 1 = 30 s, manche 2 = 20 s, les suivantes 15 s ; vide = même temps partout). La durée estimée en tient compte.
- **Bombe** : une mèche mini‑maxi par manche (`5-90, 10-80, 2-60`).
- **Mini‑jeux** (qui suis‑je, juste prix, pyramide, sondage) : champ « ⏱ Temps pour répondre » ; compte à rebours sur l'écran et les téléphones, révélation automatique à la fin.
- **Programme** : les petits ronds ●●○○ après le nom d'un jeu = nombre de manches ; ● coloré = déjà jouée, ○ = à venir.
- **Prévision de soirée** : barres 🟦 bleu = calme (< 50), 🟨 jaune = moyen (50‑67), 🟧 orange = chaud (≥ 68).
- **Roue de la chance** : champ « Nombre de tirages » (0 = illimité). L'écran affiche « Tirage 2 / 5 ● ● ○ ○ ○ » (ou « N tirage(s) effectué(s) » sans limite) ; au dernier tirage la roue se bloque. Les ronds du programme se colorent à chaque tirage.

### Manches + temps par manche pour (presque) tout
- **Tous les jeux** (mot mêlé, chaîne de mots, escape, pendu, memory, bingo musical, loto, karaoké, loup-garou, chaises, morpion, duel, course, imposteur, menteur, réflexe, chrono, tapotage, action ou vérité, time's up) : champs « Nombre de manches » et « ⏱ Temps manche par manche » (`60, 45, 30` : la dernière valeur se répète). Pour les jeux à moteur libre, une manche = la partie recommence (nouveau mot, nouvelle grille…) et les points s'additionnent ; bouton « ⏭ Manche suivante » côté animateur. Imposteur/menteur : le temps règle le débat.
- **Casinos** (roulette, blackjack, pile ou face, plus ou moins, dés) et **animations participatives** (sur mesure, prédictions libres, histoire, mur de messages) : mêmes champs ; chaque manche est une session chronométrée (s'il y a plusieurs questions, la manche suivante passe à la question suivante).
- **Enchères** : nombre de lots et temps par lot (déjà là). **Classement des fortunes** : pas de manches (simple affichage).
- **Durée estimée** : tient compte du nombre de manches et des temps.
- **Tuiles de l'animateur** : une tuile qui grandit (ex. le programme quand tu ajoutes un jeu) pousse vers le bas celles qui sont en dessous dans sa colonne ; si elle rétrécit, elles remontent. Les positions que tu as placées à la main restent le point de départ.
- **Tuiles** : la position mémorisée d'une tuile ne dépend plus du nombre affiché dans son titre (« Programme de la soirée (12) ») : ajouter un jeu ne la fait plus sauter tout en bas.
- **Pause avec diaporama** : dans « ☕ Pause après » (et dans les réglages d'une pause), coche ce qui doit défiler : photos du mur et du photomaton, dessins et photos des jeux (ex. « Dessine et devine »), livre d'or, dédicaces, et le **dossier du diaporama** (images que tu ajoutes toi-même avec « 📁 Ajouter des images »). Rien ne passe deux fois, même d'une pause à l'autre : seules les images pas encore montrées sont prises (« ↺ Revoir aussi ce qui est déjà passé » remet à zéro). La durée par image est calculée : durée de la pause ÷ nombre d'images (3 à 20 s) ; s'il y a trop d'images pour la pause, les premières passent et le reste est gardé pour la pause suivante ; on peut aussi fixer les secondes à la main. Seul ce qui est validé et « sur l'écran » défile. Le diaporama lit les copies gardées par le serveur (pas ton PC).
- **Un dossier du PC par type d'envoi** (onglet 📋 Préparer › 🛟 Sécurité, carte « 💻 Copie sur mon PC » en bas de page ; raccourci dans la fenêtre « Pause après », Chrome / Edge) : photos, livre d'or, dessins, images de l'animateur, autres. Chaque type peut avoir son propre dossier ; sans dossier propre, il va dans le dossier général, rangé par type. Un dossier peut demander à être ré-autorisé après un redémarrage.
- **Temps restant de la pause sur le téléphone de l'animateur** : pendant une pause, un bandeau fixe en haut de l'écran (quel que soit l'onglet) affiche « ☕ Pause — il reste 4:32 » ; il passe en orange sous 1 minute (vibration + message) et le titre de l'onglet affiche aussi le décompte. Le bandeau disparaît quand la pause se termine.
- **Alertes de fin de pause pour l'animateur, même téléphone en veille** : pendant une pause, le bandeau garde l'écran allumé (si le navigateur le permet) et, à 1 minute, 30 s, 15 s, 5 s et à la fin, le téléphone vibre, bipe et annonce à voix haute (« Trente secondes… »). Pour être prévenu **téléphone verrouillé**, appuie une fois sur « 🔔 Activer l'alerte même téléphone verrouillé » (dans le bandeau de pause, ou dans Outils › « Alertes pour toi ») : le serveur envoie alors une notification à chaque seuil. Sur iPhone, ajoute d'abord le site à l'écran d'accueil.
- **📱 QR « décompte de pause » pour l'animateur** : pendant une pause, le bandeau du haut a un bouton « 📱 QR » (aussi dans la fenêtre « Pause après » et dans Outils › « Alertes de pause sur mon téléphone »). Scanne-le une seule fois avec ton téléphone : la page `pause.html` affiche le décompte de chaque pause en grand (vert, orange à 1 min, rouge à la fin), garde l'écran allumé, bipe / parle / vibre à 1 min, 30 s, 15 s, 5 s et à la fin, et propose « 🔔 Prévenir même téléphone verrouillé » (notification). Le QR contient une clé propre à la soirée ; un mauvais QR est refusé.

### 🎧 Exemple prêt à copier (Windows)
Le fichier **`lancer-virtualdj.bat`** (à côté de `vdj-bridge.js`) sert d'exemple : ouvre-le avec le Bloc-notes, remplace une fois `SOIREE`, `CODE` et `VDJPASS` (le site, `relais`, le port 80 sont déjà remplis), enregistre, puis **double-clique** dessus avant la soirée. Garde la fenêtre noire ouverte. Équivalent en une ligne :
`node vdj-bridge.js --url https://animo-0wh4.onrender.com --event AB12 --login relais --code MOTDEPASSE-ANIMO --vdj-port 80 --vdj-pass MOTDEPASSE-PLUGIN`
- Sur la ligne d'une pause du programme, « 🎧 ▶ au début · ⏹ à la fin » rappelle que VirtualDJ sera piloté ; pendant la pause, le bandeau du haut indique si le relais est connecté 🟢 ou non 🔴 (avec le nombre d'ordres en attente).

- Programme : pour un jeu avec une banque de questions (ex. Quiz cinéma 200 questions), la ligne affiche « 10 manche(s) · 200 questions en réserve » et les ronds ●○ comptent les manches réellement jouées (10), pas les 200 questions.

- VirtualDJ : dans Animations › Musique, bouton « 🎧 Connecter VirtualDJ » (Pendant › Soirée › Musique en cours). On saisit seulement le port et le mot de passe de VirtualDJ ; le site et le code de soirée sont remplis tout seuls. « Connexion » télécharge `lancer-virtualdj.bat` (clé de la soirée incluse, pas de compte « relais » à créer) : double-clic, fenêtre noire laissée ouverte. Le voyant passe au vert dans la fenêtre. Nécessite Node.js sur le PC de VirtualDJ. `vdj-bridge.js` accepte `--key` (clé) à la place de `--login/--code`, et est téléchargeable sur `/vdj-bridge.js`.
- Checklists : trois listes dans Préparer › Outils/Sécurité : « 1 · Préparer la soirée », « 2 · Juste avant d'ouvrir », « 3 · Fin de soirée ». Cochées à la main (ou automatiquement quand Animo sait : programme, buvette, dossier PC, sauvegarde, VirtualDJ, batterie), mémorisées par soirée.
- Crayon ✏️ : formulaire simplifié. Emoji replié derrière un bouton, « Comment ça marche ? » replié, réglages principaux en haut (manches, temps, points) et le reste dans « Plus d'options », questions repliées en une ligne (clic pour ouvrir) avec recherche et « Tout ouvrir / replier ».

## Nouvelle organisation de l'écran animateur (par moment, puis par thème)
Barre du haut : **📋 Avant · 🔴 Pendant · 📊 Après · 🍹 Buvette · 🏆 Sport**. Dans « Avant » et « Pendant », chaque thème regroupe au même endroit tout ce qui le concerne (réglages ET commandes en direct) :
- **🎵 Musique** : Musique en cours / VirtualDJ (🎧 Connecter VirtualDJ), Karaoké et demandes DJ, Playlist du DJ, Bibliothèque de morceaux.
- **🎯 Jeux** : Mini-jeux express, Bataille navale, Pronostics, Objectifs en direct, Explication des jeux, Mode enfants.
- **📸 Écran & photos** : Ambiance, Mise en page de l'écran projeté, Médiathèque du PC.
- **👥 Équipes & public** : Équipes, Check-in, Chasse au trésor, Plan de table, Menu, Billetterie, Vote, Questions, Cagnotte, Compte à rebours, Envois des invités.
- Avant seulement : **📋 Programme** (programme, sponsors, planning, pauses, lots), **⚙️ Réglages** (nom, thème, liens & QR, outils), **🛟 Sécurité & checklists**.
- Pendant seulement : **🏠 Soirée** (le jeu en cours, programme, joueurs, aperçu écran, assistant) et **📣 Envois** (message, image, son, emojis, défilement, notification).
La même page « Musique » (ou « Jeux », etc.) est accessible depuis Avant et depuis Pendant : c'est volontaire, pour ne plus chercher à deux endroits. Les anciens emplacements (Préparer, Direct, Animations) dans les paragraphes ci-dessus correspondent maintenant à ces thèmes.
- « Pendant › 🏠 Soirée » contient, à côté des Animations rapides : Mini-jeux express, Pronostics, Bataille navale par équipes et Musique en cours (VirtualDJ, bouton 🎧 Connecter VirtualDJ). Ces quatre cartes ne sont qu'à cet endroit.
- Jeux, Musique et Écran & photos sont uniquement dans « Pendant » (réglages et commandes ensemble). « Avant » contient Programme, Équipes & public, Réglages, Sécurité & checklists.
- Sélecteur « Ajouter un jeu » : chaque jeu affiche un badge d'ambiance (😌 Calme · 🔥 Ambiance moyenne · 🔥🔥 Animé · 🔥🔥🔥 Très animé, calculé comme les prévisions d'ambiance), « ✔ Déjà au programme : N fois » (ou « Pas encore programmé ») et la complexité des règles. Les anciens petits ronds ●○○○ étaient ce niveau de complexité.
- Toutes les tuiles ont maintenant la flèche ▾ pour se replier (en plus du déplacement et du redimensionnement via 🔒 Tuiles).

## 🗝 Escape games (nouvelle rubrique)
- Page d'accueil → bouton **🗝 Escape games** (`/escape`) : liste des jeux. Chaque jeu se lance sur la TV (`/escape/<jeu>/`), un code à 4 lettres + QR s'affiche, les joueurs rejoignent depuis leur téléphone (ou saisissent le code sur `/escape`).
- Jeu n°1 : **L'Héritage de la Résistance** (15 jours d'énigmes). Fonctionne sans aucune dépendance (même serveur Animo, temps réel par SSE).
- Les **réponses sont dans `escape-vercors.js`** (jamais envoyées aux téléphones) → garde le dépôt GitHub **privé**.
- Les images/sons sont regroupés dans **un seul fichier** `escape-vercors.pack` (≈ 21 Mo) + `escape-vercors.json` : ça évite la limite de 100 fichiers par envoi GitHub.
- Ajouter un jeu : `node escape-pack.js <id> <dossier-images> <assets.json>`, créer `escape-<id>.js` (modèle : `escape-vercors.js`), ajouter `<id>` à `GAME_IDS` dans `escape.js`.
- Test : `node test_escape.js`.

## 🕵️ Missions secrètes programmables + 🔮 Prévision
- « Missions secrètes » est maintenant un jeu du sélecteur (catégorie animations) : on peut le mettre au programme.
- La carte **🔮 Prévision de la soirée** (baromètre d'ambiance) est de retour dans **Avant › Programme** (elle n'apparaît que si le programme contient des éléments).

## 🗝 Escape games dans la soirée
- **Quatre jeux** : L'Héritage de la Résistance, **Station Aurore** (60 min d'oxygène), **Le Dossier 404** (enquête de bureau : photos, mails, enregistrements, cadenas, accusation finale) et **La station Icare** (IA défaillante, 45 min d'oxygène, énigmes binaires). Station Aurore, Dossier 404 et Icare répartissent des informations secrètes entre les téléphones : ils se jouent tous ensemble ou équipes contre équipes (le « chacun pour soi » n'est proposé que pour L'Héritage de la Résistance).
- Dans le sélecteur de jeux, un onglet **🗝 Escape games** les regroupe : tu les **ajoutes au programme** ou tu cliques sur **🗝 Escape games** dans **Pendant › Soirée › Animations rapides** : la liste s'ouvre et tu lances celui que tu veux. Tu choisis celui que tu veux, quand tu veux.
- Au lancement, les invités **déjà connectés** reçoivent la question **« Tu participes ? Oui / Non »** (c'est une case à cocher dans les réglages du jeu, cochée par défaut : tu peux la décocher pour embarquer tout le monde directement). Ceux qui disent oui voient le jeu sur leur téléphone (pas de code à saisir, leur pseudo est repris) ; les autres regardent la TV ; l'écran géant affiche l'histoire et les documents. Ils jouent seuls ou à plusieurs autour d'un téléphone ; ce sont eux qui saisissent les réponses : dès qu'une bonne réponse est tapée, l'équipe passe à l'étape suivante (toi, tu lances le jeu et tu peux donner des indices).
- Toi, tu pilotes avec les boutons de commande : ▶ Lancer, 💡 Indice, ▶ Énigme suivante, ⏭ Passer, ◀ Revenir. Le petit ✕ en haut du téléphone masque le jeu sans l'arrêter.
- Hors soirée, la rubrique `/escape` reste utilisable seule (code à 4 lettres + QR).
- Ajouter un 3ᵉ jeu : voir plus haut + créer ses fichiers `escape-<id>-tv.js / -play.js / -common.js / .css`, l'ajouter à `GAME_IDS` (escape.js) et au catalogue (catalog.js, clé `escape-<id>`, et engines2.js).
- Dans la soirée, une fois le jeu lancé, l'**écran géant n'affiche que l'avancée** : « Zoé a résolu l'étape 1 : … », étape en cours, étapes à venir, indices donnés, liste des joueurs (et le chrono d'oxygène pour Station Aurore). L'histoire et les documents restent sur les téléphones. Le final (photos) s'affiche en grand à la fin.

## 🏁 Escape games : trois modes (choisis par l'animateur)
Dans les réglages du jeu (crayon ✏️ sur l'escape game du programme) :
- **🤝 Tous ensemble** : une seule progression pour tout le monde (mode par défaut, pilotable avec les boutons).
- **🏁 Équipes contre équipes** : chaque équipe de la soirée a sa propre progression, au même escape game. Les équipes sont celles de la soirée (nombre et composition dans **Équipes & public**) ; il en faut au moins 2, sinon le jeu se joue tous ensemble. Les joueurs sans équipe forment « Sans équipe ».
- **🏁 Chacun pour soi** : chaque joueur avance seul (L'Héritage de la Résistance uniquement ; Station Aurore demande d'échanger les informations secrètes).
- Dans les modes course : tu lances d'un clic (🏁 Lancer la course), l'écran géant affiche le classement en direct (barres de progression par équipe/joueur, médailles à l'arrivée). Les points de la soirée sont attribués dans l'ordre d'arrivée : 100 % / 60 % / 30 % / 15 % des points réglés dans le jeu (50 par défaut).
- Le bouton « Recommencer la course » remet tout à zéro.

## 🔄 Changer le code et le QR code de la soirée
- **Avant › Réglages › Liens & QR code › 🔄 Changer le code et le QR code** : la soirée reçoit un nouveau numéro et un nouveau QR code.
- L'ancien QR code ne permet plus de s'inscrire (message « Ce QR code n'est plus valide »). Les invités déjà inscrits et non exclus restent connectés. Les joueurs exclus ne peuvent pas revenir.
- Pour repartir vraiment de zéro (nouvelle soirée sans personne), crée une nouvelle soirée (ou duplique-la) : les joueurs de l'ancienne ne sont pas repris.

## Ajouter un escape game de la nouvelle génération (Dossier 404, Icare…)
`node escape-pack.js <id> <dossier-images> <assets.json>` puis créer `escape-<id>.js` (copie de `escape-dossier404.js`), l'ajouter à `GAME_IDS` (escape.js), au catalogue (catalog.js) et à engines2.js. Ces jeux partagent les fichiers `escape-v2-*.js` et `escape-v2.css`.


### Exclus : effacer de la liste
Dans la carte Joueurs, chaque exclu a « 🗑 Effacer » (et « Effacer tous les exclus » s'il y en a plusieurs). Ils disparaissent de la liste mais restent bloqués ; « Réintégrer » les remet en jeu tant qu'ils sont affichés.

### Messages à l'écran : taille et emplacement
Quand l'animateur valide un message d'invité (« ✔ Afficher en grand ») ou envoie un message (carte « Envoyer un message » ou bouton « 📺 En grand » sur un message du chat), il choisit : taille (petite → énorme), emplacement (9 positions), cible (écran + téléphones / écran seul / téléphones seuls) et durée. Le nom de l'auteur est affiché au-dessus. « ✔ Chat seul » garde l'ancien comportement.

### 8 nouveaux escape games (3e génération)
Casse numérique 💾, Le labyrinthe des souvenirs 🧠, Le trésor des Templiers ⚔️, L'archimage disparu 🧙, Le dernier bunker ☢️, La machine à remonter le temps ⚙️, Opération Orsatech 🕶️, La statuette maudite 🗿. Ils apparaissent dans « 🗝 Escape games » (picker et tuile « Animations rapides ») comme les autres : tous ensemble, équipes contre équipes (et chacun pour soi pour le labyrinthe, sans informations secrètes).
- Histoire et réponses : `escape-more.js` (un seul fichier pour les 8). Images et sons de tous les jeux « v2 » : `escape-v2.pack` + `escape-v2-2.pack` (≤ 10 Mo chacun) + `escape-v2.json` (un paquet partagé, bruitages dédoublonnés) — reconstruction : `node escape-pack.js v2 dossier404=<dossier> icare=<dossier> casse=<dossier> …`.
- Nouvelles interactions sur téléphone (dans `escape-v2-common.js`) : câbles à relier, roues à symboles, glisser-déposer, boussole, faux site web, flux chiffré en direct, exploration de pièces, photo recto/verso ou jour/nuit. Chrono visible sur le téléphone, éclair rouge sur erreur.
- Les réponses sont dans `escape-more.js` : garder le dépôt GitHub **privé**.

### 📚 Bibliothèque de questions (`library.json`)
12 400 questions prêtes à jouer en 28 séries : 16 thèmes de quiz (400 questions chacun, 3 niveaux), « Que s'est-il passé cette année-là ? », vrai/faux, avant/après, le plus proche, remettre dans l'ordre, quitte ou double, qui de nous, tu préfères (et une série 18+), action ou vérité (20 thèmes), qui a dit ça, dessine et devine.
- Avant › Programme › « 📚 Bibliothèque de questions » : choisir une série, le nombre de questions, la difficulté (ou « progressif » facile → difficile) et le thème, voir des exemples, puis l'ajouter au programme. Dans l'éditeur d'un jeu : « 📚 Ajouter depuis la bibliothèque ».
- Les questions déjà tirées dans une soirée ne reviennent pas avant la fin de la série (« ♻️ Tout remettre en jeu » pour repartir de zéro).
- Les réponses ne sont pas vérifiées une par une : relire avant une soirée importante.

### Comptes, avis, aide
- **Animateur indépendant** (👥 Comptes › rôle « Animateur indépendant ») : ne voit, ne modifie et ne sauvegarde que **ses** soirées. L'animateur principal voit tout. Les anciennes soirées (sans propriétaire) restent au principal.
- **Avis des invités** : sur la page récap (`/recap.html`), 1 à 5 étoiles + commentaire (un avis par navigateur, modifiable). La note moyenne apparaît dans 📊 Historique (colonne Avis, avec la répartition et les commentaires).
- **🆘 Aide** : conseils rapides + formulaire (panne, question, idée, facturation). L'animateur principal lit les demandes dans « 📥 Demandes reçues » (avec version du navigateur et état du serveur). Variable facultative `SUPPORT_EMAIL` : adresse affichée dans l'aide.


Les codes d'accès (animateur, co-animateur, collègues) font **6 caractères minimum** (les anciens codes plus courts continuent de fonctionner jusqu'à leur changement).


### ✨ IA, 🌍 partage, 📄 rapport, 🏢 marque, ☁️ nuage de mots, 🙋 questions du public
- **Générer des questions avec l'IA** : dans l'éditeur d'un quiz (et des autres jeux de questions), bouton « ✨ Générer avec l'IA » : thème + précisions (prénoms, anecdotes) → aperçu à relire → ajout. Il faut une clé dans Render › Environment : `ANTHROPIC_API_KEY` (Claude), `OPENAI_API_KEY` (ChatGPT) ou `GEMINI_API_KEY` (Gemini) ; le fournisseur est détecté d'après la clé présente, ou imposé par `AI_PROVIDER` (`anthropic`, `openai`, `gemini`). Pour changer de modèle : `AI_MODEL` (défauts : `claude-sonnet-5-5`, `gpt-5.4-mini`, `gemini-3.5-flash` — si l'IA répond « 404 », le modèle est retiré : mets le nom d'un modèle actuel du fournisseur). `AI_URL` permet d'utiliser un serveur compatible. Autre réglage : `AI_PER_HOUR` (générations par animateur et par heure, défaut 30). Sans clé, le bouton explique quoi faire. Les questions sont nettoyées (indices, doublons, balises) mais **l'IA peut se tromper : toujours relire**.
- **Quiz des autres animateurs** : « 🌍 Partager ce quiz » (3 questions minimum, 30 partages max par compte) et « 🌍 Quiz des autres animateurs » pour les réutiliser. Un quiz signalé par 3 animateurs est masqué ; l'auteur ou le compte principal peut le retirer.
- **Rapport de soirée** : onglet Après › Exports › « 📄 Rapport de soirée » : page A4 (classement, équipes, déroulé et participation, enquête, avis, photos) aux couleurs et au logo de la marque, à imprimer ou enregistrer en PDF.
- **Marque** : en plus du logo et de la couleur, un **fond d'écran** (écran TV et téléphones) dans Avant › Réglages.
- **Nuage de mots** et **Questions du public** : deux nouvelles animations (catégorie « Les invités répondent »). Le nuage regroupe « Fête » et « fete » ; les questions du public se votent (👍), l'animateur valide, met à l'écran et marque « répondu ». Le nuage est aussi un affichage possible des animations sur mesure.
- **Mode daltonien** (réglages du téléphone, ou `?cb=1` sur l'adresse de l'écran) : palette adaptée + symboles ✔ ✖.
- **Pages légales** : `/legal.html` (mentions, CGU, RGPD, dossier organisateurs, texte pour les invités) : **modèle à compléter (passages surlignés) et à faire relire par un juriste**. Variable facultative `RETENTION_DAYS` : supprime automatiquement les soirées terminées depuis plus de N jours (photos et sons compris).
- Si `DATA_DIR` n'est pas accessible (ex. `/data` sans disque Render), le serveur démarre quand même sur un dossier temporaire et le signale dans les journaux : les données sont alors perdues à chaque redémarrage.
- Tests : `node test_pro.js`.

### 🕵️ Missions secrètes : réglages de l'animation
Dans Avant › Programme, ouvre l'animation « Missions secrètes » (✏️) : **tes missions** (une par ligne ; vide = celles déjà enregistrées, sinon les missions par défaut), **les points**, et **qui reçoit** : tous les invités, **une équipe**, ou **N invités tirés au sort**. Chaque destinataire reçoit une mission différente (tant qu'il y en a assez) ; les autres voient « Pas de mission pour toi cette fois ». Le bouton « 🕵️ Missions secrètes » de l'écran Pendant envoie toujours une mission à tout le monde. Tests : `test_pro.js`.

### ⚡ Animations rapides réglables
Les boutons de « 🎁 Animations rapides » (Roue, Tombola, Pause buffet, Défi du jour, Tournoi, Tableau de marque, Action ou vérité, Escape games, Missions secrètes) et « ➕ Jeu libre » ouvrent maintenant une fenêtre avec **tous les réglages du jeu** (les mêmes que dans le Programme), pré-remplis avec **tes derniers réglages** (gardés sur cet appareil), puis « 🚀 Lancer maintenant ». Le serveur ne retient que les champs prévus par le jeu. Seul « Mode secours » garde sa question simple (le message à afficher).

## ☑ Banques : tu en mets autant que tu veux, tu coches, seul le coché est joué
- **Questions / manches de tous les jeux** (quiz, vrai/faux, ordre…) : une case par question, compteur « N cochées sur M », recherche, « Tout cocher / décocher », « Cocher les résultats » de la recherche, « 🎲 N au hasard », « Supprimer les décochées ». Jusqu'à 2000 par jeu. Tout décoché = toutes sont jouées (jamais de jeu vide).
- **Listes de réglages** (missions secrètes, cases de la roue, lots de la tombola/enchères, mots, catégories) : même panneau, avec zone « coller des centaines de lignes ». Présent aussi dans la fenêtre « 🚀 Lancer maintenant » des Animations rapides.
- **Import Excel / CSV / TXT** dans chaque banque (bouton « 📥 Importer un fichier », 1re colonne = un élément, case « 1re ligne = titres »). Pour les questions complètes (réponses, bonne réponse…), utilise « Importer un fichier Excel ou CSV » de l éditeur (modèle téléchargeable).
- Test : `node test_bank.js`.
- **Un texte unique (Défi du jour, message de pause, thème photo…)** : même banque mais « un seul coché à la fois » (le coché est celui envoyé).
- **Préparer sans lancer** : dans « Animations rapides » (missions, roue, tombola…), « 💾 Enregistrer pour plus tard » garde tes listes importées et tes cases cochées **dans la soirée** (côté serveur, retrouvées sur tout appareil). Le soir J : ouvre le bouton, ajuste les cases, « 🚀 Lancer maintenant ». « Effacer la préparation » remet à zéro.

## 🛠 Ajustements proposés (Prévision de la soirée)
Sous la prévision, des propositions applicables en un clic : ajouter des pauses (plus de 75 min sans pause), commencer par un jeu qui met l'ambiance, finir sur un temps fort, casser 3 jeux calmes d'affilée, mettre de côté les jeux les plus calmes si le programme dépasse la durée prévue. « Tout appliquer » ou un par un ; annulable avec « Annuler ».
- **Régie « Pendant »** : l animateur voit maintenant la question affichée aux joueurs (et les choix A/B/C/D avec la bonne réponse en vert), pas seulement la réponse.

## 🎯 Composer « X comme ça, X comme ça » (tous les jeux à contenu)
Chaque question garde sa **série** (nom de la série de la bibliothèque, « ✨ IA », quiz de la communauté, ou nom du fichier Excel/CSV importé ; sinon « (Mes questions) »). Dans l'éditeur du jeu, le bloc « 🎯 Composer » liste les séries avec le nombre disponible et un champ « à jouer » : « 🎯 Composer ma sélection » coche ce nombre au hasard dans chaque série et décoche le reste. Tu peux répéter les imports/tirages pour mélanger autant de séries que tu veux. Pense à régler « Combien de manches ? » au total voulu.

## 🏦 Ma banque (import en nombre, tirage « X de chaque série »)
- Bouton « 🏦 Ma banque (mes fichiers) » dans Programme : importe des dizaines de fichiers Excel/CSV d'un coup. Chaque fichier est reconnu automatiquement par ses colonnes (quiz, vrai/faux, avant/après, le plus proche, ordre, qui de nous, tu préfères, dessine, qui l'a dit, time's up, action ou vérité). Colonne « Série » (sinon « Thème », sinon nom du fichier) = rangement. Jusqu'à 40 000 par format, sans alourdir la soirée ; doublons ignorés.
- Dans un jeu (✏️) : « 🏦 Ma banque — tirer au moment de jouer » → « 5 de Cinéma + 5 de Musique » (tirés au lancement, jamais deux fois la même dans la soirée) ; « 🔎 Chercher dans ma banque » pour cocher des questions précises.
- Action ou vérité : une carte contient maintenant l'ACTION et la VÉRITÉ ; l'invité tiré au sort choisit et reçoit le texte correspondant (anciennes cartes {type, texte} toujours acceptées).
- Colonne « Série » acceptée aussi dans l'import d'un jeu ; « Composer » regroupe par série ou, à défaut, par thème.

## ☑ Précisions (cases, séries, niveaux)
- **Décocher** exclut vraiment : seules les questions cochées sont jouées (+ celles tirées de « Ma banque »). Si rien n'est coché et rien n'est tiré, le lancement est refusé avec un message clair.
- **Composer** : par série, tu fixes « X faciles, X moyens, X difficiles » ; clic sur le nom d'une série (ou menu « Afficher ») = on ne voit que ses questions, avec le niveau (🟢🟡🔴) sur chaque question ; filtre par niveau ; liste paginée pour les grosses séries.
- **Ma banque** : même chose au moment du tirage (« 3 faciles + 2 difficiles de Cinéma »).
- **Pierre-feuille-ciseaux** : les choix et les résultats s affichent en dessins (pierre, feuille, ciseaux) au lieu du texte, sur téléphone et écran géant.
- **« Que mettre après ? »** : propositions variées (une seule par famille de jeu, plus de série de quiz thématiques identiques).
- **« Qui de nous… ? »** : liste refaite pour tout public (plus de mariage, couple, enfants ni drague) : 500 questions, bibliothèque et fichier d import.
- **« Qui ici… ? »** : nouvelle liste (230 questions, 8 séries) pour des invités qui ne se connaissent pas (premières impressions, films, survie, talents, ambiance). L ancienne liste devient « Qui de nous… ? (entre amis) ».
- **Ronds de manches** : La bombe a maintenant un champ « Nombre de manches » (une bombe par manche, 0 = jusqu au dernier survivant) ; les ronds du programme comptent aussi les champs « Nombre de manches » propres à chaque jeu (tapotage, etc.).
- **Majorité** : 2 listes dans la bibliothèque (tout public 100 q. ; sexy 18+ 93 q., avec confirmation adulte) + fichiers 14a/14b à importer.
- **Ronds du programme** : jusqu à 20 manches en ronds, au-delà un compteur « ● 3/25 ».
- **Action ou vérité** : le nombre de manches affiché dans le programme suit le champ « Nombre de tours » (0 = auto, 12 max).
- **Missions secrètes** : réglage « Temps pour accomplir (minutes) » ; compte à rebours sur le téléphone de l invité et liste « Missions en cours » (avec chrono) côté animateur ; champ aussi dans l onglet Missions.

## Fiabilité et sécurité (24/12/2026)
- **Sauvegarde GitHub** : relit les fichiers de plus de 1 Mo ; si la relecture échoue, la sauvegarde existante n'est jamais écrasée (les nouvelles données vont dans `…-secours.json`) ; une copie par jour de semaine (`…-lundi.json`…) ; envoi immédiat quand Render arrête le service ; toutes les 45 s pendant une soirée en direct.
- **Reprise** : après un redémarrage, tous les jeux reprennent à la même question, avec les réponses, les points et le chrono.
- **Buvette** : chaque vente ou recharge porte un numéro unique, une coupure ne débite plus deux fois. Scan des QR aussi sur iPhone (`jsqr.js`, licence Apache-2.0), idem à l'entrée.
- **Code de retour** : pour reprendre sa place sur un autre téléphone, le joueur tape son pseudo et son code à 5 caractères (onglet « Moi »). L'animateur le voit avec le bouton 🔑 de la liste des joueurs. Le n° de ticket ne suffit plus.
- **Accès** : essais de mot de passe limités par compte, inscriptions limitées à 120 par minute et par soirée, connexion animateur expirée après 30 jours sans activité.
- Tests : `node test_reprise.js`.


## Logiciels de DJ (Serato, rekordbox, Traktor, djay, DJUCED, Mixxx…)
Musique › « Choisir » (ou « Changer de logiciel ») : le mode d'emploi de chaque logiciel est dans l'application, avec un fichier prêt à lancer.
- VirtualDJ garde son relais `vdj-bridge.js` (lecture, pause, Automix). Les autres passent par `dj-bridge.js`, en lecture seule.
- Serato 4/5, djay et Mixxx demandent Node.js 22.13 ou plus récent (24 conseillé).
- rekordbox et les autres : le morceau se choisit à la main dans « Qu'est-ce qui passe ? », ou se lit dans un fichier texte.
- Le format des fichiers djay, DJUCED et Serato 3 suit le projet libre What's Now Playing (licence MIT, © 2020-2021 Ely Miranda, © Allen Wittenauer).
