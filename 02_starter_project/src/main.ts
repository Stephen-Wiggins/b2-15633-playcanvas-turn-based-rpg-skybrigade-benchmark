import './style.css';
import { C, type Unit } from './party_ledger';
import { order } from './turn_queue';
import { create, play } from './game';
import { Stage } from './scene';
import { colors } from './cast';
import { point, scale, tilt } from './world';
import { damage, beats, can } from './skill_matrix';
import { hint, detail, special, reachable, tiles, rangeHint } from './tactics';
const $ = (q: string) => document.querySelector<HTMLElement>(q)!;
const params = new URLSearchParams(location.search),
  seed = Number(params.get('seed') || C.seed) >>> 0;
let s = create(seed),
  timer = 0,
  locked = false,
  sound = true,
  fast = false;
let audio: AudioContext | undefined;
function fx(w: string) {
  if (!sound || !audio) return;
  const a = audio,
    o = a.createOscillator(),
    g = a.createGain();
  const t = a.currentTime;
  o.type = w === 'spell' ? 'sine' : 'triangle';
  o.frequency.setValueAtTime(
    w === 'spell' ? 880 : w === 'ai' ? 164 : w === 'target' ? 560 : 310,
    t,
  );
  o.frequency.exponentialRampToValueAtTime(w === 'guard' ? 477 : 65, t + 0.19);
  g.gain.setValueAtTime(0.065, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.235);
  o.connect(g);
  g.connect(a.destination);
  o.start();
  o.stop(t + 0.25);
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
const title = '起始工程';
document.title = title + ' · AetherTurn RPG';
document.body.className = 'v' + C.number.slice(-2);
const stage = new Stage($('#field') as HTMLCanvasElement, s, layout);
function layout() {
  const size = stage.size;
  if (!size) return;
  stage.updateTiles();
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
              '" style="--life:' +
              (100 * u.hp) / u.maxHp +
              '%">' +
              badge(u) +
              '<span>' +
              u.name +
              '<br>' +
              (u.hp ? u.hp + ' / ' + u.maxHp : '已退场') +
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
          size *
            Math.sin((tilt * Math.PI) / 180) *
            (C.id === 15632 ? 1.98 : 1.68) +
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
          'px">' +
          a.name +
          ' · 退场</div>'
        );
      const tags =
        (a.shield ? ' 盾' + a.shield : '') +
        (a.dot ? ' 伤×' + a.dot : '') +
        (s.marked === i ? ' 咒' : '');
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
        '"><span>' +
        badge(a) +
        a.name +
        ' <strong>' +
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
          '" style="--fill:' +
          Math.min(100, s.units[id].atb / 6) +
          '%">' +
          badge(s.units[id]) +
          s.units[id].name +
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
  const cd = hero.cd ? '冷却 ' + hero.cd : hero.mp < 3 ? '法力不足' : '';
  const skills = [
    ['basic', '普攻', '回复 1 MP'],
    ['spell', C.skills[hero.id], '消耗 3 MP'],
    ['special', sp[0], sp[1]],
    ['guard', '坚守', '盾 24 · 回 3 MP'],
    ['pass', '待机', '跳过行动'],
  ];
  $('footer').innerHTML =
    '<article>' +
    badge(hero) +
    '<div><h2>' +
    hero.name +
    ' <small>' +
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
        ' <small>点击敌人或按 Q 切换</small>'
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
    panel(
      '<small>' +
        s.phase +
        '　 /　 ' +
        C.subtitle +
        '</small><h2>' +
        (supply
          ? '登舰成功'
          : s.phase === 'VICTORY'
            ? '大获全胜'
            : '全队败退') +
        '</h2><p>' +
        (supply
          ? '全队恢复，选择一项永久强化。'
          : '共 ' +
            s.tick +
            ' 个时刻 · 存活 ' +
            s.units.slice(0, 3).filter((u) => u.hp).length +
            ' 人') +
        '</p>' +
        (supply
          ? btn('power', '火力 +4', '火力强化') +
            btn('armor', '生命 +20', '装甲强化')
          : btn('restart', '再次挑战', '再次挑战')),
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
    stage.last = -1;
    stage.recoil = [];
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
    panel(
      '<h2>从头开始？</h2><p>当前战斗进度会清空。</p>' +
        btn('close', '继续战斗', '继续战斗') +
        btn('restart', '重新开始', '确认重开'),
    );
    return;
  }
  if (w === 'log') {
    panel(
      '<h2>战斗记录</h2><div class="history">' +
        (s.log.join('<br>') || '暂无行动') +
        '</div>' +
        btn('close', '返回', '返回'),
    );
    return;
  }
  if (w === 'help') {
    panel(
      '<small>' +
        C.subtitle +
        '</small><h2>' +
        title +
        '</h2><p>' +
        C.chapter +
        '</p><p>角色按速度蓄满行动条后出手。上方从左到右显示顺序，青色为友军。点敌人或按 Q 切换目标，点技能或按 1–5 出招。击倒所有敌人获胜，全员阵亡失败。</p><p>' +
        C.elements.join(' → ') +
        ' → 火，箭头方向的术法伤害 ×1.5。术法耗 3 MP，隔两个本人行动再用。坚守补 10 HP、3 MP，护盾刷新至 24。</p><p>' +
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
  if (!play(s, w, n)) return;
  if (dialog.open) dialog.close();
  fx(w);
  if (w !== 'target' && w !== 'move') {
    stage.action(prev);
    if (prev >= 0 && s.events.length) {
      const [x, z] = point(s.units[prev].pos),
        from = stage.project(x, 1, z);
      for (const h of s.events) {
        const [u, v] = point(s.units[h.id].pos),
          to = stage.project(u, 0.8, v);
        const ray = document.createElement('i');
        const dx = to.x - from.x,
          dy = to.y - from.y;
        ray.style.cssText =
          'left:' +
          from.x +
          'px;top:' +
          from.y +
          'px;color:#' +
          colors[prev] +
          ';transform:rotate(' +
          Math.atan2(dy, dx) +
          'rad);width:' +
          Math.hypot(dx, dy) +
          'px';
        $('#vfx').append(ray);
        setTimeout(() => ray.remove(), 400);
      }
    }
    locked = s.phase === 'PLAY';
    s.events.forEach(({ id, text }, j) => {
      const [x, z] = point(s.units[id].pos),
        q = stage.project(x, 1, z),
        el = document.createElement('b');
      el.textContent = text;
      el.style.cssText = 'left:' + q.x + 'px;top:' + (q.y - j * 13) + 'px';
      $('#vfx').append(el);
      setTimeout(() => el.remove(), 900);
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
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || dialog.open) return;
  const key = ['', 'basic', 'spell', 'special', 'guard', 'pass'][Number(e.key)];
  if (key) act(key);
  if (e.key.toLowerCase() === 'q' && s.actor < 3) {
    for (let i = 1; i < 4; i++) {
      const id = 3 + ((s.target - 3 + i) % 3);
      if (s.units[id].hp) {
        act('target', id);
        break;
      }
    }
  }
  if (e.key.toLowerCase() === 'h') act('help');
});
Object.defineProperty(window, '__GAME_DEBUG__', {
  get: () =>
    structuredClone({
      ...s,
      order: order(s),
      ready: !locked && s.actor < 3 && s.phase === 'PLAY',
      reachable: [...reachable(s)],
    }),
});
draw();
