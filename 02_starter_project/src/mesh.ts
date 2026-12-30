import * as pc from 'playcanvas';
type V = [number, number, number];
const tau = Math.PI * 2;
// Mesh batches with face illumination baked in local coordinates.
export class Form {
  p: number[] = [];
  c: number[] = [];
  face(col: string, f: number, ...v: V[]) {
    const n = parseInt(col, 16);
    for (let i = 2; i < v.length; i++)
      for (const a of [v[0], v[i - 1], v[i]]) {
        this.p.push(...a);
        this.c.push(
          ((n >> 16) * f) / 255,
          (((n >> 8) & 255) * f) / 255,
          ((n & 255) * f) / 255,
          1,
        );
      }
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    angle = 0,
  ) {
    const u = Math.cos(angle),
      v = Math.sin(angle);
    const pt = (a: number, b: number, k: number): V => [
      x + (a * w * u - b * h * v) / 2,
      y + (b * h * u + a * w * v) / 2,
      z + (k * d) / 2,
    ];
    const a = pt(-1, -1, 1),
      b = pt(1, -1, 1),
      e = pt(1, 1, 1),
      f = pt(-1, 1, 1),
      g = pt(-1, -1, -1),
      i = pt(1, -1, -1),
      j = pt(1, 1, -1),
      l = pt(-1, 1, -1);
    this.face(c, 0.82, a, b, e, f);
    this.face(c, 0.58, b, i, j, e);
    this.face(c, 0.72, g, a, f, l);
    this.face(c, 1.08, f, e, j, l);
    this.face(c, 0.48, g, i, b, a);
    this.face(c, 0.65, i, g, l, j);
  }
  tube(
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
    h: number,
    c: string,
    n = 10,
    rot = 0,
  ) {
    const pt = (a: number, b: number, d: number): V => [
      x + Math.sin(a) * b,
      y + d,
      z + Math.cos(a) * b,
    ];
    for (let i = 0; i < n; i++) {
      const a = rot + (i * tau) / n,
        b = a + tau / n;
      const m = pt(a, t, h),
        l = pt(b, t, h);
      this.face(
        c,
        0.72 + 0.19 * Math.cos(a + 1),
        pt(a, r, 0),
        pt(b, r, 0),
        l,
        m,
      );
      if (t) this.face(c, 1.07, m, l, [x, y + h, z]);
    }
  }
  ring(
    x: number,
    y: number,
    z: number,
    r: number,
    w: number,
    c: string,
    n = 48,
    skip = 0,
  ) {
    const v = (a: number, b: number): V => [
      x + Math.sin(a) * b,
      y,
      z + Math.cos(a) * b,
    ];
    for (let i = 0; i < n; i++) {
      if (skip && i % skip === 0) continue;
      const a = (i * tau) / n,
        b = ((i + 1) * tau) / n;
      this.face(c, 1, v(a, r), v(b, r), v(b, r - w), v(a, r - w));
    }
  }
  entity(app: pc.Application, mat: pc.Material) {
    const e = new pc.Entity(),
      m = new pc.Mesh(app.graphicsDevice);
    m.setPositions(this.p);
    m.setColors(this.c);
    m.update(pc.PRIMITIVE_TRIANGLES);
    e.addComponent('render', { meshInstances: [new pc.MeshInstance(m, mat)] });
    app.root.addChild(e);
    return e;
  }
}
export function paint() {
  const mat = new pc.ShaderMaterial({
    uniqueName: 'forge',
    attributes: { aPosition: pc.SEMANTIC_POSITION, aColor: pc.SEMANTIC_COLOR },
    vertexGLSL:
      'attribute vec3 aPosition;attribute vec4 aColor;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;varying vec4 tint;void main(){gl_Position=matrix_viewProjection*matrix_model*vec4(aPosition,1.0);tint=aColor;}',
    fragmentGLSL: 'varying vec4 tint;void main(){gl_FragColor=tint;}',
  });
  mat.cull = pc.CULLFACE_NONE;
  mat.update();
  return mat;
}
