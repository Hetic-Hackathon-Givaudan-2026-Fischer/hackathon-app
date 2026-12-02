# 0018. Retirer les liens showroom clients

- Statut : acceptée (complétée par [0022](0022-showroom-seule-vue.md))
- Date : 2026-12-01
- Décideurs : Arnaud Fischer

## Contexte

L'[ADR 0010](0010-liens-showroom.md) ouvrait la vue immersive aux clients par un lien temporaire (`/showroom/{jeton}`), créé depuis le dashboard. Ce n'est plus la direction retenue pour le prototype : le showroom reste une vue interne, ouverte depuis le dashboard.

## Options

1. Garder les liens : une table, un service, des routes et une page client que personne n'utilise.
2. Les retirer : moins de code et de surface d'attaque (routes publiques à jeton).

## Décision

Option 2. Remplace l'[ADR 0010](0010-liens-showroom.md).

Règles :

- Plus de routes `/showroom/...`, de table `showroom_links`, de variables `PUBLIC_WEB_URL` ni `SHOWROOM_LINK_TTL_HOURS`, ni d'URL `/showroom/{jeton}` côté front.
- L'app s'ouvre sur le dashboard (Prévisions) ; le showroom 3D s'ouvre depuis la barre latérale ou avec **Tab**.

## Conséquences

- Positives : moins de code à maintenir ; plus aucune route accessible sans être dans l'interface interne.
- Négatives, à accepter : une base déjà créée garde sa table `showroom_links` (inutile, sans effet) ; `DROP TABLE showroom_links;` pour la retirer.
- À revoir si : des clients doivent de nouveau voir le showroom sans compte.
