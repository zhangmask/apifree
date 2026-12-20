import { encode } from 'fast-png';

const visible = 4;
const rows = 3;
export const steps = 18;
const cellWidth = 72;
const cellHeight = 44;
const width = (steps + visible) * cellWidth;
const height = rows * cellHeight;
const palette = [[12,25,49], [255,174,86], [110,202,255], [158,152,201], [45,66,99]];
const pick = (n: number) => Math.floor(Math.random() * n);

// Generate each silhouette once. Only a flat PNG is sent to the browser.
function silhouette(shape: number) {
  const pixels: number[] = [];
  for (let y = -16; y <= 16; y++) {
    for (let x = -16; x <= 16; x++) {
      const r = Math.hypot(x, y);
      if (shape === 1) {
        const sector = 2 * Math.PI / 5;
        const angle = Math.abs((Math.atan2(x, -y) + sector * 2.5) % sector - sector / 2);
        if (r * (Math.cos(angle) + 2.35 * Math.sin(angle)) > 16) continue;
      } else if (shape === 2) {
        if (r < 8 || r > 13) continue;
      } else if (y > 10 || Math.abs(x) > (y + 13) * 0.55) continue;
      pixels.push(y * width + x);
    }
  }
  return pixels;
}
const masks = [[], silhouette(1), silhouette(2), silhouette(3)];

function render(columns: number[][]) {
  const data = new Uint8Array(width * height);
  for (let i = 0; i < 550; i++) data[pick(data.length)] = 4;
  columns.forEach((column, x) => column.forEach((shape, y) => {
    if (!shape) return;
    const cx = x * cellWidth + 26 + pick(21);
    const cy = y * cellHeight + 19 + pick(7);
    for (const offset of masks[shape]) data[cy * width + cx + offset] = shape;
  }));
  const png = encode({ width, height, channels: 1, data, palette }, { zlib: { level: 1 } });
  return 'data:image/png;base64,' + btoa(String.fromCharCode(...png));
}

export function makePuzzle() {
  // Each slider step advances one column. Accept only a pair with exactly one solution.
  for (let attempt = 0; attempt < 24; attempt++) {
    const shapes = crypto.getRandomValues(new Uint8Array((visible + steps) * rows));
    const columns = Array.from({ length: visible + steps }, (_, x) =>
      Array.from({ length: rows }, (_, y) => [0, 0, 0, 1, 1, 2, 2, 3][shapes[x * rows + y] % 8]));
    const windows = Array.from({ length: steps + 1 }, (_, position) => {
      const shapes = columns.slice(position, position + visible).flat();
      return { position, stars: shapes.filter(s => s === 1).length, rings: shapes.filter(s => s === 2).length };
    });
    const choices = windows.filter(w => w.position && w.stars && w.rings &&
      !windows.some(v => v !== w && v.stars === w.stars && v.rings === w.rings));
    if (!choices.length) continue;
    const random = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
    const { position, stars, rings } = choices[Math.floor(random * choices.length)];
    return { position, puzzle: { image: render(columns), stars, rings, steps, visible } };
  }
  throw new Error('No unique puzzle');
}
