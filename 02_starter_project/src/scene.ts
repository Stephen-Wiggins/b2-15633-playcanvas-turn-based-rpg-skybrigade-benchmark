import { reachable, tiles } from './tactics';
import { C } from './party_ledger';
import * as pc from 'playcanvas';
import { Form, paint } from './mesh';
import { character, colors } from './cast';
import { point, land, tilt, span, sky, scale, center } from './world';
import { type Match } from './party_ledger';
export class Stage {
  app: pc.Application;
  pieces: pc.Entity[] = [];
  discs: pc.Entity[] = [];
  rings: pc.Entity[] = [];
  highlights: pc.Entity[][] = [];
  updateTiles() {
    const m = reachable(this.s);
    this.highlights.forEach(([a, b], p) => {
      b.enabled = tiles(this.s, p).includes('danger');
      a.enabled = !b.enabled && m.has(p);
    });
  }
  t = 0;
  last = -1;
  when = -1;
  recoil: number[] = [];
  clock = 0;
  project = (x: number, y: number, z: number) => ({ x, y });
  size = 0;
  constructor(
    canvas: HTMLCanvasElement,
    public s: Match,
    layout: () => void,
  ) {
    const app = (this.app = new pc.Application(canvas, {
      graphicsDeviceOptions: { alpha: true, antialias: true },
    }));
    const cam = new pc.Entity();
    app.root.addChild(cam);
    cam.addComponent('camera', {
      projection: pc.PROJECTION_ORTHOGRAPHIC,
      clearColor: new pc.Color(0, 0, 0, 0),
      farClip: 100,
    });
    const rad = (tilt * Math.PI) / 180;
    cam.setPosition(0, center + 24 * Math.sin(rad), 24 * Math.cos(rad));
    cam.setEulerAngles(-tilt, 0, 0);
    const material = paint();
    land().entity(app, material);
    document.querySelector('#sky')!.innerHTML = sky();
    if (C.number !== '06619')
      for (let p = 0; p < 35; p++) {
        const [x, z] = point(p);
        this.highlights.push(
          ['50bcff', 'ff5465'].map((c) => {
            const f = new Form();
            if (C.number === '06620') {
              f.ring(x, 0.018, z, 0.94, 0.056, c, 6);
              f.ring(x, 0.022, z, 0.79, 0.024, c, 6);
            } else
              for (const i of [-1, 1]) {
                f.box(x + 0.835 * i, 0.022, z, 0.059, 0.01, 1.68, c);
                f.box(x, 0.022, z + 0.835 * i, 1.72, 0.01, 0.059, c);
              }
            return f.entity(app, material);
          }),
        );
      }
    for (let i = 0; i < 6; i++) {
      const e = character(i).entity(app, material);
      e.setEulerAngles(0, i < 3 ? 32 : -32, 0);
      this.pieces.push(e);
      const f = new Form();
      f.tube(0, 0, 0, 0.568, 0.568, 0.016, '17182c', 24);
      f.ring(0, 0.022, 0, 0.54, 0.05, colors[i]);
      this.discs.push(f.entity(app, material));
      const ring = new Form();
      ring.ring(0, 0.034, 0, 0.69, 0.038, i < 3 ? 'fff4ae' : 'ff7d65');
      ring.ring(0, 0.033, 0, 0.766, 0.044, i < 3 ? 'fff4ae' : 'ff7d65', 36, 3);
      this.rings.push(ring.entity(app, material));
    }
    const resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        dpr = Math.min(2, devicePixelRatio);
      if (!w || !h) return;
      app.graphicsDevice.resizeCanvas(Math.round(w * dpr), Math.round(h * dpr));
      this.size = Math.min(w / span[0], h / span[1]);
      cam.camera!.orthoHeight = h / this.size / 2;
      this.project = (x, y, z) => ({
        x: w / 2 + x * this.size,
        y:
          h / 2 +
          ((center - y) * Math.cos(rad) + z * Math.sin(rad)) * this.size,
      });
      layout();
    };
    new ResizeObserver(resize).observe(canvas);
    app.on('update', (dt: number) => {
      this.t += Math.min(0.06, dt);
      const v = (this.t - this.when) / 0.36;
      for (const u of this.s.units) {
        const i = u.id,
          p = this.pieces[i],
          r = this.rings[i],
          b = this.discs[i];
        const [x, z] = point(u.pos),
          q = scale(i),
          move = this.last === i && v < 1 ? Math.sin(v * Math.PI) : 0;
        const shake =
          this.recoil.includes(i) && v < 1
            ? Math.sin(v * Math.PI * 5) * 0.085
            : 0;
        p.enabled = b.enabled = !!u.hp;
        r.enabled =
          !!u.hp &&
          (this.s.actor === i || (this.s.target === i && this.s.actor < 3));
        p.setPosition(
          x + shake + (i < 3 ? 1 : -1) * move * 0.52,
          0.04 + move * 0.17,
          z,
        );
        p.setLocalScale(q, q * (1 + 0.02 * Math.sin(this.t * 3 + i)), q);
        b.setPosition(x, 0.009, z);
        b.setLocalScale(q, q, q);
        r.setPosition(x, 0.01, z);
        r.setLocalScale(q, q, q);
        r.setEulerAngles(0, this.t * 36, 0);
      }
    });
    app.start();
  }
  action(i: number) {
    this.last = i;
    this.when = this.t;
    this.recoil = this.s.events
      .filter((x) => x.text.includes('−'))
      .map((x) => x.id);
  }
}
