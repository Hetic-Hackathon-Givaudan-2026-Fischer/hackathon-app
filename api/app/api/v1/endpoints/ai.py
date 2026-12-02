"""IA générative de Data/IA relayée (ADR 0014, 0016) : 503 sans Data/IA, aucun cache."""

from fastapi import APIRouter, status

from app.api.deps import AiAssistantDep, AssistantServiceDep
from app.api.params import TrendId
from app.api.responses import error_responses
from app.schemas.ai import AiHealth, AskCreate, AskRead, Insight, InsightFocus

router = APIRouter(tags=["ia"])

UNAVAILABLE = error_responses(status.HTTP_503_SERVICE_UNAVAILABLE)


@router.get("/ai/health", summary="État d'Ollama chez Data/IA", responses=UNAVAILABLE)
async def read_ai_health(assistant: AiAssistantDep) -> AiHealth:
    """`reachable: false` : Ollama coupé, les textes deviennent des textes modèles."""
    return await assistant.health()


@router.get(
    "/trends/{trend_id}/insight",
    summary="Explication d'un arôme rédigée par l'IA",
    responses=error_responses(
        status.HTTP_404_NOT_FOUND, status.HTTP_503_SERVICE_UNAVAILABLE
    ),
)
async def read_insight(
    trend_id: TrendId,
    assistant: AiAssistantDep,
    focus: InsightFocus = "complete",
    use_llm: bool = True,
) -> Insight:
    """20 à 60 s la première fois (LLM sur processeur), puis en cache chez Data/IA."""
    return await assistant.insight(trend_id, focus, use_llm)


@router.post(
    "/ask",
    summary="Question en français, réponse appuyée sur des faits",
    responses=UNAVAILABLE,
)
async def ask(body: AskCreate, service: AssistantServiceDep) -> AskRead:
    """10 à 25 s avec l'IA ; `use_llm: false` : réponse calculée immédiate.
    `blocks` : la réponse découpée en sections, prête à afficher."""
    return await service.ask(body.question, body.use_llm)
