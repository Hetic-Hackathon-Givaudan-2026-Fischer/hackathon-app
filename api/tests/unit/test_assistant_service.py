"""Découpage des réponses de `/ask` en sections affichables."""

from app.clients.data_forecasts import DataTeamAssistant
from app.services.assistant import AssistantService, answer_blocks
from tests.unit.test_data_forecasts import serve_routes
from tests.unit.test_data_trends import http

# Réponse réelle (Italie), renvois [F…] compris
ITALY = (
    "D'après les résultats calculés : Myrtille (Italie) : de novembre 2026 à "
    "janvier 2027, hausse nette prévue des recherches (+427 % par rapport aux "
    "mêmes mois un an avant) [F1] ; Agir maintenant — en hausse depuis février "
    "2026, une hausse qui devrait durer ; recherches +619 % ces 6 derniers mois "
    "; 3 nouveaux produits citant l'arôme en un an [F2]. Aussi en hausse nette "
    "(de novembre 2026 à janvier 2027) : Kiwi +43 %, Grenade +21 %, Citron "
    "+16 % [F9]."
)


def test_flavor_sections_become_titled_bullets() -> None:
    intro, myrtille, ranked = answer_blocks(ITALY)

    assert (intro.kind, intro.items) == ("text", ["D'après les résultats calculés :"])
    assert (myrtille.kind, myrtille.title) == ("bullets", "Myrtille (Italie)")
    assert len(myrtille.items) == 4
    assert myrtille.items[-1] == "3 nouveaux produits citant l'arôme en un an [F2]"
    assert ranked.kind == "chips"
    assert ranked.items == ["Kiwi +43 %", "Grenade +21 %", "Citron +16 % [F9]"]


def test_colon_inside_parentheses_stays_in_title() -> None:
    (block,) = answer_blocks(
        "France (marché : Boissons), données jusqu'à 2026-10 : 2 arômes à agir."
    )

    assert block.title == "France (marché : Boissons), données jusqu'à 2026-10"
    assert block.items == ["2 arômes à agir."]


def test_colon_inside_quotes_is_not_a_heading() -> None:
    (block,) = answer_blocks(
        "Italie, données jusqu'à octobre 2026 : 17 arômes « Agir maintenant », "
        "2 arômes « Prudence : buzz probable » [F12]."
    )

    assert block.title == "Italie, données jusqu'à octobre 2026"
    assert block.kind == "text"


def test_plain_sentence_is_one_paragraph() -> None:
    text = "L'ube est en hausse depuis févr. 2026."

    assert [(b.kind, b.title, b.items) for b in answer_blocks(text)] == [
        ("text", None, [text])
    ]


async def test_ask_adds_blocks_to_data_ai_answer() -> None:
    service = AssistantService(DataTeamAssistant(http(serve_routes), llm_timeout=60))

    read = await service.ask("Quels arômes en France ?", use_llm=False)

    assert read.blocks
    assert read.blocks[0].items == ["D'après les résultats calculés :"]
    assert any(block.title == "Fruit de la passion (France)" for block in read.blocks)
