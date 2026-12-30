import { Form } from './mesh';
import { C } from './party_ledger';
export const tilt = 40,
  span = [17, 8.54],
  center = 0.72,
  scale = (i: number) => (i === 4 ? 1.06 : 0.904);
export function point(p: number) {
  return [((p % 7) - 3) * 1.8, (Math.floor(p / 7) - 2) * 1.83];
}
export function land() {
  const f = new Form(),
    b = f.box.bind(f),
    t = f.tube.bind(f);
  const brass = 'e8a751',
    metal = '223345',
    hull = '6b3828';
  b(0, -0.55, 0, 13.12, 1, 9.4, hull);
  for (let p = 0; p < 35; p++) {
    let [x, z] = point(p);
    for (let j = 0; j < 4; j++) {
      b(
        x,
        -0.069,
        z + (j - 1.5) * 0.447,
        1.762,
        0.129,
        0.429,
        ['b46a44', 'b97c4e', 'a36641', '985936', 'c5824d'][(p + j * j) % 5],
      );
      for (let s of [-1, 1])
        t(
          x + 0.763 * s,
          0,
          z + (j - 1.5) * 0.447,
          0.029,
          0.029,
          0.009,
          brass,
          6,
        );
    }
    if (C.blocks.includes(p)) {
      b(x, 0.457, z, 1.19, 0.92, 1.15, metal);
      for (let s of [-1, 1])
        b(x + 0.433 * s, 0.483, z, 0.141, 1.04, 1.221, brass);
      b(x, 0.645, z, 0.35, 0.35, 1.23, brass, 0.785);
    }
  }
  for (const s of [-1, 1]) {
    b(s * 6.43, 0, 0, 0.27, 0.41, 9.5, brass);
    b(0, -0.084, s * 4.68, 13.12, 0.35, 0.268, metal);
    for (let j = -3; j <= 3; j++)
      b(j * 1.88, -0.168, s * 4.733, 0.135, 0.668, 0.217, brass);
    for (const z of [-3.33, 0.08, 3.48]) {
      let x = s * 7.18;
      t(x, -1.38, z, 0.49, 0.79, 1.25, metal);
      t(x, -0.14, z, 0.83, 0.83, 0.27, brass);
      t(x, 0.13, z, 0.74, 0.74, 0.068, metal);
      f.ring(x, 0.211, z, 0.629, 0.055, '6be6f5', 32, 4);
      for (let i = 0; i < 12; i++)
        t(
          x + Math.sin(i * 0.5236) * 0.479,
          0.205,
          z + Math.cos(i * 0.5236) * 0.479,
          0.109,
          0.113,
          0.092,
          'a87946',
          4,
        );
      t(x, 0.29, z, 0.229, 0.076, 0.29, brass);
    }
    for (let j = 0; j < 3; j++) {
      const x = s * (4.88 + j * 0.49),
        z = -4.66,
        h = 1.88 - j * 0.48;
      t(x, -0.19, z, 0.246, 0.21, h, metal);
      t(x, h - 0.28, z, 0.26, 0.26, 0.154, brass);
      t(x, h - 0.12, z, 0.164, 0.164, 0.02, '2a2124');
    }
  }
  return f;
}
export function sky() {
  return (
    '<div class="sun"></div>' +
    Array.from(
      { length: 36 },
      (_, i) =>
        '<i style="left:' +
        (((i * 57.16) % 120) - 10) +
        '%;top:' +
        (((i * 37.2) % 110) - 5) +
        '%;opacity:' +
        (0.09 + (i % 5) * 0.052) +
        '"></i>',
    ).join('')
  );
}
