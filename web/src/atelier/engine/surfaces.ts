// Matières dessinées au canvas : enduit, ombre de feuillage, grain du papier
// et du kraft. Graines fixes : le rendu est toujours le même.
import type * as THREE from 'three';
import { canvasTexture, createSurface } from '../../engine/scene/shared/canvas';
import { seeded, seedOf } from '../../engine/scene/shared/random';

type Draw = (x: number, y: number) => void;

/** Dessine aussi les copies voisines : la texture se raccorde en mosaïque. */
function wrapped(
  size: number,
  x: number,
  y: number,
  reach: number,
  draw: Draw,
) {
  for (const dx of [-size, 0, size]) {
    for (const dy of [-size, 0, size]) {
      const cx = x + dx;
      const cy = y + dy;
      if (cx < -reach || cx > size + reach) continue;
      if (cy < -reach || cy > size + reach) continue;
      draw(cx, cy);
    }
  }
}

function softDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
): void {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** Enduit à la chaux : nuages très doux et sable fin. Une répétition : 1,6 m. */
export function plaster(
  repeat: readonly [number, number],
): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = createSurface(size, size);
  const rand = seeded(11);
  ctx.fillStyle = '#EFEAE2';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i += 1) {
    const radius = 40 + rand() * 120;
    const light = rand() > 0.5;
    const tone = light
      ? 'rgba(255, 252, 246, 0.16)'
      : 'rgba(150, 132, 110, 0.07)';
    wrapped(size, rand() * size, rand() * size, radius, (x, y) =>
      softDot(ctx, x, y, radius, tone),
    );
  }
  for (let i = 0; i < 2400; i += 1) {
    const light = rand() > 0.55;
    ctx.fillStyle = light
      ? 'rgba(255, 255, 255, 0.35)'
      : 'rgba(110, 96, 80, 0.12)';
    ctx.fillRect(rand() * size, rand() * size, 1 + rand(), 1 + rand());
  }
  return canvasTexture(canvas, { anisotropy: 8, mipmaps: true, repeat });
}

function leaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.ellipse(length / 2, 0, length / 2, length * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Rameau d'olivier : une tige courbe, des feuilles alternées. */
function branch(
  ctx: CanvasRenderingContext2D,
  rand: () => number,
  size: number,
) {
  let x = rand() * size;
  let y = rand() * size;
  let heading = rand() * Math.PI * 2;
  const steps = 10 + Math.floor(rand() * 10);
  ctx.lineWidth = 3;
  for (let i = 0; i < steps; i += 1) {
    const nx = x + Math.cos(heading) * 22;
    const ny = y + Math.sin(heading) * 22;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nx, ny);
    ctx.stroke();
    const side = i % 2 === 0 ? 1 : -1;
    leaf(ctx, nx, ny, heading + side * (0.5 + rand() * 0.5), 34 + rand() * 30);
    x = nx;
    y = ny;
    heading += (rand() - 0.5) * 0.5;
  }
}

/**
 * Ombre portée d'un feuillage, floue, à poser sur un mur ou au sol.
 * Masque alpha (blanc : ombre), fondu sur les bords du plan.
 */
export function leafShade(): THREE.CanvasTexture {
  const size = 1024;
  const sketch = createSurface(size, size);
  const rand = seeded(23);
  sketch.ctx.fillStyle = '#FFFFFF';
  sketch.ctx.strokeStyle = '#FFFFFF';
  for (let i = 0; i < 26; i += 1) branch(sketch.ctx, rand, size);
  const { canvas, ctx } = createSurface(size, size);
  ctx.filter = 'blur(9px)';
  ctx.drawImage(sketch.canvas, 0, 0);
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.18,
    size / 2,
    size / 2,
    size * 0.5,
  );
  fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, size, size);
  return canvasTexture(canvas, { srgb: false, mipmaps: true });
}

/** Fibres courtes d'un papier ou d'un carton, en surimpression. */
export function grain(
  ctx: CanvasRenderingContext2D,
  seed: number,
  density: number,
  light: string,
  dark: string,
): void {
  const { width, height } = ctx.canvas;
  const rand = seeded(seed);
  const count = Math.round((width * height * density) / 1000);
  ctx.lineWidth = 1;
  for (let i = 0; i < count; i += 1) {
    const x = rand() * width;
    const y = rand() * height;
    const angle = rand() * Math.PI;
    const length = 2 + rand() * 9;
    ctx.strokeStyle = rand() > 0.5 ? light : dark;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  }
}

/** Fond kraft : brun nuancé, marbrures douces et fibres. */
export function kraft(ctx: CanvasRenderingContext2D, seed: number): void {
  const { width, height } = ctx.canvas;
  const rand = seeded(seed);
  const wash = ctx.createLinearGradient(0, 0, width * 0.2, height);
  wash.addColorStop(0, '#C49A68');
  wash.addColorStop(0.45, '#B28955');
  wash.addColorStop(1, '#A57B4A');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 55; i += 1) {
    const radius = 24 + rand() * 140;
    const tone =
      rand() > 0.5 ? 'rgba(222, 188, 142, 0.24)' : 'rgba(110, 74, 38, 0.18)';
    softDot(ctx, rand() * width, rand() * height, radius, tone);
  }
  grain(
    ctx,
    seed + 1,
    12,
    'rgba(236, 206, 160, 0.36)',
    'rgba(92, 60, 30, 0.3)',
  );
  // Couture verticale, comme un sachet plat.
  ctx.strokeStyle = 'rgba(80, 52, 24, 0.18)';
  ctx.lineWidth = Math.max(1, width * 0.01);
  ctx.beginPath();
  ctx.moveTo(width * 0.5, 0);
  ctx.lineTo(width * 0.5, height);
  ctx.stroke();
}

/** Étiquette de gondole sans texte : bande de famille et code-barres. */
export function shelfTag(tone: string): THREE.CanvasTexture {
  const { canvas, ctx } = createSurface(256, 96);
  ctx.fillStyle = '#FBFAF6';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, 18, 96);
  const rand = seeded(seedOf(tone));
  ctx.fillStyle = '#1B2226';
  let x = 120;
  while (x < 236) {
    const bar = 1 + Math.floor(rand() * 4);
    if (rand() > 0.35) ctx.fillRect(x, 24, bar, 48);
    x += bar + 1 + Math.floor(rand() * 2);
  }
  return canvasTexture(canvas, { anisotropy: 4, mipmaps: true });
}
