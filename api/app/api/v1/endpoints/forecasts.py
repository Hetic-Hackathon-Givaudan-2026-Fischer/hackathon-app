"""Prévisions Data/IA relayées, cache CSV en repli (ADR 0016) ; contrat v2."""

from fastapi import APIRouter, status

from app.api.deps import ForecastSourceDep
from app.api.params import HorizonQuery, TrendId
from app.api.responses import error_responses
from app.schemas.forecast import (
    Confidence,
    CountryForecast,
    ForecastCard,
    ForecastItem,
    ForecastRead,
    GeoCode,
    Priorities,
    RadarItem,
    RegionCode,
    RegionPriorities,
    Reliability,
    ScenarioCard,
    SegmentCode,
    Signals,
)

router = APIRouter(tags=["prévisions"])

NOT_FOUND = error_responses(status.HTTP_404_NOT_FOUND)


@router.get(
    "/trends/{trend_id}/forecast",
    summary="Prévision d'un arôme à 3, 6 et 12 mois",
    responses=NOT_FOUND,
)
async def read_forecast(
    trend_id: TrendId, source: ForecastSourceDep, geo: GeoCode = "WORLD"
) -> ForecastRead[ForecastCard]:
    """`404` : arôme inconnu ou trop peu recherché dans ce pays (pas une panne)."""
    return ForecastRead[ForecastCard].build(await source.forecast(trend_id, geo))


@router.get("/forecasts", summary="Arômes d'un pays classés par évolution prévue")
async def list_forecasts(
    source: ForecastSourceDep,
    geo: GeoCode = "WORLD",
    horizon_months: HorizonQuery = 3,
    confidence: Confidence | None = None,
) -> ForecastRead[list[ForecastItem]]:
    result = await source.forecasts(geo, horizon_months, confidence)
    return ForecastRead[list[ForecastItem]].build(result)


@router.get(
    "/trends/{trend_id}/scenarios",
    summary="Scénarios haut, central et bas à 12 mois",
    responses=NOT_FOUND,
)
async def read_scenarios(
    trend_id: TrendId, source: ForecastSourceDep, geo: GeoCode = "WORLD"
) -> ForecastRead[ScenarioCard]:
    """Texte rédigé à l'avance par le LLM de Data/IA (`generated_by`)."""
    return ForecastRead[ScenarioCard].build(await source.scenarios(trend_id, geo))


@router.get("/diffusion/radar", summary="Arômes qui décollent dans un pays meneur")
async def read_radar(
    source: ForecastSourceDep, geo: GeoCode | None = None
) -> ForecastRead[list[RadarItem]]:
    """`geo` : pays à surveiller (suiveur)."""
    return ForecastRead[list[RadarItem]].build(await source.radar(geo))


@router.get(
    "/priorities",
    summary="Que faire de chaque arôme dans un pays (agir, surveiller…)",
    responses=NOT_FOUND,
)
async def read_priorities(
    source: ForecastSourceDep,
    geo: GeoCode = "WORLD",
    segment: SegmentCode | None = None,
) -> ForecastRead[Priorities]:
    return ForecastRead[Priorities].build(await source.priorities(geo, segment))


@router.get(
    "/regions/{region}/priorities", summary="Pays où agir, par arôme, dans une région"
)
async def read_region_priorities(
    region: RegionCode, source: ForecastSourceDep, segment: SegmentCode | None = None
) -> ForecastRead[RegionPriorities]:
    result = await source.region_priorities(region, segment)
    return ForecastRead[RegionPriorities].build(result)


@router.get(
    "/signals",
    summary="Ce mois-ci dans un pays : directions sûres, durable ou buzz",
    responses=NOT_FOUND,
)
async def read_signals(
    source: ForecastSourceDep, geo: GeoCode = "WORLD"
) -> ForecastRead[Signals]:
    return ForecastRead[Signals].build(await source.signals(geo))


@router.get(
    "/trends/{trend_id}/countries",
    summary="Un arôme dans tous les pays",
    responses=NOT_FOUND,
)
async def read_countries(
    trend_id: TrendId, source: ForecastSourceDep
) -> ForecastRead[list[CountryForecast]]:
    return ForecastRead[list[CountryForecast]].build(await source.countries(trend_id))


@router.get("/reliability", summary="Fiabilité mesurée de chaque affirmation")
async def read_reliability(source: ForecastSourceDep) -> ForecastRead[Reliability]:
    """Cache : sans AUC, couverture ni marges (absentes des CSV)."""
    return ForecastRead[Reliability].build(await source.reliability())
