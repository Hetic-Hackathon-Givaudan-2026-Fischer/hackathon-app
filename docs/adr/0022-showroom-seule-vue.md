# 0022. Le showroom 3D est la seule vue de l'app

- Statut : acceptée
- Date : 2026-12-02
- Décideurs : Arnaud Fischer

## Contexte

L'[ADR 0018](0018-retrait-liens-showroom.md) ouvrait l'app sur le dashboard (page Prévisions), le showroom 3D s'ouvrant depuis la barre latérale ou avec **Tab**. Le showroom a été repensé pour qu'un client voie en un coup d'œil si un arôme est une opportunité : vue d'ensemble d'une étagère (les plus prometteurs en haut à gauche), puis l'arôme choisi au premier plan avec sa courbe jusqu'en 2027 et trois preuves (durabilité, direction à 3 mois, lancements produits). La fiche complète d'un arôme et l'assistant IA y sont accessibles. Le dashboard double ces usages.

## Options

1. Garder les deux vues : deux interfaces à maintenir pour les mêmes données.
2. Ne garder que le showroom : moins de code, un seul parcours.

## Décision

Option 2. Complète l'[ADR 0018](0018-retrait-liens-showroom.md) : sa règle « l'app s'ouvre sur le dashboard » ne vaut plus.

Règles :

- `App.tsx` n'affiche que le showroom (`atelier/`) ; plus de dashboard ni de bascule **Tab**.
- Restent partagés depuis `components/dashboard/` : la fiche d'un arôme (`drawer/`), l'assistant (`assistant/`), les états et classes communes.
- Les routes de l'API ne changent pas, y compris celles que seul le dashboard lisait (`/dashboard/summary`, `/report`, `/simulate`, `/signals`…).

## Conséquences

- Positives : un seul parcours à maintenir ; une trentaine de composants et hooks en moins.
- Négatives, à accepter : plus de liste filtrable, de KPI globaux ni de simulation dans l'interface ; les routes qui les servaient restent sans client front.
- À revoir si : les équipes internes ont de nouveau besoin d'une vue tableau.
