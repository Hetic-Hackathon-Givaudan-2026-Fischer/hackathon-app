"""Ports des services : ce dont la logique métier a besoin, sans dire comment.

Les implémentations (SQLAlchemy, httpx, CSV) vivent dans app/repositories et
app/clients ; seul app/api/deps.py les relie à ces Protocols.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, datetime
from typing import TYPE_CHECKING, Literal, Protocol

if (
    TYPE_CHECKING
):  # schémas au format Data/IA (ADR 0016) ; à l'exécution : import circulaire
    from app.schemas.ai import AiHealth, AskRead, Insight, InsightFocus
    from app.schemas.forecast import (
        Confidence,
        CountryForecast,
        ForecastCard,
        ForecastItem,
        GeoCode,
        HorizonMonths,
        Priorities,
        RadarItem,
        RegionCode,
        RegionPriorities,
        Reliability,
        ScenarioCard,
        SegmentCode,
        Signals,
    )

# --- Santé -----------------------------------------------------------------------


class DatabaseProbe(Protocol):
    """Sonde de la base, pour le healthcheck."""

    async def server_version(self) -> str: ...


# --- Tendances (indépendantes du format Data/IA comme du CSV) -------------------

# cache : résultats pré-calculés de Data/IA (CSV), pour les prévisions seulement
Origin = Literal["data_ai", "csv_fallback", "cache"]


@dataclass(frozen=True, slots=True)
class DataStatus:
    """D'où viennent les données servies, et de quand elles datent."""

    origin: Origin
    data_date: date | None
    fetched_at: datetime
    api_version: str | None = None


@dataclass(frozen=True, slots=True)
class SeriesPoint:
    """Un point de la série temporelle d'un arôme."""

    period: date
    value: float


@dataclass(frozen=True, slots=True)
class Evidence:
    """Une source citée à l'appui d'une tendance (article, vidéo…)."""

    source: str
    published: date | None
    title: str | None
    url: str | None


ProductBasis = Literal["products", "family"]
AnalysisStatus = Literal[
    "exploding",
    "emerging",
    "growing",
    "seasonal",
    "stable",
    "declining",
    "insufficient_data",
]
AnalysisConfidence = Literal["high", "medium", "low"]


@dataclass(frozen=True, slots=True)
class ProductShare:
    """Un type de produit (rayon) où l'arôme est présent.

    `basis` « family » : aucun produit trouvé, type déduit de la famille ;
    `share` est alors None.
    """

    code: str
    label: str
    products: int
    share: float | None
    basis: ProductBasis


@dataclass(frozen=True, slots=True)
class TrendAnalysis:
    """Indicateurs métier calculés par Data/IA (sans LLM).

    `buzz_score` / `trend_score` : rangs relatifs de 0 à 100 (bêta).
    """

    status: AnalysisStatus
    reason: str
    buzz_score: int | None
    trend_score: int | None
    confidence: AnalysisConfidence


@dataclass(frozen=True, slots=True)
class TrendRecord:
    """Un arôme : identité, indicateurs bruts et, si un modèle tourne, son verdict.

    `id` : entier stable de Data/IA (taxonomy/flavors.csv) ; `slug` : lisible,
    jamais un identifiant. `indicators` : clés de app/core/indicators.py. Clé
    absente = indicateur non fourni par la source ; None = fourni mais vide.
    """

    id: int
    slug: str
    name: str
    family: str
    indicators: Mapping[str, float | None]
    status: str | None = None
    score: float | None = None
    v1_verdict: str | None = None
    confidence: AnalysisConfidence | None = None
    series: tuple[SeriesPoint, ...] = ()
    evidence: tuple[Evidence, ...] = ()
    watch_points: tuple[str, ...] = ()
    name_en: str | None = None
    main_product_type: str | None = None
    product_types: tuple[ProductShare, ...] = ()
    analysis: TrendAnalysis | None = None


@dataclass(frozen=True, slots=True)
class Sourced[T]:
    """Une donnée et sa provenance : chaque réponse dit d'où elle vient."""

    value: T
    status: DataStatus


@dataclass(frozen=True, slots=True)
class ConfusionMatrix:
    """Cas réels (durable / buzz) croisés avec la prédiction du modèle."""

    durable_predicted_durable: int
    durable_predicted_buzz: int
    buzz_predicted_durable: int
    buzz_predicted_buzz: int


@dataclass(frozen=True, slots=True)
class ModelScore:
    """Validation d'une version du modèle (V2 régression) ou d'une référence (V1…).

    `buzz_detected` : part des vrais buzz repérés (rappel de la classe buzz).
    `f1` : F1 de la classe durable.
    """

    version: str
    description: str | None
    accuracy: float | None
    balanced_accuracy: float | None
    buzz_detected: float | None
    f1: float | None = None
    roc_auc: float | None = None
    confusion: ConfusionMatrix | None = None


@dataclass(frozen=True, slots=True)
class ModelMetrics:
    models: tuple[ModelScore, ...]
    validation: str | None
    label_rule: str | None = None
    interpretation: str | None = None
    case_count: int | None = None
    features: tuple[str, ...] = ()


class DataStatusSource(Protocol):
    """Disponibilité et date des données d'une source."""

    async def data_status(self) -> DataStatus: ...


class TrendSource(DataStatusSource, Protocol):
    """Tendances d'arômes. `get_trend` lève NotFoundError si l'arôme est inconnu."""

    async def list_trends(self) -> Sourced[list[TrendRecord]]: ...

    async def get_trend(self, trend_id: int) -> Sourced[TrendRecord]: ...


class ModelMetricsSource(Protocol):
    """Métriques du modèle ; lève DataSourceUnavailableError sans modèle joignable."""

    async def model_metrics(self) -> ModelMetrics: ...


# --- Simulation de pérennité ----------------------------------------------------

SimulationVerdict = Literal["durable", "buzz", "uncertain"]


@dataclass(frozen=True, slots=True)
class SimulationInput:
    """Variables d'un arôme en hausse, saisies à la main (calculatrice « et si »)."""

    growth_13w: float
    volatility_26w: float | None
    spike_ratio: float | None
    acceleration: float | None


@dataclass(frozen=True, slots=True)
class SimulationResult:
    """Probabilité (0-1) que la hausse dure un an, selon le modèle V2."""

    probability: float
    verdict: SimulationVerdict
    note: str


class PerennitySimulator(Protocol):
    """Modèle V2 ; lève DataSourceUnavailableError sans modèle joignable."""

    async def simulate(self, inputs: SimulationInput) -> SimulationResult: ...


# --- Prévisions et IA générative (contrat Data/IA v2, ADR 0016 et 0017) ----------


class ForecastSource(Protocol):
    """Prévisions Data/IA ; NotFoundError si l'arôme ou le pays n'a pas de prévision."""

    async def forecast(
        self, trend_id: int, geo: "GeoCode"
    ) -> Sourced["ForecastCard"]: ...

    async def forecasts(
        self,
        geo: "GeoCode",
        horizon_months: "HorizonMonths",
        confidence: "Confidence | None",
    ) -> Sourced[list["ForecastItem"]]: ...

    async def scenarios(
        self, trend_id: int, geo: "GeoCode"
    ) -> Sourced["ScenarioCard"]: ...

    async def radar(self, geo: "GeoCode | None") -> Sourced[list["RadarItem"]]: ...

    async def priorities(
        self, geo: "GeoCode", segment: "SegmentCode | None"
    ) -> Sourced["Priorities"]: ...

    async def region_priorities(
        self, region: "RegionCode", segment: "SegmentCode | None"
    ) -> Sourced["RegionPriorities"]: ...

    async def signals(self, geo: "GeoCode") -> Sourced["Signals"]: ...

    async def countries(self, trend_id: int) -> Sourced[list["CountryForecast"]]: ...

    async def reliability(self) -> Sourced["Reliability"]: ...


class AiAssistant(Protocol):
    """LLM de Data/IA ; DataSourceUnavailableError sans Data/IA (aucun cache)."""

    async def health(self) -> "AiHealth": ...

    async def insight(
        self, trend_id: int, focus: "InsightFocus", use_llm: bool
    ) -> "Insight": ...

    async def ask(self, question: str, use_llm: bool) -> "AskRead": ...


# --- Traçabilité ------------------------------------------------------------------

QualityStatus = Literal["ok", "warning", "error"]


@dataclass(frozen=True, slots=True)
class DataProvenance:
    """D'où viennent les données, quand, et si un modèle leur a été appliqué."""

    origin: Origin
    data_date: date | None
    fetched_at: datetime
    api_version: str | None
    model_applied: bool


@dataclass(frozen=True, slots=True)
class ProcessingStep:
    order: int
    name: str
    version: str | None
    description: str


@dataclass(frozen=True, slots=True)
class QualityMetric:
    """Une mesure de qualité calculée sur les données reçues."""

    key: str
    label: str
    value: float
    threshold: float
    status: QualityStatus


# --- Signalements -----------------------------------------------------------------

IssueStatus = Literal["open", "in_progress", "resolved"]


@dataclass(frozen=True, slots=True)
class NewDataIssue:
    """Un signalement à enregistrer. `trend_id` None : le rapport global."""

    trend_id: int | None
    message: str
    contact: str | None
    request_id: str
    data_origin: Origin


@dataclass(frozen=True, slots=True)
class DataIssueRecord:
    id: int
    trend_id: int | None
    message: str
    contact: str | None
    request_id: str
    data_origin: Origin
    status: IssueStatus
    created_at: datetime


class DataIssueRepository(Protocol):
    """Stockage des signalements."""

    async def add(self, issue: NewDataIssue) -> DataIssueRecord: ...


# --- Rapport d'opportunité --------------------------------------------------------
# Contenu déjà rédigé (libellés, chiffres en français) : le rendu ne fait que la
# mise en page, et peut changer de format sans toucher au service.


@dataclass(frozen=True, slots=True)
class ReportFact:
    """Une preuve : libellé, valeur, précision ; `gauge` de 0 à 1 si c'est une jauge."""

    label: str
    value: str
    note: str | None = None
    gauge: float | None = None


@dataclass(frozen=True, slots=True)
class ReportChart:
    """Indice des recherches (100 = moyenne des 12 derniers mois réels)."""

    history: tuple[float, ...]
    forecast: tuple[float, ...]
    low: tuple[float, ...]
    high: tuple[float, ...]
    start_label: str
    forecast_label: str
    end_label: str


@dataclass(frozen=True, slots=True)
class ReportHorizon:
    label: str
    change: str
    range_80: str
    confidence: str
    accuracy: str


@dataclass(frozen=True, slots=True)
class ReportInsight:
    """Explication rédigée par l'IA de Data/IA, avec sa provenance (ADR 0014)."""

    byline: str
    summary: str
    drivers: tuple[str, ...]
    opportunity: str
    recommendation: str
    limitations: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class ReportOutlet:
    """Un type de produit où l'arôme est présent."""

    label: str
    detail: str


@dataclass(frozen=True, slots=True)
class OpportunityContent:
    name: str
    subtitle: str
    level: str
    level_label: str
    reason: str
    facts: tuple[ReportFact, ...]
    chart: ReportChart | None
    horizons: tuple[ReportHorizon, ...]
    insight: ReportInsight | None
    outlets: tuple[ReportOutlet, ...]
    footer: str


class ReportRenderer(Protocol):
    """Met en page un rapport d'opportunité (PDF aujourd'hui)."""

    def render(self, content: OpportunityContent) -> bytes: ...
