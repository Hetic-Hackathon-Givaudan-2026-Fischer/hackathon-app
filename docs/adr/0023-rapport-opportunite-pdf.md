# 0023. Le rapport d'opportunité d'un arôme est un PDF généré par l'API (fpdf2)

- Statut : acceptée
- Date : 2026-12-02
- Décideurs : Arnaud Fischer

## Contexte

Le showroom ([ADR 0022](0022-showroom-seule-vue.md)) montre en un coup d'œil si un arôme est une opportunité. Les équipes veulent laisser au client un document : le verdict, les trois preuves (durabilité, direction à 3 mois, preuve marché), la courbe jusqu'en 2027, l'analyse de l'IA et les débouchés produits. Les données viennent de trois ports existants (`TrendSource`, `ForecastSource`, `AiAssistant`) ; le texte en français doit rester le même quel que soit le client (front, mail, script).

## Options

1. Impression du navigateur (`window.print()` sur une page dédiée) : aucune dépendance, courbe identique à l'écran ; pas un vrai téléchargement, rendu variable selon le navigateur, logique de rédaction dans le front.
2. PDF généré par l'API avec fpdf2 (Python pur, dépend de fontTools et Pillow) : vrai fichier, même rapport pour tout client ; la courbe est redessinée côté serveur.
3. HTML → PDF (WeasyPrint, Chromium) : rendu riche, mais bibliothèques système lourdes dans l'image.

## Décision

Option 2.

Règles :

- `services/opportunity.py` rassemble les données et rédige le contenu (`OpportunityContent` dans `ports.py`, libellés et chiffres déjà en français) ; il ne connaît que le port `ReportRenderer`.
- `renderers/opportunity_pdf.py` ne fait que la mise en page (fpdf2), sans logique métier ; un autre format serait une autre implémentation du port.
- Police embarquée : Noto Sans (OFL, `app/assets/fonts/`), les polices de base du PDF n'ayant ni « ’ » ni « œ ». Pas de signe moins typographique (absent de Noto Sans) : tiret simple.
- L'analyse IA est facultative : sans LLM joignable, le rapport sort sans elle. Arôme inconnu ou sans prévision : `404`.

## Conséquences

- Positives : un fichier `rapport-opportunite-<slug>.pdf` à envoyer au client ; contenu testé sans PDF (`build_content`) ; rendu remplaçable.
- Négatives, à accepter : trois dépendances Python de plus (fpdf2, fontTools, Pillow) et 1 Mo de polices ; jusqu'à une minute d'attente si l'analyse IA n'est pas en cache chez Data/IA ; la courbe du PDF est une seconde implémentation de celle du front (`ForecastChart.tsx`).
- À revoir si : le rapport doit suivre exactement la charte du showroom (passer à l'option 3) ou être envoyé sans attendre l'IA (génération en tâche de fond).
