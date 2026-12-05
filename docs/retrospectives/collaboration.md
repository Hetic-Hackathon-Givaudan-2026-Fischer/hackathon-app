# Rétrospective : la collaboration

- Équipe : n° 21, Matcha
- Auteurs : Arnaud (tech-lead)
- Période : du 05/11/2026 (setup) au 04/12/2026 (démo devant le jury), en deux semaines de hackathon (09 au 13/11, 30/11 au 04/12) séparées par une période en entreprise

## Le contexte

Six personnes, trois métiers :

| Rôle    | Qui                    | Attendu                                                          |
| ------- | ---------------------- | ---------------------------------------------------------------- |
| Dev     | Arnaud (seul dev)      | Socle, API, front, intégration de l'analyse Data/IA, déploiement |
| Product | Paul, Maxence          | Vision, priorités, tickets, prototypes d'interface               |
| Data/IA | Roland, Imrane, Yannis | Sourcer les données, les analyser, exposer une API de prédiction |

Ce qui était prévu au départ (SPIKE-1, [#7][i7]) : collecte de données → raffinage → **Mirofish** comme moteur de simulation multi-agents à adapter → restitution en dashboard ou en supermarché 3D. Le MVP ([#18][i18]) exigeait aussi un backtesting historique, « fonctionnalité fondamentale ».

Côté process, posé avant le hackathon : modèle de PR, CODEOWNERS, CI, hooks pre-commit ([#1][p1] à [#4][p4]), GitFlow `develop` / `main`, et un GitHub Project pour les tickets.

## La chronologie

| Date         | Fait                                                                                                                                                       | Lien                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 05/11        | Socle noté du setup : Express, PostgreSQL, Ollama local, Docker, CI                                                                                        | [#1][p1] à [#6][p6]                      |
| 10/11        | On apprend qu'on peut changer de stack : backend réécrit en FastAPI                                                                                        | [#12][p12]                               |
| 10/11        | Les PM ouvrent les SPIKE 1 à 4, tous construits autour de Mirofish                                                                                         | [#7][i7], [#8][i8], [#9][i9], [#11][i11] |
| 11/11 (mer.) | La Data/IA annonce que Mirofish n'est pas faisable en deux semaines avec ses compétences ; on accepte la solution proposée par Imrane, faute d'alternative | décision orale                           |
| 11/11        | J'écris le MVP en ticket : la décision avait été prise à l'oral, aucun PM ne l'avait consignée                                                             | [#18][i18]                               |
| 11/11        | Premier prototype 3D d'un PM, en HTML/CSS/three.js, alors que React + TypeScript avait été acté sur Discord et à l'oral                                    | `583d1c1`                                |
| 12/11        | Premier Swagger Data/IA (1.2.0), servi par un tunnel ngrok. J'adapte le backend et ajoute un repli CSV                                                     | `b59008c`, [ADR 0008][a8]                |
| 12/11        | Le prototype 3D est porté en React/TypeScript : 2 à 3 h, tests compris                                                                                     | [#19][p19], `5ff4608`, [ADR 0007][a7]    |
| 13/11        | Je crée l'image GHCR de l'API Data/IA dans leur dépôt : toute la stack démarre en un `docker compose up --build`                                           | [#30][i30], [ADR 0015][a15]              |
| 19/11        | Retours écrits des intervenants sur nos pitchs (Discord), pendant la période en entreprise                                                                 | voir « Avec le Product »                 |
| 30/11        | Data/IA 1.5.0 : prévisions, assistant IA, « machine à remonter le temps » (le backtesting, en version très réduite)                                        | Matcha-Data                              |
| 01/12        | Audit de l'API Data/IA (40 min) : une quarantaine d'incohérences. Réécriture en v2 (3 à 4 h)                                                               | [Matcha-Data #1][d1], [ADR 0017][a17]    |
| 01/12        | Passage de Vercel à Cloud Run, Cloud SQL et Ollama en sidecar ; cinq hotfixes de prod dans la journée                                                      | [#33][p33], [#34][p34], [ADR 0024][a24]  |
| 01-02/12     | Retrait des liens showroom clients, puis du dashboard : le showroom 3D devient la seule vue, centrée sur les meilleurs arômes                              | [ADR 0018][a18], [ADR 0022][a22]         |
| 02/12        | J'approuve la PR de calibration de Yannis, avec un commentaire sur ce qu'il faudra reprendre                                                               | [Matcha-Data #2][d2]                     |
| 02/12        | Refonte de l'interface et mise en production                                                                                                               | [#38][p38], [#40][p40], [#41][p41]       |
| 04/12        | Démo devant le jury                                                                                                                                        | —                                        |

## Avec la Data/IA

**Ce qui a marché.** L'API Data/IA tourne en production, à côté de la nôtre, avec un cache de prévisions quand elle ne répond pas. Le contrat v2 (identifiants entiers, clés en anglais, erreurs typées) a été relu avec eux avant et après la réécriture, et ils ont continué dessus : la PR de Yannis du 02/12 part de cette base.

**Les difficultés.**

- Mirofish est tombé le mercredi de la première semaine. Le cœur du sujet, l'analyse IA des tendances, a été remplacé par la solution d'Imrane parce que nous n'avions rien d'autre, pas parce qu'elle répondait mieux au besoin. J'avais testé la démo Mirofish avec eux (SPIKE-3, [#9][i9]) : l'idée était de partir de sa base pour en faire notre version, pas de l'utiliser telle quelle.
- Le premier contrat exploitable est arrivé le 12/11, la veille de la fin de la première semaine, après de nombreuses relances de ma part. Jusque-là, mon backend reposait sur des suppositions.
- L'API tournait sur la machine d'un membre, derrière un tunnel ngrok dont l'URL changeait à chaque relance.
- L'audit du 01/12 a relevé une quarantaine d'incohérences. La plus parlante : l'« identifiant » d'un arôme était son nom anglais, et le même concept portait cinq noms différents.
- Les PM ont réparti les tâches de la Data/IA à l'oral, sans ticket. Sur trois personnes, deux ont produit du code ; sans ticket, je n'avais aucun moyen de voir ce qui bloquait la troisième, ni de le voir assez tôt pour réagir.
- Python, FastAPI et Docker étaient nouveaux pour une partie de l'équipe Data/IA.

**Ce que j'ai fait, que je n'avais pas prévu.**

- L'image GHCR (13/11). Je considère que c'est le rôle du dev : la Data/IA est spécialisée dans les données, le dev accompagne pour que leur solution s'intègre au projet. C'était aussi le moyen le plus rapide de rester à jour et d'avoir une version propre en production.
- La réécriture de leur API en v2 (01/12). Nous en avions parlé avant : il fallait aller vite pour déployer, et partir d'identifiants qui étaient des noms ne tenait pas. Je leur ai expliqué le problème avant de réécrire, puis j'ai repris le résultat avec eux pour vérifier qu'il était clair et qu'ils étaient d'accord pour continuer dessus.
- La relecture de la PR de Yannis (02/12). Je l'ai approuvée en écrivant : « c'est juste un POC, et on n'a plus beaucoup de temps », avec la liste de ce qu'il faudra reprendre, comme les noms de variables d'une lettre. Je lui ai expliqué en privé pourquoi des noms lisibles et des conventions comptent, pour lui comme pour moi.

**Ce qu'ils ont appris, je l'espère :** Docker, FastAPI, et surtout pourquoi un Swagger doit être complet, avec ses erreurs et ses codes de réponse. Pour certains, aussi, la dimension produit et le poids de leur rôle dans l'équipe.

**Ce que j'ai appris :** faire confiance, et prendre le temps d'expliquer des choses qui me paraissaient basiques à des personnes pour qui elles ne l'étaient pas. Patience et confiance.

## Avec le Product

**La vision de départ** était ambitieuse : simulation multi-agents sur Mirofish, backtesting historique, rapport complet par tendance ([#18][i18]). Il en reste un modèle statistique, un backtesting très réduit (la fiabilité mesurée de Data/IA 1.5.0) et un rapport d'opportunité en PDF.

**Les arbitrages et les désaccords.** La première semaine, nous avions des idées mais nous n'arrivions pas à nous mettre d'accord. Mirofish était au centre du conflit, le périmètre aussi. Dire oui ou non aux attentes des PM n'était pas simple : il fallait gérer leur frustration face à ce que la Data/IA pouvait livrer en deux semaines, et l'intégration de l'analyse IA, le sujet principal, attendait la Data.

**La stack du front.** React + TypeScript avait été acté sur Discord et à l'oral, pour que les PM puissent générer un prototype avec une IA. Le prototype du 11/11 est arrivé en HTML/CSS/three.js. Je l'ai porté en React en 2 à 3 h, tests compris, avec Claude Code et des sous-agents spécialisés three.js. La décision n'a été écrite dans un ADR ([0007][a7]) que le 12/11, le lendemain.

**Les tickets.** J'ai proposé un GitHub Project dès le début et je l'ai redemandé plusieurs fois. L'équipe a préféré le canal Discord comme base de notes et de tickets. C'est resté une frustration, pour moi comme pour la Data/IA, qui n'avait pas de tâches structurées. Les seuls tickets du dépôt sont les SPIKE et ceux que j'ai écrits moi-même.

**Le retour des intervenants, le 19/11 :**

> Toutes les tendances sont présentées de la même façon, sans classification ou hiérarchie ? […] Quel est l'objectif réel derrière ? Voir les tendances ou viser un effet wow chez le prospect/le client ?

> À quoi sert le ShowRoom3D ? Je n'en vois pas l'intérêt, pragmatiquement.

Après une discussion avec l'intervenant tech et les PM, nous avons gardé la 3D pour l'effet « wow », mais réduite à l'essentiel : une étagère des meilleurs arômes, puis l'arôme choisi au premier plan avec trois preuves. Le dashboard et les liens showroom clients sont partis ([ADR 0018][a18], [ADR 0022][a22]). La refonte a pris environ 2 h de code, plus 1 h à 1 h 30 de réflexion, de discussion et de recherche d'inspiration, le 02/12. Le retour datait du 19/11, pendant la période en entreprise : il a attendu treize jours avant d'être traité.

## Mes décisions de tech-lead

**Celles qui ont marché.**

- Le repli CSV dès le 12/11 ([ADR 0008][a8]), puis le cache des prévisions ([ADR 0016][a16]) : le front n'a jamais dépendu du tunnel ngrok ni de la disponibilité de l'API Data/IA.
- L'image GHCR et le `docker compose up --build` unique : n'importe qui lance toute la stack, Data/IA comprise.
- Le passage de Vercel à Google Cloud Run. Je ne le regrette pas : il fallait une version déployée accessible pendant un mois, avec une IA qui fonctionne ou au minimum son cache, et le respect du RGPD et de la gouvernance des données.
- La relecture du code des PM sans le refuser : quand il ne fonctionnait pas, je le corrigeais en leur montrant comment le faire eux-mêmes. Seul dev de l'équipe, je faisais relire mes propres PR par une IA sans contexte préalable, pour avoir un regard extérieur.

**Celles que je regrette.**

- Avoir accepté que les tickets restent sur Discord. Nous en avions parlé ensemble, et j'aurais dû tenir : c'est ce qui a rendu invisible le travail de la Data/IA et les décisions du Product.
- Ne pas avoir outillé la Data/IA dès le début : un dépôt initialisé avec une architecture d'API, des skills, et les outils de collecte dont ils avaient besoin (scraping). Je l'ai fait le 01/12 avec la v2 ; fait le 10/11, il leur aurait donné ces bases dès la première semaine.
- Ne pas avoir proposé un point quotidien, le matin, entre la Data/IA et moi, pour voir les problèmes, les frustrations et les besoins avant qu'ils bloquent l'intégration.
- Ne pas avoir assez expliqué ni justifié nos choix d'architecture à l'oral, devant le jury, le 04/12. Ils sont écrits dans les ADR, mais je ne les ai pas défendus à voix haute. Quand un membre du jury m'a interrogé sur la maintenabilité de l'architecture, ma réponse est partie un peu hors sujet.

## La prochaine fois

1. **Toute décision de stack ou de périmètre est écrite le jour même** (ADR ou ticket), avant que quelqu'un code dessus. Vérifiable : chaque technologie du dépôt a un ADR daté d'avant son premier commit.
2. **Le contrat de la Data/IA est livré au jour 2** : un Swagger complet, avec ses erreurs et ses codes de réponse, dans une PR que je relis. Le jour 1, j'initialise leur dépôt (structure FastAPI, Dockerfile, image GHCR). Vérifiable : la PR du contrat est fusionnée le mardi de la première semaine.
3. **L'interface est montrée à un intervenant au plus tard à J-5**, et chaque retour écrit devient un ticket sous 48 h. Vérifiable : un ticket daté par retour, aucune refonte d'interface dans les deux derniers jours.

[i7]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/issues/7
[i8]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/issues/8
[i9]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/issues/9
[i11]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/issues/11
[i18]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/issues/18
[i30]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/issues/30
[p1]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/1
[p4]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/4
[p6]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/6
[p12]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/12
[p19]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/19
[p33]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/33
[p34]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/34
[p38]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/38
[p40]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/40
[p41]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app/pull/41
[d1]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/Matcha-Data/pull/1
[d2]: https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/Matcha-Data/pull/2
[a7]: ../adr/0007-front-react.md
[a8]: ../adr/0008-source-tendances-repli.md
[a15]: ../adr/0015-api-data-image-ghcr.md
[a16]: ../adr/0016-previsions-cache-ia-data.md
[a17]: ../adr/0017-refacto-api-data-ia-v2.md
[a18]: ../adr/0018-retrait-liens-showroom.md
[a22]: ../adr/0022-showroom-seule-vue.md
[a24]: ../adr/0024-prod-deploiement.md
