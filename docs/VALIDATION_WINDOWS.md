# Validation de l'installateur Windows sur machine propre

Procédure MVP-3. L'installateur ne peut être ni produit ni testé depuis
l'environnement Linux de développement : ce document décrit exactement
comment l'obtenir et la checklist à dérouler sur une vraie machine
Windows. Tant que cette checklist n'est pas cochée sur machine réelle,
l'installateur est **préparé, pas validé**.

## 1. Obtenir l'installateur

Le workflow `.github/workflows/build-windows.yml` (« Windows desktop
build ») se déclenche :

- automatiquement à chaque **push sur `main`** ;
- manuellement par **`workflow_dispatch`** : onglet **Actions** du dépôt
  GitHub → « Windows desktop build » → « Run workflow ».

Il exécute, sur `windows-latest` : `npm ci`, `npm test`, génération des
icônes depuis `public/icon.svg` (`npm run tauri:icons`), puis
`npm run tauri:build -- --bundles nsis,msi`. Les installateurs sont
publiés en artefact **`mtg-card-remodeller-windows`** (NSIS `.exe` +
MSI), conservé **14 jours**. Passé ce délai, relancer le workflow.

> Aucun push ni lancement de workflow n'a lieu sans l'accord explicite
> du propriétaire du dépôt. Les modifications MVP-0 à MVP-3 sont
> locales et non commitées au moment de la rédaction.

## 2. Cohérence vérifiée côté dépôt (avant build)

- `public/icon.svg` : présent, identique à l'amont (blob
  `464ab60075d10cb3cf3282e6729bb9ed76936844`). `npm run tauri:icons`
  génère localement toutes les tailles, dont `32x32.png`, `128x128.png`,
  `128x128@2x.png` et `icon.ico` exigés par `tauri.conf.json` ;
  `src-tauri/icons/` est gitignoré et régénéré en CI.
- Versions alignées à `0.2.0` : `package.json`, `tauri.conf.json`,
  `src-tauri/Cargo.toml`.
- `tauri.conf.json` : produit « MTG Card Remodeller », identifiant
  `com.alchemistio.mtgcardremodeller`, fenêtre 1440 × 960 (min
  900 × 680), `frontendDist: ../dist`, build préalable `npm run build`.
- CSP restrictive cohérente avec le code : `connect-src` couvre
  `api.scryfall.com`, `cards.scryfall.io`, `api2.moxfield.com`,
  `archidekt.com` ; `img-src` couvre Scryfall, `data:` et `blob:`
  (illustrations personnalisées et captures) ; polices Google Fonts.
- Capabilities minimales : `core:default` + `sql:default`, fenêtre
  `main` uniquement.
- Persistance : base `sqlite:cards.db` des deux côtés
  (`src/card/library.ts` et `src-tauri/src/main.rs`), migrations
  versionnées 1 à 5 (cards, projects, index projets, cache Scryfall,
  index cache).
- Workflows : `npm ci` partout (MVP-0), cache npm, Node 20, tests
  avant build Windows, artefact en échec si aucun installateur produit
  (`if-no-files-found: error`).

### Incohérences connues, non bloquantes pour le build

- Les fichiers `src-tauri/migrations/*.sql` ne sont **pas chargés** par
  Rust : les migrations faisant foi sont celles, inline, de
  `src-tauri/src/main.rs`. Les `.sql` sont un miroir documentaire, et
  ils divergent sur un point : `001_create_cards.sql` crée un index
  `idx_cards_name` absent des migrations Rust. À réconcilier (migration
  6 ou suppression des `.sql`) lors d'un passage avec compilateur Rust
  disponible ; sans impact fonctionnel, les requêtes trient par nom
  sans index dédié.
- `bundle.targets: "all"` dans `tauri.conf.json` est restreint par le
  workflow à `nsis,msi` ; un `tauri:build` local sans argument
  produirait les formats de la plateforme courante.
- Application **non signée** : avertissement SmartScreen attendu,
  pas de notarisation, pas de mise à jour automatique.

## 3. Checklist machine propre

Machine cible : Windows 10/11 à jour, **sans Node, sans Rust, sans
outils de développement**, compte utilisateur standard, connexion
internet pour Scryfall. Idéalement une machine ou VM qui n'a jamais
vu l'application. Cocher et noter date, version de Windows et
installateur utilisé (NSIS ou MSI).

### Installation
- [ ] Télécharger l'artefact `mtg-card-remodeller-windows` du dernier
      run réussi et dézipper.
- [ ] Lancer l'installateur NSIS `.exe` ; noter l'avertissement
      SmartScreen éventuel et le contourner (« Exécuter quand même »).
- [ ] Installation terminée sans demande de droits administrateur
      inattendue ni installation de dépendances tierces visible
      (WebView2 est préinstallé sur Windows 10/11 à jour ; sinon
      l'installateur Tauri le propose — noter le comportement).
- [ ] L'application apparaît dans le menu Démarrer avec son icône.

### Premier lancement
- [ ] Lancement sans erreur, fenêtre à la taille attendue, interface
      en français, carte de démonstration affichée.
- [ ] L'aperçu bascule sur le moteur FeSens (mention « Moteur FeSens »
      sous l'aperçu) après un bref aperçu local.
- [ ] Aucune erreur dans l'interface ; bibliothèque et projets vides.

### Parcours fonctionnel
- [ ] Rechercher une carte française (ex. « Foudre » ou
      « Lightning Bolt »), ouvrir un résultat.
- [ ] Personnaliser nom et texte, choisir une illustration locale,
      recadrer, puis **Enregistrer**.
- [ ] Exporter le projet courant en JSON (panneau Sauvegarde JSON) ;
      le fichier se télécharge dans le dossier de téléchargement.
- [ ] Importer une decklist collée d'au moins 60 cartes ; vérifier
      résolution, badges moteur et erreurs ligne par ligne éventuelles.
- [ ] Exporter une planche PDF A4 (défauts : 3 × 3, fond perdu 1 mm,
      traits de coupe, 600 DPI) ; ouvrir le PDF, vérifier visuellement
      la fidélité par rapport aux aperçus.

### Persistance et redémarrage
- [ ] Fermer complètement l'application, la relancer : bibliothèque,
      projet et illustration personnalisée sont toujours là.
- [ ] Exporter bibliothèque + projets en JSON.
- [ ] Supprimer le projet de test si possible, ou partir d'un profil
      vierge, puis réimporter le JSON exporté en mode « dupliquer » :
      le projet revient, illustration incluse, sans écraser l'existant.
- [ ] Réimporter le même fichier en mode « remplacer » : aucun doublon.
- [ ] Importer un fichier JSON invalide (texte quelconque) : message
      d'erreur explicite, données intactes.

### Impression (si imprimante disponible)
- [ ] Imprimer la planche à **échelle 100 %** ; mesurer une carte :
      63,5 × 88,9 mm au réglet ; traits de coupe et fond perdu corrects.
- [ ] Noter imprimante, papier et écarts constatés.

### Désinstallation et conservation des données
- [ ] Désinstaller via Paramètres → Applications.
- [ ] Vérifier ce qui reste : la base SQLite des projets
      (`cards.db`, sous le dossier de données de l'application,
      `%APPDATA%\com.alchemistio.mtgcardremodeller\` ou équivalent
      selon l'installateur) est conservée ou non — noter le résultat
      exact, c'est le comportement à documenter pour l'utilisateur.
- [ ] Réinstaller, relancer : les projets sont retrouvés (si base
      conservée) ; sinon, l'import du JSON exporté les restaure.
- [ ] Noter tout écart par rapport à cette checklist dans
      `docs/PROJECT_STATUS.md`, section MVP-3.

## 4. Critère de sortie MVP-3

MVP-3 est terminé quand : installateur produit par le workflow,
checklist ci-dessus déroulée sur machine propre sans écart bloquant,
et résultat consigné dans `docs/PROJECT_STATUS.md`. D'ici là, la
livraison personnelle repose sur le mode développement ou navigateur,
avec la sauvegarde JSON comme filet de sécurité.
