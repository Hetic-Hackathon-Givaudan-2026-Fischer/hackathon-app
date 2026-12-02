// Courbe SVG maison (pas de lib de graphiques sans ADR).
import type { Curve } from '../../../api/types';
import { formatMonth } from '../../../lib/format';

const WIDTH = 600;
const HEIGHT = 200;
const PAD = { top: 16, right: 12, bottom: 24, left: 40 };

/** Couleurs du tracé : charte claire du dashboard par défaut. */
export interface ChartPalette {
  line: string;
  text: string;
  grid: string;
  forecastBg: string;
}

const LIGHT: ChartPalette = {
  line: '#008075',
  text: '#71717A',
  grid: '#E5E7EB',
  forecastBg: '#FAFAFA',
};
/** Indice de la courbe : 100 = moyenne des 12 derniers mois réels. */
const BASE = 100;

/** `2026-11` + 3 → `2027-02`. */
function addMonths(month: string, count: number): string {
  const [year = 0, index = 1] = month.split('-').map(Number);
  const date = new Date(year, index - 1 + count);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** Garde les `months` derniers mois réels (tout l'historique si absent). */
function recent(curve: Curve, months?: number): Curve {
  const drop = months ? curve.history.length - months : 0;
  if (drop <= 0) return curve;
  return {
    ...curve,
    history: curve.history.slice(drop),
    history_start_month: addMonths(curve.history_start_month, drop),
  };
}

function scale(curve: Curve) {
  const values = [...curve.history, ...curve.low, ...curve.high, BASE];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const count = curve.history.length + curve.forecast.length;
  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (i / Math.max(count - 1, 1)) * plotW;
  const y = (v: number) =>
    PAD.top + plotH - ((v - min) / Math.max(max - min, 1)) * plotH;
  return { x, y, count };
}

const path = (points: Array<[number, number]>) =>
  points.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' L ');

/** Historique plein, prévision en pointillés, fourchette à 80 % en aplat. */
export function ForecastChart({
  curve: full,
  palette = LIGHT,
  historyMonths,
  fontSize = 10,
}: {
  curve: Curve;
  palette?: ChartPalette;
  historyMonths?: number;
  /** En unités du viewBox (600 de large) : à grossir si le tracé est étroit. */
  fontSize?: number;
}) {
  const curve = recent(full, historyMonths);
  const { line, text: muted } = palette;
  const { x, y, count } = scale(curve);
  const start = curve.history.length;
  const at = (values: number[], offset: number) =>
    values.map((v, i): [number, number] => [x(i + offset), y(v)]);
  const lastReal: [number, number] = [
    x(start - 1),
    y(curve.history.at(-1) ?? BASE),
  ];
  const band = [...at(curve.high, start), ...at(curve.low, start).reverse()];
  const lastMonth = addMonths(
    curve.forecast_start_month,
    curve.forecast.length - 1,
  );
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Recherches mensuelles de ${formatMonth(curve.history_start_month)} à ${formatMonth(lastMonth)}, prévision à partir de ${formatMonth(curve.forecast_start_month)}`}
    >
      <line
        x1={PAD.left}
        x2={WIDTH - PAD.right}
        y1={y(BASE)}
        y2={y(BASE)}
        stroke={palette.grid}
      />
      <text
        x={PAD.left - 6}
        y={y(BASE) + 3}
        textAnchor="end"
        fontSize={fontSize}
        fill={muted}
      >
        {BASE}
      </text>
      <rect
        x={x(start)}
        y={PAD.top}
        width={x(count - 1) - x(start)}
        height={HEIGHT - PAD.top - PAD.bottom}
        fill={palette.forecastBg}
      />
      <path d={`M ${path(band)} Z`} fill={line} fillOpacity="0.12" />
      <path
        d={`M ${path(at(curve.history, 0))}`}
        fill="none"
        stroke={line}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d={`M ${path([lastReal, ...at(curve.forecast, start)])}`}
        fill="none"
        stroke={line}
        strokeWidth="1.8"
        strokeDasharray="4 3"
      />
      <text
        x={x(start) + 6}
        y={PAD.top + fontSize}
        fontSize={fontSize}
        fill={muted}
      >
        Prévision
      </text>
      <text x={PAD.left} y={HEIGHT - 6} fontSize={fontSize} fill={muted}>
        {formatMonth(curve.history_start_month)}
      </text>
      <text
        x={x(start)}
        y={HEIGHT - 6}
        textAnchor="middle"
        fontSize={fontSize}
        fill={muted}
      >
        {formatMonth(curve.forecast_start_month)}
      </text>
      <text
        x={WIDTH - PAD.right}
        y={HEIGHT - 6}
        textAnchor="end"
        fontSize={fontSize}
        fill={muted}
      >
        {formatMonth(lastMonth)}
      </text>
    </svg>
  );
}
