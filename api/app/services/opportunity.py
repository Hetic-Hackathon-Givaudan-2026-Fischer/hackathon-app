"""Rapport d'opportunité d'un arôme : verdict, trois preuves, courbe, analyse IA.

Le service rassemble les données et rédige le contenu ; le rendu (PDF) est
injecté (`ReportRenderer`), sans logique métier.
"""

import asyncio
import re
from dataclasses import dataclass
from datetime import date

from app.core.errors import DataSourceUnavailableError, NotFoundError
from app.schemas.ai import Insight
from app.schemas.forecast import (
    Curve,
    Durability,
    ForecastCard,
    GeoCode,
    HorizonForecast,
    ProductLaunches,
)
from app.services import french
from app.services.ports import (
    AiAssistant,
    DataStatus,
    ForecastSource,
    OpportunityContent,
    ReportChart,
    ReportFact,
    ReportHorizon,
    ReportInsight,
    ReportOutlet,
    ReportRenderer,
    Sourced,
    TrendRecord,
    TrendSource,
)

# Même vocabulaire que le showroom (web/src/atelier/lineup.ts)
LEVEL_LABELS = {
    "act": "Opportunité immédiate",
    "watch": "À surveiller",
    "caution": "Prudence",
    "decline": "En recul",
    "neutral": "Sans signal",
}
VERDICTS = {"durable": "Durable", "buzz": "Buzz probable", "uncertain": "Incertain"}
SURETY = {"high": "très sûre", "medium": "sûre", "low": "peu sûre"}
ORIGINS = {
    "data_ai": "API Data/IA",
    "cache": "cache des prévisions (Data/IA indisponible)",
    "csv_fallback": "CSV de repli",
}
HISTORY_MONTHS = 12
SOURCES = "Google Trends, Open Food Facts, presse et réseaux sociaux (équipe Data/IA)"


@dataclass(frozen=True, slots=True)
class OpportunityReport:
    filename: str
    content: bytes


class OpportunityReportService:
    def __init__(
        self,
        trends: TrendSource,
        forecasts: ForecastSource,
        assistant: AiAssistant,
        renderer: ReportRenderer,
    ) -> None:
        self._trends = trends
        self._forecasts = forecasts
        self._assistant = assistant
        self._renderer = renderer

    async def report(self, trend_id: int, geo: GeoCode) -> OpportunityReport:
        """NotFoundError : arôme inconnu, ou sans prévision dans ce pays."""
        trend, forecast = await asyncio.gather(
            self._trends.get_trend(trend_id), self._forecasts.forecast(trend_id, geo)
        )
        insight = await self._insight(trend_id)
        content = build_content(trend.value, forecast, insight, date.today())
        pdf = await asyncio.to_thread(self._renderer.render, content)
        return OpportunityReport(filename(trend.value.slug), pdf)

    async def _insight(self, trend_id: int) -> Insight | None:
        """L'analyse IA est un plus : sans LLM joignable, le rapport sort sans elle."""
        try:
            return await self._assistant.insight(trend_id, "business", use_llm=True)
        except (DataSourceUnavailableError, NotFoundError):
            return None


def filename(slug: str) -> str:
    """Nom de fichier sûr pour l'en-tête Content-Disposition."""
    safe = re.sub(r"[^a-z0-9]+", "-", slug.lower()).strip("-") or "arome"
    return f"rapport-opportunite-{safe}.pdf"


def build_content(
    trend: TrendRecord,
    forecast: Sourced[ForecastCard],
    insight: Insight | None,
    today: date,
) -> OpportunityContent:
    card = forecast.value
    until = french.month(card.data_until_month)
    return OpportunityContent(
        name=card.flavor_name,
        subtitle=f"{card.geo_label} · données jusqu'à {until}",
        level=card.action.level,
        level_label=LEVEL_LABELS[card.action.level],
        reason=card.action.reason,
        facts=_facts(card),
        chart=_chart(card.curve) if card.curve else None,
        horizons=tuple(_horizon_row(item) for item in card.horizons),
        insight=_insight_content(insight) if insight else None,
        outlets=_outlets(trend, card),
        footer=_footer(forecast.status, today),
    )


def _facts(card: ForecastCard) -> tuple[ReportFact, ...]:
    in_3_months = next((h for h in card.horizons if h.horizon_months == 3), None)
    return (
        _durability(card.current_rise_durability),
        _direction(in_3_months),
        _market(card.product_launches),
    )


def _durability(rise: Durability | None) -> ReportFact:
    if rise is None:
        return ReportFact("Durabilité", french.MISSING, "Pas de hausse en cours")
    probability = rise.durable_probability
    value = VERDICTS[rise.verdict]
    if probability is not None:
        value += f" · {french.share(probability)}"
    note = f"Hausse depuis {french.month(rise.rise_since_month)}"
    if rise.measured_accuracy is not None:
        note += f" · verdict juste à {french.share(rise.measured_accuracy)}"
    return ReportFact("Durabilité", value, note, gauge=probability)


def _direction(horizon: HorizonForecast | None) -> ReportFact:
    if horizon is None:
        return ReportFact("Dans 3 mois", french.MISSING)
    note = f"Recherches · prévision {SURETY[horizon.confidence]}"
    if horizon.measured_accuracy is not None:
        note += f" (juste à {french.share(horizon.measured_accuracy)})"
    return ReportFact("Dans 3 mois", french.change(horizon.change), note)


def _market(launches: ProductLaunches | None) -> ReportFact:
    if launches is None:
        return ReportFact("Preuve marché", french.MISSING)
    value = f"{french.count(launches.new_products_12m)} produits"
    before = launches.share_prev_12m
    note = "Lancés en 12 mois"
    if before:
        ratio = french.times(launches.share_12m / before)
        note += f" · part {ratio} vs l'année d'avant"
    return ReportFact("Preuve marché", value, f"{note} (Open Food Facts)")


def _chart(curve: Curve) -> ReportChart:
    """Les 12 derniers mois réels, puis toute la prévision."""
    drop = max(len(curve.history) - HISTORY_MONTHS, 0)
    start = french.add_months(curve.history_start_month, drop)
    end = french.add_months(curve.forecast_start_month, len(curve.forecast) - 1)
    return ReportChart(
        history=tuple(curve.history[drop:]),
        forecast=tuple(curve.forecast),
        low=tuple(curve.low),
        high=tuple(curve.high),
        start_label=french.month(start),
        forecast_label=french.month(curve.forecast_start_month),
        end_label=french.month(end),
    )


def _horizon_row(horizon: HorizonForecast) -> ReportHorizon:
    span = horizon.range_80
    return ReportHorizon(
        label=f"Dans {horizon.horizon_months} mois",
        change=french.change(horizon.change),
        range_80=f"{french.change(span.low)} à {french.change(span.high)}",
        confidence=SURETY[horizon.confidence].capitalize(),
        accuracy=french.share(horizon.measured_accuracy),
    )


def _insight_content(insight: Insight) -> ReportInsight:
    by_ai = insight.generated_by == "llm"
    model = f" ({insight.model})" if insight.model else ""
    return ReportInsight(
        byline=f"Rédigé par l'IA{model}" if by_ai else "Texte modèle (IA indisponible)",
        summary=insight.summary,
        drivers=tuple(insight.key_drivers),
        opportunity=insight.business_opportunity,
        recommendation=insight.recommendation,
        limitations=tuple(insight.data_limitations),
    )


def _outlets(trend: TrendRecord, card: ForecastCard) -> tuple[ReportOutlet, ...]:
    """Types de produits de l'arôme ; à défaut, les segments de la prévision."""
    if trend.product_types:
        return tuple(
            ReportOutlet(item.label, _products(item.products, item.share))
            for item in trend.product_types
        )
    segments = card.segment.all if card.segment else []
    return tuple(ReportOutlet(item.label, "Segment de l'arôme") for item in segments)


def _products(products: int, share: float | None) -> str:
    if not products:
        return "Déduit de la famille de l'arôme"
    detail = f"{french.count(products)} produits"
    return f"{detail} · {french.share(share)} de l'arôme" if share else detail


def _footer(status: DataStatus, today: date) -> str:
    return (
        f"Prévisions : {ORIGINS[status.origin]}. Sources : {SOURCES}. "
        f"Rapport généré le {french.day(today)}."
    )
