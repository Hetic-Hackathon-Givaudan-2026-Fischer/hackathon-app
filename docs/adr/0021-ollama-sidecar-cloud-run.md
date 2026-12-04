# 0021. Déployer Ollama en sidecar du service Data/IA sur Cloud Run

- Statut : remplacée par [0024](0024-prod-deploiement.md)
- Date : 2026-12-01
- Décideurs : Arnaud Fischer

## Contexte

L'[ADR 0019](0019-deploiement-cloud-run.md) ne déploie pas Ollama : en production, `data` cherche Ollama sur `http://127.0.0.1:11434` (sa valeur par défaut d'`OLLAMA_HOST`), n'y trouve rien, et l'assistant renvoie un texte calculé avec `probleme: "Ollama injoignable…"`. L'équipe veut les textes rédigés par le LLM en production.

Faits :

- Cloud Run n'a pas de volume persistant : un modèle téléchargé au démarrage (~1 Go pour `qwen2.5:1.5b`) le serait à chaque démarrage à froid.
- Un service Cloud Run peut porter plusieurs conteneurs (sidecars) qui partagent `localhost`.
- L'image `matcha-data` n'envoie aucun jeton d'identité à Ollama : un service Ollama privé (IAM) demanderait de changer son code.
- Cloud Run refuse de mélanger une image `ghcr.io` avec une image d'une autre source dans un même service (erreur 400 au premier `apply`) : l'image `matcha-data` ne peut plus être tirée de GHCR à côté d'un sidecar.
- L'API d'Ollama n'a pas d'authentification (`/api/pull`, `/api/delete` ouverts) : un service public serait utilisable par n'importe qui.

## Options

1. Sidecar `ollama` dans le service `data`, modèle dans l'image : aucun code ni variable changé, Ollama jamais exposé. Inconvénient : chaque instance de `data` porte son Ollama (4 vCPU, 4 Go).
2. Service Cloud Run `ollama` séparé et public : simple. Inconvénient : LLM ouvert à tous, sur notre facture.
3. Service `ollama` séparé et privé (`--ingress=internal` + egress VPC de `data`, ou IAM) : propre. Inconvénients : réseau VPC à configurer, ou code de Matcha-Data à modifier.
4. GPU L4 : réponses rapides. Inconvénients : cher, quota GPU à demander.

## Décision

Nous choisissons l'option 1 parce qu'elle ne change ni le code ni le réseau et n'expose pas Ollama. L'image est construite depuis [`infra/ollama/Dockerfile`](../../infra/ollama/Dockerfile) (`ollama/ollama:0.5.7`, même version que `compose.yml`, modèle téléchargé pendant le build) et poussée dans Artifact Registry. `data` démarre après Ollama (`depends_on` + sonde TCP sur 11434). L'image `matcha-data` est copiée de GHCR dans Artifact Registry (`docker pull`, `tag`, `push`), comme le prévoyait l'ADR 0019 ; son tag est `data_image_tag` (`infra/variables.tf`).

## Conséquences

- Positives : textes rédigés par le LLM en production ; rien à changer côté Data/IA ni côté `app` ; toujours gratuit au repos (`min_instance_count = 0`).
- Négatives, à accepter : première question après un démarrage à froid lente (chargement du modèle, ~30-60 s), puis 10 à 25 s par réponse ; jusqu'à 2 × 5 vCPU facturés pendant les requêtes ; image Ollama à reconstruire à la main pour changer de modèle ou de version ; image Data/IA à recopier à la main à chaque montée de version.
- À revoir si : réponses trop lentes (GPU L4) ; `data` doit monter au-delà de 2 instances (service Ollama séparé et privé, option 3).
