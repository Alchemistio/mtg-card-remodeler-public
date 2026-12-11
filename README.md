# MTG Card Remodeller

Atelier personnel de reconstruction et de personnalisation de cartes
Magic: The Gathering : retrouver une carte, la personnaliser (texte,
cadre, illustration locale), importer un deck entier et imprimer des
planches de proxies fidèles à l'aperçu.

Projet indépendant, à usage personnel, non affilié à Wizards of the Coast.

---

# Usage

## Installation (Windows)

Aucun prérequis technique : ni Node, ni Rust sur la machine d'usage.

1. Récupérer l'installateur produit par le workflow GitHub Actions
   **Windows desktop build** : onglet **Actions** du dépôt → dernier run
   réussi → artefact `mtg-card-remodeller-windows` (conservé 14 jours).
   Il contient un installateur NSIS (`.exe`) et un MSI.
2. Lancer le `.exe` (ou le `.msi`). Windows SmartScreen peut afficher un
   avertissement « éditeur inconnu » : l'application n'est pas signée,
   c'est attendu pour un usage personnel. Choisir « Informations
   complémentaires » puis « Exécuter quand même » si l'installateur vient
   bien de ton dépôt.
3. Lancer **MTG Card Remodeller** depuis le menu Démarrer.

La procédure complète de validation sur machine propre est dans
[docs/VALIDATION_WINDOWS.md](docs/VALIDATION_WINDOWS.md).

> Sans installateur, l'application fonctionne aussi dans un navigateur
> via le mode développement ci-dessous ; les données sont alors dans
> IndexedDB du navigateur au lieu de SQLite.

## Parcours type

### 1. Chercher une carte
Onglet **Éditeur de carte**, champ de recherche en haut de la barre
latérale. La recherche Scryfall privilégie les impressions françaises ;
la syntaxe Scryfall fonctionne (par exemple `t:dragon c:r`). Les
résultats sont mis en cache 12 h. Cliquer un résultat l'affiche dans
l'aperçu. Pour les cartes double-face, le bouton **Face** bascule
d'une face à l'autre.

### 2. Personnaliser
Sous l'aperçu : nom, type, force/endurance, texte de règles (les
symboles `{G}`, `{T}`… sont rendus en glyphes), cadre et taille de
police. Le moteur affiché sous l'aperçu indique le rendu utilisé :
**FeSens** (haute fidélité : classique, Saga, planeswalker, Aventure,
transform, recto-verso modal) ou **moteur local** en repli signalé
(split, bataille, classe, jetons, cadre personnalisé…).

**Illustration personnalisée** : « Choisir une image locale », puis
ajuster zoom et décalages (recadrage cover, non destructif).
« Revenir à l'illustration d'origine » annule. L'image est compressée
(1600 px max, WebP/JPEG) et stockée dans le projet.

**Enregistrer** sauvegarde la carte source et le projet personnalisé
dans la bibliothèque locale (SQLite en application Windows). Les
projets enregistrés se rouvrent depuis la barre latérale, et leurs
personnalisations — illustration comprise — s'appliquent
automatiquement aux cartes du même nom dans l'atelier decklist.

Exports individuels sous l'aperçu : **SVG**, **PNG HD** et
**PDF impression** (fond perdu 0/3/5 mm et traits de coupe réglables).

### 3. Sauvegarder et restaurer (JSON)
Panneau **Sauvegarde JSON** de la barre latérale :

- **Exporter le projet courant** : un fichier
  `projet-<nom>.mtg-remodeller.json`, illustration incluse.
- **Exporter bibliothèque + projets** : tout, en un fichier daté.
- **Importer une sauvegarde JSON** : validation complète avant toute
  écriture ; un fichier invalide, d'un autre format ou d'une version
  future est rejeté avec un message explicite, sans toucher aux
  données existantes.

Si un projet importé existe déjà, choisir avant l'import :
**dupliquer** (défaut, ne rien écraser, nouvel identifiant) ou
**remplacer**. Les cartes de bibliothèque portent l'id Scryfall :
déjà présentes, elles sont rafraîchies, jamais dupliquées.

C'est le mécanisme de survie à une réinstallation : exporter avant,
réinstaller, importer. Conserver les fichiers exportés hors de la
machine (ils contiennent les illustrations personnalisées).

### 4. Importer un deck et imprimer
Onglet **Import decklist & impression** :

1. Coller la liste, importer un fichier TXT/CSV, ou coller un lien
   public Moxfield/Archidekt (best-effort, voir limites). Formats
   acceptés : `4 Lightning Bolt (lea) 161`, `4x`, `x4`, sections
   françaises et anglaises (Commandant, Réserve, Jetons…), CSV
   virgule/point-virgule/tabulation. Les lignes en erreur sont
   listées avec numéro et raison, sans abandonner le reste du deck.
2. Vérifier la résolution : badge moteur par ligne, résumé des replis
   en moteur local, quantités et ordre ajustables.
3. Régler la planche : papier (A4 par défaut), orientation, marges,
   grille 3 × 3, fond perdu, traits de coupe, résolution (600 DPI
   par défaut). La géométrie signale si la grille ne tient pas.
4. **Exporter la planche PDF**, puis imprimer à **échelle 100 %**
   (désactiver « ajuster à la page » dans le lecteur PDF) sur papier
   épais ou en impression couleur, et découper aux traits de coupe.
   Une carte finie mesure 63,5 × 88,9 mm : vérifier au réglet sur la
   première planche.

La planche utilise le même moteur que l'aperçu pour les familles
FeSens : ce qui est vu est ce qui s'imprime. Les cartes FeSens sont
rasterisées à la résolution choisie dans le PDF (fidèle, mais texte
non sélectionnable et fichier plus lourd).

## Limites connues

- **Jetons, split, bataille, classe, prototype, meld** et layouts
  exotiques : moteur local de secours, moins fidèle, toujours signalé.
- **Import par URL** Moxfield/Archidekt : dépend d'API publiques non
  garanties ; en cas d'échec, coller la decklist exportée du site.
- **Recadrage d'illustration** approximatif sur les cadres au format
  très différent, Saga surtout.
- **Impression** : RGB uniquement, pas de profils CMJN/ICC
  d'imprimeur. L'export SVG FeSens encapsule un PNG haute résolution,
  pas du vectoriel éditable.
- **Application non signée** : avertissement SmartScreen à
  l'installation ; pas de mise à jour automatique.
- Les cadres FeSens (paquet `mtg-card`) et les polices restent soumis
  aux conditions de leurs sources ; usage personnel uniquement, pas
  de redistribution en l'état.

## Dépannage minimal

- **Aucun résultat de recherche** : vérifier la connexion (Scryfall
  doit être joignable), essayer le nom anglais ou une syntaxe plus
  simple. Le cache de 12 h peut aussi servir des résultats anciens.
- **« Stockage local indisponible »** : ni SQLite (application) ni
  IndexedDB (navigateur) ne répondent. En navigateur, quitter la
  navigation privée ; en application, redémarrer. Aucun repli
  localStorage n'existe, par choix (Q776).
- **Import JSON rejeté** : le message dit pourquoi (format, version,
  contenu). Ne pas éditer le fichier à la main sans garder l'original.
- **Planche à la mauvaise taille** : le lecteur PDF a redimensionné.
  Réimprimer à 100 % et contrôler 63,5 × 88,9 mm au réglet.
- **Texte qui déborde** : l'aperçu le signale (« Texte à ajuster ») ;
  réduire la taille de police ou raccourcir le texte. Rien n'est
  tronqué en silence.
- **Données après désinstallation** : désinstaller l'application ne
  supprime pas la base SQLite des projets ; mais la sauvegarde JSON
  reste la seule copie portable — exporter régulièrement.

---

# Développement

## Démarrage web

Prérequis : Node.js 20+ et npm.

```bash
npm ci
npm run dev
```

Contrôles :

```bash
npm test
npm run build
```

## Application desktop (Tauri 2)

Prérequis supplémentaires : Rust stable, Cargo et les dépendances
système Tauri 2 de la plateforme.

```bash
npm run tauri:dev
npm run tauri:build
```

Voir [docs/DESKTOP.md](docs/DESKTOP.md) et, pour l'installateur
Windows et sa validation, [docs/VALIDATION_WINDOWS.md](docs/VALIDATION_WINDOWS.md).

## Fonctionnalités implémentées

- Recherche Scryfall française, cache de 12 h (SQLite/IndexedDB),
  cadence de 100 ms et reprises sur erreurs 429/503.
- Modèle interne Zod conservant les données brutes Scryfall et les
  faces multiples.
- Aperçu et planches par le même moteur : FeSens (`mtg-card` épinglé
  0.1.1, chargé à la demande) pour classique, Saga, planeswalker,
  Aventure, transform et recto-verso modal ; moteur SVG local en
  repli explicite pour le reste, jetons compris.
- Ajustement typographique automatique et diagnostic visible des
  débordements, sans troncature silencieuse.
- Personnalisation en direct et illustration locale recadrable,
  persistée dans le projet.
- Bibliothèque locale SQLite (Tauri) / IndexedDB (navigateur), sans
  repli localStorage (Q776).
- Export/import JSON versionné d'un projet ou de toute la
  bibliothèque, validation Zod et gestion des conflits d'id
  (dupliquer ou remplacer).
- Import de decklists texte/TXT/CSV et liens publics
  Moxfield/Archidekt (best-effort), erreurs ligne par ligne,
  résolution groupée via Scryfall.
- Planches PDF multi-pages : A4/A3/Letter/Legal/personnalisé,
  marges, grille, fond perdu, traits de coupe, 300 à 1200 DPI.
- Code-splitting : atelier deck et moteur FeSens hors du chunk
  initial (261 kB) ; le chunk FeSens reste volumineux (~7,1 Mo
  d'assets du paquet) et déclenche l'avertissement Vite, assumé.
- Tests Vitest et workflows GitHub Actions : CI web + contrôle
  Tauri/Rust sous Linux, build Windows NSIS/MSI en artefact.

## Architecture

```text
src/
  assets/        manifeste et presets de cadres
  card/          modèle, personnalisation, Scryfall, illustration,
                 sélection de moteur, bibliothèque, transfert JSON
  components/    atelier decklist (chargé à la demande)
  export/        exports individuels, capture FeSens, planches PDF
  App.tsx        éditeur de carte
src-tauri/       shell Tauri 2, migrations SQLite, capabilities
docs/            architecture, exports, statut, validation Windows
```

## État et suite

Le périmètre MVP (usage personnel Windows) est décrit dans
[docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md), sections MVP-0 à
MVP-3, avec ce qui reste à valider en conditions réelles : corpus
visuel, impression papier, installateur sur machine propre.
La feuille de route complète reste [docs/ROADMAP.md](docs/ROADMAP.md).

## Propriété intellectuelle et licence

Les données de cartes sont récupérées depuis Scryfall. Les
illustrations, noms et marques Magic: The Gathering restent la
propriété de leurs ayants droit. Ce projet est indépendant et n'est
ni affilié à ni approuvé par Wizards of the Coast. Respecter les
conditions d'utilisation de Scryfall et les politiques applicables
aux contenus de fans.

Le code propre au projet ne dispose pas encore d'une licence de
redistribution. Les dépendances tierces conservent leurs licences
respectives ; voir [docs/THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md).
