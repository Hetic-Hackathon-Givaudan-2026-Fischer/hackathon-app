// Impressions des emballages : le nom de la saveur en Jost (la Futura de
// givaudan.com), sur papier, carton, film ou aluminium. Une ligne d'abord,
// plusieurs si besoin, coupe en dernier recours — jamais sous la taille mini.
import * as THREE from 'three';
import { INK, IVORY, TYPEFACE } from '../../brand';
import {
  canvasTexture,
  createSurface,
  fillCentered,
  fitLine,
  wrapWords,
} from '../../engine/scene/shared/canvas';
import { cached } from '../../engine/scene/shared/cache';
import { seeded, seedOf } from '../../engine/scene/shared/random';
import { shadowless } from './finish';
import { packTone } from './palette';
import { grain } from './surfaces';

export type PrintStyle =
  'etiquette' | 'bande' | 'canette' | 'brique' | 'boite' | 'sachet';

export interface PrintSpec {
  style: PrintStyle;
  /** Zone imprimée réelle (m) : le canvas en garde les proportions. */
  width: number;
  height: number;
  /** Part de la largeur vue de face (impression enroulée) : le nom y tient. */
  face: number;
}

/** Une page à peindre : canvas, largeur vue de face (px), teinte, graine. */
interface Page {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  face: number;
  tone: string;
  seed: number;
}

interface Finish {
  roughness: number;
  metalness: number;
  /** Collée sur un corps : décalée en profondeur, sans ombre propre. */
  decal: boolean;
}

const PX_PER_M = 4400;
const MAX_SIDE = 1024;
const MIN_FONT = 14;
const LINE_HEIGHT = 1.16;
const PAPER = '#F6F1E6';
const BOARD = '#FBF8F2';

const prints = new Map<string, THREE.MeshStandardMaterial>();

function fontOf(size: number): string {
  return `500 ${size}px ${TYPEFACE}`;
}

function lineHeightOf(size: number): number {
  return size * LINE_HEIGHT;
}

/** True si chaque ligne tient en largeur (police courante). */
function linesFitWidth(
  ctx: CanvasRenderingContext2D,
  lines: readonly string[],
  maxWidth: number,
): boolean {
  return lines.every((line) => ctx.measureText(line).width <= maxWidth);
}

/**
 * Plus grande taille ≥ MIN_FONT qui tient sans coupe : une ligne si elle
 * passe à cette taille, sinon plusieurs. La coupe n'intervient qu'à
 * l'écriture, une fois la taille mini atteinte.
 */
function pickNameSize(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxWidth: number,
  maxHeight: number,
): number {
  const maxSize = Math.max(MIN_FONT, Math.floor(maxHeight));
  for (let size = maxSize; size >= MIN_FONT; size -= 1) {
    ctx.font = fontOf(size);
    if (ctx.measureText(name).width <= maxWidth) return size;
    const lines = wrapWords(ctx, name, maxWidth);
    if (
      lines.length * lineHeightOf(size) <= maxHeight &&
      linesFitWidth(ctx, lines, maxWidth)
    ) {
      return size;
    }
  }
  return MIN_FONT;
}

/**
 * Lignes à peindre à la police courante : wrap d'abord, puis troncature
 * si la hauteur ou un mot trop long l'imposent.
 */
function nameLines(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxWidth: number,
  maxHeight: number,
  lineHeight: number,
): string[] {
  const wrapped = wrapWords(ctx, name, maxWidth).map((line) =>
    ctx.measureText(line).width <= maxWidth
      ? line
      : fitLine(ctx, line, maxWidth),
  );
  const maxLines = Math.max(1, Math.floor(maxHeight / lineHeight));
  if (wrapped.length <= maxLines) return wrapped;
  const head = wrapped.slice(0, maxLines - 1);
  const rest = wrapped.slice(maxLines - 1).join(' ');
  return [...head, fitLine(ctx, rest, maxWidth)];
}

/** Nom centré dans la boîte, taille mini garantie ; rend la taille utilisée. */
function writeName(
  ctx: CanvasRenderingContext2D,
  name: string,
  [x, y]: readonly [number, number],
  [maxWidth, maxHeight]: readonly [number, number],
  color: string,
): number {
  const size = pickNameSize(ctx, name, maxWidth, maxHeight);
  const lineHeight = lineHeightOf(size);
  ctx.font = fontOf(size);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fillCentered(
    ctx,
    nameLines(ctx, name, maxWidth, maxHeight, lineHeight),
    x,
    y,
    lineHeight,
  );
  return size;
}

/** Cellules végétales au trait, comme les macros de givaudan.com. */
function cells(page: Page, color: string): void {
  const { ctx, width, height } = page;
  const rand = seeded(page.seed);
  const unit = Math.min(width, height);
  ctx.strokeStyle = color;
  for (let i = 0; i < 48; i += 1) {
    const radius = unit * (0.04 + rand() * 0.22);
    ctx.lineWidth = 0.8 + rand() * 2.8;
    ctx.globalAlpha = 0.55 + rand() * 0.45;
    ctx.beginPath();
    ctx.ellipse(
      rand() * width,
      rand() * height,
      radius,
      radius * (0.55 + rand() * 0.5),
      rand() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function fill(
  ctx: CanvasRenderingContext2D,
  style: string | CanvasGradient,
): void {
  ctx.fillStyle = style;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

/** Lumière du haut, ombre du bas : l'aplat prend du volume. */
function sheen(ctx: CanvasRenderingContext2D): void {
  const shade = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  shade.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
  fill(ctx, shade);
}

/** Papier vergé, bandes de famille en haut et en bas, nom au centre. */
function paintEtiquette(page: Page, name: string): void {
  const { ctx, width, height, face, tone } = page;
  fill(ctx, PAPER);
  grain(
    ctx,
    page.seed,
    4,
    'rgba(255, 255, 255, 0.55)',
    'rgba(120, 100, 70, 0.12)',
  );
  const band = Math.max(4, Math.round(height * 0.09));
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, width, band);
  ctx.fillRect(0, height - band, width, band);
  writeName(
    ctx,
    name,
    [width / 2, height * 0.5],
    [face * 0.88, height * 0.5],
    INK,
  );
}

/** Bande papier d'une boîte métal : deux filets fins encadrent le nom. */
function paintBande(page: Page, name: string): void {
  const { ctx, width, height, face, tone } = page;
  fill(ctx, PAPER);
  grain(
    ctx,
    page.seed,
    3,
    'rgba(255, 255, 255, 0.5)',
    'rgba(120, 100, 70, 0.1)',
  );
  const rule = Math.max(2, Math.round(height * 0.025));
  ctx.fillStyle = tone;
  ctx.fillRect(0, height * 0.16, width, rule);
  ctx.fillRect(0, height * 0.84 - rule, width, rule);
  writeName(
    ctx,
    name,
    [width / 2, height / 2],
    [face * 0.86, height * 0.48],
    INK,
  );
}

/** Aluminium imprimé : aplat de famille, cellules ton sur ton, nom ivoire. */
function paintCanette(page: Page, name: string): void {
  const { ctx, width, height, face, tone } = page;
  fill(ctx, tone);
  cells(page, 'rgba(255, 255, 255, 0.14)');
  sheen(ctx);
  writeName(
    ctx,
    name,
    [width / 2, height * 0.46],
    [face * 0.86, height * 0.38],
    IVORY,
  );
}

/** Vague organique de la teinte de famille, montée depuis le bas. */
function wave(page: Page, level: number): void {
  const { ctx, width, height, tone } = page;
  const crest = height * 0.035;
  ctx.fillStyle = tone;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, level);
  for (let x = 0; x <= width; x += 4) {
    ctx.lineTo(x, level + Math.sin((x / width) * Math.PI * 3) * crest);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
}

/** Brique carton : blanc cassé en haut, vague de famille en bas. */
function paintBrique(page: Page, name: string): void {
  const { ctx, width, height } = page;
  fill(ctx, BOARD);
  grain(
    ctx,
    page.seed,
    3,
    'rgba(255, 255, 255, 0.55)',
    'rgba(120, 104, 80, 0.1)',
  );
  wave(page, height * 0.56);
  writeName(
    ctx,
    name,
    [width / 2, height * 0.28],
    [width * 0.86, height * 0.36],
    INK,
  );
}

/** Boîte carton : aplat de famille, cartouche ivoire au centre. */
function paintBoite(page: Page, name: string): void {
  const { ctx, width, height, tone } = page;
  fill(ctx, tone);
  cells(page, 'rgba(255, 255, 255, 0.11)');
  grain(ctx, page.seed, 2, 'rgba(255,255,255,0.12)', 'rgba(0,0,0,0.08)');
  sheen(ctx);
  const panel = {
    x: width * 0.08,
    y: height * 0.34,
    w: width * 0.84,
    h: height * 0.22,
  };
  ctx.fillStyle = IVORY;
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
  ctx.strokeStyle = 'rgba(11, 18, 21, 0.12)';
  ctx.lineWidth = Math.max(1, width * 0.004);
  const inset = width * 0.018;
  ctx.strokeRect(
    panel.x + inset,
    panel.y + inset,
    panel.w - inset * 2,
    panel.h - inset * 2,
  );
  writeName(
    ctx,
    name,
    [width / 2, panel.y + panel.h / 2],
    [panel.w * 0.82, panel.h * 0.64],
    INK,
  );
}

/** Doypack en film imprimé : aplat de famille, soudure haute, cartouche ivoire. */
function paintSachet(page: Page, name: string): void {
  const { ctx, width, height, tone } = page;
  fill(ctx, tone);
  cells(page, 'rgba(255, 255, 255, 0.12)');
  sheen(ctx);
  // Bande de thermosoudure en tête, un peu plus sombre que le film.
  const seal = Math.max(6, Math.round(height * 0.07));
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 0, width, seal);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(0, seal, width, Math.max(2, Math.round(height * 0.012)));
  const panel = {
    x: width * 0.12,
    y: height * 0.38,
    w: width * 0.76,
    h: height * 0.28,
  };
  const radius = Math.min(panel.w, panel.h) * 0.14;
  ctx.fillStyle = IVORY;
  ctx.beginPath();
  ctx.roundRect(panel.x, panel.y, panel.w, panel.h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(11, 18, 21, 0.14)';
  ctx.lineWidth = Math.max(1, width * 0.004);
  const inset = width * 0.016;
  const innerRadius = Math.max(0, radius - inset);
  ctx.beginPath();
  ctx.roundRect(
    panel.x + inset,
    panel.y + inset,
    panel.w - inset * 2,
    panel.h - inset * 2,
    innerRadius,
  );
  ctx.stroke();
  writeName(
    ctx,
    name,
    [width / 2, panel.y + panel.h / 2],
    [panel.w * 0.84, panel.h * 0.64],
    INK,
  );
}

const PAINTERS: Readonly<
  Record<PrintStyle, (page: Page, name: string) => void>
> = {
  etiquette: paintEtiquette,
  bande: paintBande,
  canette: paintCanette,
  brique: paintBrique,
  boite: paintBoite,
  sachet: paintSachet,
};

const FINISHES: Readonly<Record<PrintStyle, Finish>> = {
  etiquette: { roughness: 0.78, metalness: 0, decal: true },
  bande: { roughness: 0.74, metalness: 0, decal: true },
  canette: { roughness: 0.3, metalness: 0.55, decal: true },
  brique: { roughness: 0.5, metalness: 0, decal: true },
  boite: { roughness: 0.42, metalness: 0, decal: true },
  sachet: { roughness: 0.38, metalness: 0.08, decal: false },
};

function paint(
  spec: PrintSpec,
  name: string,
  family: string,
): THREE.MeshStandardMaterial {
  const scale = Math.min(
    1,
    MAX_SIDE / (Math.max(spec.width, spec.height) * PX_PER_M),
  );
  const width = Math.round(spec.width * PX_PER_M * scale);
  const height = Math.round(spec.height * PX_PER_M * scale);
  const { canvas, ctx } = createSurface(width, height);
  const page: Page = {
    ctx,
    width,
    height,
    face: width * spec.face,
    tone: packTone(family),
    seed: seedOf(name),
  };
  PAINTERS[spec.style](page, name);
  const { roughness, metalness, decal } = FINISHES[spec.style];
  const material = new THREE.MeshStandardMaterial({
    map: canvasTexture(canvas, { anisotropy: 8, mipmaps: true }),
    roughness,
    metalness,
  });
  if (!decal) return material;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -2;
  return shadowless(material);
}

/** Impression d'une saveur pour un format, gardée tant qu'elle est en rayon. */
export function printFor(
  spec: PrintSpec,
  name: string,
  family: string,
): THREE.MeshStandardMaterial {
  const key = [spec.style, spec.width, spec.height, name, family].join('|');
  return cached(prints, key, () => paint(spec, name, family));
}

/** Libère les impressions qui ne sont plus en rayon. */
export function releasePrints(used: ReadonlySet<THREE.Material>): void {
  for (const [key, material] of prints) {
    if (used.has(material)) continue;
    material.map?.dispose();
    material.dispose();
    prints.delete(key);
  }
}
