"""Cache des prévisions : résultats pré-calculés de Data/IA (CSV de app/data/cache/).

Repli de ForecastSource quand Data/IA est coupée ou non configurée (ADR 0016). On
rebâtit les réponses du contrat v2 de Data/IA (ADR 0017) : les CSV gardent les
valeurs internes françaises (`hausse`, `très sûre`…), traduites ici en codes.
Ce que les CSV ne contiennent pas (preuves, faits donnés au LLM, parts de
segment, AUC…) reste null. calendrier.csv et cycle_de_vie.csv : non lus.
"""

import csv
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from pydantic import TypeAdapter

from app.clients.csv_trends import parse_number
from app.core.errors import NotFoundError
from app.schemas.forecast import (
    Confidence,
    CountryForecast,
    ForecastCard,
    ForecastItem,
    GeoCode,
    HorizonMonths,
    Priorities,
    RadarItem,
    RegionCode,
    RegionPriorities,
    Reliability,
    ScenarioCard,
    SegmentCode,
    Signals,
)
from app.services.ports import DataStatus, Sourced

CACHE_DIR = Path(__file__).resolve().parents[1] / "data" / "cache"
BASELINE = "mêmes mois un an avant"
INDEX_BASE = "moyenne des 12 derniers mois réels (Google Trends)"
BEYOND_12_MONTHS = "aucun chiffre publié : non validé sur le passé"
PRIORITY_RULE = (
    "niveaux construits avec les seules briques validées "
    "(choix sur 2012-2018, test unique 2019-2025)"
)
REGION_RULE = (
    "un arôme est compté dans chaque pays où il est assez recherché pour être prévu ; "
    "classement : nombre de pays à « agir », puis à « surveiller »"
)
RELIABILITY_RULE = (
    "choix des méthodes et des seuils sur 2012-2018, "
    "test unique sur 2019-2025 (jamais vu avant)"
)
TEST_PERIOD = "test 2019-2025"
# Niveaux d'action de Data/IA (flavortrends/actions.py), dans l'ordre d'affichage
LEVELS = {
    "act": (
        "Agir maintenant",
        "Hausse en cours jugée durable par le modèle V4 : intérêt installé, "
        "à proposer.",
    ),
    "watch": (
        "Surveiller",
        "Signal court terme ou venu d'un pays en avance : à suivre, "
        "pas encore installé.",
    ),
    "caution": (
        "Prudence : buzz probable",
        "Hausse en cours probablement passagère : ne pas investir sur la durée.",
    ),
    "decline": ("En recul", "Baisse sûre des recherches dans les 3 prochains mois."),
    "neutral": ("Rien à signaler", "Aucune direction ni aucun verdict tranché."),
}
SIGNAL_LEVELS = ("act", "watch", "caution", "decline")
# Valeurs internes des CSV → codes du contrat v2 (core/vocab.py de Data/IA)
LEVEL = {
    "agir": "act",
    "surveiller": "watch",
    "prudence": "caution",
    "recul": "decline",
    "neutre": "neutral",
}
CONFIDENCE = {"très sûre": "high", "sûre": "medium", "incertaine": "low"}
DIRECTION = {"hausse": "up", "baisse": "down"}  # « non tranchée » : null
VERDICT = {"durable": "durable", "buzz": "buzz", "incertain": "uncertain"}
HORIZON = {"3 mois": 3, "6 mois": 6, "12 mois": 12}
MONTHS_AFTER_ALERT = {"à l'alerte": 0, "à +3 mois": 3, "à +6 mois": 6}
ACCURACY_HORIZON = {"3 mois": 3, "12 mois": 12, "6 mois après l'alerte": 6}
# Moment du verdict (mois après l'alerte) → colonne `detail` de fiabilite.csv
ALERT_DETAIL = {0: "à l'alerte", 3: "3 mois après l'alerte", 6: "6 mois après l'alerte"}
SCENARIOS = {"high": "haut", "central": "central", "low": "bas"}
SCENARIO_TEXTS = {**SCENARIOS, "watch": "a_surveiller"}

type Row = dict[str, str]
type Item = dict[str, Any]
type Key = tuple[str, str]  # (geo, slug)


def _read(path: Path) -> list[Row]:
    with path.open(encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


def _by_key(rows: list[Row]) -> dict[Key, list[Row]]:
    groups: dict[Key, list[Row]] = defaultdict(list)
    for row in rows:
        groups[row["geo"], row["flavor_id"]].append(row)
    return dict(groups)


def _desc(value: float | None) -> float:
    """Clé de tri décroissant ; une valeur absente passe en dernier."""
    return -(value if value is not None else -9)


@dataclass(frozen=True, slots=True)
class Tables:
    """Les CSV du cache, indexés une fois. Clés internes : slug (`flavor_id` CSV)."""

    aromas: dict[str, Row]
    slugs: dict[int, str]  # id entier (colonne `id` de aromes.csv) → slug
    countries: dict[str, Row]  # dans l'ordre de pays.csv
    forecasts: dict[Key, list[Row]]  # 3, 6 et 12 mois
    curves: dict[Key, list[Row]]
    levels: dict[Key, Row]
    scenarios: dict[Key, dict[str, Row]]
    radar: list[Row]
    reliability: list[Row]
    segment_labels: dict[str, str]

    def flavors(self, geo: str) -> list[str]:
        return [flavor for (g, flavor) in self.forecasts if g == geo]

    def slug(self, flavor_id: int) -> str:
        if flavor_id not in self.slugs:
            raise NotFoundError(f"Arôme inconnu : {flavor_id}")
        return self.slugs[flavor_id]

    def ref(self, slug: str) -> Item:
        aroma = self.aromas[slug]
        return {"flavor_id": int(aroma["id"]), "flavor_name": aroma["arome"]}

    def segment_label(self, segment: str) -> str:
        return self.segment_labels.get(segment, segment)

    def geo_label(self, geo: str) -> str:
        label = self.countries[geo]["pays"]
        return label[:1].upper() + label[1:]


def load_tables(directory: Path = CACHE_DIR) -> Tables:
    def read(name: str) -> list[Row]:
        return _read(directory / f"{name}.csv")

    aromas = {row["flavor_id"]: row for row in read("aromes")}
    return Tables(
        aromas=aromas,
        slugs={int(row["id"]): slug for slug, row in aromas.items()},
        countries={row["geo"]: row for row in read("pays")},
        forecasts=_by_key(read("previsions")),
        curves=_by_key(read("courbes")),
        levels={key: rows[0] for key, rows in _by_key(read("niveaux_action")).items()},
        scenarios={
            key: {row["scenario"]: row for row in rows}
            for key, rows in _by_key(read("scenarios")).items()
        },
        radar=read("radar_diffusion"),
        reliability=read("fiabilite"),
        segment_labels={
            a["marche_principal"]: a["marche_principal_libelle"]
            for a in aromas.values()
        },
    )


# --- Morceaux de réponse (dict au contrat v2, validés à la fin) -------------------


def _horizon(row: Row) -> Item:
    return {
        "horizon_months": HORIZON[row["horizon"]],
        "change": parse_number(row["evolution"]),
        "range_80": {
            "low": parse_number(row["fourchette_80_bas"]),
            "high": parse_number(row["fourchette_80_haut"]),
        },
        "direction": DIRECTION.get(row["direction"]),
        "confidence": CONFIDENCE[row["confiance"]],
        "measured_accuracy": parse_number(row["justesse_mesuree"]),
        "direction_accuracy_all": parse_number(row["sens_juste_tous_cas"]),
        "range_80_coverage": parse_number(row["couverture_fourchette_mesuree"]),
    }


def _item(tables: Tables, row: Row) -> Item:
    """Un ForecastItem : les champs en trop de _horizon sont ignorés à la validation."""
    return {**tables.ref(row["flavor_id"]), "geo": row["geo"], **_horizon(row)}


def _measure(tables: Tables, measure: str, detail: str) -> Row | None:
    """Une mesure du test 2019-2025 dans fiabilite.csv."""
    return next(
        (
            row
            for row in tables.reliability
            if (row["mesure"], row["detail"], row["periode"])
            == (measure, detail, TEST_PERIOD)
        ),
        None,
    )


def _value(row: Row | None) -> float | None:
    return parse_number(row["valeur"]) if row else None


def _durability(tables: Tables, level: Row) -> Item | None:
    verdict = VERDICT.get(level["verdict_durabilite"])
    if verdict is None:
        return None
    months = MONTHS_AFTER_ALERT[level["avis_durabilite"]]
    measure = f"verdict « {level['verdict_durabilite']} » juste"
    return {
        "rise_since_month": level["hausse_depuis"],
        "months_after_alert": months,
        "verdict": verdict,
        "durable_probability": parse_number(level["probabilite_durable"]),
        "measured_accuracy": _value(_measure(tables, measure, ALERT_DETAIL[months])),
    }


def _action(level: Row) -> Item:
    return {
        "level": LEVEL[level["niveau"]],
        "label": level["libelle"],
        "reason": level["raison"],
        "measured_accuracy": parse_number(level["fiabilite_mesuree"]),
        "accuracy_horizon_months": ACCURACY_HORIZON.get(level["horizon_fiabilite"]),
        "score": parse_number(level["score"]),
    }


def _launches(level: Row) -> Item | None:
    """None : pays trop peu couvert par Open Food Facts."""
    if not level["nouveaux_produits_12_mois"]:
        return None
    return {
        "new_products_12m": int(level["nouveaux_produits_12_mois"]),
        "share_12m": parse_number(level["part_produits_12_mois"]),
        "share_prev_12m": parse_number(level["part_produits_12_mois_avant"]),
    }


def _segment(tables: Tables, slug: str) -> Item | None:
    aroma = tables.aromas.get(slug)
    if not aroma or not aroma["marche_principal"]:
        return None
    segments = aroma["marches"].split("|")  # le principal en premier
    return {
        "main": aroma["marche_principal"],
        "label": aroma["marche_principal_libelle"],
        "all": [{"code": s, "label": tables.segment_label(s)} for s in segments],
    }


def _in_segment(segment: Item | None, wanted: str | None) -> bool:
    """Pas de filtre si `wanted` est vide ; sinon, n'importe lequel des segments."""
    return not wanted or bool(
        segment and any(s["code"] == wanted for s in segment["all"])
    )


def _curve(rows: list[Row]) -> Item | None:
    real = [row for row in rows if row["type"] == "reel"]
    future = [row for row in rows if row["type"] == "prevu"]
    if not real or not future:
        return None
    return {
        "index_base": INDEX_BASE,
        "history_start_month": real[0]["mois"],
        "history": [float(row["indice"]) for row in real],
        "forecast_start_month": future[0]["mois"],
        "forecast": [float(row["indice"]) for row in future],
        "low": [float(row["fourchette_80_bas"]) for row in future],
        "high": [float(row["fourchette_80_haut"]) for row in future],
    }


def _radar_item(tables: Tables, row: Row) -> Item:
    followed = parse_number(row["suivi_12_mois_mesure"])
    base = parse_number(row["taux_de_base"])
    return {
        **tables.ref(row["flavor_id"]),
        "leader_geo": row["decollage_pays"],
        "takeoff_month": row["decollage_mois"],
        "follower_geo": row["a_surveiller_pays"],
        "typical_lead_months": int(row["avance_typique_mois"]),
        "followed_12m_rate": followed,
        "base_rate": base,
        "lift": round(followed / base, 3) if followed is not None and base else None,
    }


def _useful_radar(tables: Tables, geo: str, slug: str) -> list[Item]:
    """Radar de la fiche : paires meilleures que le hasard sur 2019-2025."""
    return [
        item
        for row in tables.radar
        if row["flavor_id"] == slug and row["a_surveiller_pays"] == geo
        for item in [_radar_item(tables, row)]
        if (item["followed_12m_rate"] or 0) > (item["base_rate"] or 0)
    ]


# --- Réponses complètes ----------------------------------------------------------


def _rows(tables: Tables, geo: str, slug: str) -> list[Row]:
    rows = tables.forecasts.get((geo, slug))
    if not rows:
        name = tables.ref(slug)["flavor_name"]
        raise NotFoundError(f"Pas de prévision pour {name} / {geo}")
    return rows


def _geo_flavors(tables: Tables, geo: str) -> list[str]:
    flavors = tables.flavors(geo)
    if not flavors:
        raise NotFoundError(f"Pas de prévision pour {geo}")
    return flavors


def _last_month(tables: Tables, geo: str) -> str:
    return max(
        tables.forecasts[geo, flavor][0]["donnees_jusqu_a"]
        for flavor in _geo_flavors(tables, geo)
    )


def card(tables: Tables, geo: str, slug: str) -> Item:
    rows, level = _rows(tables, geo, slug), tables.levels[geo, slug]
    return {
        **tables.ref(slug),
        "geo": geo,
        "geo_label": tables.geo_label(geo),
        "data_until_month": rows[0]["donnees_jusqu_a"],
        "baseline": BASELINE,
        "horizons": [_horizon(row) for row in rows],
        "curve": _curve(tables.curves.get((geo, slug), [])),
        "current_rise_durability": _durability(tables, level),
        "diffusion_radar": _useful_radar(tables, geo, slug),
        "action": _action(level),
        "product_launches": _launches(level),
        "segment": _segment(tables, slug),
        "region": tables.countries[geo]["region"] or None,
    }


def forecast_list(
    tables: Tables, geo: str, horizon_months: int, confidence: str | None
) -> list[Item]:
    """Arômes d'un pays par évolution prévue ; pays sans prévision : 404."""
    items = (
        _item(tables, row)
        for slug in _geo_flavors(tables, geo)
        for row in tables.forecasts[geo, slug]
    )
    return sorted(
        (
            x
            for x in items
            if x["horizon_months"] == horizon_months
            and confidence in (None, x["confidence"])
        ),
        key=lambda x: _desc(x["change"]),
    )


def _priority_item(tables: Tables, geo: str, slug: str) -> Item:
    level = tables.levels[geo, slug]
    return {
        **tables.ref(slug),
        **_action(level),
        "change_3m": parse_number(tables.forecasts[geo, slug][0]["evolution"]),
        "product_launches": _launches(level),
        "segment": _segment(tables, slug),
    }


def _priority_rank(item: Item) -> tuple[int, float]:
    """Niveau, puis score décroissant (tri stable : à égalité, ordre des slugs)."""
    return (list(LEVELS).index(item["level"]), _desc(item["score"]))


def _level(name: str, items: list[Item]) -> Item:
    label, definition = LEVELS[name]
    flavors = [item for item in items if item["level"] == name]
    return {
        "level": name,
        "label": label,
        "definition": definition,
        "count": len(flavors),
        "flavors": flavors,
    }


def priorities(tables: Tables, geo: str, segment: str | None) -> Item:
    slugs = sorted(_geo_flavors(tables, geo))  # ordre de Data/IA à égalité
    items = [_priority_item(tables, geo, slug) for slug in slugs]
    items = [item for item in items if _in_segment(item["segment"], segment)]
    items.sort(key=_priority_rank)
    return {
        "geo": geo,
        "geo_label": tables.geo_label(geo),
        "data_until_month": _last_month(tables, geo),
        "segment": segment,
        "segment_label": tables.segment_label(segment) if segment else None,
        "rule": PRIORITY_RULE,
        "levels": [_level(name, items) for name in LEVELS],
    }


def _region_country(tables: Tables, geo: str, level: Row) -> Item:
    return {
        "geo": geo,
        "geo_label": tables.geo_label(geo),
        "reason": level["raison"],
        "measured_accuracy": parse_number(level["fiabilite_mesuree"]),
    }


def _region_rank(flavor: Item) -> tuple[int, int, int, str]:
    """Plus de pays à « agir », puis à « surveiller » ; moins d'alertes ; par nom."""
    alerts = len(flavor["caution"]) + len(flavor["decline"])
    return (-len(flavor["act"]), -len(flavor["watch"]), alerts, flavor["flavor_name"])


def _region_flavor(tables: Tables, slug: str, segment: Item | None) -> Item:
    return {
        **tables.ref(slug),
        "segment": segment,
        "tracked_geos": [],
        **{name: [] for name in LEVELS},
    }


def _region_flavors(tables: Tables, geos: list[str], segment: str | None) -> list[Item]:
    """Par arôme : les pays suivis et, par niveau, les pays concernés."""
    by_slug: dict[str, Item] = {}
    for geo in geos:
        for slug in tables.flavors(geo):
            seg = _segment(tables, slug)
            if not _in_segment(seg, segment):
                continue
            entry = by_slug.setdefault(slug, _region_flavor(tables, slug, seg))
            level = tables.levels[geo, slug]
            entry["tracked_geos"].append(geo)
            entry[LEVEL[level["niveau"]]].append(_region_country(tables, geo, level))
    flavors = by_slug.values()
    return [x for x in flavors if any(x[name] for name in SIGNAL_LEVELS)]


def region_priorities(tables: Tables, region: str, segment: str | None) -> Item:
    members = [row for row in tables.countries.values() if row["region"] == region]
    geos = [row["geo"] for row in members if tables.flavors(row["geo"])]
    flavors = _region_flavors(tables, geos, segment)
    flavors.sort(key=_region_rank)
    return {
        "region": region,
        "region_label": members[0]["region_libelle"] if members else region,
        "geos": geos,
        "segment": segment,
        "rule": REGION_RULE,
        "flavors": flavors,  # la clé `neutral` est ignorée à la validation
    }


def _verdicts(tables: Tables, geo: str, verdict: str) -> list[Item]:
    out = []
    for slug in tables.flavors(geo):
        durability = _durability(tables, tables.levels[geo, slug])
        if durability and durability["verdict"] == verdict:
            out.append({**tables.ref(slug), **durability})
    return out


def signals(tables: Tables, geo: str) -> Item:
    items = forecast_list(tables, geo, 3, None)
    downs = [x for x in items if x["direction"] == "down"]
    durable, buzz = _verdicts(tables, geo, "durable"), _verdicts(tables, geo, "buzz")
    return {
        "geo": geo,
        "geo_label": tables.geo_label(geo),
        "data_until_month": _last_month(tables, geo),
        "sure_rises_3m": [x for x in items if x["direction"] == "up"],
        "sure_declines_3m": sorted(downs, key=lambda x: x["change"] or 0),
        "durable_rises": sorted(durable, key=lambda x: _desc(x["durable_probability"])),
        "likely_buzz": sorted(buzz, key=lambda x: x["durable_probability"] or 0),
    }


def countries(tables: Tables, slug: str) -> list[Item]:
    geos = [geo for geo in tables.countries if (geo, slug) in tables.forecasts]
    if not geos:
        name = tables.ref(slug)["flavor_name"]
        raise NotFoundError(f"Pas de prévision pour {name}")
    keys = (
        "geo",
        "geo_label",
        "flavor_name",
        "horizons",
        "current_rise_durability",
        "action",
    )
    out = [{key: card(tables, geo, slug)[key] for key in keys} for geo in geos]
    return sorted(out, key=lambda x: _desc(x["horizons"][0]["change"]))


def scenarios(tables: Tables, geo: str, slug: str) -> Item:
    _rows(tables, geo, slug)
    texts = tables.scenarios.get((geo, slug))
    if not texts:
        name = tables.ref(slug)["flavor_name"]
        raise NotFoundError(f"Pas de scénario pour {name} / {geo}")
    high = texts["haut"]
    return {
        "geo": geo,
        **tables.ref(slug),
        "horizon_months": 12,
        "baseline": BASELINE,
        "figures": {
            k: parse_number(texts[v]["evolution_12_mois"]) for k, v in SCENARIOS.items()
        },
        "texts": {k: texts[v]["texte"] for k, v in SCENARIO_TEXTS.items()},
        "generated_by": "llm" if high["redige_par"] == "IA locale" else "fallback",
        "model": high["modele"] or None,
        "beyond_12_months": BEYOND_12_MONTHS,
    }


# --- Fiabilité (fiabilite.csv, plus `sens_juste_tous_cas` de previsions.csv) -----


def _direction_accuracy(tables: Tables, horizon: str) -> float | None:
    rows = (r for rows in tables.forecasts.values() for r in rows)
    row = next((r for r in rows if r["horizon"] == horizon), None)
    return parse_number(row["sens_juste_tous_cas"]) if row else None


def _forecast_reliability(tables: Tables) -> Item:
    gain, inside = (
        "erreur en moins que « comme l'an dernier »",
        ("réalité dans la fourchette à 80 %"),
    )
    levels = [
        (horizon, code, _measure(tables, f"direction « {name} » juste", horizon))
        for horizon in HORIZON
        for name, code in CONFIDENCE.items()
    ]
    return {
        "horizons": [
            {
                "horizon_months": months,
                "gain_vs_last_year": _value(_measure(tables, gain, horizon)),
                "direction_accuracy": _direction_accuracy(tables, horizon),
                "range_80_coverage": _value(_measure(tables, inside, horizon)),
            }
            for horizon, months in HORIZON.items()
        ],
        "confidence_levels": [
            {"horizon_months": HORIZON[h], "confidence": c, "accuracy": _value(row)}
            for h, c, row in levels
            if row
        ],
    }


def _verdict_reliability(row: Row | None) -> Item | None:
    if row is None:
        return None
    low, high = parse_number(row["ic95_bas"]), parse_number(row["ic95_haut"])
    return {
        "cases": int(row["cas"]) if row["cas"] else None,
        "accuracy": parse_number(row["valeur"]),
        "accuracy_ci95": [low, high] if low is not None and high is not None else None,
    }


def _durability_reliability(tables: Tables, months: int) -> Item:
    detail = ALERT_DETAIL[months]
    base = _measure(tables, "hausses durables au hasard (référence)", detail)
    return {
        "months_after_alert": months,
        **{
            verdict: _verdict_reliability(
                _measure(tables, f"verdict « {verdict} » juste", detail)
            )
            for verdict in ("durable", "buzz")
        },
        "base_durable_rate": _value(base),
    }


def reliability(tables: Tables) -> Item:
    pairs = "toutes paires"
    followed = _measure(tables, "décollage du meneur suivi dans les 12 mois", pairs)
    base = _measure(
        tables, "décollage suivi dans les 12 mois au hasard (référence)", pairs
    )
    return {
        "rule": RELIABILITY_RULE,
        "forecast": _forecast_reliability(tables),
        "durability": [_durability_reliability(tables, m) for m in ALERT_DETAIL],
        "diffusion": {"followed_12m_rate": _value(followed), "base_rate": _value(base)},
    }


class CacheForecastSource:
    """ForecastSource sur le cache CSV, lu une fois et gardé en mémoire."""

    def __init__(self, directory: Path = CACHE_DIR) -> None:
        self._tables = load_tables(directory)
        self._status = DataStatus(
            origin="cache", data_date=None, fetched_at=datetime.now(UTC)
        )

    def _sourced[T](self, shape: Any, value: Any) -> Sourced[T]:
        return Sourced(TypeAdapter(shape).validate_python(value), self._status)

    async def forecast(self, trend_id: int, geo: GeoCode) -> Sourced[ForecastCard]:
        slug = self._tables.slug(trend_id)
        return self._sourced(ForecastCard, card(self._tables, geo, slug))

    async def forecasts(
        self, geo: GeoCode, horizon_months: HorizonMonths, confidence: Confidence | None
    ) -> Sourced[list[ForecastItem]]:
        items = forecast_list(self._tables, geo, horizon_months, confidence)
        return self._sourced(list[ForecastItem], items)

    async def scenarios(self, trend_id: int, geo: GeoCode) -> Sourced[ScenarioCard]:
        slug = self._tables.slug(trend_id)
        return self._sourced(ScenarioCard, scenarios(self._tables, geo, slug))

    async def radar(self, geo: GeoCode | None) -> Sourced[list[RadarItem]]:
        rows = [
            row for row in self._tables.radar if geo in (None, row["a_surveiller_pays"])
        ]
        items = [_radar_item(self._tables, row) for row in rows]
        return self._sourced(list[RadarItem], items)

    async def priorities(
        self, geo: GeoCode, segment: SegmentCode | None
    ) -> Sourced[Priorities]:
        return self._sourced(Priorities, priorities(self._tables, geo, segment))

    async def region_priorities(
        self, region: RegionCode, segment: SegmentCode | None
    ) -> Sourced[RegionPriorities]:
        result = region_priorities(self._tables, region, segment)
        return self._sourced(RegionPriorities, result)

    async def signals(self, geo: GeoCode) -> Sourced[Signals]:
        return self._sourced(Signals, signals(self._tables, geo))

    async def countries(self, trend_id: int) -> Sourced[list[CountryForecast]]:
        slug = self._tables.slug(trend_id)
        return self._sourced(list[CountryForecast], countries(self._tables, slug))

    async def reliability(self) -> Sourced[Reliability]:
        return self._sourced(Reliability, reliability(self._tables))
