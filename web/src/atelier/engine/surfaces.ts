// Matières dessinées au canvas : grain du papier, étiquettes, fronton.
// Graines fixes : le rendu est toujours le même.
import type * as THREE from 'three';
import { TYPEFACE } from '../../brand';
import { canvasTexture, createSurface } from '../../engine/scene/shared/canvas';
import { seeded, seedOf } from '../../engine/scene/shared/random';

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

/** Fronton de l'étagère : titre et mode d'emploi, en blanc sur fond transparent. */
export function headerSign(aspect: number): THREE.CanvasTexture {
  const height = 192;
  const width = Math.round(height * aspect);
  const { canvas, ctx } = createSurface(width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 84px ${TYPEFACE}`;
  ctx.fillText('ÉTAGÈRE DES TENDANCES', width / 2, 100);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.font = `500 34px ${TYPEFACE}`;
  ctx.fillText(
    'Les plus prometteurs en haut à gauche · cliquez sur un produit',
    width / 2,
    158,
  );
  return canvasTexture(canvas, { anisotropy: 8, mipmaps: true });
}
