"""Rapport d'opportunité d'un arôme, en PDF à télécharger (ADR 0023)."""

from fastapi import APIRouter, Response, status

from app.api.deps import OpportunityReportServiceDep
from app.api.params import TrendId
from app.api.responses import error_responses
from app.schemas.forecast import GeoCode

router = APIRouter(tags=["rapport d'opportunité"])

PDF = {
    200: {
        "description": "Le rapport (A4, deux pages environ)",
        "content": {
            "application/pdf": {"schema": {"type": "string", "format": "binary"}}
        },
    }
}


@router.get(
    "/trends/{trend_id}/opportunity-report",
    summary="Rapport d'opportunité d'un arôme (PDF)",
    response_class=Response,
    responses={**PDF, **error_responses(status.HTTP_404_NOT_FOUND)},
)
async def read_opportunity_report(
    trend_id: TrendId,
    service: OpportunityReportServiceDep,
    geo: GeoCode = "WORLD",
) -> Response:
    """Verdict, trois preuves, courbe jusqu'en 2027, analyse IA, débouchés produits.

    20 à 60 s si l'analyse IA n'est pas encore en cache chez Data/IA ; sans IA
    joignable, le rapport sort sans analyse. `404` : arôme sans prévision."""
    report = await service.report(trend_id, geo)
    disposition = f'attachment; filename="{report.filename}"'
    return Response(
        report.content,
        media_type="application/pdf",
        headers={"Content-Disposition": disposition},
    )
