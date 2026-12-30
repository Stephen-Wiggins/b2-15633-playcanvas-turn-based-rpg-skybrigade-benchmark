import { Form } from './mesh';
import { C } from './party_ledger';
export const tilt = 40,
  span = [17, 8.54],
  center = 0.72,
  scale = (i: number) => [0.92, 0.98, 0.94, 0.86, 1.08, 1.0][i];
// v3 体型差异：焰炮宽厚、逐风瘦高、潮汐匀称、风盗矮壮、铁枭魁梧、火枪手修长。
export const scale3 = (i: number): [number, number] =>
  (
    [
      [1.04, 0.92],
      [0.8, 0.98],
      [0.88, 0.94],
      [0.96, 0.86],
      [1.16, 1.08],
      [0.82, 1.0],
    ] as [number, number][]
  )[i];
export function point(p: number) {
  return [((p % 7) - 3) * 1.8, (Math.floor(p / 7) - 2) * 1.83];
}
export function land(portrait=false) {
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
    // Mount the six engines along the bow and stern on portrait screens.
    for (const offset of [-3.33, 0, 3.33]) {
      const x = portrait ? offset : s * 7.18;
      const z = portrait ? s * 5.38 : offset;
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
  // v3 后桅与帆：船尾两侧立桅，帆面朝内，旗与灯笼在 scene 里动。
  for (const s of [-1, 1]) {
    const x = s * 6.18,
      z = -3.95;
    t(x, -0.2, z, 0.13, 0.09, 3.6, hull, 8);
    b(x, 3.42, z, 0.34, 0.16, 0.34, brass, 0.785);
    b(x - s * 0.55, 2.62, z, 1.25, 0.09, 0.09, hull);
    f.face(
      s < 0 ? 'f3e2c2' : 'e8d3ae',
      0.92,
      [x, 3.3, z],
      [x - s * 1.18, 2.66, z],
      [x - s * 0.92, 1.55, z],
      [x, 1.72, z],
    );
    f.face(
      'b73431',
      0.85,
      [x, 2.95, z + 0.02],
      [x - s * 0.72, 2.68, z + 0.02],
      [x - s * 0.55, 2.05, z + 0.02],
      [x, 2.18, z + 0.02],
    );
    // 船头灯笼柱（灯笼本体在 scene 摆动）
    for (const lx of [s * 4.6, s * 1.6]) {
      t(lx, -0.1, 4.52, 0.07, 0.055, 1.05, metal, 6);
      b(lx, 0.98, 4.52, 0.3, 0.07, 0.3, brass);
    }
  }
  return f;
}
export function sky() {
  const clouds = Array.from({ length: 9 }, (_, i) => {
    const top = 2 + ((i * 29) % 46),
      w = 16 + ((i * 13) % 20),
      dur = 46 + ((i * 17) % 40),
      delay = -((i * 23) % 60);
    return (
      '<u class="cloud" style="top:' +
      top +
      '%;width:' +
      w +
      '%;animation-duration:' +
      dur +
      's;animation-delay:' +
      delay +
      's"></u>'
    );
  }).join('');
  return (
    '<div class="sun"></div>' +
    clouds +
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
