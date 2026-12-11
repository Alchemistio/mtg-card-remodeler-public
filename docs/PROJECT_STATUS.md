# Rapport d'état — MTG Card Remodeller

**Rapport initial : 5 novembre 2026 — audit complémentaire : 15 novembre 2026**  
**Dépôt :** https://github.com/Alchemistio/mtg-card-remodeler-public  
**Branche de travail :** `feat/frames-fesens` (fusionnée dans `main`)  
**Pull request :** [#4 — fusionnée](https://github.com/Alchemistio/mtg-card-remodeler-public/pull/4)

## 1. Synthèse

Le dépôt contient déjà un prototype fonctionnel de recherche, d'édition, de sauvegarde et d'export de cartes. Les fondations techniques sont en place : React, TypeScript, Vite, Zod, Tauri 2, SQLite, IndexedDB, client Scryfall, moteur SVG local et tests Vitest.

Les deux améliorations majeures déjà intégrées à `main` sont :
- les premières compositions avancées et les symboles inline du moteur local ;
- l'export PDF au format physique standard avec fond perdu de 3 mm et traits de coupe configurables.

La PR #4 a été fusionnée dans `main` : elle ajoute le moteur de cadres FeSens, le raccordement des données Scryfall à ses composants et un cache persistant des recherches. Les tests web et le build ont passé sur la branche de travail ; une vérification CI supplémentaire est lancée sur le commit de fusion.

**État global : prototype avancé en préparation du premier build desktop Windows.** Les fonctionnalités essentielles existent, tandis que la couverture des familles de cartes, les tests visuels, les profils d'impression et la validation des droits graphiques restent incomplets.

## 2. État technique de l'existant

| Domaine | État | Détails |
|---|---|---|
| Interface | En cours de finition | React + TypeScript + Vite ; première passe de la DA FF XII Zodiac Age intégrée, contrôle visuel Windows restant |
| Application desktop | Partiel | Shell Tauri 2, configuration et SQLite présents ; les paquets finaux ne sont pas encore produits |
| Données cartes | Réalisé | Modèle interne Zod, conservation du JSON Scryfall brut et des faces |
| Recherche | Réalisé | Recherche Scryfall, préférence française, recherche par nom et identifiant |
| Cache Scryfall | En cours dans PR #4 | Cache mémoire et persistant de 12 h prévu pour SQLite, IndexedDB et localStorage |
| Bibliothèque | Réalisé | Sauvegarde des cartes et projets personnalisés |
| Séparation source/personnalisation | Réalisé | Snapshot source conservé et surcharges stockées dans le projet |
| Rendu local | Réalisé | Génération SVG, dimensions de travail 750 × 1050 |
| Rendu FeSens | En cours dans PR #4 | Paquet `mtg-card@0.1.1` pour standard, Saga, planeswalker et Aventure |
| Symboles de mana | Partiel | Le paquet FeSens apporte des glyphes riches ; le moteur local utilise encore des symboles provisoires |
| Typographie | Partiel | Ajustement automatique et diagnostic dans le moteur local ; adaptation DOM ajoutée au rendu FeSens, à vérifier visuellement |
| Exports | Partiel | SVG, PNG 3× et PDF ; le SVG FeSens encapsule une image PNG haute résolution |
| Tests | Partiel | Tests unitaires Vitest et CI ; pas encore de tests visuels Playwright sur un corpus représentatif |

## 3. Comparaison avec le cahier des charges

### 3.1 Récupération des données Scryfall

**État : bien avancé**

- Recherche avec filtre français par défaut.
- Normalisation des champs dans un modèle interne validé par Zod.
- Conservation des données brutes pour éviter la perte d'informations.
- Gestion des cartes multi-faces et des champs force, endurance, loyauté et défense.
- Récupération de l'illustration et des métadonnées de collection.
- Cache de recherche de 12 h intégré, avec cadence minimale de 100 ms et reprises automatiques sur les erreurs 429/503. Une indisponibilité ou une entrée corrompue du cache ne bloque pas l’accès direct à Scryfall.

**Reste à faire :** import du catalogue Bulk Data de Scryfall, stratégie de rafraîchissement du cache, contrôle du débit de requêtes et gestion plus poussée des erreurs réseau.

### 3.2 Cadres, textures et symboles

**État : partiel**

La PR #4 utilise le paquet FeSens comme base graphique au lieu de continuer à développer uniquement des cadres simplifiés. Il fournit des cadres colorés, des textures, des éléments SVG et des symboles de mana.

Compositions raccordées :
- carte standard ;
- Saga ;
- planeswalker ;
- Aventure.

Le moteur SVG local reste actif pour les compositions qui ne sont pas encore correctement couvertes par FeSens : cartes fractionnées, Batailles, Classes et certains cas particuliers. Les cartes transformables et recto-verso peuvent utiliser la sélection de face, mais leur rendu doit encore être vérifié sur des exemples réels.

**Reste à faire :** unifier les deux moteurs, ajouter les layouts manquants et construire un registre local complet des assets avec leurs licences et attributions.

### 3.3 Reconstruction et typographie

**État : partiel**

- Les champs de carte peuvent être personnalisés sans modifier la source Scryfall.
- Le moteur local calcule la mise en page du texte et signale les débordements.
- La PR #4 applique une réduction typographique au rendu FeSens en mesurant les zones de texte dans le DOM.
- Les symboles entre accolades sont interprétés comme des symboles de mana dans les moteurs qui les prennent en charge.

**Reste à faire :** garantir le même comportement pour chaque layout, mieux gérer les textes longs et les capacités structurées, contrôler les polices et créer des tests de régression visuelle.

### 3.4 Édition et sauvegarde

**État : bien avancé**

- Recherche et sélection d'une carte.
- Modification du nom, du type, du texte de règles, de la force et de l'endurance.
- Choix de certains presets de cadres et réglage de la taille du texte.
- Sauvegarde d'une carte source et d'un projet personnalisé.
- Stockage SQLite dans Tauri, IndexedDB dans le navigateur et repli localStorage.

**Reste à faire :** éditeur visuel de cadres et de zones, gestion des calques, des masques, des polices et des collections, import et édition en lot.

### 3.5 Exports et impression

**État : partiel**

- SVG autonome pour le moteur local.
- PNG de 2250 × 3150 px, soit 900 DPI au format fini 63,5 × 88,9 mm.
- PDF au format fini 63,5 × 88,9 mm.
- Fond perdu réglable de 0, 3 ou 5 mm.
- Traits de coupe activables et placés hors du fond perdu.

**Limite importante :** le SVG des cartes FeSens est un conteneur SVG avec une image PNG intégrée. Il est autonome, mais ses éléments ne sont pas éditables individuellement comme des calques vectoriels. Le pipeline CMJN/ICC, les profils d'imprimeurs et les zones de sécurité restent à développer.

### 3.6 Distribution

**État : à faire**

- Shell Tauri 2 présent.
- La CI contrôle le build web et vérifie le code Rust avec `cargo fmt` et `cargo check`.
- Un workflow manuel Windows est ajouté pour produire les installateurs NSIS (.exe) et MSI comme artefacts temporaires ; il reste à exécuter et valider.
- La signature des applications et les mises à jour automatiques ne sont pas configurées.

## 4. Feuille de route par phase

| Phase | Objectif | Avancement |
|---|---|---|
| 1 — Fondations | Modèle, recherche, édition, sauvegarde, premier export, shell desktop | **Majoritairement réalisée** ; cache Scryfall et validation finale de la PR #4 en cours |
| 2 — Fidélité | Cadres, symboles, layouts, typographie, tests visuels | **Partielle** ; quatre familles raccordées à FeSens, layouts supplémentaires à faire |
| 3 — Personnalisation | Éditeur de cadres, registre d'assets, collections et imports | **Débutée** ; presets et projets existent, éditeur avancé absent |
| 4 — Production | Exports d'impression, profils, packaging et documentation | **Partielle** ; PDF avec fond perdu réalisé, profils et installateurs absents |

## 5. Points de vigilance et interventions humaines

### A. Droits sur les cadres FeSens — à confirmer avant publication

Le manifeste npm et le README de FeSens déclarent une licence MIT pour `mtg-card@0.1.1`. Toutefois, le dépôt GitHub consulté ne contient pas de fichier `LICENSE` séparé. Son README précise également que les SVG de cadres et la mise en page sont basés sur le fichier communautaire Figma **MTG Card Designer** de **@ux_andrew**.

Avant de distribuer publiquement l'application ou ses installateurs, il faut obtenir une confirmation des droits de redistribution et des attributions requises pour cette source Figma et ses éléments. La PR conserve la provenance dans `docs/THIRD_PARTY_NOTICES.md`, mais cette note ne remplace pas une autorisation.

### B. Licence du projet — décision du propriétaire

Le dépôt principal ne définit pas encore de licence pour son propre code. Il faut choisir si le projet sera open source (et sous quelle licence), source-available ou privé avant d'encourager les contributions ou une redistribution externe.

### C. Validation visuelle — intervention nécessaire

La CI prouve que les tests automatisés et le build passent, mais ne garantit pas que chaque cadre ressemble au résultat attendu. Une vérification dans l'application est nécessaire sur :
- une carte commune, rare et multicolore ;
- un terrain de base et un artefact ;
- une Saga avec trois chapitres ;
- un planeswalker avec plusieurs capacités ;
- une carte Aventure ;
- une carte recto-verso ;
- une carte à texte de règles très long.

Il faudra confirmer les proportions, la taille des polices, l'illustration, les symboles, les marges et les exports obtenus.

### D. Polices et assets

Les familles Beleren, Merriweather et Source Sans Pro sont référencées par le moteur FeSens, mais leur disponibilité et leurs droits de redistribution doivent être vérifiés ou remplacés par des polices dont la licence est compatible avec le projet.

### E. Distribution multi-plateforme

La création et la signature des installateurs demandent des environnements de build et, selon la plateforme, des certificats/comptes de signature. Cette étape ne peut pas être considérée comme terminée depuis la seule CI Linux.

## 6. Prochaines étapes techniques recommandées

1. Terminer et fusionner la PR #4 lorsque les contrôles web et Rust sont verts.
2. Faire valider visuellement les quatre compositions FeSens et les exports dans l'application.
3. Compléter les layouts split, bataille, classe et prototype.
4. Ajouter les tests visuels Playwright et un corpus de référence d'au moins 100 cartes.
5. Développer l'import Bulk Data Scryfall et la gestion des collections/imports en lot.
6. Créer un véritable éditeur de cadres et un registre d'assets avec métadonnées de licence.
7. Finaliser les profils d'impression et les packages Windows/macOS/Linux après validation des droits.

## 7. Conclusion

Le projet a dépassé le stade d'une simple maquette : il dispose d'un socle applicatif, d'une recherche Scryfall, d'une bibliothèque locale, d'un moteur de rendu, d'une personnalisation et d'un export PDF avec fond perdu.

L'intégration FeSens est une avancée importante pour la fidélité graphique, mais elle ne couvre pas encore toutes les familles de cartes et transforme ses rendus en images pour les exports. Le prochain jalon réaliste est une version bêta utilisable, après validation de la PR #4, des droits graphiques et des rendus sur des cartes réelles.


## 7. Mise à jour — direction artistique et build Windows

- Les références utilisateur `showcase-da.html` et `showcase_menu.html` ont été analysées. Le thème Nuit est appliqué à l'atelier de gestion ; le thème Parchemin est réservé aux futures vues de consultation.
- Les tokens de couleur, les contrastes, les sélections dorées et les alternatives typographiques ont été documentés dans [UI_DIRECTION.md](UI_DIRECTION.md).
- Une première couche CSS reprend la palette nuit, les bandeaux noirs, les sélections dorées, les champs sombres et les panneaux d'aperçu.
- Un workflow manuel Windows produit les installateurs NSIS et MSI en artefacts éphémères (14 jours). Aucun Release public automatique n'est créé.
- La validation visuelle sur la machine cible et l'exécution réelle du workflow d'installation restent à faire.


## 8. Audit de cohérence au 15 novembre 2026

Cet addendum actualise l'état documentaire après comparaison de fichiers de code, configuration, workflows et cahier des charges V3.123. Il ne remplace pas les tests d'exécution ; aucune modification du code produit n'a été réalisée pendant cet audit.

### Éléments constatés dans le dépôt

- La persistance desktop utilise SQLite via le plugin SQL Tauri, avec migrations versionnées et cache Scryfall.
- La persistance navigateur utilise IndexedDB, avec repli localStorage actuellement employé pour les cartes, projets et cache lorsque IndexedDB est indisponible.
- Le moteur FeSens est utilisé via le paquet npm mtg-card ; le code adapte le modèle interne et conserve le moteur SVG local pour les layouts non couverts.
- Le projet contient une CI Linux pour les tests web, le build Vite et la compilation Tauri/Rust, ainsi qu'un workflow Windows produisant des artefacts NSIS/MSI.
- Le workflow Windows est déclenché manuellement et lors des push sur main ; les artefacts sont conservés 14 jours.
- Le dépôt ne contient actuellement aucun package-lock.json, npm-shrinkwrap.json, pnpm-lock.yaml ou yarn.lock.
- Le dépôt ne contient actuellement aucun fichier LICENSE racine ou LICENSE.md, ni configuration Playwright dédiée.

### Écarts avec les décisions du cahier des charges V3.123

| Sujet | État observé | Exigence de référence | Suite nécessaire |
|---|---|---|---|
| Repli localStorage | Écrit les cartes et projets si IndexedDB est indisponible | Q776 : localStorage limité aux préférences et à la migration de compatibilité | Remplacer le repli de persistance par un état dégradé sûr et une migration contrôlée |
| Verrouillage des dépendances | Aucun fichier de verrouillage présent ; CI utilise npm install | Q659 et Q784 : dépendances reproductibles et FeSens épinglé | Générer et versionner un lockfile, passer à npm ci et épingler mtg-card |
| FeSens | package.json déclare mtg-card avec la plage ^0.1.1 | Q784–Q788 : version exacte, adaptateur, tests et contrôle des droits | Fixer la version approuvée et compléter la revue de provenance/licence |
| Tests visuels | Aucun Playwright ni corpus de snapshots identifié | Q755, Q766 et Q797–Q798 | Ajouter une suite visuelle reproductible et des références légalement utilisables |
| Matrice de plateformes | CI générale Linux ; workflow de packaging Windows ; aucune CI macOS identifiée dans les workflows examinés | Q758–Q763 et Q767 | Ajouter les validations par cible et tester les installateurs sur environnements propres |
| Licence du projet | Aucun fichier LICENSE racine | Q632 et feuille de route phase 0.3 | Rédiger et faire relire le texte de licence personnelle non commerciale retenu |

### Limites de la vérification

- Les fichiers de workflow ont été lus, mais aucun résultat de CI concluant n'a été obtenu pour le commit documentaire courant ; un statut vide ne constitue pas une preuve de réussite.
- Le rapport d'état et certains documents d'architecture décrivent l'implémentation présente, y compris le repli localStorage. Ils ne doivent pas être interprétés comme la cible normative après V3.123.
- Les droits des ressources FeSens/Figma, des polices et des collections graphiques ne sont pas établis par cet audit technique.
- La présence d'un build ou d'un artefact CI ne vaut pas validation d'installation, de rendu ou de conformité sur une machine propre.

**Conclusion :** le dépôt contient un prototype avancé, mais il ne satisfait pas encore toutes les conditions de reproductibilité, de conformité documentaire, de validation visuelle et de distribution définies par V3.123. Les écarts ci-dessus doivent être traités dans les lots de développement et de préparation de publication ; ils ne justifient pas de modifier le périmètre fonctionnel déjà spécifié.


## 9. Complément de spécification V3.124

La V3.124 précise les versions minimales de systèmes et architectures, le profil de machine de référence, le corpus visuel minimal, le filtrage des ressources selon les droits et les formats de livraison.

Ces décisions ne signifient pas que les builds ou tests multiplateformes existent déjà. Le dépôt doit encore :
- ajouter les validations Windows et macOS et les paquets Linux annoncés ;
- exécuter les installateurs sur des machines propres ;
- remplacer le repli localStorage de cartes/projets par le comportement cible défini en Q776 ;
- ajouter un lockfile npm et utiliser npm ci ; épingler mtg-card sans plage flottante ;
- ajouter le corpus de 100 fixtures minimum et les tests visuels ;
- exclure des paquets distribués les assets dont les droits ne sont pas établis.

La matrice initiale de support est définie dans Q799, mais la compatibilité effective de chaque build reste à démontrer. Le statut des licences FeSens/Figma et des autres assets en attente demeure un blocage à toute distribution contenant ces ressources. Le texte définitif de licence du code, demandé par Q632, reste à rédiger et faire relire avant toute diffusion autorisée du code.



## 10. Audit complémentaire du registre d'assets — 15 novembre 2026

- L'inventaire source couvre 37 371 fichiers répartis en cinq collections, pour environ 1,75 Go. Cet inventaire décrit les sources ; il ne constitue pas une validation visuelle, juridique ou d'intégration.
- Les cinq collections restent au statut global pending-review pour les droits ; les planches de contact n'ont pas été générées et examinées dans un clone local complet.
- Le registre Assets/LIBRARY ne contient volontairement aucun asset de production approuvé.
- Le validateur Python contrôle la structure des inventaires, les identifiants/chemins uniques, les statuts et les Git blob SHA ; il ne certifie ni la licence ni l'apparence ni les dimensions binaires.
- Le manifeste TypeScript src/assets/manifest.ts déclare six fichiers assets/frames/*.svg comme project-generated, mais le rapport d'audit indique que ces fichiers ne sont pas présents à ces emplacements. Leur usage réel dans le rendu reste à démontrer.
- Le manifeste TypeScript n'impose pas encore le statut de droits requis par Q802 ; son type actuel distingue user-provided, open-license et project-generated, sans lien vers une preuve de licence.
- Q802 exige que le packaging refuse tout asset dont les droits de redistribution ne sont pas établis. Ce contrôle n'est pas encore implémenté ni testé.

**Conclusion :** les assets sources restent en inventaire et hors de la bibliothèque runtime approuvée. Aucun lot graphique issu des collections historiques ne doit être intégré à un artefact distribué avant inspection visuelle, vérification de licence et validation technique. Le registre runtime actuel doit être réconcilié avec les fichiers réellement présents avant de déclarer la gestion des assets prête.


## 11. Matrice des layouts Scryfall — V3.125

L'audit fonctionnel a montré que la spécification reconnaissait les types de cartes mais ne listait pas explicitement tous les layouts Scryfall. Les questions Q804–Q805 ajoutent cette matrice et le traitement des faces, côtés, relations meld, coûts et statistiques alternatifs, chapitres, niveaux, marqueurs et textes de rappel.

La matrice fonctionnelle est désormais définie ; le code actuel ne couvre pas encore l'ensemble des layouts. Le statut de réalisation reste donc partiel et doit être vérifié layout par layout avec les fixtures visuelles de Q801/Q797. Les layouts inconnus doivent conserver leurs données et utiliser un repli générique clairement signalé.


## 12. Import direct des decks par URL — V3.126

Q806 formalise l'import des decks publics par URL avec un service réseau natif dans Tauri, des fournisseurs autorisés, des protections SSRF, des limites de réponse et un repli fichier/texte lorsque le navigateur bloque l'accès. Le code actuel ne possède pas encore ce parcours sécurisé complet ; l'import reste best-effort et soumis aux possibilités d'accès des plateformes. La fonctionnalité est spécifiée mais non réalisée.


## 13. Adoption des décisions techniques recommandées — V3.127

Les 75 sections Q519–Q593 (10.514–10.588) ont été relues. Elles couvrent l'interface du gestionnaire d'extensions, la validation de leurs paramètres, les autorisations et la sécurité d'exécution/installation, la résolution des dépendances, la géométrie et la composition SVG, la gestion ICC, la résolution d'image, l'imposition, ainsi que la traçabilité et la publication sûre des générations.

Ces recommandations ont été adoptées comme décisions techniques prises par l'assistant dans V3.127. Les sujets sont donc définis au niveau du cahier des charges ; leur implémentation et leurs tests restent des tâches de développement. Aucune décision fonctionnelle supplémentaire de l'utilisateur n'est nécessaire pour ce bloc.


## 14. Nettoyage structurel V3.128

La section non indexée 10.348, intitulée « Chapitres restant à développer », était placée après 10.503, répétait trois fois une liste devenue obsolète et résumait des sujets désormais couverts par les sections détaillées. Elle a été retirée de V3.128. Les 753 sections/questions indexées sont conservées, leur ordre est strictement croissant et toutes les références de titres/lignes ont été recalculées. La branche main conserve V3.126, V3.127 et V3.128.


## 15. Restauration des exigences d'animation Q478/Q483 — V3.129

L'audit de testabilité avait repéré deux sections sans corps. Les phrases correspondantes existaient mais avaient été placées après Q488 : l'animation de glissement a été replacée sous Q478 et l'adaptation au redimensionnement sous Q483. Q488 conserve désormais uniquement l'exigence d'annonce du panneau aux technologies d'assistance. Les identifiants et le nombre de questions ne changent pas.


## 16. Consolidation des doublons — V3.130

L'audit de similarité a identifié deux paires redondantes. Q437 était identique à Q440 ; Q489 reformulait la même règle de focus que Q485. Les exigences normatives sont conservées en Q440 et Q485. Q437 et Q489 sont désormais des entrées de traçabilité indiquant leur fusion, sans exigence autonome. L'index compte 753 identifiants, dont 751 exigences actives et deux identifiants fusionnés.


## 17. Valeurs par défaut testables V3.131

Q807–Q811 rendent numériques plusieurs exigences auparavant qualitatives : notifications non bloquantes 5 s, transitions 160 ms avec courbes adaptées et respect de prefers-reduced-motion, largeur minimale du panneau 260 px CSS, espace de travail RGB sRGB IEC 61966-2.1, seuils raster recommandés de 300 PPI (tons continus) et 600 PPI (trait monochrome). Ces valeurs sont des défauts modifiables par les profils prévus, pas des limites universelles imposées à tous les cas.


## 18. Paramètres de rétention des journaux — V3.132

Q812 ferme le report technique de Q638 : conservation par défaut 30 jours, plafond 250 Mo, rotation d'un fichier à 10 Mo ou quotidienne, compression après fermeture, choix configurables de durée et de volume. Q624 renvoie désormais explicitement à la matrice OS Q799 et aux formats de livraison Q803. Ces paramètres sont définis mais restent à implémenter et tester.


## 19. État de préparation V3.133

L'audit final a vérifié les 759 identifiants du cahier des charges et de l'index : 757 exigences actives, deux identifiants fusionnés, aucune section vide, ordre strict et zéro erreur de référence. Les 75 décisions techniques Q519–Q593 ont été adoptées ; les reports techniques de Q624 et Q638 sont résolus ; les lacunes fonctionnelles détectées sur les layouts Scryfall et l'import URL sont formalisées en Q804–Q806. Les exigences des lots A–G sont reliées à des références du cahier des charges.

Le logiciel est prêt à entrer dans le développement au niveau du périmètre et de l'organisation. Les écarts existants (stockage, lockfile, FeSens, tests visuels, manifeste d'assets et CI multiplateforme) sont identifiés et affectés aux lots correspondants. Aucun code produit n'a été modifié pendant l'audit.

La clôture formelle du cahier des charges et l'autorisation de démarrer le Lot A restent à obtenir de l'utilisateur. Les vérifications de licence et de droits des ressources demeurent un jalon préalable à toute distribution, distinct de l'entrée en développement.


## 11. Audit final de préparation — V3.133 (15 novembre 2026)

### Contrôle documentaire indépendant

- Cahier des charges V3.133 : 759 sections de question, toutes non vides et strictement ordonnées.
- Index : 759 identifiants uniques, dont 757 exigences actives et 2 identifiants fusionnés.
- Vérification de chaque entrée d'index contre le titre et la ligne du cahier des charges : zéro erreur.
- Branche principale : exactement trois versions conservées, V3.131, V3.132 et V3.133.
- La dernière vérification du commit documentaire ne retourne aucun statut combiné ni workflow associé ; ce résultat vide ne prouve pas une réussite CI.
- Aucun code produit n'a été modifié durant cette phase.

### Écarts confirmés et lots d'affectation

- Lot A : absence de lockfile, usage de npm install dans les workflows, version FeSens déclarée par plage, repli localStorage des cartes/projets à remplacer.
- Lot B : layouts Scryfall restants, modèle des faces et corpus visuel de référence.
- Lot C : 37 371 assets sources inventoriés mais non approuvés ; planches de contact, droits par ressource, manifeste runtime et contrôle de packaging restent à traiter.
- Lots D/E : éditeur avancé, format projet, imports et fonctionnement hors ligne à compléter et tester.
- Lot F : profils ICC/CMJN, contrôle des exports et validations sur sorties réelles.
- Lot G : validations CI et artefacts Windows/macOS/Linux, tests sur machines propres, signature/notarisation, documentation et conformité.

### Décision de préparation

Le cahier des charges est complet au niveau des décisions et critères d'acceptation. Le logiciel est prêt à entrer dans le Lot A, mais cela ne signifie pas que le logiciel est terminé ou prêt à être distribué. Les tests d'exécution et les écarts d'implémentation sont des travaux de développement prévus dans les lots.

Les droits non établis et la licence personnalisée constituent un jalon bloquant pour la publication/distribution. Ils ne bloquent pas le développement privé avec des ressources autorisées ou synthétiques, sans embarquer les assets en attente.

**Seule action encore requise avant de commencer le code :** clôture formelle du cahier des charges par l'utilisateur et autorisation distincte de démarrer le Lot A.

## MVP-0 — Socle propre (11 décembre 2026)

Premier jalon du MVP resserré, réalisé localement après autorisation explicite
de l'utilisateur d'exécuter le code du dépôt. Aucune CI distante n'a été
exécutée ni revendiquée pour ces changements ; les vérifications ci-dessous
sont locales (Node v24.22.1, npm 10.9.4).

- `mtg-card` épinglé à la version exacte `0.1.1` dans `package.json`
  (remplace la plage `^0.1.1`, conformément à Q784).
- `package-lock.json` généré et conservé ; ajout de `@types/node` (^20) en
  dépendance de développement pour les tests lisant le système de fichiers.
- Workflows `ci.yml` et `build-windows.yml` passés de `npm install` à
  `npm ci`, avec cache npm (`cache: npm`) dans `setup-node`.
- Manifeste d'assets réconcilié : les 6 cadres déclarés dans
  `src/assets/manifest.ts` existent désormais sous `public/assets/frames/`
  (SVG neutres simples générés par le projet, aucun asset tiers). Un test
  vérifie que chaque chemin du manifeste correspond à un fichier présent
  dans `public/`.
- Repli `localStorage` supprimé de `src/card/library.ts` (Q776) : cartes et
  projets reposent uniquement sur SQLite (Tauri) ou IndexedDB (navigateur) ;
  sans stockage, une erreur explicite en français est levée. Le cache
  Scryfall sans stockage est simplement absent (lecture `null`, écriture
  no-op) et ne bloque jamais la recherche. Tests ajoutés dans
  `src/card/library.test.ts`.
- `\n` littéraux corrigés dans `README.md` et mentions du repli
  `localStorage` mises à jour.
- Vérifications locales : `npm ci` propre depuis zéro réussi, `npm test`
  43 tests réussis (14 fichiers), `npm run build` réussi (avertissement
  préexistant sur la taille d'un chunk). Aucun build Tauri/Rust lancé.

## MVP-1 — WYSIWYG aperçu / planches (11 décembre 2026)

Objectif : la planche PDF doit montrer le même rendu que l'aperçu de
l'éditeur. Avant ce jalon, l'aperçu individuel utilisait FeSens
(`mtg-card@0.1.1`) pour classique/Saga/planeswalker/Aventure, tandis que
`exportPrintSheetPdf` rendait toutes les cartes avec le moteur SVG local.

### Architecture choisie

- `mtg-card` 0.1.1 n'expose qu'un composant React (`MtgCard`) : aucun rendu
  SVG ou chaîne réutilisable. Les planches capturent donc le composant
  FeSens rendu hors écran (scène cachée 672 × 936), avec les mêmes props
  (`toFeSensProps`) et le même ajustement typographique que l'aperçu
  (`src/card/fitFeSens.ts`, extrait de `App.tsx` et partagé), rasterisé à la
  résolution d'impression via html-to-image — le même chemin que les exports
  individuels PNG/PDF existants (`src/export/fesensCapture.tsx`).
- Compromis assumé : chaque carte FeSens est un PNG haute résolution dans le
  PDF (300 à 1200 DPI selon le réglage), pas du vectoriel. Fidèle à
  l'impression, mais PDF plus lourd et texte non sélectionnable.
- `src/card/renderEngine.ts` est la source unique de sélection du moteur
  (aperçu, badges decklist, résumé, planches) : FeSens si l'adaptateur mappe
  la carte, moteur local sinon, toujours avec une raison explicite.
- Familles en FeSens : classique, Saga, planeswalker, Aventure, transform et
  recto-verso modal (face choisie par ligne dans l'atelier decklist, bouton
  « Face »). Repli local signalé : split, battle, class, meld, planar,
  scheme, vanguard, preset de cadre personnalisé, données non convertibles,
  et **jetons** — mtg-card 0.1.1 n'a pas de cadre jeton et déduit la couleur
  du coût de mana, absent sur un jeton ; le repli est donc délibéré et
  annoncé plutôt qu'un cadre incolore trompeur.
- Interface : badge moteur sur chaque ligne du deck, résumé des replis avant
  export, moteur indiqué sous l'aperçu de l'éditeur, et compte rendu après
  export (pages, cartes FeSens/locales). Si une capture FeSens échoue, la
  carte retombe sur le moteur local et l'échec est rapporté dans la notice
  et dans le rapport retourné par `exportPrintSheetPdf`, jamais silencieux.
- Réglages de planche inchangés : papier, orientation, marges, grille,
  espacement, fond perdu, traits de coupe, DPI, centrage. Chaque carte
  distincte (id + face + personnalisations) n'est rendue qu'une fois, en
  séquentiel pour borner la mémoire ; l'ancienne clé de cache, qui ignorait
  face et personnalisations, est corrigée.

### Vérifié

- `npm test` : 52 tests réussis (15 fichiers), dont 9 nouveaux — sélection
  de moteur par famille et raisons de repli, résumé FeSens/local, ratio de
  capture selon le DPI, placements des copies page par page, clé de cache.
- `npm run build` : réussi (avertissement préexistant sur la taille d'un
  chunk, le paquet mtg-card étant volumineux).
- Aucun push, aucun commit distant ; modifications locales uniquement.

### Reste à faire (non vérifié)

- **Validation visuelle du corpus** : `docs/CORPUS_VISUEL.md` liste 30
  cartes réelles (5 par famille) et le protocole de comparaison
  aperçu/PDF. Aucune case n'est cochée : la comparaison à l'œil, dans un
  navigateur, reste à faire.
- **Impression réelle** d'une planche A4 à 100 % et contrôle des dimensions
  physiques, des traits de coupe et du fond perdu sur papier.
- Le comportement de capture dans la WebView Tauri/Windows (polices,
  images Scryfall, CORS) n'a pas été exercé ; seul le build web est vérifié.
- Les jetons restent en moteur local tant que mtg-card n'a pas de cadre
  jeton coloré ; à réévaluer si le paquet évolue.

## MVP-2 — Parcours deck (11 décembre 2026)

### Illustration locale remplaçable

- Dans l'éditeur, un panneau « Illustration personnalisée » permet de choisir
  une image locale, de la recadrer simplement (cover + zoom 1–3× et
  décalages horizontal/vertical ±50 % par curseurs, bouton Recentrer) et de
  revenir à l'illustration d'origine.
- Stockage : l'image est redécodée, limitée à 1600 px sur le grand côté et
  réencodée en WebP qualité 0,88 (JPEG en repli), avec réencodage plus petit
  si la data URL dépasse ~1,4 Mo. Elle est persistée dans
  `overrides.customArt` du projet (SQLite/IndexedDB, comme le reste) ;
  le recadrage est non destructif, appliqué au rendu.
- Chemins vérifiés par le code et les tests : aperçu FeSens et moteur local
  (transform CSS / SVG équivalents, clip sur le cadre d'illustration),
  exports individuels SVG/PNG/PDF (capture de l'aperçu stylé, ou SVG local
  autonome sans fetch pour les data URLs), planches PDF (capture hors écran
  avec le même transform ; si l'image est introuvable dans le DOM FeSens,
  échec explicite et repli local signalé, jamais silencieux).
- Les cartes d'un deck reprennent automatiquement les overrides du projet
  enregistré pour la même carte source, illustration comprise, avec un
  badge « Projet personnalisé + illustration locale appliqués » sur la ligne.
- Limite connue : sur les cadres au format d'illustration très différent
  (Saga surtout), le recadrage cover reste approximatif ; l'interface le dit.

### Import de deck robuste

- Le parseur texte ne perd plus de ligne en silence : chaque rejet est
  rapporté avec numéro de ligne, texte d'origine et raison (quantité
  invalide ou irréaliste, nom absent/illisible, parenthèses non fermées).
  Le reste du deck s'importe et reste imprimable.
- Formats durcis : quantités `4`, `4x`, `x4`, `4xNom`, nom seul (= 1),
  sections françaises et anglaises (Commandant, Réserve, Jetons…), préfixe
  `SB:`, commentaires `#`/`//` et en fin de ligne, marqueurs foil `*F*`,
  tags `[Ramp]`, apostrophes typographiques, noms double-face `A // B`,
  BOM et CRLF. Fichiers décodés en UTF-8/UTF-16 avec repli Windows-1252.
- CSV : virgule, point-virgule (Excel français) ou tabulation, en-têtes
  français ou anglais, erreurs ligne par ligne ; un guillemet non fermé
  rejette sa ligne au lieu d'abandonner le fichier.
- Résolution Scryfall : résumé « X lignes importées · Y lignes en erreur »,
  liste détaillée des erreurs, édition introuvable et nom ambigu
  (plusieurs cartes différentes de même nom) distingués, avertissement si
  l'édition demandée correspond à une autre carte, et un lot Scryfall en
  échec marque ses lignes sans perdre les autres lots. L'import URL
  Moxfield/Archidekt reste best-effort, inchangé.

### Progression d'export et planche de test A4

- Pendant l'export planche, le bouton affiche la capture par carte
  distincte (`Capture des cartes distinctes n/N — nom`), phase lente,
  avant la composition (`Composition de la planche n/N` copies).
- `scripts/generate-test-sheet.mjs` génère sans réseau une planche de test
  A4 : 9 cartes vectorielles de 63,5 × 88,9 mm exacts, fond perdu 1 mm,
  traits de coupe, aux réglages par défaut de l'application, plus une
  page 2 avec protocole de vérification, règle de 100 mm et rectangle
  témoin. Exemplaire généré pour l'utilisateur dans
  `planche-test-a4.pdf` (hors dépôt).
- **Impression papier réelle : à valider par l'utilisateur.** Aucune
  imprimante n'a été exercée ici ; dimensions physiques, échelle 100 %,
  coupe et fond perdu restent à confirmer sur papier, comme la validation
  visuelle du corpus MVP-1 et le comportement en WebView Tauri/Windows.

### Vérifié

- `npm test` et `npm run build` : voir le rapport de jalon (tests ajoutés
  pour le parseur, le décodage, l'illustration et la clé de cache planche).
- Aucun push, aucun commit distant ; modifications locales uniquement,
  par-dessus MVP-0/MVP-1 non commités.

## MVP-3 — Livraison personnelle (11 décembre 2026)

Dernier jalon du MVP resserré, réalisé localement par-dessus
MVP-0/MVP-1/MVP-2 non commités. Aucun push, aucun commit distant,
aucun workflow déclenché.

### Export / import JSON

- `src/card/projectTransfer.ts` : format versionné
  `mtg-card-remodeller/backup` v1, manifeste minimal (format, version,
  date d'export, application), deux périmètres — projet seul ou
  bibliothèque + projets. L'illustration personnalisée voyage dans le
  fichier (data URL des overrides) ; le snapshot source est conservé
  tel quel, donc l'aller-retour est fidèle et ne dépend ni de Scryfall
  ni du disque d'origine.
- Import validé par Zod **avant toute écriture** : JSON illisible,
  format inconnu, version future, contenu invalide, doublons internes
  et illustration démesurée (> 2 Mo de data URL) sont rejetés avec des
  messages explicites en français ; garde-fou fichier à 64 Mo.
- Conflits d'id au choix dans l'interface (panneau « Sauvegarde JSON »
  de la barre latérale) : **dupliquer** par défaut (nouvel id
  `…:import`, `…:import-2`… si répété, rien n'est écrasé) ou
  **remplacer**. Les cartes de bibliothèque portent l'id Scryfall :
  déjà présentes, elles sont rafraîchies, jamais dupliquées. La notice
  de fin d'import compte projets importés/remplacés/dupliqués et
  cartes rafraîchies ; un échec d'écriture en cours de route signale
  combien d'éléments étaient déjà enregistrés.
- 12 tests ajoutés (`src/card/projectTransfer.test.ts`) : aller-retour
  projet et bibliothèque avec illustration, fichiers invalides,
  conflits dans les deux modes.

### README d'usage personnel

- `README.md` restructuré : partie **Usage** d'abord (installation
  Windows depuis l'artefact GitHub Actions, parcours complet chercher
  → personnaliser → illustration → sauvegarde JSON → deck →
  impression à 100 %, limites connues, dépannage minimal), partie
  **Développement** ensuite. Mentions périmées corrigées au passage
  (planches au même moteur que l'aperçu depuis MVP-1, `npm ci`).
- `docs/DESKTOP.md` aligné : `npm ci`, suppression de la mention du
  repli localStorage, renvoi vers la validation Windows.

### Préparation installateur Windows

- `public/icon.svg` récupéré depuis le dépôt amont via l'API GitHub en
  lecture et écrit à l'identique localement (blob
  `464ab60075d10cb3cf3282e6729bb9ed76936844`, vérifié par
  `git hash-object` ; le fichier est donc propre vis-à-vis de l'index).
  `npm run tauri:icons` génère localement toutes les tailles exigées
  par `tauri.conf.json`, dont `icon.ico` ; `src-tauri/icons/` est
  gitignoré et régénéré en CI.
- Cohérence vérifiée : versions `0.2.0` alignées (package, Tauri,
  Cargo), CSP couvrant les hôtes réellement appelés (Scryfall,
  Moxfield, Archidekt, images `data:`/`blob:`), capabilities minimales
  (`core:default`, `sql:default`), base `sqlite:cards.db` cohérente
  entre front et Rust, workflows en `npm ci` avec tests avant build
  Windows et artefact NSIS/MSI conservé 14 jours.
- Incohérence documentée, non corrigée faute de compilateur Rust
  local : les `src-tauri/migrations/*.sql` ne sont pas chargés par
  Rust (migrations inline de `main.rs` faisant foi) et divergent sur
  l'index `idx_cards_name`, absent côté Rust. Sans impact
  fonctionnel ; à réconcilier lors d'un passage avec Rust disponible.
- `docs/VALIDATION_WINDOWS.md` : procédure exacte d'obtention de
  l'installateur (push sur `main` ou `workflow_dispatch`, artefact
  `mtg-card-remodeller-windows`) et checklist machine propre pas à
  pas — installation sans Node/Rust, SmartScreen, premier lancement,
  recherche, personnalisation, sauvegarde JSON, deck, planche,
  redémarrage et persistance, import dupliquer/remplacer, fichier
  invalide, impression 100 %, désinstallation et conservation des
  données, réinstallation.

### Code-splitting

- Atelier deck en `React.lazy` et moteur FeSens (`mtg-card`) en import
  dynamique : le chunk initial passe de **7 418 kB à 261 kB**
  (gzip 79 kB), l'atelier deck devient un chunk de 36 kB chargé à
  l'ouverture de l'onglet. L'aperçu affiche le moteur local pendant le
  chargement de FeSens puis bascule ; les exports individuels
  refusent explicitement de partir sur le mauvais moteur pendant ce
  chargement, et un échec de chargement FeSens est signalé sous
  l'aperçu avec repli local.
- L'avertissement Vite « chunk > 500 kB » **subsiste** pour le chunk
  FeSens (~7,1 Mo, assets du paquet `mtg-card` embarqués). Il est
  désormais chargé à la demande au lieu d'être dans le chunk initial,
  mais l'aperçu de l'éditeur le déclenche dès l'ouverture : le gain
  réel est un démarrage et un premier rendu plus légers, pas la
  disparition du poids. Réduire ce chunk supposerait de changer de
  moteur ou d'externaliser ses assets, hors périmètre MVP.

### Vérifié

- `npm test` : **82 tests réussis (17 fichiers)**, dont les 12
  nouveaux du transfert JSON. `npm run build` : réussi, tailles de
  chunks ci-dessus.
- Génération des icônes Tauri exécutée localement avec succès.
- Aucun push, aucun commit distant, aucun installateur produit.

### Reste à valider (conditions réelles)

- **Installateur Windows réel** : build par le workflow après accord
  de push ou `workflow_dispatch`, puis checklist
  `docs/VALIDATION_WINDOWS.md` sur machine propre. C'est le critère
  de sortie de MVP-3 ; d'ici là il est préparé, pas validé.
- **Corpus visuel** MVP-1 (`docs/CORPUS_VISUEL.md`) : comparaison à
  l'œil aperçu/PDF toujours à faire.
- **Impression papier** : planche A4 à 100 %, dimensions physiques,
  coupe et fond perdu à confirmer sur imprimante réelle.
- Comportement en WebView Tauri/Windows (capture FeSens, polices,
  téléchargements JSON/PDF) non exercé depuis Linux.
