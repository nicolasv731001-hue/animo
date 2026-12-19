# 🎉 Animo — plateforme d'animation

Un seul site, un seul déploiement Render (Node 18+, aucune dépendance) :

| Outil | Adresse | Usage |
|---|---|---|
| Accueil | `/` | choix de l'outil, accès « Mon événement » |
| 🏆 **Tournoi Pro** | `/tournoi` | tournois complets, planning, écran projeté, spectateurs |
| 📟 **Panneau de marque** | `/panneau/` | un match en direct : score, chrono, animations, sons, 43 sports |
| 🎯 **Quiz Buzzer** | `/quiz/` | quiz sur téléphones (buzzer, A B C D), fonctionne aussi sans internet |
| 🎱 **Loto live** | `/loto/` | loto en ligne ou en salle, écran projeté, QR code |
| 🎉 **Mode soirée** | `/soiree/` (téléphones), `/soiree/ecran`, `/soiree/regie/<clé>` | playlist d'activités, thème commun, sponsors, classement général, bilan PDF |
| 🔑 **Mon événement** | `/evenement/<PANNEAU_KEY>` | tous les liens secrets et QR codes sur une page |

## Lancer en local
```
node server.js        # http://localhost:3000
node engine.test.js   # tests du moteur de Tournoi Pro
```
Sans internet (soirée sans réseau) : lancez `DEMARRER-Windows.bat` ou `DEMARRER-Mac.command`, connectez PC et téléphones au même Wi-Fi (voir `quiz-SOIREE-SANS-INTERNET.txt`).

## Publier (GitHub + Render)
1. Poussez tous les fichiers sur GitHub : le projet est **à plat, sans aucun sous-dossier**. Les fichiers d'un module portent son nom en préfixe (`panneau-…`, `quiz-…`, `soiree-…`).
2. Render → *New Web Service* (ou *Blueprint*) ; `render.yaml` est reconnu.
3. Variables d'environnement à ajouter :

| Variable | Rôle |
|---|---|
| `PANNEAU_KEY` | clé d'organisateur : console du panneau `/panneau/admin/<clé>` et page `/evenement/<clé>` |
| `PANNEAU_AIDE_KEY` | (facultatif) lien du 2ᵉ animateur |
| `GITHUB_TOKEN`, `DATA_REPO` | sauvegarde sur un dépôt GitHub **privé** (droit *Contents : Read and write*) ; le quiz les utilise déjà pour ses comptes |
| `ADMIN_CODE` | (quiz) code admin des comptes, 12 caractères minimum |
| `SIGNUP_CODE` | (loto, facultatif) code exigé pour créer un compte animateur |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | (loto, facultatif) base Redis à la place du fichier |

## Sauvegarde GitHub
Render gratuit efface le disque à chaque redémarrage. Avec `GITHUB_TOKEN` + `DATA_REPO`, les tournois, l'état et les clés du panneau, la soirée du quiz et les données du loto sont envoyés dans le dossier `plateforme/` du dépôt (au plus une fois par minute) et **restaurés au démarrage**. Le dépôt doit être privé : il contient des liens de contrôle. Sans ces variables, rien ne change (données sur le disque du serveur).

## Mode soirée
La **régie** (`/soiree/regie/<PANNEAU_KEY>`) enchaîne les activités d'un bouton :
- **Programme** : tournoi, match du panneau, quiz, loto, sponsors, classement, pause. Pour le tournoi, le quiz et le loto, on choisit l'élément déjà créé dans une liste. *Suivant ▶* lance une **transition** (« Prochaine activité », compte à rebours, QR code pour rejoindre) puis l'écran bascule seul sur l'écran projeté de l'activité. Sponsors, pause et classement peuvent s'enchaîner seuls (durée en secondes).
- **Habillage commun** : nom, logo et deux couleurs, appliqués à l'écran de la soirée (en-tête, transitions, sponsors, classement) et à l'appli des téléphones. Les outils eux-mêmes (panneau, quiz, loto, tournoi) gardent leur propre style à l'intérieur du cadre.
- **Classement général** : par pseudo. Quiz : points par rang (10, 7, 5, 3, 2 par défaut) + participation ; loto : points par phase gagnée ; bonus manuels. Tout est réglable dans la régie. Les tournois (équipes) sont dans le bilan, pas dans ce classement.
- **Sponsors** : logo, nom et texte ; chaque passage à l'écran est compté.
- **Appli téléphones** (`/soiree/`) : installable (Android : bouton « Installer » ; iPhone : Partager → Sur l'écran d'accueil). Elle montre l'activité en cours avec un gros bouton pour la rejoindre, le programme et le classement.
- **Bilan** (`/soiree/bilan/<clé>`) : un seul document imprimable (bouton « Imprimer / enregistrer en PDF ») avec classement général, résultats du tournoi, gagnants du loto, scores du quiz et passages des sponsors.

## Test automatique
```
node test-charge.js        # simule 10 téléphones sur le panneau, le quiz, le loto, un tournoi et le mode soirée
node test-charge.js 60     # même chose avec 60 téléphones
BASE=https://mon-site.onrender.com PANNEAU_KEY=... node test-charge.js   # teste le site en ligne
```

## Panneau de marque : adresses et liens secrets

Le code PIN est remplacé par des **liens secrets** (comme les liens de contrôle de Tournoi Pro) :

| Page | Adresse | Qui |
|---|---|---|
| Spectateurs | `/panneau/` | public, via QR code |
| Projection | `/panneau/ecran` | 2ᵉ écran |
| Console animateur | `/panneau/admin/<PANNEAU_KEY>` | animateur (ne pas partager) |
| 2ᵉ animateur | `/panneau/aide/<PANNEAU_AIDE_KEY>` | fautes, possession (le lien se copie depuis la console) |

- **Sur Render** : ajoutez les variables d'environnement `PANNEAU_KEY` (obligatoire en pratique) et, si vous voulez, `PANNEAU_AIDE_KEY`. 8 à 64 caractères : lettres, chiffres, `-` et `_`. Exemple : `PANNEAU_KEY=mon-lien-secret-2026` → `https://votre-app.onrender.com/panneau/admin/mon-lien-secret-2026`.
- **Sans variable**, des clés aléatoires sont générées au démarrage et écrites dans les journaux du serveur ; sur Render gratuit elles changent à chaque redémarrage.
- Si vous changez la clé, rouvrez simplement le nouveau lien. Une mauvaise clé donne une page introuvable.
- Le panneau garde son propre module « Tournoi » (console → onglet 🏅 Tournoi) ; il est indépendant des tournois de Tournoi Pro.

## Lancer en local
```
node server.js        # http://localhost:3000  (les liens secrets du panneau s'affichent dans le terminal)
node engine.test.js   # tests du moteur de Tournoi Pro
```

## Publier (GitHub + Render)
1. Poussez le dossier sur GitHub .
2. Render → *New Web Service* (ou *Blueprint*) → ce dépôt ; `render.yaml` est reconnu (start `node server.js`).
3. Ajoutez `PANNEAU_KEY` dans *Environment*.
4. Un seul service, une seule URL pour les deux outils.

Notes : la variante « un seul fichier » (`server-unique.js` / `build-single.js`) n'est plus fournie. Le panneau garde le service éveillé tant qu'il est allumé (⏻ pour l'éteindre).

---

# Détail de Tournoi Pro

Appli de gestion de tournois **en direct** : écran animateur, écran projeté, suivi spectateurs par QR code.
Aucune dépendance (Node 18+).

| Écran | Adresse | Rôle |
|---|---|---|
| Contrôle | `/c/CODE` (clé secrète dans le lien) | l'animateur pilote tout |
| Affichage | `/d/CODE` | vidéoprojecteur / 2ᵉ écran (touche **F** = plein écran) |
| Spectateurs | `/w/CODE` | téléphones, via QR code |
| Rapport | `/r/CODE` | planning, résultats, classements imprimables |

## Lancer en local
```
node server.js        # http://localhost:3000
node engine.test.js   # tests du moteur
```
Tous les fichiers sont dans un seul dossier, sans sous-dossier. Les tournois sont enregistrés à côté sous forme de `tournoi_XXXX.json` (variable `DATA_DIR` pour changer).
```
```
Téléphones sur le même Wi‑Fi : onglet **Partage** → bouton « Utiliser http://192.168… » pour que le QR code pointe vers l'adresse réseau.

## Publier (GitHub + Render)
1. Poussez le dossier sur GitHub.
2. Render → *New Web Service* → ce dépôt (le `render.yaml` est reconnu : build vide, start `node server.js`).
3. Ouvrez l'URL Render : créez votre tournoi, les QR codes utilisent automatiquement cette adresse.

**Variante un seul fichier** : `node build-single.js` → `server-unique.js` contient serveur + pages ; `node server-unique.js` suffit.

## Fonctionnalités
- Sports préréglés (foot, futsal, basket, hand, volley, rugby, hockey, pétanque, baby-foot, ping-pong, tennis, jeux, libre).
- Formats : poules (+ phase finale), championnat, élimination directe, système suisse.
- Points/bonus (victoire large, offensif, défensif, défaite courte), forfaits, critères de départage ordonnables, fair-play.
- Phase finale : têtes de série ou croisé, byes, aller-retour, buts à l'extérieur, tirs au but, petite finale, places 5‑8, repêchés.
- Planning automatique (terrains, durée, pauses, repos minimum), décalage et replanification en un clic.
- Direct : chrono multi-périodes, buts (+1/+2/+3…), buteurs, cartons, annulation, annonces.
- Écran projeté : défilement automatique des scènes, animations but/fin de match, confettis, bandeau défilant, 5 thèmes, taille réglable, podium.
- Spectateurs : onglets, suivi d'équipes avec alertes, règlement, partage.
- Annuler/rétablir, export JSON/CSV, import, duplication, affiche QR imprimable.

## Limites
- Pas de double élimination.
- Les données sont des fichiers sur le disque du serveur : le disque gratuit de Render est éphémère. L'écran de contrôle garde une copie locale et **recrée le tournoi** si le serveur a été remis à zéro (rouvrez le lien de contrôle).
- Le plan gratuit de Render s'endort après inactivité : ouvrez l'appli quelques minutes avant l'événement.
- Le QR code et les polices utilisent des CDN (Internet requis, sinon le lien s'affiche en texte).

## Nouveautés (v2)

| Fonction | Où la trouver |
|---|---|
| Arbitre (buts, cartons, chrono d'un terrain) | Partage → « + Arbitre » → lien `/a/CODE?k=…` |
| Co-animateurs (tous droits sauf clés/suppression) | Partage → « + Co-animateur » |
| Inscriptions en ligne | Paramètres → Inscriptions ; lien `/i/CODE` ; validation dans l'onglet Demandes |
| Score saisi par les capitaines | Paramètres → Inscriptions ; liens personnels dans Partage → Capitaines |
| Double élimination | Paramètres → Phase finale → Type de tableau |
| Joueurs, buteurs, suspensions | Équipes → Joueurs ; Paramètres → Joueurs & suspensions |
| Pronostics, joueur du match, mur de photos | Paramètres → Public interactif |
| Buvette | Paramètres → Menu & buvette |
| Tableau d'affichage par terrain | Partage → Tableaux d'affichage (`/f/CODE?t=1`) |
| Diplômes, affiche podium, affiche QR (PDF) | Partage → Diplômes & affiches (`/p/CODE`) → Imprimer / enregistrer en PDF |
| Sons, jingles, compte à rebours | Paramètres → Sons & compte à rebours (cliquer une fois sur l'écran projeté pour autoriser le son) |
| Appli installable | Page spectateurs → Infos → Installer |
| Palmarès multi-éditions | Données → Éditions & palmarès |

Limites : sur l'offre gratuite de Render le disque est effacé au redémarrage (clés arbitres, photos et pronostics sont perdus ; le tournoi lui-même est restauré depuis l'écran de contrôle). Les photos sont stockées en mémoire/fichier du serveur (80 max).

## Nouveautés (v3)

| Fonction | Où la trouver |
|---|---|
| Feuilles de match imprimables | Partage → Feuilles de match (`/p/CODE?m=sheets`) |
| Retards, échange de deux matchs (+ annonce automatique) | Onglet Matchs, en haut |
| Tirs au but en direct sur l'écran | Onglet Direct → Tirs au but |
| Équipe absente → compte à rebours → forfait automatique | Onglet Direct → Équipe absente / forfait |
| Mode hors ligne (reprise et synchronisation automatiques) | Automatique ; ouvrir une fois la page de contrôle avec du réseau |
| Alertes téléphone (notification push) | Page spectateurs → Mon équipe → Activer les alertes |
| Page « Mon équipe » | Page spectateurs → ⭐ Mon équipe |
| Tirage au sort animé | Onglet Direct → Tirage au sort |
| Commentaire en direct | Onglet Direct → Commentaire en direct |
| Partenaires un par un + statistiques de passages (CSV) | Onglet Affichage |
| Palmarès en PDF ou image PNG | Partage → Palmarès (`/p/CODE?m=history`) |

Alertes push : les clés sont générées au premier démarrage (fichier `vapid.json` dans le dossier de données). Sur Render gratuit elles sont effacées au redémarrage : les spectateurs doivent alors réactiver les alertes. Sur iPhone, l'appli doit d'abord être installée sur l'écran d'accueil.


## Nouveautés de la soirée (v2.1)

| Fonction | Où |
|---|---|
| Panneau comme écran de match de Tournoi Pro (score saisi une fois, remonte au classement) | console du panneau → « 🔗 Match de Tournoi Pro » |
| Télécommande 2e animateur (suivant, tirage, points, validation) | `/soiree/remote/<clé du 2e animateur>` (lien dans « Mon événement ») |
| Mode secours | écran et appli gardent le dernier état connu (bandeau « Connexion perdue ») ; la régie garde une copie locale et propose « Restaurer le programme » |
| Répétition à blanc | régie → « Lancer la répétition » (faux joueurs, tournoi, quiz, loto, sponsors ; rien n'est archivé) |
| Réactions, messages, photos du public | boutons dans l'appli téléphone, `/soiree/photo` ; modération dans la régie ou la télécommande |
| Tirage au sort | activité « 🎁 Tirage » ou bouton de la régie / télécommande |
| Sons communs | régie → « Sons communs » (jingles synthétisés, sans fichier) |
| Modèles de soirée | régie → « Modèles de soirée » |
| Historique et palmarès par année | `/soiree/historique/<clé>` ; archivé au clic sur « Terminer » (fichier `soiree_history.json`, inclus dans la sauvegarde GitHub) |

Les photos validées sont enregistrées sur disque (`soiree_photos*.json`) et sauvegardées sur GitHub avec le reste.

### Plusieurs organisateurs (v2.2)
L'administrateur du site (clé `PANNEAU_KEY`) ouvre `/organisateurs/<clé>` (lien dans « Mon événement ») et crée un espace par organisateur. Chacun reçoit **sa propre page « Mon événement »** avec ses liens et reste isolé des autres :
- sa soirée (`/soiree/o/<id>/…` : écran, appli téléphone, photos, historique, modèles, tirages) ;
- son panneau de marque (`/panneau/o/<id>/…`, clés propres) ;
- ses tournois (créés depuis le lien « Créer un tournoi » de son espace) et le pont panneau ↔ tournoi, qui ne voit que ses matchs ;
- sa télécommande 2ᵉ animateur et ses sauvegardes (`organisateurs.json`, `soiree_*_<id>.json`).
Les salles de quiz et de loto restent communes : chacune a son code, et la régie liste toutes les salles du serveur.

### Sons et écran projeté
Le son d'un navigateur ne démarre qu'après un clic. Pour l'éviter, lancez l'écran avec `ECRAN-Windows.bat` ou `ECRAN-Mac.command` (Chrome/Edge en plein écran avec l'autorisation du son automatique). L'écran joue aussi un jingle quand un gagnant de loto tombe, qu'un match de tournoi se termine ou que les scores du quiz changent.


### Version professionnelle (v3)

**Marque blanche.** Chaque organisateur a son logo, ses deux couleurs et sa police (régie → Habillage). Elles s'appliquent à l'écran, à l'appli des téléphones, à la régie, à la télécommande, au bilan PDF, à la fiche de route et au rapport partenaires. Le mot « Animo » n'apparaît jamais dans son espace (page « Mon événement », tournois, panneau de score).
Adresse personnalisée : depuis `/organisateurs/<clé>`, saisissez par exemple `soiree.monclub.fr`. Il faut aussi : (1) chez le fournisseur du domaine, un enregistrement CNAME `soiree` → `votre-site.onrender.com` ; (2) dans Render → Settings → Custom Domains, ajouter ce même nom. Ouvrir `https://soiree.monclub.fr` affiche alors directement l'appli de ses téléphones (`/ecran` pour l'écran, `/photo` pour les photos).

**Écran « habillé télé ».** Bandeau bas (score du panneau en direct, partenaire qui tourne, heure), bandeau défilant (texte libre + « À suivre » + les 3 premiers), générique de début et de fin animés (podium, remerciement, partenaires). Réglages : régie → Habillage.

**Bilan, rapport partenaires, fiche de route.** `/soiree/bilan/<clé>` (couverture, palmarès, mur de photos, partenaires, remerciement : bouton « Imprimer / PDF »), `/soiree/rapport/<clé>` (passages, durée d'affichage, scans de QR code, export CSV), `/soiree/fiche/<clé>` (programme avec heures, liens, QR, codes de salle, équipe, numéros d'urgence).
Le QR code d'un partenaire apparaît sur l'écran quand son lien (https://…) est renseigné ; chaque téléphone est compté une fois toutes les 5 minutes.

**Contrôle « Tout est prêt ? »** (régie → Direct) : programme, salles reliées, écran connecté, téléphones, logos, sons, disque, sauvegarde, alerte, date. Feu vert / orange / rouge.

**Journal, minuterie, alertes.** Le journal liste tout ce qui s'est passé (téléchargeable). Chaque activité a une durée prévue : la barre de la régie affiche le temps écoulé, le retard cumulé et la fin estimée, et alerte (vibration, cloche) en cas de dépassement.
Alerte de panne : définissez `ALERT_URL` (par exemple `https://ntfy.sh/mon-sujet-secret` puis installez l'appli ntfy sur le téléphone et abonnez-vous à ce sujet). Le serveur envoie un message quand il plante et au redémarrage après un arrêt brutal ; le bouton « Tester l'alerte » de la régie vérifie la chaîne. La régie affiche aussi un bandeau rouge et fait vibrer l'appareil quand le serveur ne répond plus.

**Assistant « Créer ma soirée », glisser-déposer, équipe.** 5 questions → programme avec durées, pause, tirages. Le tournoi, la salle de quiz et la partie de loto sont créés et reliés tout seuls, aux couleurs de l'événement ; dans le programme, le bouton « 🎛 Console » ouvre leur console d'animation directement, sans identifiant à saisir (les identifiants d'hôte restent côté serveur). Réordonner par glisser-déposer (ordinateur) ou avec ▲▼ (téléphone). Accès d'équipe : animateur, modérateur, régisseur son, chacun avec son lien, qui expire à l'heure choisie et au plus tard 2 h après la fin de la soirée ; invitation par e-mail via le lien « E-mail » (ouvre votre messagerie, rien n'est envoyé par le serveur).

**Accessibilité.** Écran : textes plus grands, contraste renforcé, voix qui annonce prochaine activité / gagnants / podium (synthèse vocale du navigateur), sous-titres. Téléphones : boutons « Texte plus grand » et « Contraste ».

**RGPD.** Mention affichée sur l'appli et sur la page photo, consentement obligatoire à l'envoi d'une photo, effacement automatique (30 jours par défaut) et boutons « Effacer » dans la régie. Pendant la soirée l'animateur voit tous les noms (quiz, loto, tombola) pour désigner les gagnants : rien n'est effacé tant que la soirée n'est pas terminée. L'effacement (bouton « pseudos », « tout effacer » ou automatique 30 jours après la fin) supprime aussi les salles de quiz, parties de loto et tombola reliées au programme, avec leurs joueurs. Téléchargez le bilan avant. Les salles créées à part, sans lien avec le programme, ne sont pas concernées.

**Habillage des pages du tournoi, du quiz et du loto.** Dès qu'un téléphone ou la régie a ouvert une page de l'espace d'un organisateur, un cookie « brand » mémorise son habillage : les pages du tournoi, du quiz (thème « soirée » avec ses deux couleurs) et du loto reprennent ses couleurs et sa police. Les parties de loto créées par l'assistant reprennent aussi son nom et ses couleurs.

**Expiration des liens d'équipe.** Un lien expire à l'heure choisie, et au plus tard 2 h après la fin de la soirée. Variable facultative `TEAM_GRACE_MS` : change ce délai de 2 h (utilisée par le test automatique, réglée à 3 s).

## Nouveautés : régie unique, modèles, bibliothèque, formules

- **Régie (onglet Jeux)** : cartes « Panneau de score » (nouveau match, buts, chrono, période, fin) et « Tournoi » (équipes, format, lancement, scores en direct, phase finale) ; plus besoin des consoles séparées.
- **Modèles de soirée** (assistant « Créer ma soirée ») : 6 modèles en un clic, avec questions de quiz tirées de la bibliothèque et lots de tombola types.
- **Bibliothèque de questions** : `soiree-bank-data.json` (≈7 400 questions QCM issues de vos fichiers CSV, 19 catégories + 2 catégories de base). Tirage au hasard par catégorie et par niveau. Les autres types de fichiers (Action ou vérité, Tu préfères, Qui de nous, Ordre, Le plus proche, Avant ou après, Qui l’a dit, Dessine et devine) ne sont pas encore des jeux de la plateforme.
- **Quiz enrichi** : catégorie, image JPEG (réduite dans le navigateur, option « flou »), extrait sonore (mp3, m4a, ogg, wav, webm, 3 Mo) joué sur l’écran projeté.
- **Formules** : gratuit jusqu’à 30 téléphones connectés (variable `FREE_PLAYERS`) ; licences `ANIMO-XXXX-XXXX` créées par l’administrateur (page Organisateurs), activées par l’organisateur (Outils → Formule). Aucun paiement intégré ; variable `BUY_URL` pour afficher un bouton « Acheter ».
- **Comptes** : page `/inscription` (désactivable avec `SIGNUP=off`, plafond `MAX_ORGS`). Le code d’accès est affiché une seule fois, aucun e-mail n’est envoyé.
- **Dossier RGPD** : page `/rgpd` imprimable (à faire relire par un juriste, champs surlignés à compléter).
