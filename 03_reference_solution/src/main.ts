import './style.css';
import { C, type Unit } from './party_ledger';
import { order } from './turn_queue';
import { create, play } from './game';
import { Stage } from './scene';
import { colors } from './cast';
import { point, scale } from './world';
import { damage, beats, can, PROFILE } from './skill_matrix';
import { hint, detail, special, reachable, tiles, rangeHint } from './tactics';
import { volleyNext } from './enemy_tactics';
import { coverOf } from './cannon';
const $ = (q: string) => document.querySelector<HTMLElement>(q)!;
const params = new URLSearchParams(location.search),
  seed = Number(params.get('seed') || C.seed) >>> 0;
let s = create(seed),
  timer = 0,
  locked = false,
  sound = true,
  fast = false;
let audio: AudioContext | undefined;
// v3 分层音效：打击/炮击/碰撞/坠边/连锁/治疗/护盾/齐射/胜负各有声部。
function tone(
  freq: number,
  end: number,
  dur: number,
  type: OscillatorType,
  gain: number,
  delay = 0,
) {
  if (!audio) return;
  const a = audio,
    o = a.createOscillator(),
    g = a.createGain(),
    t0 = a.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, end), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g);
  g.connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}
function noise(dur: number, cutoff: number, gain: number, delay = 0) {
  if (!audio) return;
  const a = audio,
    len = Math.max(1, Math.floor(a.sampleRate * dur)),
    buf = a.createBuffer(1, len, a.sampleRate),
    data = buf.getChannelData(0);
  for (let i = 0; i < len; i++)
    data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const g = a.createGain();
  g.gain.setValueAtTime(gain, a.currentTime + delay);
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + delay + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(a.destination);
  src.start(a.currentTime + delay);
}
function fx(w: string) {
  if (!sound || !audio) return;
  const kinds = new Set(s.events.map((e) => e.kind));
  if (w === 'target') return tone(660, 880, 0.07, 'sine', 0.03);
  if (w === 'move') return noise(0.08, 900, 0.025);
  if (w === 'guard') {
    tone(392, 587, 0.22, 'sine', 0.05);
    tone(784, 784, 0.18, 'triangle', 0.025, 0.05);
    return;
  }
  if (w === 'pass') return tone(330, 262, 0.14, 'sine', 0.03);
  if (w === 'special') {
    tone(150, 42, 0.34, 'sine', 0.16); // 炮口低频
    noise(0.28, 1400, 0.11);
  } else if (w === 'spell') {
    tone(880, 1568, 0.24, 'sine', 0.055);
    tone(1318, 2093, 0.2, 'triangle', 0.03, 0.06);
    noise(0.16, 5200, 0.02, 0.03);
  } else if (w === 'ai') {
    tone(196, 65, 0.26, 'triangle', 0.09);
    noise(0.18, 1100, 0.06);
  } else {
    tone(520, 180, 0.13, 'square', 0.035); // 普攻枪声
    noise(0.09, 3600, 0.05);
  }
  if (kinds.has('crash') || kinds.has('chain')) {
    noise(0.22, 2600, 0.13, 0.09); // 碰撞金属声
    tone(1244, 622, 0.18, 'square', 0.035, 0.09);
    if (kinds.has('chain')) tone(933, 466, 0.16, 'square', 0.03, 0.2);
  }
  if (kinds.has('edge')) tone(740, 148, 0.42, 'sawtooth', 0.05, 0.1);
  if (kinds.has('shard')) noise(0.14, 6800, 0.05, 0.16);
  if (kinds.has('crit')) tone(1568, 2349, 0.16, 'triangle', 0.05, 0.05);
  if (kinds.has('volley')) {
    for (let j = 0; j < 3; j++) {
      tone(130, 40, 0.3, 'sine', 0.13, j * 0.13);
      noise(0.2, 1200, 0.09, j * 0.13);
    }
  }
  if (kinds.has('heal')) tone(659, 988, 0.2, 'sine', 0.04, 0.04);
  if (kinds.has('follow')) tone(988, 1318, 0.12, 'triangle', 0.04, 0.14);
  if (s.phase === 'VICTORY')
    [523, 659, 784, 1046].forEach((f, j) =>
      tone(f, f, 0.34, 'triangle', 0.07, 0.18 + j * 0.16),
    );
  if (s.phase === 'DEFEAT')
    [392, 330, 262, 196].forEach((f, j) =>
      tone(f, f * 0.94, 0.4, 'sine', 0.06, 0.15 + j * 0.2),
    );
}
const paths = [
  'M4 19 18 5l3-2-1 5L7 21m-4-8 8 8M3 21l3-3',
  'M12 2c1 5-6 6-3 12 3-1 4-4 5-6 9 9 2 14-2 14-7 0-11-10 0-20Z',
  'M12 2 22 12 12 22 2 12ZM12 6v12M6 12h12',
  'M12 2 3 6v5q1 8 9 11 8-3 9-11V6ZM12 7v9M8 11h8',
  'M4 5l10 7-10 7V5Zm14 0v14',
  'M4 9a9 9 0 1 1 0 7M4 3v6h6',
  'M4 4h16v16H4zM8 9h8M8 14h6',
  'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
  'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6M22 9l-6 6',
  'M4 9h12a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M5 17h5',
  'M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13ZM9 15q0 3 3 3',
  'M12 2v20M3 7l18 10M3 17 21 7M9 5l3 3 3-3M9 19l3-3 3 3',
  'M14 2 4 14h7l-2 8 11-13h-8Z',
];
const icon = (i: number) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  paths[i] +
  '"/></svg>';
const dialog = document.querySelector('dialog')!;
const badge = (a: Unit) =>
  '<i class="badge" style="--u:#' +
  colors[a.id] +
  '">' +
  icon([1, C.id === 15632 ? 11 : 9, C.id === 15632 ? 12 : 10][a.el]) +
  '</i>';
const btn = (w: string, label: string, title: string) =>
  '<button data-act="' +
  w +
  '" title="' +
  title +
  '" aria-label="' +
  title +
  '">' +
  label +
  '</button>';
const pad = (n: number) => String(n).padStart(2, '0');
const title = C.title;
document.title = title + ' · AetherTurn RPG';
document.body.className = 'v' + C.number.slice(-2);
const stage = new Stage($('#field') as HTMLCanvasElement, s, layout);
function layout() {
  const size = stage.size;
  if (!size) return;
  stage.updateTiles();
  // Derive the touch grid from the same projection as the rendered deck.
  const row = stage.project(0,0,point(7)[1]).y - stage.project(0,0,point(0)[1]).y;
  $('#labels').style.setProperty('--row',row+'px');
  $('#roster').innerHTML = [3, 0]
    .map(
      (start) =>
        '<div>' +
        s.units
          .slice(start, start + 3)
          .map(
            (u) =>
              '<button ' +
              (start && u.hp && s.actor < 3
                ? 'data-act="target" data-n="' + u.id + '"'
                : 'disabled') +
              ' class="' +
              (u.id === s.target && s.actor < 3 ? 'on' : '') +
              '" aria-label="' +
              u.name +
              ' ' +
              u.hp +
              ' / ' +
              u.maxHp +
              '" style="--life:' +
              (100 * u.hp) / u.maxHp +
              '%">' +
              badge(u) +
              '<span>' +
              (u.hp ? u.hp + ' / ' + u.maxHp : '退场') +
              '</span></button>',
          )
          .join('') +
        '</div>',
    )
    .join('');
  const eligible = reachable(s),
    all = [];
  for (let p = 0; p < 35; p++) {
    const [x, z] = point(p),
      pos = stage.project(x, 0, z),
      cl = tiles(s, p),
      cost = eligible.get(p);
    if (cost || cl)
      all.push(
        '<button class="tile ' +
          cl +
          (cost ? ' go' : '') +
          '" ' +
          (cost
            ? 'data-act="move" data-n="' +
              p +
              '" aria-label="移动到 ' +
              (p + 1) +
              ' 格"'
            : 'disabled') +
          ' style="left:' +
          pos.x +
          'px;top:' +
          pos.y +
          'px;width:' +
          size * 1.68 +
          'px;height:' +
          row * (1.68 / 1.83) +
          'px">' +
          (cost ? (C.number === '06621' ? '' : '−' + cost) : '') +
          '</button>',
      );
  }
  $('#tiles').innerHTML = all.join('');
  $('#labels').innerHTML = s.units
    .map((a) => {
      const [x, z] = point(a.pos),
        q = stage.project(x, 0, z),
        i = a.id,
        ally = i < 3,
        sel = i === s.target && s.actor < 3;
      if (!a.hp && C.number !== '06619') return '';
      if (!a.hp)
        return (
          '<div class="fallen" style="left:' +
          q.x +
          'px;top:' +
          q.y +
          'px">退场</div>'
        );
      const tags =
        (a.shield ? ' 盾' + a.shield : '') +
        (a.dot ? ' 伤×' + a.dot : '') +
        (s.marked === i ? ' 咒' : '') +
        (i === 4 && volleyNext(s) ? ' ⚠齐射' : '') +
        (a.enraged ? ' 装甲' : '') +
        (sel && coverOf(a) ? ' 掩体' : '');
      return (
        '<button ' +
        (!ally && s.actor < 3
          ? 'data-act="target" data-n="' + i + '"'
          : 'disabled') +
        ' class="unit ' +
        (ally ? 'friend' : 'foe') +
        (sel ? ' chosen' : '') +
        (s.actor === i ? ' current' : '') +
        '" style="left:' +
        q.x +
        'px;top:' +
        q.y +
        'px;--lift:' +
        size * scale(i) * 1.56 +
        'px;--bar:' +
        (100 * a.hp) / a.maxHp +
        '%;z-index:' +
        Math.floor(q.y) +
        '" aria-label="' +
        a.name +
        ' ' +
        a.hp +
        ' / ' +
        a.maxHp +
        '"><span><strong>' +
        a.hp +
        '</strong><em>' +
        tags +
        '</em></span></button>'
      );
    })
    .join('');
}
function panel(h: string) {
  clearTimeout(timer);
  dialog.innerHTML = h;
  if (!dialog.open) dialog.showModal();
}
function close() {
  dialog.close();
  schedule();
}
function schedule() {
  clearTimeout(timer);
  if (dialog.open || s.phase !== 'PLAY') return;
  if (s.actor >= 3) timer = window.setTimeout(() => act('ai'), fast ? 90 : 730);
  else if (locked)
    timer = window.setTimeout(
      () => {
        locked = false;
        draw();
      },
      fast ? 50 : 300,
    );
}
function draw() {
  const a = s.units[s.actor],
    b = s.units[s.target],
    p = s.phase === 'PLAY' && a.id < 3;
  $('#top').innerHTML =
    '<div class="brand"><small>AETHER TURN　/　' +
    C.number +
    '</small><h1>' +
    title +
    '</h1></div><div class="queue">' +
    order(s)
      .map(
        (id, j) =>
          '<span class="' +
          (j ? '' : 'now') +
          ' ' +
          (id < 3 ? 'blue' : 'red') +
          '" title="' +
          s.units[id].name +
          '" style="--fill:' +
          Math.min(100, s.units[id].atb / 6) +
          '%"><em>' +
          (j + 1) +
          '</em>' +
          badge(s.units[id]) +
          '</span>',
      )
      .join('') +
    '</div><nav>' +
    btn('fast', fast ? '×4' : '×1', '切换速度') +
    btn('audio', icon(sound ? 7 : 8), '音效') +
    btn('help', '?', '玩法') +
    btn('reset', icon(5), '重新开始') +
    '</nav>';
  layout();
  $('#notice').innerHTML =
    '<span class="turn">行动 ' +
    pad(s.turn) +
    '</span><b>' +
    hint(s) +
    '</b>' +
    btn('log', icon(6) + (s.log[0] || '战斗记录'), '战斗记录');
  const hero = p ? a : (s.units.find((u) => u.id < 3 && u.hp) ?? s.units[0]);
  const sp = special(s);
  const prof = PROFILE[hero.id];
  const cd = hero.cd ? '冷却 ' + hero.cd : hero.mp < 3 ? '法力不足' : '';
  const skills = [
    ['basic', prof.basicName, '伤害 ' + (p ? damage(s, a, b, false) : prof.basic + s.power) + ' · 回 1 MP'],
    ['spell', C.skills[hero.id], '伤害 ' + (p ? damage(s, a, b, true) : prof.spell + s.power) + ' · 耗 3 MP'],
    ['special', sp[0], sp[1]],
    [
      'guard',
      prof.guardName,
      '盾 ' + prof.shield + ' · 回 ' + prof.heal + ' HP / ' + prof.mp + ' MP',
    ],
    ['pass', '待机', '跳过行动'],
  ];
  $('footer').innerHTML =
    '<article>' +
    badge(hero) +
    '<div><h2>' +
    hero.name +
    ' <small>' +
    prof.role +
    ' · ' +
    C.elements[hero.el] +
    '　速度 ' +
    hero.speed +
    '</small></h2><div class="meter" style="--value:' +
    (100 * hero.hp) / hero.maxHp +
    '%"><span>HP　' +
    hero.hp +
    ' / ' +
    hero.maxHp +
    '</span></div><div class="meter mp" style="--value:' +
    (100 * hero.mp) / 6 +
    '%"><span>MP　' +
    hero.mp +
    ' / 6</span></div></div></article><section class="actions"><div class="target">' +
    (p
      ? '<b>目标　' +
        b.name +
        '</b>　' +
        rangeHint(s) +
        '普攻 ' +
        damage(s, a, b, false) +
        '　术法 ' +
        damage(s, a, b, true) +
        (beats(a, b) ? ' <strong>克制 ×1.5</strong>' : '') +
        ' <small>点击敌人或按 Q / E 切换</small>'
      : a
        ? '敌方行动　' + a.name
        : '战斗结束') +
    '</div><div class="skills">' +
    skills
      .map(([w, name, desc], i) => {
        const enabled = p && can(s, w);
        return (
          '<button data-act="' +
          w +
          '" ' +
          (!enabled || locked ? 'disabled' : '') +
          ' style="--n:' +
          i +
          '"><kbd>' +
          (i + 1) +
          '</kbd>' +
          icon(i) +
          '<span>' +
          name +
          '</span><small>' +
          (!enabled && p
            ? i === 1 && cd
              ? cd
              : i === 2
                ? sp[2]
                : '距离 / AP 不足'
            : desc) +
          '</small></button>'
        );
      })
      .join('') +
    '</div></section>';
  if (s.phase !== 'PLAY') {
    const supply = s.phase === 'SUPPLY';
    dialog.className = supply
      ? 'supply'
      : s.phase === 'VICTORY'
        ? 'win'
        : 'lose';
    const crew = s.units
      .slice(0, 3)
      .map(
        (u) =>
          '<span>' + u.name + ' <b>' + u.hp + ' / ' + u.maxHp + '</b></span>',
      )
      .join('');
    panel(
      '<small>' +
        s.phase +
        '　 /　 ' +
        C.subtitle +
        '</small><h2>' +
        (supply
          ? '登舰成功 · ' + C.ports[s.battle - 1]
          : s.phase === 'VICTORY'
            ? '旗舰击溃 · 大获全胜'
            : '全队败退') +
        '</h2><p>' +
        (supply
          ? '全队已恢复。下一艘是' +
            C.ports[s.battle] +
            '，选一项永久强化（按 1 / 2）。'
          : s.phase === 'VICTORY'
            ? '五艘巡空舰全部夺回。'
            : '止步第 ' + s.battle + ' 战 · ' + C.ports[s.battle - 1] + '。') +
        '</p><div class="settle">' +
        crew +
        '<span>战次 <b>' +
        s.battle +
        ' / 5</b></span><span>火力 <b>+' +
        s.power +
        '</b></span><span>装甲 <b>+' +
        s.armor +
        '</b></span><span>时刻 <b>' +
        s.tick +
        '</b></span></div>' +
        (supply
          ? btn('power', '1　火力 +4', '火力强化') +
            btn('armor', '2　生命 +14', '装甲强化')
          : btn('restart', '再次挑战（Enter）', '再次挑战')),
    );
  }
  schedule();
}
function act(w: string, n = -1) {
  if (w === 'restart') {
    clearTimeout(timer);
    dialog.close();
    locked = false;
    s = create(seed);
    stage.s = s;
    stage.reset();
    $('#vfx').replaceChildren();
    draw();
    return;
  }
  if (w === 'close') {
    close();
    return;
  }
  if (dialog.open && w !== 'power' && w !== 'armor') return;
  if (w === 'reset') {
    dialog.className = '';
    panel(
      '<h2>从头开始？</h2><p>当前战斗进度会清空。</p>' +
        btn('close', '继续战斗', '继续战斗') +
        btn('restart', '重新开始', '确认重开'),
    );
    return;
  }
  if (w === 'log') {
    dialog.className = '';
    panel(
      '<h2>战斗记录</h2><div class="history">' +
        (s.log.join('<br>') || '暂无行动') +
        '</div>' +
        btn('close', '返回', '返回'),
    );
    return;
  }
  if (w === 'help') {
    dialog.className = '';
    panel(
      '<small>' +
        C.subtitle +
        '</small><h2>' +
        title +
        '</h2><p>' +
        C.chapter +
        '</p><p>角色按速度蓄满行动条后出手。上方图标从左到右是出手顺序（数字为序位，青色友军、红色敌军），头顶只看血量，名字在底部面板。点敌人或按 Q / E 切换目标，方向键移动，点技能或按 1–5 出招。击倒所有敌人获胜，全员阵亡失败。</p><p>' +
        C.elements.join(' → ') +
        ' → 火，箭头方向的术法伤害 ×1.5。术法耗 3 MP，隔两个本人行动再用。震荡炮耗 2 MP 并隔两个本人行动冷却，不能连发刷碰撞；橙格预演击退路径，撞箱连锁、坠边收益最高。贴箱是掩体（普攻/术法/敌炮 −6），炮击无视掩体。敌人会集火残血、避击退线、贴箱找掩体；铁枭齐射提前预告，残血变招，提前坚守。</p><p>分工：焰炮（炮手）甲板重炮 22、燃烧弹 30、装甲舱壁盾 30；逐风（斥候）疾风连射 16、裂风弹 34、疾风规避盾 18 且回复最高；潮汐（支援）电弧步枪 18、电弧弹 28、潮汐护盾盾 26。火力强化对三人普攻与术法都 +4。</p><p>' +
        detail +
        '</p>' +
        btn('close', '返回战场', '返回战场'),
    );
    return;
  }
  if (w === 'audio' || w === 'fast') {
    if (w === 'audio') sound = !sound;
    else fast = !fast;
    draw();
    return;
  }
  if (locked && w !== 'ai' && s.phase === 'PLAY') return;
  const prev = s.actor;
  const beforePos = s.units.map((u) => u.pos);
  const beforeTarget = s.target;
  if (!play(s, w, n)) return;
  if (dialog.open) dialog.close();
  if (w === 'move') stage.walk(prev, beforePos);
  fx(w);
  if (w !== 'target' && w !== 'move') {
    stage.action(prev, beforePos, beforeTarget);
    const vfx = $('#vfx');
    const beam = (
      from: { x: number; y: number },
      to: { x: number; y: number },
      color: string,
      cls: string,
    ) => {
      const ray = document.createElement('i');
      ray.className = cls;
      const dx = to.x - from.x,
        dy = to.y - from.y;
      ray.style.cssText =
        'left:' +
        from.x +
        'px;top:' +
        from.y +
        'px;color:' +
        color +
        ';transform:rotate(' +
        Math.atan2(dy, dx) +
        'rad);width:' +
        Math.hypot(dx, dy) +
        'px';
      vfx.append(ray);
      setTimeout(() => ray.remove(), 520);
    };
    const burst = (x: number, y: number, color: string, cls: string) => {
      const el = document.createElement('u');
      el.className = 'burst ' + cls;
      el.style.cssText = 'left:' + x + 'px;top:' + y + 'px;color:' + color;
      vfx.append(el);
      setTimeout(() => el.remove(), 640);
    };
    if (prev >= 0 && s.events.length) {
      const [x, z] = point(beforePos[prev]),
        from = stage.project(x, 1, z);
      const seen = new Set<number>();
      for (const h of s.events) {
        const [u, v] = point(s.units[h.id].pos),
          to = stage.project(u, 0.8, v);
        if (h.id !== prev && !seen.has(h.id) && w !== 'guard') {
          seen.add(h.id);
          beam(
            from,
            to,
            '#' + colors[prev],
            w === 'spell'
              ? 'beam-spell'
              : w === 'special'
                ? 'beam-cannon'
                : 'beam-shot',
          );
        }
        if (h.kind === 'crash' || h.kind === 'edge' || h.kind === 'chain') burst(to.x, to.y, '#ffb347', 'crash');
        else if (h.kind === 'shard') burst(to.x, to.y, '#e8d9b0', 'dust');
        else if (h.kind === 'crit') burst(to.x, to.y, '#ffd94d', 'crit');
        else if (h.kind === 'heal') burst(to.x, to.y, '#7dffb0', 'heal');
        else if (h.kind === 'shield') burst(to.x, to.y, '#7dd7ff', 'shield');
        else if (h.kind === 'cannon') burst(to.x, to.y, '#ffffff', 'hit');
        else if (h.text.includes('−')) burst(to.x, to.y, '#fff2a0', 'hit');
      }
      if (w === 'guard') burst(from.x, from.y, '#7dd7ff', 'shield big');
    }
    // 击退轨迹：旧格到新格的虚线 + 落点尘圈。
    s.units.forEach((u) => {
      if (beforePos[u.id] === u.pos) return;
      const [ox, oz] = point(beforePos[u.id]),
        [nx, nz] = point(u.pos);
      beam(
        stage.project(ox, 0.25, oz),
        stage.project(nx, 0.25, nz),
        '#ffe9b0',
        'trail',
      );
      const land = stage.project(nx, 0.35, nz);
      burst(land.x, land.y, '#e8d9b0', 'dust');
    });
    locked = s.phase === 'PLAY';
    const rank = (k?: string) =>
      k === 'edge' ? 5 : k === 'crash' || k === 'chain' ? 4 : k === 'crit' ? 3 : k === 'cannon' || k === 'volley' ? 2 : 1;
    [...s.events]
      .sort((x, y) => rank(x.kind) - rank(y.kind))
      .forEach(({ id, text, kind }, j) => {
      const [x, z] = point(s.units[id].pos),
        q = stage.project(x, 1.15, z),
        el = document.createElement('b');
      el.textContent = text;
      el.className = 'dmg ' + (kind || 'hit');
      el.style.cssText =
        'left:' +
        (q.x + (j % 2 ? 16 : -16)) +
        'px;top:' +
        (q.y - j * 10) +
        'px;animation-delay:' +
        j * 95 +
        'ms';
      vfx.append(el);
      setTimeout(() => el.remove(), 1300 + j * 95);
    });
  }
  draw();
}
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>(
    'button[data-act]',
  );
  if (b && !b.disabled) {
    if (!audio && window.AudioContext) {
      try {
        audio = new AudioContext();
      } catch {
        sound = false;
      }
    }
    act(b.dataset.act!, Number(b.dataset.n));
  }
});
dialog.oncancel = (e) => {
  e.preventDefault();
  if (s.phase === 'PLAY') close();
};
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (dialog.open) {
    if (s.phase === 'SUPPLY' && (e.key === '1' || e.key === '2'))
      act(e.key === '1' ? 'power' : 'armor');
    else if (e.key === 'Enter' && s.phase !== 'PLAY' && s.phase !== 'SUPPLY')
      act('restart');
    else if (e.key === 'Escape' && s.phase === 'PLAY') close();
    return;
  }
  const key = ['', 'basic', 'spell', 'special', 'guard', 'pass'][Number(e.key)];
  if (key) {
    act(key);
    return;
  }
  const k = e.key.toLowerCase();
  if ((k === 'q' || k === 'e') && s.actor < 3 && s.phase === 'PLAY') {
    const dir = k === 'q' ? 1 : 2;
    for (let i = 1; i < 4; i++) {
      const id = 3 + ((s.target - 3 + i * dir) % 3);
      if (s.units[id].hp) {
        act('target', id);
        break;
      }
    }
  }
  if (k === 'r') act('reset');
  if (k === 'h') act('help');
  if (k === 'm') act('audio');
  if (k === 'f') act('fast');
  const step: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -7,
    ArrowDown: 7,
  };
  if (e.key in step && s.actor < 3 && s.phase === 'PLAY') {
    e.preventDefault();
    const dest = s.units[s.actor].pos + step[e.key];
    if (reachable(s).has(dest)) act('move', dest);
  }
});
const snapshot = () =>
    structuredClone({
      ...s,
      order: order(s),
      ready: !dialog.open && !locked && s.actor < 3 && s.phase === 'PLAY',
      reachable: [...reachable(s)],
    });
function getState() {
  return { ...snapshot(), scene: { fx: $('#vfx').childElementCount } };
}
Object.defineProperty(window, '__GAME_DEBUG__', {
  get: () => Object.defineProperty(snapshot(), 'getState', { value: getState }),
});
draw();
