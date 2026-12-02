"""IA générative de Data/IA (Ollama), contrat v2, relayée sans cache (ADR 0014,
0016, 0017)."""

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.forecast import Confidence, GeoCode, RegionCode, SegmentCode
from app.services.ports import AnalysisStatus

InsightFocus = Literal["complete", "trend", "buzz", "emerging", "business"]


class AiHealth(BaseModel):
    reachable: bool = Field(description="Ollama répond-il ?")
    host: str
    model: str
    model_installed: bool
    installed_models: list[str] | None = None
    error: str | None = None


class IndicatorDefinition(BaseModel):
    type: str
    definition: str


class Insight(BaseModel):
    """Explication d'un arôme : chiffres calculés, texte du LLM (ou texte modèle)."""

    flavor_id: int
    flavor_name: str
    momentum: AnalysisStatus
    momentum_reason: str
    growth_13w: float | None = Field(None, description="Ratio (0.12 = +12 %)")
    buzz_score: int | None = Field(None, ge=0, le=100)
    trend_score: int | None = Field(None, ge=0, le=100)
    v2_durable_probability: float | None = Field(None, ge=0, le=1)
    confidence: Confidence
    summary: str
    evolution_explanation: str
    key_drivers: list[str]
    business_opportunity: str
    recommendation: str
    data_limitations: list[str]
    indicator_definitions: dict[str, IndicatorDefinition]
    focus: InsightFocus
    generated_by: Literal["llm", "fallback"] = Field(
        description="À afficher : « rédigé par une IA » ou « texte modèle »"
    )
    model: str | None = None
    llm_error: str | None = None
    llm_seconds: float | None = None
    llm_attempts: int
    warnings: list[str]
    data_generated_at: str
    cached: bool


class AskCreate(BaseModel):
    question: str = Field(min_length=3, max_length=300)
    use_llm: bool = Field(True, description="false : réponse calculée, immédiate")


class FlavorRef(BaseModel):
    flavor_id: int
    flavor_slug: str
    flavor_name: str


class AskInterpretation(BaseModel):
    flavors: list[FlavorRef]
    geos: list[GeoCode]
    region: RegionCode | None = None
    segment: SegmentCode | None = None
    intent: Literal["opportunity", "risk"]


class AskFact(BaseModel):
    id: int = Field(description="Numéro du fait, cité [F1]… dans `answer`")
    text: str
    flavor_id: int | None = None
    flavor_slug: str | None = None
    geo: str | None = None


class AnswerBlock(BaseModel):
    """Section de `answer`, pour l'affichage (calculée par notre API)."""

    kind: Literal["text", "bullets", "chips"] = Field(
        description="text : paragraphe ; bullets : liste ; chips : « Kiwi +43 % »…"
    )
    title: str | None = Field(None, description="« Myrtille (Italie) »…")
    items: list[str] = Field(
        description="Un seul élément pour `text` ; renvois [F1] gardés"
    )


class AskRead(BaseModel):
    question: str
    interpretation: AskInterpretation
    answer: str
    blocks: list[AnswerBlock] = Field(
        [],
        description="`answer` découpé en sections (vide dans la réponse Data/IA brute)",
    )
    sources: list[int]
    facts: list[AskFact]
    generated_by: Literal["llm", "computed"]
    model: str | None = None
    attempts: int
    problem: str | None = None
    seconds: float
