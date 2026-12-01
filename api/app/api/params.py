"""Paramètres de chemin partagés par les endpoints."""

from typing import Annotated

from fastapi import Path
from pydantic import BeforeValidator

from app.schemas.forecast import HorizonMonths

# Entier stable de Data/IA (ADR 0017) ; le slug n'est jamais un identifiant
TrendId = Annotated[int, Path(ge=1, description="Identifiant entier de l'arôme")]
# Une URL ne transporte que du texte : "3" doit devenir 3 avant le contrôle du Literal
HorizonQuery = Annotated[HorizonMonths, BeforeValidator(int)]
