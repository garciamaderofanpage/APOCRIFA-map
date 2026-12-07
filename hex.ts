// Matemática de la grilla hexagonal (coordenadas axiales q,r; hexágonos de punta plana:
// lados rectos arriba y abajo, puntas a izquierda y derecha)

export const SIZE = 40; // radio del hexágono en unidades del mundo
const SQRT3 = Math.sqrt(3);

export interface Axial {
  q: number;
  r: number;
}

export function axialToPixel(q: number, r: number): { x: number; y: number } {
  return { x: SIZE * 1.5 * q, y: SIZE * SQRT3 * (r + q / 2) };
}

export function pixelToAxial(x: number, y: number): Axial {
  const q = ((2 / 3) * x) / SIZE;
  const r = ((-1 / 3) * x + (SQRT3 / 3) * y) / SIZE;
  return axialRound(q, r);
}

function axialRound(qf: number, rf: number): Axial {
  const sf = -qf - rf;
  let q = Math.round(qf);
  let r = Math.round(rf);
  const s = Math.round(sf);
  const dq = Math.abs(q - qf);
  const dr = Math.abs(r - rf);
  const ds = Math.abs(s - sf);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return { q, r };
}

export function hexCorners(cx: number, cy: number): { x: number; y: number }[] {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i);
    pts.push({ x: cx + SIZE * Math.cos(a), y: cy + SIZE * Math.sin(a) });
  }
  return pts;
}
