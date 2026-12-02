"""Nombres et mois en français, comme dans l'interface (`web/src/lib/format.ts`)."""

from datetime import date

MISSING = "—"
NBSP = "\u00a0"
MONTHS = (
    "janv.",
    "févr.",
    "mars",
    "avr.",
    "mai",
    "juin",
    "juil.",
    "août",
    "sept.",
    "oct.",
    "nov.",
    "déc.",
)


def _decimal(value: float, digits: int) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


def share(ratio: float | None) -> str:
    """0.869 → « 86,9 % »."""
    return MISSING if ratio is None else f"{_decimal(ratio * 100, 1)}{NBSP}%"


def change(ratio: float | None) -> str:
    """0.66 → « +66 % » ; -0.3 → « -30 % »."""
    if ratio is None:
        return MISSING
    percent = round(ratio * 100)
    return f"{percent:+d}{NBSP}%"


def times(value: float) -> str:
    """Rapport de deux parts : 2.0 → « fois 2 », 1.46 → « fois 1,5 »."""
    return f"\u00d7{_decimal(value, 1).removesuffix(',0')}"


def count(value: int) -> str:
    """12345 → « 12 345 »."""
    return f"{value:,}".replace(",", NBSP)


def add_months(month: str, offset: int) -> str:
    """`2026-11` + 3 → `2027-02`."""
    year, index = (int(part) for part in month.split("-"))
    total = year * 12 + index - 1 + offset
    return f"{total // 12}-{total % 12 + 1:02d}"


def month(value: str) -> str:
    """`2026-10` → « oct. 2026 » ; reste tel quel s'il n'est pas lisible."""
    try:
        year, index = (int(part) for part in value.split("-"))
    except ValueError:
        return value
    return f"{MONTHS[index - 1]} {year}" if 1 <= index <= 12 else value


def day(value: date) -> str:
    """2026-12-02 → « 2 déc. 2026 »."""
    return f"{value.day} {MONTHS[value.month - 1]} {value.year}"
