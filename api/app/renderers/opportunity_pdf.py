"""Rapport d'opportunité en PDF (fpdf2, ADR 0023) : A4, police embarquée."""

from collections.abc import Sequence
from pathlib import Path

from fpdf import FPDF
from fpdf.enums import XPos, YPos

from app.services.ports import (
    OpportunityContent,
    ReportChart,
    ReportFact,
    ReportHorizon,
    ReportInsight,
    ReportOutlet,
)

FONTS = Path(__file__).resolve().parents[1] / "assets" / "fonts"
FONT = "Noto"
MARGIN = 16
WIDTH = 210 - 2 * MARGIN
INK = (24, 24, 27)
MUTED = (113, 113, 122)
LINE = (229, 231, 235)
PANEL = (244, 244, 245)
TEAL = (0, 128, 117)
# Couleur de chaque niveau d'action, lisible à l'impression
LEVEL_COLORS = {
    "act": TEAL,
    "watch": (47, 111, 214),
    "caution": (201, 138, 0),
    "decline": (217, 80, 58),
    "neutral": MUTED,
}
BASE = 100  # indice : moyenne des 12 derniers mois réels
Rgb = tuple[int, int, int]


def tint(color: Rgb, amount: float = 0.86) -> Rgb:
    """La couleur mêlée de blanc (`amount` de blanc)."""
    return tuple(round(c + (255 - c) * amount) for c in color)  # type: ignore[return-value]


class _Document(FPDF):
    """A4 avec la police du rapport et un pied de page (provenance, pagination)."""

    def __init__(self, footer_text: str) -> None:
        super().__init__(format="A4")
        self._footer_text = footer_text
        self.add_font(FONT, "", FONTS / "NotoSans-Regular.ttf")
        self.add_font(FONT, "B", FONTS / "NotoSans-Bold.ttf")
        self.set_margins(MARGIN, MARGIN, MARGIN)
        self.set_auto_page_break(True, margin=22)
        self.set_text_color(*INK)

    def footer(self) -> None:
        self.set_y(-17)
        text(self, 7.5, MUTED)
        self.multi_cell(WIDTH - 20, 3.6, self._footer_text, align="L")
        self.set_xy(MARGIN + WIDTH - 20, -17)
        self.cell(20, 3.6, f"{self.page_no()} / {{nb}}", align="R")


class OpportunityPdf:
    """`ReportRenderer` : le contenu du service, mis en page en PDF."""

    def render(self, content: OpportunityContent) -> bytes:
        pdf = _Document(content.footer)
        pdf.add_page()
        _header(pdf, content)
        _verdict(pdf, content)
        _facts(pdf, content.facts, LEVEL_COLORS.get(content.level, TEAL))
        if content.chart:
            _chart_section(pdf, content.chart, content.horizons)
        if content.insight:
            _insight_section(pdf, content.insight)
        if content.outlets:
            _outlets_section(pdf, content.outlets)
        return bytes(pdf.output())


# --- Outils de mise en page ---------------------------------------------------------


def text(pdf: FPDF, size: float, color: Rgb = INK, bold: bool = False) -> None:
    pdf.set_font(FONT, "B" if bold else "", size)
    pdf.set_text_color(*color)


def line(pdf: FPDF, height: float, value: str, align: str = "L") -> None:
    """Une ligne pleine largeur, puis retour à la marge."""
    pdf.cell(WIDTH, height, value, align=align, new_x=XPos.LMARGIN, new_y=YPos.NEXT)


def paragraph(pdf: FPDF, value: str, size: float = 10, color: Rgb = INK) -> None:
    text(pdf, size, color)
    pdf.multi_cell(WIDTH, size * 0.5, value, new_x=XPos.LMARGIN, new_y=YPos.NEXT)


def bullets(
    pdf: FPDF, items: Sequence[str], size: float = 10, color: Rgb = INK
) -> None:
    text(pdf, size, color)
    for item in items:
        pdf.cell(5, size * 0.5, "•")
        pdf.multi_cell(WIDTH - 5, size * 0.5, item, new_x=XPos.LMARGIN, new_y=YPos.NEXT)


def keep(pdf: FPDF, height: float) -> None:
    """Change de page si le bloc qui suit (`height` mm) n'y tient pas."""
    if pdf.get_y() + height > pdf.page_break_trigger:
        pdf.add_page()


def section_title(pdf: FPDF, title: str, room: float = 30) -> None:
    keep(pdf, room)
    pdf.ln(7)
    text(pdf, 8.5, TEAL, bold=True)
    line(pdf, 5, title.upper())
    pdf.set_draw_color(*LINE)
    pdf.line(MARGIN, pdf.get_y(), MARGIN + WIDTH, pdf.get_y())
    pdf.ln(3)


# --- Sections ------------------------------------------------------------------------


def _header(pdf: FPDF, content: OpportunityContent) -> None:
    text(pdf, 8.5, TEAL, bold=True)
    line(pdf, 5, "RAPPORT D'OPPORTUNITÉ")
    text(pdf, 30, bold=True)
    line(pdf, 14, content.name)
    text(pdf, 10, MUTED)
    line(pdf, 6, content.subtitle)
    pdf.ln(5)


def _verdict(pdf: FPDF, content: OpportunityContent) -> None:
    """Bandeau du niveau d'action : ce qu'il faut retenir en un coup d'œil."""
    color = LEVEL_COLORS.get(content.level, TEAL)
    top = pdf.get_y()
    pdf.set_x(MARGIN + 6)
    text(pdf, 10)
    lines = pdf.multi_cell(WIDTH - 12, 5, content.reason, dry_run=True, output="LINES")
    height = 17 + 5 * len(lines)
    pdf.set_fill_color(*tint(color))
    pdf.rect(MARGIN, top, WIDTH, height, style="F", round_corners=True, corner_radius=4)
    pdf.set_xy(MARGIN + 6, top + 5)
    text(pdf, 15, color, bold=True)
    pdf.cell(WIDTH - 12, 7, content.level_label, new_x=XPos.LEFT, new_y=YPos.NEXT)
    text(pdf, 10)
    pdf.multi_cell(WIDTH - 12, 5, content.reason, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_y(top + height)


def _facts(pdf: FPDF, facts: Sequence[ReportFact], color: Rgb) -> None:
    section_title(pdf, "Les trois preuves", room=60)
    for fact in facts:
        _fact(pdf, fact, color)


def _fact(pdf: FPDF, fact: ReportFact, color: Rgb) -> None:
    """Pilule : libellé à gauche, valeur à droite ; jauge en fond si fournie."""
    top, height = pdf.get_y(), 10
    pdf.set_fill_color(*PANEL)
    pdf.rect(MARGIN, top, WIDTH, height, style="F", round_corners=True, corner_radius=5)
    if fact.gauge:
        pdf.set_fill_color(*tint(color, 0.7))
        width = max(WIDTH * fact.gauge, height)
        pdf.rect(
            MARGIN, top, width, height, style="F", round_corners=True, corner_radius=5
        )
    pdf.set_xy(MARGIN + 5, top)
    text(pdf, 8.5, INK, bold=True)
    pdf.cell(WIDTH / 2, height, fact.label.upper())
    text(pdf, 12, INK, bold=True)
    pdf.cell(
        WIDTH / 2 - 10,
        height,
        fact.value,
        align="R",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )
    if fact.note:
        pdf.set_x(MARGIN + 5)
        text(pdf, 8.5, MUTED)
        pdf.cell(WIDTH - 5, 5.5, fact.note, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.ln(2.5)


def _chart_section(
    pdf: FPDF, chart: ReportChart, horizons: Sequence[ReportHorizon]
) -> None:
    section_title(pdf, "Évolution des recherches et prévision", room=95)
    paragraph(
        pdf,
        "Indice 100 = moyenne des 12 derniers mois. Pointillés : prévision, "
        "aplat : fourchette à 80 %.",
        8.5,
        MUTED,
    )
    pdf.ln(2)
    top = pdf.get_y()
    _draw_chart(pdf, chart, top, 55)
    pdf.set_y(top + 63)
    _horizons_table(pdf, horizons)


def _scale(chart: ReportChart, top: float, height: float):
    values = [*chart.history, *chart.low, *chart.high, BASE]
    low, high = min(values), max(values)
    count = len(chart.history) + len(chart.forecast)
    left, width = MARGIN + 10, WIDTH - 10

    def x(index: float) -> float:
        return left + index / max(count - 1, 1) * width

    def y(value: float) -> float:
        return top + height - (value - low) / max(high - low, 1) * height

    return x, y


def _draw_chart(pdf: FPDF, chart: ReportChart, top: float, height: float) -> None:
    x, y = _scale(chart, top, height)
    start = len(chart.history)
    end = start + len(chart.forecast) - 1
    pdf.set_fill_color(*PANEL)
    pdf.rect(x(start), top, x(end) - x(start), height, style="F")
    pdf.set_draw_color(*LINE)
    pdf.line(x(0), y(BASE), x(end), y(BASE))
    _draw_series(pdf, chart, x, y)
    _chart_labels(pdf, chart, (x(0), x(start), x(end)), (y(BASE), top + height))


def _draw_series(pdf: FPDF, chart: ReportChart, x, y) -> None:
    start = len(chart.history)
    band = [(x(start + i), y(v)) for i, v in enumerate(chart.high)]
    band += [(x(start + i), y(v)) for i, v in reversed(list(enumerate(chart.low)))]
    pdf.set_fill_color(*tint(TEAL, 0.8))
    pdf.polygon(band, style="F")
    pdf.set_draw_color(*TEAL)
    pdf.set_line_width(0.6)
    pdf.polyline([(x(i), y(v)) for i, v in enumerate(chart.history)])
    last = (x(start - 1), y(chart.history[-1]))
    pdf.set_dash_pattern(dash=1.4, gap=1)
    pdf.polyline([last, *((x(start + i), y(v)) for i, v in enumerate(chart.forecast))])
    pdf.set_dash_pattern()
    pdf.set_line_width(0.2)


def _chart_labels(
    pdf: FPDF,
    chart: ReportChart,
    xs: tuple[float, float, float],
    ys: tuple[float, float],
) -> None:
    first, split, last = xs
    base, bottom = ys
    text(pdf, 8, MUTED)
    pdf.set_xy(MARGIN, base - 2)
    pdf.cell(8, 4, str(BASE), align="R")
    pdf.set_xy(first, bottom + 1.5)
    pdf.cell(30, 4, chart.start_label)
    pdf.set_xy(split - 15, bottom + 1.5)
    pdf.cell(30, 4, f"Prévision dès {chart.forecast_label}", align="C")
    pdf.set_xy(last - 30, bottom + 1.5)
    pdf.cell(30, 4, chart.end_label, align="R")


HORIZON_COLUMNS = (
    ("Horizon", 34),
    ("Vs un an avant", 32),
    ("Fourchette à 80 %", 44),
    ("Confiance", 32),
    ("Justesse mesurée", 36),
)


def _horizons_table(pdf: FPDF, horizons: Sequence[ReportHorizon]) -> None:
    text(pdf, 8, MUTED, bold=True)
    for title, width in HORIZON_COLUMNS:
        pdf.cell(width, 6, title.upper())
    pdf.ln(6)
    text(pdf, 9.5)
    for row in horizons:
        pdf.set_draw_color(*LINE)
        pdf.line(MARGIN, pdf.get_y(), MARGIN + WIDTH, pdf.get_y())
        cells = (row.label, row.change, row.range_80, row.confidence, row.accuracy)
        for value, (_, width) in zip(cells, HORIZON_COLUMNS, strict=True):
            pdf.cell(width, 7, value)
        pdf.ln(7)


def _insight_section(pdf: FPDF, insight: ReportInsight) -> None:
    section_title(pdf, "Analyse", room=50)
    paragraph(pdf, insight.byline, 8.5, MUTED)
    pdf.ln(1)
    paragraph(pdf, insight.summary, 11)
    for title, body in (
        ("Opportunité", insight.opportunity),
        ("Recommandation", insight.recommendation),
    ):
        _labelled(pdf, title, [body])
    _labelled(pdf, "Ce qui porte la tendance", insight.drivers, as_list=True)
    _labelled(
        pdf, "Limites des données", insight.limitations, as_list=True, color=MUTED
    )


def _labelled(
    pdf: FPDF,
    title: str,
    items: Sequence[str],
    as_list: bool = False,
    color: Rgb = INK,
) -> None:
    if not items:
        return
    keep(pdf, 18)
    pdf.ln(3)
    text(pdf, 9.5, INK, bold=True)
    line(pdf, 6, title)
    if as_list:
        bullets(pdf, items, 9.5, color)
    else:
        paragraph(pdf, items[0], 10, color)


def _outlets_section(pdf: FPDF, outlets: Sequence[ReportOutlet]) -> None:
    section_title(pdf, "Débouchés produits", room=25)
    for outlet in outlets:
        keep(pdf, 8)
        text(pdf, 10, INK, bold=True)
        pdf.cell(WIDTH * 0.6, 7, outlet.label)
        text(pdf, 9.5, MUTED)
        pdf.cell(
            WIDTH * 0.4,
            7,
            outlet.detail,
            align="R",
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
        )
        pdf.set_draw_color(*LINE)
        pdf.line(MARGIN, pdf.get_y(), MARGIN + WIDTH, pdf.get_y())
