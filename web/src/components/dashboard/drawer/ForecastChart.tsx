// Courbe SVG maison (pas de lib de graphiques sans ADR), comme `SeriesChart`.
import type { Curve } from '../../../api/types';
import { formatMonth } from '../../../lib/format';

const WIDTH = 600;
const HEIGHT = 200;
const PAD = { top: 16, right: 12, bottom: 24, left: 32 };
const TEAL = '#008075';
const MUTED = '#71717A';
/** Indice de la courbe : 100 = moyenne des 12 derniers mois réels. */
const BASE = 100;

/** `2026-11` + 3 → `2027-02`. */
function addMonths(month: string, count: number): string {
  const [year = 0, index = 1] = month.split('-').map(Number);
  const date = new Date(year, index - 1 + count);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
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
export function ForecastChart({ curve }: { curve: Curve }) {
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
        stroke="#E5E7EB"
      />
      <text
        x={PAD.left - 6}
        y={y(BASE) + 3}
        textAnchor="end"
        fontSize="10"
        fill={MUTED}
      >
        {BASE}
      </text>
      <rect
        x={x(start)}
        y={PAD.top}
        width={x(count - 1) - x(start)}
        height={HEIGHT - PAD.top - PAD.bottom}
        fill="#FAFAFA"
      />
      <path d={`M ${path(band)} Z`} fill={TEAL} fillOpacity="0.12" />
      <path
        d={`M ${path(at(curve.history, 0))}`}
        fill="none"
        stroke={TEAL}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d={`M ${path([lastReal, ...at(curve.forecast, start)])}`}
        fill="none"
        stroke={TEAL}
        strokeWidth="1.8"
        strokeDasharray="4 3"
      />
      <text x={x(start) + 6} y={PAD.top + 10} fontSize="10" fill={MUTED}>
        Prévision
      </text>
      <text x={PAD.left} y={HEIGHT - 6} fontSize="10" fill={MUTED}>
        {formatMonth(curve.history_start_month)}
      </text>
      <text
        x={x(start)}
        y={HEIGHT - 6}
        textAnchor="middle"
        fontSize="10"
        fill={MUTED}
      >
        {formatMonth(curve.forecast_start_month)}
      </text>
      <text
        x={WIDTH - PAD.right}
        y={HEIGHT - 6}
        textAnchor="end"
        fontSize="10"
        fill={MUTED}
      >
        {formatMonth(lastMonth)}
      </text>
    </svg>
  );
}
