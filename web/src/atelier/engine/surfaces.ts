// Grain du papier des impressions, dessiné au canvas. Graine fixe : le rendu
// est toujours le même.
import { seeded } from '../../engine/scene/shared/random';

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
