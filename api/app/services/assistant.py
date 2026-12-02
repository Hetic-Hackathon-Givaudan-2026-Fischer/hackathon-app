"""Assistant `/ask` : réponse de Data/IA relayée, puis découpée pour l'affichage.

Le texte arrive d'un bloc mais suit un gabarit stable (« Arôme (Pays) : fait ;
fait. ») : on le découpe en sections (titre, puces, palmarès) sans rien
réécrire. Les renvois `[F4]` restent dans les morceaux.
"""

import re

from app.schemas.ai import AnswerBlock, AskRead
from app.services.ports import AiAssistant

# Fin de phrase suivie d'une majuscule (« févr. 2026 » ne coupe pas), ou saut de ligne
SENTENCE = re.compile(r"(?<=[.!?])\s+(?=[A-ZÀ-Þ])|\n+")
# « Titre : suite » ; « : » entre parenthèses ou guillemets ne compte pas
HEADING = re.compile(r"^((?:[^;:()«]|\([^)]*\)|«[^»]*»)+?)\s:\s+(.+)$", re.DOTALL)
TITLE_MAX = 90
# Élément de palmarès : « Kiwi +43 % »
RANKED = re.compile(r"[+\-\u2212]\d[\d,]*\s?%")  # \u2212 : signe moins typographique
CHIPS_MIN = 3


def _heading(text: str) -> tuple[str, str] | None:
    match = HEADING.match(text)
    if not match or len(match.group(1)) > TITLE_MAX:
        return None
    return match.group(1), match.group(2)


def _body(text: str, title: str | None = None) -> AnswerBlock:
    clean = text.rstrip().removesuffix(".")
    parts = re.split(r"\s;\s", clean)
    if len(parts) > 1:
        return AnswerBlock(kind="bullets", title=title, items=parts)
    listed = re.split(r",\s(?=[A-ZÀ-Þ])", clean)
    if len(listed) >= CHIPS_MIN and all(RANKED.search(item) for item in listed):
        return AnswerBlock(kind="chips", title=title, items=listed)
    return AnswerBlock(kind="text", title=title, items=[text])


def _sentence(text: str) -> list[AnswerBlock]:
    split = _heading(text)
    if not split:
        return [_body(text)]
    title, rest = split
    # « D'après les résultats : Myrtille (Italie) : … » → intro, puis section
    if _heading(rest):
        return [AnswerBlock(kind="text", items=[f"{title} :"]), *_sentence(rest)]
    return [_body(rest, title)]


def answer_blocks(text: str) -> list[AnswerBlock]:
    """Sections de la réponse ; un texte sans gabarit reste un seul paragraphe."""
    sentences = (part.strip() for part in SENTENCE.split(text))
    return [block for part in sentences if part for block in _sentence(part)]


class AssistantService:
    """Relaie la question ; sans Data/IA, DataSourceUnavailableError (503)."""

    def __init__(self, assistant: AiAssistant) -> None:
        self._assistant = assistant

    async def ask(self, question: str, use_llm: bool) -> AskRead:
        read = await self._assistant.ask(question, use_llm)
        return read.model_copy(update={"blocks": answer_blocks(read.answer)})
