# Corpus visuel de référence — MVP-1 WYSIWYG

Créé le 11 décembre 2026. **Ce corpus n'a pas encore été validé à l'œil** :
il définit les 30 cartes et le protocole qui permettront de prouver que
l'aperçu de l'éditeur et la planche PDF imprimée montrent la même chose.
Tant que les cases ne sont pas cochées après comparaison réelle, la
garantie WYSIWYG reste une propriété du code, pas un fait vérifié.

## Protocole de comparaison

Pour chaque carte du corpus :

1. Chercher la carte dans l'éditeur (préférence français), noter l'extension
   et le numéro de collecteur réellement utilisés dans la colonne « Édition ».
2. Observer l'aperçu : moteur indiqué sous la carte, débordements éventuels,
   symboles, illustration, cadre.
3. Ajouter la carte à une decklist (atelier decklist), vérifier le badge
   moteur sur la ligne, exporter la planche PDF en A4, 600 DPI, fond perdu
   1 mm, traits de coupe activés. Pour les recto-verso, exporter les deux
   faces (bouton « Face » sur la ligne).
4. Comparer le PDF à l'aperçu côte à côte, zoom 200 % : même cadre, même
   texte, même taille de police relative, aucun débordement nouveau,
   illustration non déformée.
5. Cocher la case seulement si les deux rendus sont visuellement identiques
   (aux artefacts de rasterisation près). Sinon, décrire l'écart dans la
   colonne « Écart constaté » et ne pas cocher.
6. Pour les jetons, le résultat attendu est le **moteur local signalé**
   (mtg-card 0.1.1 n'a pas de cadre jeton) : vérifier que le badge et le
   résumé l'annoncent, et que le rendu local reste propre.

Validation complète du corpus = 30 cases cochées, dont les 5 jetons en
repli local explicite. Une impression papier réelle d'au moins une planche
A4 (échelle 100 %) fait partie de la validation finale du MVP, pas de
chaque carte.

## Classique (layout normal — moteur FeSens attendu)

| ✓ | Carte | Pourquoi elle est dans le corpus | Édition utilisée | Écart constaté |
|---|---|---|---|---|
| [ ] | Lightning Bolt | Texte minimal, coût simple | | |
| [ ] | Sol Ring | Artefact, symbole d'activation dans le texte | | |
| [ ] | Counterspell | Éphémère bleu, texte court | | |
| [ ] | Llanowar Elves | Créature verte 1/1, capacité de mana | | |
| [ ] | Questing Beast | Texte de règles long et dense, test de débordement | | |

## Jeton (layout token — moteur local signalé attendu)

Chercher avec le type jeton et noter l'extension choisie : les noms de
jetons existent dans de nombreuses éditions.

| ✓ | Carte | Pourquoi elle est dans le corpus | Édition utilisée | Écart constaté |
|---|---|---|---|---|
| [ ] | Treasure | Jeton artefact sans force/endurance | | |
| [ ] | Soldier | Jeton créature blanc 1/1 | | |
| [ ] | Goblin | Jeton créature rouge 1/1 | | |
| [ ] | Clue | Jeton artefact avec capacité activée | | |
| [ ] | Zombie | Jeton créature noir 2/2 | | |

## Saga (layout saga — moteur FeSens attendu)

| ✓ | Carte | Pourquoi elle est dans le corpus | Édition utilisée | Écart constaté |
|---|---|---|---|---|
| [ ] | History of Benalia | Saga blanche classique, 3 chapitres | | |
| [ ] | Elspeth Conquers Death | Chapitres avec textes moyens | | |
| [ ] | The Binding of the Old Gods | Saga bicolore | | |
| [ ] | The Eldest Reborn | Chapitres à effets différents | | |
| [ ] | Kiora Bests the Sea God | Chapitres longs, test de débordement | | |

## Planeswalker (layout planeswalker — moteur FeSens attendu)

| ✓ | Carte | Pourquoi elle est dans le corpus | Édition utilisée | Écart constaté |
|---|---|---|---|---|
| [ ] | Jace, the Mind Sculptor | 4 capacités de loyauté | | |
| [ ] | Liliana of the Veil | Capacités +1 / −2 / −6 | | |
| [ ] | Teferi, Hero of Dominaria | Textes de capacités longs | | |
| [ ] | Chandra, Torch of Defiance | 4 capacités, coûts variés | | |
| [ ] | Karn Liberated | Capacités coûteuses, texte dense | | |

## Aventure (layout adventure — moteur FeSens attendu)

| ✓ | Carte | Pourquoi elle est dans le corpus | Édition utilisée | Écart constaté |
|---|---|---|---|---|
| [ ] | Bonecrusher Giant | Aventure rouge, créature 4/3 | | |
| [ ] | Brazen Borrower | Aventure bleue, vol + éphémère | | |
| [ ] | Murderous Rider | Aventure noire, lien de vie | | |
| [ ] | Lovestruck Beast | Aventure verte, condition d'attaque | | |
| [ ] | Giant Killer | Aventure blanche, capacité activée en plus | | |

## Transformable / recto-verso modal (moteur FeSens, deux faces)

Exporter et comparer **les deux faces** de chaque carte.

| ✓ | Carte | Pourquoi elle est dans le corpus | Édition utilisée | Écart constaté |
|---|---|---|---|---|
| [ ] | Delver of Secrets // Insectile Aberration | Transform classique, verso sans coût | | |
| [ ] | Huntmaster of the Fells // Ravager of the Fells | Transform avec jetons et dégâts | | |
| [ ] | Fable of the Mirror-Breaker // Reflection of Kiki-Jiki | Saga au recto, créature au verso | | |
| [ ] | Valki, God of Lies // Tibalt, Cosmic Impostor | Modal : créature // planeswalker, textes longs | | |
| [ ] | Sea Gate Restoration // Sea Gate, Reborn | Modal : éphémère // terrain | | |

## Résultat

- Date de validation :
- Validé par :
- Planche papier imprimée à 100 % : [ ] oui — imprimante :
- Écarts bloquants restants :
