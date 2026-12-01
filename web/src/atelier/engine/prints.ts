// Impressions des emballages : une seule ligne de texte, le nom de la saveur,
// en Jost (la Futura de givaudan.com), sur papier, carton, kraft ou aluminium.
import * as THREE from 'three';
import { INK, IVORY, TYPEFACE } from '../../brand';
import {
  canvasTexture,
  createSurface,
  fitLine,
} from '../../engine/scene/shared/canvas';
import { cached } from '../../engine/scene/shared/cache';
import { seeded, seedOf } from '../../engine/scene/shared/random';
import { shadowless } from './finish';
import { packTone } from './palette';
import { grain, kraft } from './surfaces';

export type PrintStyle =
  'etiquette' | 'bande' | 'canette' | 'brique' | 'boite' | 'kraft';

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
const PAPER = '#F6F1E6';
const BOARD = '#FBF8F2';

const prints = new Map<string, THREE.MeshStandardMaterial>();

function fontOf(size: number): string {
  return `500 ${size}px ${TYPEFACE}`;
}

/** Le nom sur une ligne, aussi grand que la place le permet ; rend sa taille. */
function writeName(
  ctx: CanvasRenderingContext2D,
  name: string,
  [x, y]: readonly [number, number],
  [maxWidth, maxSize]: readonly [number, number],
  color: string,
): number {
  ctx.font = fontOf(maxSize);
  const natural = ctx.measureText(name).width;
  const size = Math.max(
    MIN_FONT,
    Math.floor(Math.min(maxSize, (maxSize * maxWidth) / natural)),
  );
  ctx.font = fontOf(size);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fitLine(ctx, name, maxWidth), x, y);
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

/** Papier vergé, bandes de famille en haut et en bas — une seule ligne : la saveur. */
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
    [face * 0.88, height * 0.36],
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
    [face * 0.86, height * 0.4],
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
    [face * 0.86, height * 0.22],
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
    [width * 0.86, height * 0.13],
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
    [panel.w * 0.82, panel.h * 0.48],
    INK,
  );
}

/** Sachet kraft : étiquette papier collée, bandeau de famille en tête. */
function paintKraft(page: Page, name: string): void {
  const { ctx, width, height, tone } = page;
  kraft(ctx, page.seed);
  const label = {
    x: width * 0.14,
    y: height * 0.36,
    w: width * 0.72,
    h: height * 0.3,
  };
  ctx.save();
  ctx.shadowColor = 'rgba(40, 24, 8, 0.3)';
  ctx.shadowBlur = width * 0.012;
  ctx.shadowOffsetY = width * 0.004;
  ctx.fillStyle = PAPER;
  ctx.fillRect(label.x, label.y, label.w, label.h);
  ctx.restore();
  const band = label.h * 0.24;
  ctx.fillStyle = tone;
  ctx.fillRect(label.x, label.y, label.w, band);
  writeName(
    ctx,
    name,
    [width / 2, label.y + band + (label.h - band) / 2],
    [label.w * 0.84, (label.h - band) * 0.5],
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
  kraft: paintKraft,
};

const FINISHES: Readonly<Record<PrintStyle, Finish>> = {
  etiquette: { roughness: 0.78, metalness: 0, decal: true },
  bande: { roughness: 0.74, metalness: 0, decal: true },
  canette: { roughness: 0.3, metalness: 0.55, decal: true },
  brique: { roughness: 0.5, metalness: 0, decal: true },
  boite: { roughness: 0.42, metalness: 0, decal: true },
  kraft: { roughness: 0.9, metalness: 0, decal: false },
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
