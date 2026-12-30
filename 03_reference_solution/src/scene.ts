import { reachable, tiles } from './tactics';
import { C } from './party_ledger';
import * as pc from 'playcanvas';
import { Form, paint } from './mesh';
import { character, colors } from './cast';
import { point, land, tilt, span, sky, scale3, center } from './world';
import { type Match } from './party_ledger';
// v3 舞台：行动镜头轻推跟随、分级震屏、hitstop、待机浮动、攻击前冲、
// 受击后仰、死亡消散、云海船晃、帆旗与灯笼动效。
export class Stage {
  app: pc.Application;
  pieces: pc.Entity[] = [];
  discs: pc.Entity[] = [];
  rings: pc.Entity[] = [];
  highlights: pc.Entity[][] = [];
  flags: pc.Entity[] = [];
  lanterns: pc.Entity[] = [];
  updateTiles() {
    const m = reachable(this.s);
    this.highlights.forEach(([blue, red, orange], p) => {
      const cls = tiles(this.s, p);
      red.enabled = cls === 'crash';
      blue.enabled = !red.enabled && m.has(p);
      orange.enabled = !red.enabled && !blue.enabled && cls === 'push';
    });
  }
  t = 0; // 动画时钟（hitstop 时冻结）
  realT = 0; // 真实时钟（镜头/环境）
  last = -1;
  when = -1;
  recoil: number[] = [];
  from = new Map<number, [number, number]>();
  hitDir = new Map<number, number>();
  lunge: [number, number] = [1, 0];
  walkFrom = new Map<number, [number, number]>();
  walkWhen = -9;
  prevHp: number[] = [];
  dying = new Map<number, { t0: number; pos: number }>();
  // 镜头：focus 为屏幕坐标系（sx, syDown）世界单位，zoom 推近倍率
  focus: [number, number] = [0, 0];
  focusGoal: [number, number] = [0, 0];
  zoom = 1;
  zoomGoal = 1;
  camUntil = -9;
  shakeAmp = 0;
  freeze = 0;
  project = (x: number, y: number, z: number) => ({ x, y });
  size = 0;
  pitch = tilt;
  compact = false;
  reset() {
    this.last = -1;
    this.recoil = [];
    this.from.clear();
    this.walkFrom.clear();
    this.dying.clear();
    this.prevHp = [];
    this.focus = this.focusGoal = [0, 0];
    this.zoom = this.zoomGoal = 1;
    this.shakeAmp = 0;
    this.freeze = 0;
    this.camUntil = -1;
    for (const el of document.querySelectorAll<HTMLElement>('#labels,#tiles,#vfx')) {
      el.style.removeProperty('transform');
      el.style.removeProperty('transform-origin');
    }
  }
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
    let rad = (tilt * Math.PI) / 180;
    const material = paint();
    const wideHull = land().entity(app, material);
    const portraitHull = land(true).entity(app, material);
    portraitHull.enabled = false;
    document.querySelector('#sky')!.innerHTML = sky();
    // 桅顶三角旗（摆动）与船头灯笼（摇晃+呼吸光晕）
    for (const sd of [-1, 1]) {
      const flag = new Form();
      flag.face(
        sd < 0 ? '17b799' : 'b73431',
        1,
        [0, 0, 0],
        [-sd * 0.95, -0.16, 0],
        [0, -0.42, 0],
      );
      const fe = flag.entity(app, material);
      fe.setPosition(sd * 6.18, 3.62, -3.95);
      this.flags.push(fe);
      for (const lx of [sd * 4.6, sd * 1.6]) {
        const lf = new Form();
        lf.tube(0, -0.34, 0, 0.16, 0.2, 0.3, 'ff9d45', 8);
        lf.tube(0, -0.06, 0, 0.2, 0.16, 0.06, 'e8a751', 8);
        lf.ring(0, -0.2, 0, 0.3, 0.05, 'ffd166', 24, 2);
        const le = lf.entity(app, material);
        le.setPosition(lx, 0.95, 4.52);
        this.lanterns.push(le);
      }
    }
    for (let p = 0; p < 35; p++) {
      const [x, z] = point(p);
      this.highlights.push(
        ['50bcff', 'ff5465', 'ffb347'].map((c) => {
          const f = new Form();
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
    let W = 0,
      H = 0;
    const overlays = ['#labels', '#tiles', '#vfx'].map((q) =>
      document.querySelector<HTMLElement>(q),
    );
    const resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        dpr = Math.min(1.5, devicePixelRatio);
      if (!w || !h) return;
      W = w;
      H = h;
      app.graphicsDevice.resizeCanvas(
        Math.round(w * dpr),
        Math.round(h * dpr),
      );
      // A steeper portrait view separates rows and makes the deck easier to tap.
      this.compact = w <= 660 && h > w * 0.91;
      wideHull.enabled = !this.compact;
      portraitHull.enabled = this.compact;
      this.pitch = this.compact ? 53 : tilt;
      rad = (this.pitch * Math.PI) / 180;
      this.size = this.compact ? Math.min(w / 13.7, h / 12.65) : Math.min(w / span[0], h / span[1]);
      // project 返回基准坐标；镜头变换由容器 transform 与相机同步完成。
      this.project = (x, y, z) => ({
        x: w / 2 + x * this.size,
        y:
          h / 2 +
          ((center - y) * Math.cos(rad) + z * Math.sin(rad)) * this.size,
      });
      layout();
    };
    new ResizeObserver(resize).observe(canvas);
    const screenOf = (pos: number): [number, number] => {
      const [x, z] = point(pos);
      return [x, (center - 0.7) * Math.cos(rad) + z * Math.sin(rad)];
    };
    this.screenOf = screenOf;
    let lastWall = performance.now();
    app.on('update', (dt: number) => {
      const step = Math.min(0.06, dt);
      const nowWall = performance.now();
      const stepReal = Math.min(0.25, (nowWall - lastWall) / 1000);
      lastWall = nowWall;
      this.realT += stepReal;
      if (this.freeze > 0) this.freeze -= step;
      else this.t += step;
      // 镜头回正与平滑
      if (this.realT > this.camUntil) {
        this.focusGoal = [0, 0];
        this.zoomGoal = 1;
      }
      const k = 1 - Math.pow(0.0018, stepReal); // 约 0.25s 跟上
      this.focus = [
        this.focus[0] + (this.focusGoal[0] - this.focus[0]) * k,
        this.focus[1] + (this.focusGoal[1] - this.focus[1]) * k,
      ];
      this.zoom += (this.zoomGoal - this.zoom) * k;
      this.shakeAmp *= Math.pow(0.001, stepReal); // 快速衰减
      if (this.shakeAmp < 0.05) this.shakeAmp = 0;
      const bob = Math.sin(this.realT * 0.45) * 0.035; // 船体微晃
      const shakeX =
        Math.sin(this.realT * 71) * this.shakeAmp +
        Math.sin(this.realT * 43 + 1.7) * this.shakeAmp * 0.6;
      const shakeY =
        Math.cos(this.realT * 59) * this.shakeAmp * 0.8;
      // Keep the outer columns reachable throughout a close-up on a narrow display.
      if (W && this.size) {
        const visible = (value:number, limit:number) =>
          Math.sign(value) * Math.min(Math.abs(value), Math.max(0,limit));
        const fx = visible(this.focus[0], (W/2 - 14) / (this.size*this.zoom) - 6.2);
        const fy = visible(this.focus[1], (H/2 - 9) / (this.size*this.zoom) -
          (this.compact ? 3.95 : 3.45));
        cam.camera!.orthoHeight = H / this.size / 2 / this.zoom;
        const cx = fx - shakeX / this.size / this.zoom;
        const cy = fy + bob - shakeY / this.size / this.zoom;
        cam.setPosition(
          cx,
          center + 24 * Math.sin(rad) - cy * Math.cos(rad),
          24 * Math.cos(rad) + cy * Math.sin(rad),
        );
        cam.setEulerAngles(-this.pitch, 0, 0);
        const ox = W / 2 + fx * this.size,
          oy = H / 2 + fy * this.size;
        // 镜头回正后清除变换，标签恢复静止可点（船晃只作用于相机）。
        const settledCam =
          Math.abs(this.zoom - 1) < 0.0015 &&
          Math.abs(fx) < 0.01 &&
          Math.abs(fy) < 0.01 &&
          !this.shakeAmp;
        const transform = settledCam
          ? ''
          : 'translate(' +
            (shakeX - fx * this.size) +
            'px,' +
            (shakeY - fy * this.size) +
            'px) scale(' +
            this.zoom +
            ')';
        for (const el of overlays)
          if (el && el.style.transform !== transform) {
            el.style.transformOrigin = ox + 'px ' + oy + 'px';
            el.style.transform = transform;
          }
      }
      // 帆旗摆动、灯笼摇晃
      this.flags.forEach((fe, j) => {
        fe.setEulerAngles(
          0,
          Math.sin(this.realT * 2.6 + j * 2.1) * 16,
          Math.sin(this.realT * 3.4 + j) * 5,
        );
        fe.setLocalScale(1 + Math.sin(this.realT * 5.2 + j * 1.3) * 0.08, 1, 1);
      });
      this.lanterns.forEach((le, j) => {
        le.setEulerAngles(
          Math.sin(this.realT * 1.9 + j * 1.4) * 7,
          0,
          Math.cos(this.realT * 1.6 + j * 2.2) * 8,
        );
        const glow = 1 + Math.sin(this.realT * 3.1 + j * 1.9) * 0.07;
        le.setLocalScale(glow, glow, glow);
      });
      const v = (this.t - this.when) / 0.42;
      const wv = (this.t - this.walkWhen) / 0.3;
      for (const u of this.s.units) {
        const i = u.id,
          p = this.pieces[i],
          r = this.rings[i],
          b = this.discs[i];
        // 死亡消散：记录阵亡瞬间，0.65s 内缩小下沉旋转
        if (this.prevHp[i] > 0 && !u.hp && !this.dying.has(i))
          this.dying.set(i, { t0: this.t, pos: u.pos });
        if (u.hp) this.dying.delete(i);
        this.prevHp[i] = u.hp;
        const dead = this.dying.get(i);
        const dk = dead ? (this.t - dead.t0) / 0.65 : 1;
        let [x, z] = point(dead && !u.hp ? dead.pos : u.pos);
        const [qx, qy] = scale3(i),
          move = this.last === i && v < 1 ? Math.sin(v * Math.PI) : 0;
        const old = this.from.get(i);
        let arc = 0;
        if (old && v < 1) {
          const e = 1 - Math.pow(1 - v, 3);
          x = old[0] + (x - old[0]) * e;
          z = old[1] + (z - old[1]) * e;
          arc = Math.sin(v * Math.PI) * 0.22;
        }
        const wold = this.walkFrom.get(i);
        if (wold && wv < 1) {
          const e = wv * wv * (3 - 2 * wv);
          x = wold[0] + (x - wold[0]) * e;
          z = wold[1] + (z - wold[1]) * e;
          arc = Math.max(arc, Math.sin(wv * Math.PI) * 0.09);
        }
        const hit = this.recoil.includes(i) && v < 1;
        const shake = hit ? Math.sin(v * Math.PI * 5) * 0.085 : 0;
        const knock = hit && !old ? Math.sin(v * Math.PI) * 0.2 : 0;
        const dir = this.hitDir.get(i) ?? (i < 3 ? -1 : 1);
        const alive = !!u.hp;
        const dissolving = !alive && dk < 1;
        p.enabled = alive || dissolving;
        b.enabled = alive || dissolving;
        r.enabled =
          alive &&
          (this.s.actor === i || (this.s.target === i && this.s.actor < 3));
        // 待机浮动：各人相位不同，当前行动者浮得更高
        const idle =
          Math.sin(this.t * 2.2 + i * 1.7) * 0.035 +
          (this.s.actor === i && alive ? 0.045 + Math.sin(this.t * 3.4) * 0.02 : 0);
        const shrink = dissolving ? Math.max(0.01, 1 - dk) : 1;
        p.setPosition(
          x + shake + dir * knock + this.lunge[0] * move * 0.46,
          0.04 + idle + move * 0.17 + arc - (dissolving ? dk * 0.55 : 0),
          z + this.lunge[1] * move * 0.46,
        );
        const squash = hit ? Math.sin(v * Math.PI) : 0;
        p.setLocalScale(
          qx * (1 + 0.09 * squash) * shrink,
          qy *
            (1 + 0.02 * Math.sin(this.t * 3 + i) - 0.13 * squash) *
            shrink,
          qx * (1 + 0.09 * squash) * shrink,
        );
        // 攻击前倾 / 受击后仰 / 待机轻晃 / 消散旋转
        const lean = move * 13 - (hit ? Math.sin(v * Math.PI) * 15 : 0);
        p.setEulerAngles(
          lean,
          (i < 3 ? 32 : -32) +
            Math.sin(this.t * 1.4 + i * 2.3) * 3.5 +
            (dissolving ? dk * 170 : 0),
          Math.sin(this.t * 1.8 + i * 1.1) * 1.6,
        );
        b.setPosition(x, 0.009, z);
        b.setLocalScale(qx * shrink, qy, qx * shrink);
        r.setPosition(x, 0.01, z);
        const pulse = 1 + Math.sin(this.t * 4.4) * 0.05;
        r.setLocalScale(qx * pulse, qy, qx * pulse);
        r.setEulerAngles(0, this.t * 36, 0);
      }
    });
    app.start();
  }
  screenOf: (pos: number) => [number, number] = () => [0, 0];
  walk(i: number, before: number[]) {
    if (before[i] !== undefined && before[i] !== this.s.units[i].pos) {
      this.walkFrom.set(i, point(before[i]) as [number, number]);
      this.walkWhen = this.t;
    }
  }
  action(i: number, before: number[] = [], targetId = -1) {
    this.last = i;
    this.when = this.t;
    this.recoil = this.s.events
      .filter((x) => x.text.includes('−'))
      .map((x) => x.id);
    this.from.clear();
    this.hitDir.clear();
    const atk = this.s.units[i];
    if (atk) {
      const [ax, az] = point(before[i] ?? atk.pos);
      const tgt = this.s.units[targetId];
      if (tgt && targetId !== i) {
        const [tx, tz] = point(before[targetId] ?? tgt.pos);
        const dx = tx - ax,
          dz = tz - az,
          len = Math.hypot(dx, dz) || 1;
        this.lunge = [dx / len, dz / len];
      } else this.lunge = [i < 3 ? 1 : -1, 0];
      for (const u of this.s.units) {
        const [ux] = point(before[u.id] ?? u.pos);
        this.hitDir.set(u.id, Math.sign(ux - ax) || (u.id < 3 ? -1 : 1));
        if (before[u.id] !== undefined && before[u.id] !== u.pos)
          this.from.set(u.id, point(before[u.id]) as [number, number]);
      }
      // 镜头轻推：朝行动者与目标中点推近，0.55s 后回正
      const aS = this.screenOf(before[i] ?? atk.pos);
      const bS =
        tgt && targetId !== i
          ? this.screenOf(before[targetId] ?? tgt.pos)
          : aS;
      this.focusGoal = [
        ((aS[0] + bS[0]) / 2) * 0.5,
        ((aS[1] + bS[1]) / 2) * 0.5,
      ];
      const kinds = new Set(this.s.events.map((e) => e.kind));
      const big =
        kinds.has('crash') ||
        kinds.has('edge') ||
        kinds.has('volley') ||
        kinds.has('chain');
      this.zoomGoal = this.compact ? (big ? 1.035 : 1.015) :
        big ? 1.1 : this.s.events.length ? 1.065 : 1.03;
      this.camUntil = this.realT + 0.55;
      // 震屏分级 + hitstop
      this.shakeAmp = kinds.has('edge')
        ? 8
        : kinds.has('crash') || kinds.has('volley')
          ? 6.5
          : kinds.has('chain')
            ? 5
            : kinds.has('cannon') || kinds.has('crit')
              ? 3.5
              : this.recoil.length
                ? 2
                : 0;
      this.freeze = big ? 0.1 : kinds.has('crit') ? 0.06 : 0;
    }
  }
}
