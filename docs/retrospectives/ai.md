# Rétrospective : l'IA

- Équipe : n° 21, Matcha
- Auteurs : Arnaud (tech-lead)
- Période : du 05/11/2026 (setup) au 04/12/2026 (démo devant le jury), en deux semaines de hackathon (09 au 13/11, 30/11 au 04/12)

L'IA tient deux places dans ce projet : dans le produit (prévisions et textes rédigés par un LLM pour expliquer une tendance d'arôme), et dans ma façon de coder (Claude Code, skills, AGENTS.md). Le contexte d'équipe est dans [la rétrospective collaboration](collaboration.md).

## La chronologie

| Date  | Fait                                                                                                                                                      | Lien                                         |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| 05/11 | Socle : Ollama local, appelé par le contrat compatible OpenAI                                                                                             | [ADR 0001][a1]                               |
| 10/11 | AGENTS.md, CLAUDE.md, skill FastAPI officiel : le cadre des agents IA                                                                                     | [#14][p14], [ADR 0006][a6]                   |
| 11/11 | La Data/IA renonce à Mirofish (simulation multi-agents) ; ils se rabattent sur un modèle statistique et un petit LLM                                      | décision orale, [#18][i18]                   |
| 12/11 | La Data/IA intègre le LLM (`qwen2.5:1.5b`, le modèle fourni en cours) à son API                                                                           | Matcha-Data `c4e3766` à `6fce2b5`            |
| 12/11 | Je retire les questions IA du socle (personne ne les utilise), puis je relaie l'« insight » rédigé par le LLM de la Data/IA                               | [ADR 0011][a11], [ADR 0014][a14], [#29][p29] |
| 13/11 | Image GHCR de l'API Data/IA : Ollama et le modèle démarrent avec `docker compose up`                                                                      | `81e5bf5`, [ADR 0015][a15]                   |
| 01/12 | Data/IA 1.5.0 : prévisions, assistant `/ask`, fiabilité mesurée. Je mets les prévisions en cache CSV                                                      | [ADR 0016][a16]                              |
| 01/12 | Audit du Swagger Data/IA, puis réécriture du contrat en v2                                                                                                | [Matcha-Data #1][d1], [ADR 0017][a17]        |
| 01/12 | Je réécris le prompt de l'assistant pour un commercial, avec des réponses contrôlées par du code                                                          | Matcha-Data `ff3e8a7`                        |
| 01/12 | Ollama en sidecar sur Cloud Run, modèle dans l'image (Artifact Registry). Quatre hotfixes de prod dans la journée, dont trois sur cette chaîne d'image IA | [#34][p34], `25ab61b` à `9ed22a4`            |
| 02/12 | PR de Yannis : fuites de données retirées des modèles V3/V4, probabilités recalibrées                                                                     | [Matcha-Data #2][d2]                         |
| 02/12 | Refonte du front : PR co-écrites par Cursor (prototypes des PM) et Claude Code (mon intégration)                                                          | [#40][p40], [#41][p41]                       |
| 04/12 | Démo devant le jury, sur le cache des prévisions                                                                                                          | —                                            |

## Ce que j'ai appris

Le produit a deux modèles, qu'il ne faut pas confondre : un modèle de **prévision** (statistique, il calcule) et un **LLM** (il rédige). Les sources de cette section sont dans le dépôt Matcha-Data, surtout son `LIVRABLE.md`.

**Le modèle de prévision a été choisi par la mesure:** La Data/IA a comparé quatre familles de modèles pour dire si une hausse est durable ou un simple buzz. Toutes les méthodes et tous les seuils sont réglés sur le passé ancien (jusqu'à 2018), puis testés une seule fois sur 2019-2025, des années jamais vues pendant la mise au point. Le gagnant (V3, extra-trees) n'atteint que 61 % d'accuracy équilibrée, contre 50 % au hasard. Leur réponse, V4, ne tranche que lorsqu'il est sûr : ses verdicts « durable » sont justes 90 % du temps, mais il ne se prononce pas dans 28 à 67 % des cas selon le moment. La prévision à 3 mois donne le bon sens d'évolution dans 89 % des cas ; à 12 mois, 68 %, et ils ne publient aucune direction à cet horizon.

**Le LLM n'a pas été comparé:** `qwen2.5:1.5b` est « le modèle fourni en cours » (`LIVRABLE.md`, section 5) ; leur documentation utilise `qwen2.5:7b` pour les textes rédigés en local. Je n'ai pas pris part à ce choix : le 11/11, Mirofish venait de tomber, et je cherchais avec le Product comment rebondir. Ma responsabilité : je croyais, jusqu'à cette rétrospective, que le LLM avait été choisi par un benchmark comme le modèle de prévision. Je ne l'ai jamais vérifié. En production, nous servons le plus petit des deux modèles qu'ils utilisaient.

**Le partage entre calcul et texte:** Les chiffres et le statut sont calculés en Python ; le LLM ne rédige que le texte, et chaque réponse passe des contrôles automatiques (schéma JSON, aucun chiffre absent des faits, statut respecté, aucune cause inventée), testés dans `tests/test_assistant.py` ([ADR 0014][a14]). C'est la bonne séparation, mais elle ne protège pas d'un calcul faux. Pendant la dernière semaine, après la mise en ligne des modèles et de l'API sur la version finale des données (Data/IA 1.5.0, poussée le 30/11, Matcha-Data `2e89c60`), nous avons vu des arômes classés « Opportunité » alors que tous leurs indicateurs étaient en recul. Nous l'avons découvert à trois jours de la démo, parce que c'était la première fois que nous voyions les résultats réels. Leur propre test l'éclaire en partie : sur 1 580 hausses rejouées, 3 à 6 mois après une alerte, l'arôme avait plutôt baissé (−4 % en médiane), et ils en concluent que l'alerte « est un détecteur de pic, pas un signal d'achat ». Le LLM, lui, rédigeait une explication convaincante d'un statut faux. Un texte fluide rend une erreur plus crédible, pas moins.
**Le prompt:** La réponse de l'assistant contenait beaucoup d'informations en vrac et peu d'analyse : rien qu'un commercial puisse reprendre tel quel. Le 01/12, j'ai réécrit le prompt système (Matcha-Data `ff3e8a7`) :

- un destinataire nommé : « un commercial qui doit justifier une recommandation à son manager » ;
- une structure imposée : les arômes à pousser d'abord, une ou deux raisons chiffrées pour chacun, puis ce qui reste à confirmer ;
- la règle « un arôme en baisse n'est jamais une opportunité » ;
- le vocabulaire de data scientist interdit dans la réponse, et filtré par une expression régulière. Le petit modèle avait détourné « probabilité » en « probabilité d'augmentation ».

Ce que j'en retiens : le prompt ne corrige pas le calcul, il borne ce que le modèle a le droit d'en dire. Et un petit modèle se cadre par du code qui vérifie sa réponse, pas seulement par des consignes.

**Les données:** La collecte passait par des API : Google Trends (mensuel depuis 2004, 16 zones), Wikipédia, Reddit, Twitter et YouTube. Deux sources ont été testées puis écartées, faute d'effet mesurable sur les recherches : les lancements de produits (Open Food Facts) et le commerce international (UN Comtrade), avec une corrélation de 0,05 et 0,03 au mieux. Une limite apparaît jusque dans notre contrat : certains arômes n'ont pas de prévision, faute d'un volume de recherche suffisant ([ADR 0017][a17]).

**L'évaluation:** Côté prévision, elle est documentée, et je ne la connaissais pas assez : je l'ai lue en détail pour cette rétrospective, pas pendant le projet. Côté texte, il y a des contrôles automatiques, mais aucun jeu de questions de référence avec la réponse attendue. Ces contrôles vérifient qu'une réponse ne ment pas, pas qu'elle est utile.

**Ce que je croyais savoir:** Je pensais qu'en comparant les prévisions passées à la réalité, on pourrait réorienter le modèle. C'est plus complexe : avec peu de recul et des écarts faibles, cette boucle peut introduire de fausses données et fausser les résultats. Le dépôt en donne un exemple concret : le 02/12, la PR de Yannis retire des fuites de données (_leakage_, de l'information du futur utilisée pour régler le modèle) et recalibre les probabilités ([Matcha-Data #2][d2]). Un de leurs tests vérifie aussi qu'une prévision ne change pas quand on ajoute des mois après sa date de départ.

## Ce que j'ai construit pour la Data/IA, ou avec eux

**Le relais, sans IA chez nous:** Notre API ne génère aucun texte : elle relaie l'insight et l'assistant de la Data/IA (port `AiAssistant`), affiche toujours leur provenance (`generated_by`) et leurs limites (`data_limitations`), et répond `503` plutôt que d'inventer quand la Data/IA ne répond pas ([ADR 0014][a14]). Le 12/11, j'ai d'abord retiré les questions IA du socle ([ADR 0011][a11]), puis ajouté le relais le jour même : notre repli était alors trop rudimentaire, et nous avons choisi trois niveaux à la place. Le modèle quand il répond, les CSV pré-calculés par la Data/IA en cache ([ADR 0016][a16]), puis le repli CSV des tendances ([ADR 0008][a8]).

**Le contrat:** En exportant le Swagger de la Data/IA pour l'intégrer, j'ai vu que quelque chose ne passait pas. J'ai d'abord testé à la main : une dizaine de minutes pour cerner le problème. Ensuite seulement, j'ai demandé à mes agents un audit complet avec les informations que j'avais pu trouver en testant, ce qui a pas mal orienté l'audit, pour en mesurer l'étendue et lister les corrections. Il a relevé une quarantaine d'incohérences, dont un "id" (nom complêt: trend_id) qui était le nom anglais de l'arôme (exemple: blueberry et non un ID via un chiffre ou un UUID), d'où la v2 ([ADR 0017][a17], [Matcha-Data #1][d1]). L'ordre compte : je savais ce que je cherchais avant de déléguer, et je pouvais juger le résultat.

**Le déploiement:** Le modèle est construit dans une image Ollama (`infra/ollama/Dockerfile`), poussée dans Artifact Registry, et tourne en sidecar du service `data` sur Cloud Run, sans être exposé ([ADR 0021][a21], puis [ADR 0024][a24]). Au repos, aucune instance ne tourne (`min_instance_count = 0`). En production, une réponse de l'assistant prenait environ une minute. Le 01/12, cette chaîne a demandé trois des quatre hotfixes de la journée : construction de l'image (`25ab61b`), Ollama lancé sans les droits root (`caa88b3`), image GHCR mélangée à Artifact Registry, que Cloud Run refuse (`9ed22a4`).

**Ce que j'aurais pu faire autrement:** Le jour de la démo, nous avons servi le cache. Pour le produit, le cache seul suffisait. J'ai déployé le modèle pour apprendre à le faire, et je l'assume : c'est la compétence que je voulais acquérir. Mais ce choix a coûté une journée de hotfixes, la veille de la refonte du front, et j'aurais dû le présenter comme un apprentissage plutôt que comme un besoin du produit.

**Ce qui reste ouvert:** L'audit relevait qu'un GET pouvait lancer jusqu'à 80 s de calcul LLM. La v2 a ajouté une clé d'API (`X-API-Key`, secret généré par OpenTofu), mais la génération reste lente et synchrone : la requête HTTP reste ouverte pendant toute la minute de calcul.

## Mes nouvelles compétences en IA

Il y a deux semaines, je ne savais pas :

- **Écrire un prompt pour un petit modèle, et le vérifier par du code.** Le 01/12 (Matcha-Data `ff3e8a7`), j'ai appris qu'un modèle de 1,5 milliard de paramètres ne suit pas une consigne de façon fiable : il faut lui nommer un destinataire et imposer une structure, puis contrôler sa réponse après coup. Il avait détourné « probabilité » en « probabilité d'augmentation » ; la règle du prompt n'a pas suffi, c'est une expression régulière qui rejette désormais ce vocabulaire. Chaque règle est accompagnée de son test (`tests/test_assistant.py`).
- **Raisonner sur l'évaluation d'un modèle de prévision.** Le test se fait sur des années jamais vues pendant la mise au point (réglage jusqu'à 2018, test sur 2019-2025). Un score ne vaut que comparé au hasard : 61 % d'accuracy équilibrée contre 50 %. Un modèle peut gagner en fiabilité en refusant de trancher (V4 répond « incertain »). Et comparer les prévisions passées à la réalité ne suffit pas à corriger un modèle : sans précaution, on y fait entrer de l'information du futur (le _leakage_ retiré par la PR de Yannis, [Matcha-Data #2][d2]).
- **Distinguer ce qui relève d'un LLM et ce qui relève d'un modèle statistique.** Pendant le projet, je les confondais sous le mot « l'IA » : je croyais le LLM choisi par benchmark, comme le modèle de prévision. Le premier rédige, le second calcule, et ils ne s'évaluent pas de la même façon.

## L'IA dans de futurs projets

**Elle apporte de la valeur quand il faut traduire:** Sans analyse rédigée, le rapport d'opportunité n'est qu'une accumulation de statistiques, incompréhensible pour un commercial qui doit décider à partir de ces résultats. Le texte est là où se trouve la valeur pour Givaudan, à condition que les chiffres en dessous soient justes. Je garde une réserve : la prévision a été mesurée, mais pas le LLM. Il n'a été comparé à aucun autre, et je ne suis pas sûr que ce petit modèle soit le mieux adapté pour rédiger une recommandation.

**Elle ne vaut pas son coût là où une règle suffit:** La collecte (des appels d'API), la vérification et la standardisation des données : du code déterministe fait mieux, moins cher, et se teste. Côté exploitation, une IA n'a pas d'accès à la production : elle ne déploie pas et ne touche pas aux secrets. Dans ce projet, les déploiements passaient par `tofu apply` lancé à la main depuis ma machine ([ADR 0024][a24]) & deploiement continue depuis un push sur `main`.

## L'IA pour coder

**Les outils:** Claude Code avec Opus 5.5 en effort high, et Fable 5.2 en advisor (`/advisor`) la première semaine; ensuite Opus 5.5 seul, en effort high ou xhigh aux moments clés (audit v2, déploiement). Le skill Ponytail pour la génération : il m'a surtout servi à me faire reposer des questions quand ma demande était flou, et rendre le code plus claire et compréhensible. Le skill FastAPI, issu de la documentation officielle de FastAPI pour l'écriture et l'optimisation du code. Le serveur MCP Context7, imposé pour que l'agent lise la documentation à jour de nos bibliothèques plutôt que sa mémoire. Les PM, eux, avaient des idées précises qu'ils n'arrivaient pas à m'expliquer : ils les ont prototypées avec Cursor, puis je les ai adaptées et relues. Le dépôt garde la trace des deux : 51 commits co-écrits par Cursor, 11 par Claude, concentrés le 12/11, le 01/12 et le 02/12 ([#29][p29], [#34][p34], [#40][p40], [#41][p41]).

**Mon AGENTS.md, et pourquoi chaque règle:**

- Clean code et DRY : des fonctions courtes, que je limite à 20 lignes, pour la maintenabilité et la lisibilité ; une logique répétée se factorise. Limite : la règle écrite dit seulement « fonctions courtes », et aucun linter ne vérifie les 20 lignes, la limite des 20 lignes est imposée de par mon setup privé.
- Les écarts avec le skill FastAPI, écrits dans l'[ADR 0006][a6] : j'ai imposé des choix que l'IA ne recommandait pas, à partir de mon expérience de FastAPI.
- Le tag figé de l'image Data/IA ([ADR 0015][a15]) : plus de `latest` en production, chaque version de la Data/IA passe par moi avant d'arriver chez nous (avec une phase de test pour être sûr qu'elle fonctionne comme prévu et que ça ne risque pas de casser la prod).
- Les pièges connus (`db/init` joué une seule fois, délai du LLM à ne pas réduire, Prettier sur le Markdown) : chacun vient d'une erreur déjà commise.

**Ce qui a marché:** L'audit du contrat Data/IA (voir plus haut) : le diagnostic à la main d'abord, l'agent ensuite pour l'étendue. Le portage du prototype 3D, avec des sous-agents spécialisés three.js, en 2 à 3 h ([#19][p19]). Je n'ai pas eu de dépendance inventée : Context7 et les modèles récents y sont pour beaucoup.

**Ce qui a échoué:** La refonte du 02/12 ([#40][p40]) a laissé du code mort, et il y en a encore. Exemple visible dans AGENTS.md lui-même : `web/src/engine/` est décrit comme « l'ancien moteur du magasin 3D », dont le showroom ne réutilise que quelques pièces. Les agents ajoutent vite ; ils ne retirent que ce qu'on leur demande de retirer, et je ne leur ai pas demandé.

**Le code des PM:** Le temps passé n'était pas tant sur le code que sur l'écart entre ce qu'ils imaginaient et ce que Cursor avait produit. J'ai surtout conseillé des skills (three.js, par exemple) pour que leur prochain prototype soit plus proche de leur idée.

## Les risques à surveiller, en tech-lead

**Ce que j'ai observée:**

- **Du code mal compris:** Il y en a eu, moins qu'au début : je comprends aujourd'hui mieux ce que l'agent écrit, mais il reste des améliorations possibles et du code mort.
- **La charge de relecture:** C'est le point le plus faible. Seul dev, je relisais avant chaque PR, mais pas de façon systématique, et sans outil. Le travail est passé de l'écriture à la relecture, et rien ne garantissait qu'elle ait lieu.
- **Les secrets:** Aucun n'est passé dans un prompt. En production, ils sont générés au premier déploiement par OpenTofu (`random_password`, `infra/secrets.tf`) et rangés dans Secret Manager.
- **Des compétences qui s'érodent:** Certaines, sûrement, mais remplacées par d'autres. Aujourd'hui, une IA écrit du code mieux qu'un développeur moyen. Là où l'humain reste indispensable, c'est la créativité, le produit et la réflexion à long terme sous contraintes. Si on décrit une idée vague, l'IA fera quelque chose de vague : la compétence ne disparaît pas, elle se déplace de l'écriture du code vers la conceptualisation, la création de produit et la vision à long terme.

**Ce que je mettrais en place dans une équipe:**

1. **Chaque PR passe trois contrôles automatiques, dans cet ordre** : sécurité (déjà en place, `security.yml`), qualité (linters, plus une longueur maximale de fonction vérifiée par l'outil et non plus seulement écrite dans AGENTS.md), puis couverture de tests. Vérifiable : la CI échoue sur une fonction de plus de 20 lignes.
2. **Un agent de revue passe sur chaque PR** (CodeRabbit ou équivalent). Il propose des changements au format d'un mini-ADR : ce qu'il change, pourquoi ceci plutôt que cela. Un humain accepte ou refuse chaque proposition. Vérifiable : aucune PR fusionnée sans commentaire de l'agent ni approbation humaine.
3. **Un cadre strict pour les agents** : ADR clairs, workflows de sécurité, agents, skills et scripts propres au projet, règles qui limitent ce qu'un agent peut toucher (jamais la production ni les secrets). Vérifiable : les identifiants de production sont absents de la machine où tourne l'agent.
4. **Le code mort se retire dans la PR qui le créee** : Une refonte liste ce qu'elle remplace et le supprime. Vérifiable : un outil de détection de code non utilisé (knip côté front, par exemple) tourne en CI.
5. **Pour l'IA du produit, des cas de référence dès la livraison du contrat** : quelques arômes au résultat connu, rejoués à chaque montée de version de la Data/IA. Vérifiable : un test qui échoue si un arôme en recul sur tous ses indicateurs sort « Opportunité ».
6. **Aucune modification de la production à la main** : un réglage fait dans la console est reporté dans `infra/` le jour même. Vérifiable : `tofu plan` ne montre aucune différence.

[a1]: ../adr/0001-client-ia.md
[a6]: ../adr/0006-cadre-agents-ia.md
[a8]: ../adr/0008-source-tendances-repli.md
[a11]: ../adr/0011-retrait-questions-ia.md
[a14]: ../adr/0014-insight-ia-generative.md
[a15]: ../adr/0015-api-data-image-ghcr.md
[a16]: ../adr/0016-previsions-cache-ia-data.md
[a17]: ../adr/0017-refacto-api-data-ia-v2.md
[a21]: ../adr/0021-ollama-sidecar-cloud-run.md
[a24]: ../adr/0024-prod-deploiement.md
[i18]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/issues/18
[p14]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/14
[p19]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/19
[p29]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/29
[p34]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/34
[p40]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/40
[p41]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/41
[d1]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/Matcha-Data/pull/1
[d2]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/Matcha-Data/pull/2
