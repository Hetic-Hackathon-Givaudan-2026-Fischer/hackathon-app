"""Rendu PDF : un vrai fichier, police embarquée, contenu complet ou minimal."""

from dataclasses import replace
from datetime import date

from app.api.deps import get_forecast_cache
from app.renderers.opportunity_pdf import OpportunityPdf
from app.services.opportunity import build_content
from tests.unit.test_data_forecasts import UBE
from tests.unit.test_opportunity_service import UBE_TREND, insight


async def test_renders_a_pdf_with_every_section() -> None:
    forecast = await get_forecast_cache().forecast(UBE, "WORLD")
    content = build_content(UBE_TREND, forecast, insight(), date(2026, 12, 2))

    full = OpportunityPdf().render(content)
    minimal = OpportunityPdf().render(
        replace(content, chart=None, insight=None, outlets=())
    )

    assert full.startswith(b"%PDF")
    assert minimal.startswith(b"%PDF")
    assert len(full) > len(minimal)
