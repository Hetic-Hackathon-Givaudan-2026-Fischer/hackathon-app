"""Cache des prévisions : mêmes réponses que Data/IA, rebâties depuis les CSV."""

import json
from pathlib import Path
from typing import Any

import pytest

from app.clients.forecast_cache import CacheForecastSource
from app.core.errors import NotFoundError

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "data_ai"
# Champs que les CSV ne contiennent pas : null (ou vides) dans le cache
NOT_CACHED = {"method", "evidence_note", "period", "source", "usage", "share"}
UBE, YUZU = 13, 1


@pytest.fixture(scope="module")
def cache() -> CacheForecastSource:
    return CacheForecastSource()


def comparable(value: Any) -> Any:
    """Sans les champs absents du cache ; flottants à 3 décimales (CSV arrondis)."""
    if isinstance(value, dict):
        return {k: comparable(v) for k, v in value.items() if k not in NOT_CACHED}
    if isinstance(value, list):
        return [comparable(v) for v in value]
    return round(value, 3) if isinstance(value, float) else value


async def test_forecast_card_matches_data_ai(cache: CacheForecastSource) -> None:
    """La fiche ube / monde du cache = la réponse réelle de Data/IA (forecast_ube)."""
    expected = json.loads((FIXTURES / "forecast_ube.json").read_text(encoding="utf-8"))

    result = await cache.forecast(UBE, "WORLD")

    assert result.status.origin == "cache"
    got = result.value.model_dump()
    assert comparable(got) == comparable(expected)
    assert got["horizons"][1]["direction"] is None  # « non tranchée » dans le CSV


async def test_unknown_flavor_or_country_is_not_found(
    cache: CacheForecastSource,
) -> None:
    with pytest.raises(NotFoundError, match="Arôme inconnu : 999"):
        await cache.forecast(999, "WORLD")
    with pytest.raises(NotFoundError, match="Pas de prévision pour Yuzu / JP"):
        await cache.forecast(YUZU, "JP")
    with pytest.raises(NotFoundError, match="Arôme inconnu"):
        await cache.countries(999)


async def test_priorities_filter_by_segment_in_level_order(
    cache: CacheForecastSource,
) -> None:
    result = (await cache.priorities("FR", "boissons")).value

    assert [level.level for level in result.levels] == [
        "act", "watch", "caution", "decline", "neutral"
    ]  # fmt: skip
    items = [item for level in result.levels for item in level.flavors]
    assert items and all(
        any(s.code == "boissons" for s in item.segment.all)
        for item in items
        if item.segment
    )
    assert all(level.count == len(level.flavors) for level in result.levels)


async def test_region_lists_only_aromas_with_a_signal(
    cache: CacheForecastSource,
) -> None:
    result = (await cache.region_priorities("europe", None)).value

    assert result.geos == ["FR", "GB", "DE", "ES", "IT", "CH"]
    assert all(f.act or f.watch or f.caution or f.decline for f in result.flavors)


async def test_signals_keep_only_decided_directions(cache: CacheForecastSource) -> None:
    result = (await cache.signals("FR")).value

    assert all(x.direction == "up" for x in result.sure_rises_3m)
    assert all(x.direction == "down" for x in result.sure_declines_3m)
    assert all(x.verdict == "durable" for x in result.durable_rises)


async def test_scenarios_written_by_llm(cache: CacheForecastSource) -> None:
    result = (await cache.scenarios(UBE, "WORLD")).value

    assert result.generated_by == "llm"
    assert result.model == "qwen2.5:7b"
    assert result.figures.high is not None and result.texts.watch


async def test_radar_gain_and_reliability_rows(cache: CacheForecastSource) -> None:
    radar = (await cache.radar("ES")).value
    reliability = (await cache.reliability()).value

    assert radar and all(item.follower_geo == "ES" for item in radar)
    first = radar[0]
    assert first.followed_12m_rate and first.base_rate
    assert first.lift == pytest.approx(
        first.followed_12m_rate / first.base_rate, abs=1e-3
    )
    horizon_3 = reliability.forecast.horizons[0]
    assert (horizon_3.gain_vs_last_year, horizon_3.direction_accuracy) == (0.384, 0.893)
    durable_6 = reliability.durability[2].durable
    assert durable_6 and durable_6.accuracy_ci95 == [0.885, 0.918]
