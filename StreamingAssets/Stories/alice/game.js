const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
// 휴대폰에서 innerWidth는 화면 밖 요소 때문에 커질 수 있어 문서 폭을 쓴다
const WW = () => document.documentElement.clientWidth, HH = () => document.documentElement.clientHeight;
const TW = 100, TH = 54;
const wx = (x, y) => (x - y) * TW / 2, wy = (x, y) => (x + y) * TH / 2;
const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 44032) % 28 ? a : b);
const V = (s) => [...s].map(Number);
const G = { ch: 0, field: [], deck: [], hand: [], grave: [], got: [], size: 0, steps: 0, life: 3 };
const make = (k) => ({ k, hp: CARDS[k].hp || 1, under: [] });
const nm = (n) => G.field[n]?.k, hpOf = (n) => { const u = G.field[n]; return u ? u.hp + u.under.length : 0; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let S = null; // 지금 장면

/* ---------- 카메라와 무대 ---------- */
const view = { x: 0, y: 0, z: 1 };
function cam(c = {}, ms = 700) {
  Object.assign(view, c);
  const w = WW(), z = view.z * Math.min(1.25, Math.max(0.82, w / 460));
  $('cam').style.transition = `transform ${ms}ms cubic-bezier(.4,0,.2,1)`;
  $('cam').style.transform = `translate(${midX() - view.x * z}px,${mid() - view.y * z}px) scale(${z})`;
  view.s = z; $('cam').style.setProperty('--iz', Math.min(1.7, Math.max(0.42, 1 / view.z)));
}
// 넓은 화면에서는 카드가 오른쪽에 있으니 무대 중심을 왼쪽으로 옮긴다
const mid = () => (WW() >= 900 ? HH() * 0.47 : Math.max(150, (HH() - 310) / 2 + 40)), midX = () => WW() / 2 - (WW() >= 900 ? 215 : 0);
addEventListener('resize', () => S && cam({}, 0));
const look = (p, z = view.z, ms) => { $('here').hidden = true; cam({ x: wx(p.x, p.y), y: wy(p.x, p.y) - 30, z }, ms); return wait(ms ?? 700); };
const shake = () => { const s = $('stage'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); };
const Z = (p) => 100 + Math.round((p.x + p.y) * 10);

class Sprite {
  constructor(o) {
    Object.assign(this, { w: 84, x: 0, y: 0, delay: 0 }, o);
    const e = this.e = document.createElement('div');
    e.className = 'sp' + (o.cls ? ' ' + o.cls : '');
    e.innerHTML = `${o.flat ? '' : '<div class="sh"></div>'}<div class="in" style="animation-delay:${this.delay}ms">${draw(this.art, this.w)}</div>${o.name ? `<div class="lab">${o.name}</div>` : ''}`;
    $('sprites').append(e);
    this.put();
  }
  put(ms) { this.e.style.transitionDuration = ms ? ms + 'ms' : ''; this.e.style.transform = `translate(${wx(this.x, this.y) + (this === S?.pal && S.me.x === this.x && S.me.y === this.y ? 34 : 0)}px,${wy(this.x, this.y)}px)`; this.e.style.zIndex = Z(this) + (this.up || 0); }
  async hopTo(x, y, quiet) {
    const n = Math.max(Math.abs(x - this.x), Math.abs(y - this.y)), dx = Math.sign(x - this.x), dy = Math.sign(y - this.y);
    for (let i = 0; i < n; i++) {
      this.x += dx; this.y += dy; this.put();
      this.e.classList.remove('hop'); void this.e.offsetWidth; this.e.classList.add('hop');
      if (!quiet) Snd.play('hop');
      if (this === S?.me && !S.lock) $('here').hidden = true, cam({ x: wx(this.x, this.y), y: wy(this.x, this.y) - 30 }, 320);
      await wait(150);
    }
    this.e.classList.remove('hop');
  }
  size(k) { this.k = k; const s = this.e.querySelector('svg'); s.style.transform = `scale(${k})`; const h = this.e.querySelector('.sh'); if (h) h.style.transform = `scale(${k})`; this.label(); }
  label() { const g = this.e.querySelector('.gear'); if (g) g.style.bottom = this.w * 1.44 * (this.k || 1) + 'px'; const a = this.e.querySelector('.ask'); if (a) a.style.bottom = this.high() + 'px'; }
  high() { const [a, b] = ART[this.art]; return this.w * b / a * (this.k || 1) + 12; }
  ask(t) { this.e.querySelector('.ask')?.remove(); if (t) { this.e.insertAdjacentHTML('beforeend', `<div class="ask d">${t}</div>`); this.label(); } }
  flash() { this.e.classList.remove('hit'); void this.e.offsetWidth; this.e.classList.add('hit'); }
  async leave(cls = 'off') { this.dead = true; this.e.classList.add(cls); await wait(cls === 'off' ? 450 : 850); this.e.remove(); }
}

function floor() {
  const has = (x, y) => S.cells.some((c) => c.x === x && c.y === y), p = (a) => a.map(([x, y]) => `${wx(x, y)},${wy(x, y)}`).join(' ');
  const go = S.lab ? S.mark() : S.play ? moves(S.sel) : { go: [], hit: [], zone: [] }, is = (l, c) => l.some((k) => k.x === c.x && k.y === c.y);
  const soon = nextWalk();
  $('floor').innerHTML = S.cells.slice().sort((a, b) => a.x + a.y - b.x - b.y).map((c) => {
    const { x, y } = c, h = 18, a = x - 0.5, b = y - 0.5, col = S.tile(x, y);
    const side = (q, r, f) => `<polygon points="${wx(...q)},${wy(...q)} ${wx(...r)},${wy(...r)} ${wx(...r)},${wy(...r) + h} ${wx(...q)},${wy(...q) + h}" fill="${f}"/>`;
    const fill = is(go.hit, c) ? '#e0473f' : is(go.go, c) ? '#ffdc5e' : is(go.zone, c) ? '#e79a86' : is(soon, c) ? '#f6e7ae' : col;
    return `<g class="${S.fresh ? 'cell' : ''}" style="animation-delay:${(x + y) * 45}ms">${has(x, y + 1) ? '' : side([a, b + 1], [a + 1, b + 1], S.side[0])}${has(x + 1, y) ? '' : side([a + 1, b], [a + 1, b + 1], S.side[1])}<polygon points="${p([[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]])}" fill="${fill}" stroke="${INK}" stroke-width="1.6" stroke-opacity=".55"/></g>`;
  }).join('');
}

/* ---------- 룰: 네 칸 필드, 업기, 장비 ---------- */
const card = (n) => { const k = nm(n), c = CARDS[k]; if (!c) return null; if (k !== '앨리스') return c; const g = Math.min(4, 1 + (S?.grow || 0) + (S?.boost || 0)); return { ...c, mv: G.size < 0 ? '002' : G.size > 0 ? '001' : '005', at: G.size < 0 ? '000' : `00${g + (G.size > 0 ? 2 : 0)}` }; };
const holder = (n) => { for (let i = n; i >= 0; i--) if (CARDS[nm(i)]?.hero) return i; return 0; };
const unit = (n) => (holder(n) === 0 || !S.pal ? S.me : S.pal);
const foeAt = (x, y) => S.foes?.find((f) => !f.dead && f.x === x && f.y === y);
const floorAt = (x, y) => S.cells.some((c) => c.x === x && c.y === y);
const open = (x, y) => floorAt(x, y) && !foeAt(x, y) && !S.props.some((p) => p.solid && !p.dead && p.x === x && p.y === y);
// 이동: 한 칸씩, 적힌 횟수를 모두 걷는다. 왔던 칸으로 되돌아가도 된다.
// 그래서 005는 걸어서 닿는 거리 5 안의 모든 칸이고, 200과 020은 십자·대각으로 꼭 두 번 걸은 칸이다.
const sum = (a) => a[0] + a[1] + a[2];
function reach(from, budget, pass = open) {
  const short = new Map(), end = new Set(), seen = new Set(), q = [{ x: from.x, y: from.y, rem: budget, path: [] }];
  while (q.length) {
    const a = q.shift(), at = `${a.x},${a.y}`;
    if (!short.has(at)) short.set(at, a); // 화면에서는 가장 짧은 길로 걷는다
    if (!sum(a.rem)) { end.add(at); continue; }
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if ((!dx && !dy) || !(pass(a.x + dx, a.y + dy) || (a.x + dx === from.x && a.y + dy === from.y))) continue;
      for (const i of [dx && dy ? 1 : 0, 2]) {
        if (!a.rem[i]) continue; const rem = a.rem.slice(); rem[i]--;
        const b = { x: a.x + dx, y: a.y + dy, rem, path: [...a.path, [a.x + dx, a.y + dy]] }, key = `${b.x},${b.y},${rem}`;
        if (!seen.has(key)) { seen.add(key); q.push(b); }
      }
    }
  }
  end.delete(`${from.x},${from.y}`);
  return [...end].map((k) => short.get(k));
}
function moves(n) {
  const out = { go: [], hit: [], zone: [] }, c = n >= 0 && card(n);
  if (!c || S.pick || S.used[n]) return out;
  const u = unit(n), mv = V(c.mv); if (sum(mv)) out.go = reach(u, mv);
  if (!S.fight) return out;
  // 공격도 같은 걸음으로 센다. 땅 위로만 뻗고, 사이에 있는 적이나 물건에는 막히지 않는다. 고른 한 칸을 때린다
  if (sum(V(c.at))) for (const q of reach(u, V(c.at), floorAt)) { if (foeAt(q.x, q.y)) out.hit.push(q); else if (!c.hero) out.zone.push(q); }
  return out;
}
const usable = (n) => { const c = card(n); return !!c && !S.used[n] && (c.hero || sum(V(c.mv)) > 0 || (S.fight && sum(V(c.at)) > 0)); };
const nextSel = () => [0, 1, 2, 3].find(usable) ?? -1;
function say(t) { $('msg').textContent = t; }
function panel(show = true) { $('panel').classList.toggle('down', !show); if (show) slots(); }
const stat = (k, c = CARDS[k]) => c.spell ? (c.cost ? `코스트 ${HUE[c.cost][1]}` : '마법') : c.hero ? `이동 ${c.mv}` : c.lv === 2 ? `Lv2 ${c.at}` : V(c.mv).some(Boolean) ? `이동 ${c.mv}` : V(c.at).some(Boolean) ? `공격 ${c.at}` : c.guard ? '대신 맞기' : c.draw ? '드로우' : '멈추기';
const face = (k, c) => `<span class="card" style="--c:${HUE[CARDS[k].col][0]}"><b>${k}</b>${draw(CARDS[k].art, 50)}<small>${stat(k, c)}</small></span>`;
function slots(fresh = -1) {
  const P = S.pick;
  $('slots').innerHTML = [0, 1, 2, 3].map((i) => {
    const k = nm(i), ok = P ? P.ok.includes(i) : false, cls = `${P ? (ok ? 'aim' : 'dim') : S.sel === i && S.play ? 'on' : ''} ${S.used[i] ? 'rest' : ''} ${fresh === i ? 'new' : ''}`;
    if (!k) return `<button type="button" class="none ${cls}" data-n="${i}" aria-label="${i + 1}번 빈 칸"><span class="card">빈 칸</span>${i + 1}번</button>`;
    return `<button type="button" data-n="${i}" class="${cls}" aria-label="${i + 1}번 ${k} 체력 ${hpOf(i)}${S.used[i] ? ' 쉼' : ''}">${face(k, card(i))}${i + 1}번 ♥${hpOf(i)}</button>`;
  }).join('');
  hand(); badge(); if (!S.disc) $('end').classList.toggle('now', !!stuck());
}
// 패: B-CARD와 같은 방식. 평소에는 이름만 보이고, 마우스를 올리면 부채꼴로 올라온다.
// 가까운 카드가 앞으로 더 솟고, 벗어나면 0.5초 뒤에 내려간다. 다른 곳을 누르면 바로 내려간다.
let lifted = false, focusAt = -1, closeT = 0, drag = null, swallow = false;
const F = {};
function metrics() {
  const n = G.hand.length, w = $('hand').clientWidth || 366, cw = Math.max(84, Math.min(104, w * 0.24)), ch = cw * 1.5, mid = (n - 1) / 2, tilt = n > 1 ? Math.min(2.2, 6 / mid) : 0;
  return Object.assign(F, { n, w, cw, ch, mid, tilt, peek: Math.max(36, Math.min(52, ch * 0.25)), step: n > 1 ? Math.min(cw * 0.84, (w - cw - 8) / (n - 1)) : 0 });
}
function layout() {
  const { cw, ch, mid, step, tilt, peek, n } = metrics(), up = lifted && !drag; $('hand').classList.toggle('up', up);
  document.querySelectorAll('#row button').forEach((b, i) => {
    if (drag && drag.i === i) return; const hot = up && i === focusAt, d = i - mid;
    b.style.width = cw + 'px'; b.style.height = ch + 'px'; b.style.zIndex = focusAt >= 0 && up ? 20 + n - Math.abs(i - focusAt) : 10 + i;
    b.style.transform = `translate(${d * step - cw / 2}px,${(up ? 0 : ch - peek) - (hot ? 38 : 0)}px) rotate(${hot ? 0 : d * tilt}deg) scale(${hot ? 1.06 : 1})`;
  });
}
function lift(v, at = -1) { clearTimeout(closeT); closeT = 0; if (v && (S?.pick || !G.hand.length)) return; if (lifted !== v) Snd.play(v ? 'draw' : 'hop'); lifted = v; focusAt = v ? at : -1; layout(); }
const overHand = (x, y) => {
  if ($('hand').hidden || $('panel').classList.contains('down') || !G.hand.length) return false; const r = $('hand').getBoundingClientRect(), half = F.mid * F.step + F.cw / 2 + 6, cx = r.left + r.width / 2;
  if (Math.abs(x - cx) > half || y > r.bottom) return false; if (!lifted) return y > r.bottom - F.peek;
  return y > r.bottom - F.ch - 8 || (focusAt >= 0 && y > r.bottom - F.ch - 52 && Math.abs(x - cx - (focusAt - F.mid) * F.step) < F.cw / 2 + 4);
};
const near = (x) => { const r = $('hand').getBoundingClientRect(); return F.step ? Math.max(0, Math.min(F.n - 1, Math.round((x - r.left - r.width / 2) / F.step + F.mid))) : 0; };
function scrub(x) { const i = near(x); clearTimeout(closeT); closeT = 0; if (!lifted) lift(true, i); else if (focusAt !== i) { focusAt = i; layout(); } }
function hand(fresh = 99) {
  const any = G.hand.length + G.deck.length + G.grave.length > 0; $('hand').hidden = $('bar').hidden = !any; $('zone').classList.toggle('has', any);
  if (!G.hand.length) lifted = false; const D = S.disc;
  $('hand').innerHTML = `<div id="row">${G.hand.map((k, i) => `<button type="button" data-h="${i}" class="${S.pick?.from === i ? 'up' : ''} ${D?.has(i) ? 'toss' : ''} ${i >= fresh ? 'deal' : ''} ${D || playable(k) ? '' : 'no'}" style="animation-delay:${(i - fresh) * 90}ms" aria-label="패 ${k}">${face(k)}</button>`).join('') || '<i>패가 비었다</i>'}</div>`;
  layout(); $('deck').textContent = `덱 ${G.deck.length}`; $('grave').textContent = `묘지 ${G.grave.length}`; $('no').hidden = !(S.pick || D); $('no').textContent = D ? '메인으로' : '취소';
}
function badge() {
  [[S.me, 0], [S.pal, G.field.findIndex((u) => u?.k === '체셔')]].forEach(([u, from]) => {
    if (!u) return;
    const list = [0, 1, 2, 3].filter((n) => nm(n) && !CARDS[nm(n)].hero && holder(n) === from);
    u.e.querySelector('.gear')?.remove();
    if (list.length) { u.e.insertAdjacentHTML('beforeend', `<div class="gear">${list.map((n) => `<i>${draw(CARDS[nm(n)].art, 22)}</i>`).join('')}</div>`); u.label(); }
  });
}

/* ---------- 덱, 패, 묘지 ---------- */
function drawOne() {
  if (!G.deck.length) { if (!G.grave.length) return false; G.deck = shuffle(G.grave.splice(0)); }
  G.hand.push(G.deck.pop()); return true;
}
let drawing = false;
async function drawTo(n = 5) { drawing = true; try { return await drawUp(n); } finally { drawing = false; } }
async function drawUp(n) { const at = G.hand.length; if (S.fight && at < n && G.deck.length + G.grave.length) { lift(true); await wait(200); } while (G.hand.length < n && drawOne()) Snd.play('draw'); if (G.hand.length > at) { hand(at); await wait(calm ? 0 : 160 + (G.hand.length - at) * 90); if (S.fight) await wait(650); }
  if (S.fight) lift(false); return G.hand.length - at; }
// 이야기에서 얻은 카드. 패로 바로 오거나 덱에 섞인다
async function earn(k, n = 1, toHand = true) {
  for (let i = 0; i < n; i++) (toHand && !i ? G.hand : G.deck).push(k); if (!G.got.includes(k)) G.got.push(k); shuffle(G.deck); Snd.play('card');
  panel(false); $('cine').classList.add('show', 'mid', 'got'); const p = $('cine').firstElementChild; p.innerHTML = `<span class="gift">${face(k)}</span><br><b style="font-size:26px">${k}</b><br><span style="font-size:17px">${CARDS[k].t}</span><br><span style="font-size:15px;color:#ffe08a">${n > 1 ? `${n}장을 ` : ''}${toHand ? '패로 가져왔다' : '덱에 넣었다'}</span>`;
  await wait(400); await new Promise((r) => { skip = r; }); skip = null; $('cine').classList.remove('show'); await wait(240); $('cine').classList.remove('got');
}
const free = () => [0, 1, 2, 3].filter((n) => !G.field[n]);
const under = () => [0, 1, 2, 3].filter((n) => CARDS[nm(n)]?.lv === 1);
const payers = (c) => [0, 1, 2, 3].filter((n) => G.field[n] && !S.used[n] && CARDS[nm(n)].col === c);
function playable(k) {
  const c = CARDS[k]; if (!S.play) return true;
  if (c.spell) return c.cost ? (S.fight || c.aim) && payers(c.cost).length > 0 && (c.aim || k !== '눈물' || S.foes.some((f) => !f.dead && dist(f, S.me) <= 1)) : !!(S.fight ? k !== '부채' || S.used[0] : S.cast?.[k]);
  return !S.summoned && (c.hero ? true : c.lv === 2 ? under().length > 0 : free().length > 0);
}
// 필드에서 한 칸을 고르게 한다. 취소하면 -1
function choose(ok, text, from, drop = -1) { if (ok.includes(drop)) return Promise.resolve(drop); say(text); lift(false); return new Promise((r) => { S.pick = { ok, from, done: (n) => { S.pick = null; r(n); } }; slots(); floor(); }); }
async function playCard(i, drop = -1) {
  const k = G.hand[i], c = CARDS[k];
  if (!playable(k)) {
    say(c.spell ? (c.cost && !S.fight && !c.aim ? `${k} · 적이 있을 때 쓰는 마법` : c.cost && !payers(c.cost).length ? `${k} · 세워 둔 ${HUE[c.cost][1]}색 카드가 있어야 쓸 수 있다` : `${k} · 지금은 쓸 데가 없다`) : S.summoned ? `${k} · 소환은 한 턴에 한 번이다` : c.lv === 2 ? `${k} · 겹칠 레벨 1 장비가 없다` : '빈 칸이 없다. 레벨 2 장비는 겹칠 수 있다'); return; }
  if (!c.spell) {
    const n = await choose(c.hero ? [1, 2, 3] : c.lv === 2 ? under() : free(), c.hero ? `${josa(k, '을', '를')} 소환할 칸을 고르세요. 그 위 칸의 장비는 ${k} 것이 된다` : `${josa(k, '을', '를')} ${c.lv === 2 ? '겹칠 장비를' : '소환할 칸을'} 고르세요 · ${c.t}`, i, drop);
    if (n < 0) { say('소환을 그만두었다'); slots(); floor(); return; }
    busy = true; G.hand.splice(i, 1); const u = make(k), old = G.field[n]; if (old && c.hero) G.grave.push(old.k, ...old.under); else if (old) u.under = [old.k, ...old.under];
    G.field[n] = u; S.used[n] = false; S.summoned = true; Snd.play('summon'); if (c.hero) S.pal = new Sprite({ art: c.art, w: 92, x: S.me.x, y: S.me.y, name: k, up: 2 }); say(old && !c.hero ? `${old.k} 위에 ${josa(k, '을', '를')} 겹쳤다. 체력 ${hpOf(n)}` : `${n + 1}번 칸에 ${k} 소환`); S.sel = usable(S.sel) ? S.sel : nextSel(); slots(n); floor();
    if (c.draw) { await wait(500); drawOne(); Snd.play('draw'); hand(G.hand.length - 1); say('책장이 펄럭인다. 한 장 드로우!'); }
    busy = false; S.check?.(); return;
  }
  let tgt = -1, pay = -1;
  if (c.aim) { tgt = await choose([0, 1, 2, 3].filter((n) => G.field[n]), '타르트를 먹일 카드를 고르세요', i, drop); if (tgt < 0) { say('아껴 두었다'); slots(); floor(); return; } }
  else if (!c.cost || payers(c.cost).length > 1 || S.fight) { if (!c.cost) { const go = await choose([0], `${k} · ${c.t}. 앨리스를 누르면 쓴다`, i, drop >= 0 ? 0 : -1); if (go < 0) { say('아껴 두었다'); slots(); floor(); return; } } }
  if (c.cost) { const l = payers(c.cost); pay = l.length === 1 ? l[0] : await choose(l, `코스트로 쉴 ${HUE[c.cost][1]}색 카드를 고르세요`, i); if (pay < 0) { say('아껴 두었다'); slots(); floor(); return; } S.used[pay] = true; }
  busy = true; const play = S.play; S.play = false; G.hand.splice(G.hand.indexOf(k), 1); Snd.play('spell');
  if (k === '타르트') { G.field[tgt].under.push(k); say(`${nm(tgt)} 체력 ${hpOf(tgt)}`); slots(tgt); }
  else { G.grave.push(k); slots(); if (S.fight) await castFight(k, pay); else { await S.cast[k](); say('물음표와 느낌표를 살펴보세요'); } }
  S.play = play; busy = false; if (S.sel < 0 || !usable(S.sel)) S.sel = nextSel(); if (S.play) { panel(); floor(); } S.check?.();
}
async function castFight(k, pay) {
  if (k === '눈물') { shake(); Snd.play('drip'); const l = S.foes.filter((f) => !f.dead && dist(f, S.me) <= 1); for (const f of l) wound(f); say(`${pay >= 0 ? nm(pay) + '를 쉬게 하고 ' : ''}왈칵! 병정 ${l.length}명이 젖어 흐물흐물해졌다`.replace(/([가-힣])를 쉬게/, (m, a) => josa(a, '을', '를') + ' 쉬게')); await wait(700); }
  if (k === '나를 마셔요') { S.tiny = true; Snd.play('shrink'); S.me.size(0.45); say('앨리스가 찻잔만 해졌다. 창끝이 닿지 않는다'); await wait(900); }
  if (k === '나를 먹어요') { S.boost = 2; Snd.play('grow'); S.me.size((S.me.k || 1) + 0.7); say('앨리스가 쑥 자랐다! 이번 턴 공격이 멀리 닿는다'); await wait(900); }
  if (k === '부채') { S.used[0] = false; S.sel = 0; say('시원한 바람! 앨리스가 다시 일어섰다'); await wait(500); }
}
function sheet(title, body) { $('sheet').innerHTML = `<div><h2>${title}</h2>${body}<button type="button" class="big d">닫기</button></div>`; $('sheet').hidden = false; $('sheet').querySelector('.big').focus(); }
const pile = (l) => { const m = {}; l.forEach((k) => { m[k] = (m[k] || 0) + 1; }); return `<div class="pile">${Object.entries(m).map(([k, n]) => `<div>${face(k)}<p><b>${k} ×${n}</b><br>${CARDS[k].t}</p></div>`).join('') || '<p>한 장도 없다.</p>'}</div>`; };
$('sheet').onclick = (e) => { if (e.target.closest('.big')) $('sheet').hidden = true; };
$('deck').onclick = () => sheet(`덱 ${G.deck.length}장`, pile(G.deck.slice().sort())); $('grave').onclick = () => sheet(`묘지 ${G.grave.length}장`, pile(G.grave));
$('rule').onclick = () => sheet('카드 룰', `<dl>${RULES.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`);
$('no').onclick = () => (S.disc ? S.disc.back() : S.pick?.done(-1));
// 마우스를 올리면 올라오고, 벗어나면 0.5초 뒤에 내려간다
addEventListener('pointermove', (e) => {
  if (!S || drag || e.pointerType !== 'mouse' || e.buttons || S.pick) return;
  if (overHand(e.clientX, e.clientY)) scrub(e.clientX); else if (lifted && !S.disc && !closeT && !drawing) closeT = setTimeout(() => lift(false), 500);
});
addEventListener('pointerdown', (e) => {
  swallow = false; if (!S || !e.isPrimary) return; const x0 = e.clientX, y0 = e.clientY;
  if (!overHand(x0, y0)) { if (lifted && !S.disc && !drawing) { lift(false); swallow = e.pointerType !== 'mouse'; } return; }
  if (S.pick) { S.pick.done(-1); return; }
  e.preventDefault(); const was = lifted; scrub(x0); let slid = false; const i = near(x0), b = document.querySelector(`#row [data-h="${i}"]`);
  const mv = (m) => {
    if (m.pointerId !== e.pointerId) return; const dx = m.clientX - x0, dy = m.clientY - y0, d = Math.hypot(dx, dy); if (d > 10) slid = true;
    if (!drag) { if (S.disc || busy || !S.play || d < 42 || (Math.abs(dx) >= Math.abs(dy) && d < 67)) { if (slid) scrub(m.clientX); return; } drag = { i }; b.classList.add('drag'); lifted = false; focusAt = -1; layout(); aims(G.hand[i]); }
    const r = $('hand').getBoundingClientRect(); b.style.zIndex = 60; b.style.transform = `translate(${m.clientX - r.left - r.width / 2 - F.cw / 2}px,${m.clientY - r.bottom + F.ch / 2}px) scale(.8)`;
  };
  const end = (m) => {
    removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (m.pointerId !== e.pointerId) return;
    if (drag) { drag = null; b.classList.remove('drag'); const t = m.type === 'pointerup' && document.elementsFromPoint(m.clientX, m.clientY).find((q) => q.closest('#slots button')), n = t ? +t.closest('button').dataset.n : -1, onStage = m.clientY < $('panel').getBoundingClientRect().top; slots(); if (n >= 0 || onStage) { swallow = onStage; playCard(i, n); } return; }
    if (m.type !== 'pointerup') return; if (slid) { if (e.pointerType !== 'mouse' && !S.disc && !overHand(m.clientX, m.clientY)) lift(false); return; }
    if (was) pressCard(i);
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
});
// 끄는 동안 놓을 수 있는 칸을 밝힌다
function aims(k) { const c = CARDS[k], ok = !playable(k) ? [] : c.spell ? (c.aim ? [0, 1, 2, 3].filter((n) => G.field[n]) : [0, 1, 2, 3]) : c.hero ? [1, 2, 3] : c.lv === 2 ? under() : free(); document.querySelectorAll('#slots button').forEach((b, n) => { b.classList.toggle('aim', ok.includes(n)); b.classList.toggle('dim', !ok.includes(n)); }); }
function pressCard(i) {
  if (S.disc) { S.disc.has(i) ? S.disc.delete(i) : S.disc.add(i); Snd.play('hop'); hand(); focusAt = i; layout(); S.disc.paint(); return; }
  if (S.play && !busy) playCard(i);
}
// 키보드와 화면 읽기 프로그램용
$('hand').onclick = (e) => { const b = e.target.closest('button'); if (b && !e.detail) pressCard(+b.dataset.h); };
$('hand').addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) lift(true, +e.target.dataset.h); });

/* ---------- 연출 ---------- */
let skip = null;
const press = () => { if (skip) skip(); };
$('cine').onclick = press;
addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && $('cine').classList.contains('show')) { e.preventDefault(); press(); } });
async function type(el, text, who) {
  el.textContent = '';
  if (calm) { el.textContent = text; return; }
  let done = false, quote = false; skip = () => { done = true; };
  for (let i = 1; i <= text.length && !done; i++) {
    const c = text[i - 1]; el.textContent = text.slice(0, i);
    if (c === '"') quote = !quote;
    const v = who || (quote ? '앨리스' : ''), rest = text.slice(i - 1).match(/^[^.,?!…]{0,3}([?!])/);
    if (v) Snd.speak(c, v, rest?.[1]);
    await wait(/[.,!?…]/.test(c) ? 150 : v ? 62 : 34);
  }
  el.textContent = text;
}
// 해설: 위아래 검은 띠를 내리고 한 줄씩 읽는다
async function tell(...lines) {
  let mid = false; if (lines[0] === true) { mid = true; lines.shift(); }
  const c = $('cine'), p = c.firstElementChild; c.classList.toggle('mid', mid); c.classList.add('show'); panel(false);
  for (const l of lines) { await type(p, l); await new Promise((r) => { skip = r; }); Snd.play('hop'); }
  skip = null; c.classList.remove('show'); await wait(260);
}
// 대화: 고른 선택지의 번호를 돌려준다
async function talk(who, art, text, opts = ['계속']) {
  panel(false); const t = $('talk'), same = !t.hidden && $('who').textContent === who;
  t.hidden = false; $('who').textContent = who; if (!same) $('face').innerHTML = draw(art, 150), $('face').style.animation = 'none', void $('face').offsetWidth, $('face').style.animation = '';
  $('opts').innerHTML = ''; $('box').onclick = () => press();
  await type($('line'), text, Snd.VOICE[who] ? who : ''); skip = null;
  const r = await new Promise((ok) => {
    $('opts').innerHTML = opts.map((o, i) => { const [a, b] = [].concat(o); return `<button type="button" data-i="${i}">${a}${b ? `<small>${b}</small>` : ''}</button>`; }).join('');
    $('opts').onclick = (e) => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); ok(+b.dataset.i); } };
  });
  Snd.play('hop'); t.hidden = true; return r;
}
// 판정: 가진 카드 더미에서 한 장을 뒤집는다
async function flip(goal, deck) {
  const k = deck[Math.floor(Math.random() * deck.length)]; Snd.play('card');
  $('cine').classList.add('show', 'mid'); const p = $('cine').firstElementChild;
  const ok = goal(k); p.innerHTML = `<span class="gift">${face(k)}</span><br><span style="font-size:26px">${ok ? '성공!' : '빗나갔다'}</span>`;
  await wait(350); await new Promise((r) => { skip = r; }); skip = null; $('cine').classList.remove('show'); await wait(250); return ok;
}
async function resize(n, z) {
  G.size = n; Snd.play(n > 0 ? 'grow' : 'shrink');
  S.me.size(n < 0 ? 0.36 : n > 0 ? 2.5 : 1);
  await look(S.me, z, 1300); slots();
}
async function wipe(mid) { Snd.play('page'); $('wipe').className = 'on'; await wait(480); await mid(); $('wipe').className = 'out'; await wait(420); $('wipe').className = ''; $('wipe').style.transition = 'none'; void $('wipe').offsetWidth; $('wipe').style.transition = ''; }

function scene(o) {
  lifted = false; drag = null; $('sprites').innerHTML = ''; $('fall').hidden = true; $('end').hidden = true; $('goal').hidden = true;
  S = { props: [], used: [false, false, false, false], turn: 1, sel: 0, side: ['#8a5a3a', '#6d452d'], foes: [], cells: [], ...o, pal: null };
  if (o.map) S.cells = o.map.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? null : { x, y }))).filter(Boolean);
  $('stage').style.background = o.sky; $('back').innerHTML = o.back || '';
  $('ttl').textContent = o.title; $('top').hidden = false; $('snd').hidden = !Snd.ctx;
  S.fresh = true; floor(); S.fresh = false;
  S.me = new Sprite({ art: 'alice', w: 74, ...o.at, delay: 700, name: '앨리스', up: 3 });
  if (o.pal && G.field.some((u) => u?.k === '체셔')) S.pal = new Sprite({ art: 'cat', w: 92, ...o.pal, delay: 900, name: '체셔', up: 2 });
  Snd.music(o.music); cam({ x: wx(o.at.x, o.at.y), y: wy(o.at.x, o.at.y) - 30, z: o.z || 1 }, 0);
}
const prop = (art, x, y, o = {}) => { const s = new Sprite({ art, x, y, delay: 300 + (x + y) * 60, solid: true, ...o }); S.props.push(s); if (o.on) s.ask(o.q || '?'); return s; };
const goal = (t) => { $('goal').textContent = t; $('goal').hidden = !t; };

/* ---------- 플레이어 차례 ---------- */
let busy = false;
// 눌러 볼 수 있는 것을 차례로 또잉 튀게 한다. 바로 옆에 있으면 더 자주
const boing = (e) => { e.classList.remove('boing'); void e.offsetWidth; e.classList.add('boing'); setTimeout(() => e.classList.remove('boing'), 800); };
const tempting = () => S.props.filter((p) => !p.dead && ((p.on && p.e.querySelector('.ask')) || p.step || (p.art === 'hole' && !p.solid)));
let turnOf = 0, calmT = 0;
setInterval(() => {
  if (!S?.play || busy || S.pick || lifted || document.hidden || !$('sheet').hidden) { calmT = 0; return; }
  const near = tempting().some((p) => dist(p, S.me) <= 1); if (++calmT < (near ? 3 : 4)) return; calmT = 0;
  const cards = [...document.querySelectorAll('#row button')].filter((b) => S.cast?.[G.hand[+b.dataset.h]]), list = [...cards, ...tempting().filter((p) => { const r = p.e.getBoundingClientRect(); return r.left > -20 && r.left < WW() + 20 && r.top > 40; })];
  if ($('end').classList.contains('now')) { boing($('end')); Snd.boing(0.06, 1.3); return; }
  if (!list.length) return; const p = list[turnOf++ % list.length];
  if (p instanceof Sprite) { boing(p.e); Snd.boing(dist(p, S.me) <= 1 ? 0.1 : 0.055, 0.8 + (ART[p.art][1] < 100 ? 0.55 : 0) + ((p.x * 3 + p.y) % 4) * 0.07); }
  else { boing(p); Snd.boing(0.07, 1.5); }
}, 600);
// 탐험과 전투의 룰은 하나다. 언제나 턴이 있고, 행동한 카드는 쉬고, 턴이 오면 드로우한다.
// 주변에 적이 없을 때는 갈 칸을 누르는 것만으로 턴 넘기기와 이동이 함께 된다.
const mode = () => { $('ttl').textContent = `${S.title} · ${S.turn}턴`; };
const danger = () => S.foes.some((f) => !f.dead);
const nextWalk = () => (S.play && !S.lab && !S.pick && S.used[0] && !danger() ? reach(S.me, V(card(0).mv)) : []);
function explore(until, hint) {
  const E = $('end'); S.play = true; S.sel = nextSel(); mode(); if (hint) say(hint);
  E.hidden = E.disabled = false; E.className = 'd'; E.textContent = '턴 종료'; E.onclick = () => passTurn(); phase('MAIN'); panel(); floor();
  return new Promise((r) => { S.check = () => { if (until()) { S.play = false; S.check = null; E.hidden = true; floor(); r(); } }; });
}
const PH = [['DRAW', '드로우'], ['STANDBY', '스탠바이'], ['MAIN', '메인'], ['END', '엔드']];
function phase(p) { S.phase = p; $('phase').innerHTML = PH.map(([a, b]) => `<span class="${a === p ? 'on ' + a : ''}">${b}</span>`).join(''); }
// 드로우 → 스탠바이 → 메인. 엔드 페이즈는 플레이어가 턴을 끝낼 때 열린다
async function openTurn() { phase('DRAW'); const n = await drawTo(); phase('STANDBY'); await wait(calm ? 0 : 160); phase('MAIN'); return n; }
// 엔드 페이즈: 패를 원하는 만큼 버리고 턴을 끝낸다. 메인으로 돌아갈 수도 있다
function endPhase() {
  if (!G.hand.length) { phase('END'); return Promise.resolve(true); }
  phase('END'); const E = $('end'), D = S.disc = new Set(), was = busy; busy = true; Snd.play('page'); say('엔드 페이즈 · 버릴 카드를 고르거나 그대로 다음 턴으로'); slots(); lift(true, G.hand.length - 1); E.disabled = false;
  return new Promise((r) => {
    const out = (ok) => { S.disc = null; busy = was; if (ok) [...D].sort((a, b) => b - a).forEach((i) => G.grave.push(...G.hand.splice(i, 1))); else phase('MAIN'); lift(false); E.className = 'd'; E.textContent = '턴 종료'; slots(); if (ok && D.size) Snd.play('card'); r(ok); };
    D.paint = () => { E.className = D.size ? 'd toss' : 'd now'; E.textContent = D.size ? `${D.size}장 버리고 다음 턴` : '다음 턴'; }; D.back = () => out(false); D.paint(); E.onclick = () => out(true);
  });
}
async function passTurn(auto) {
  if (busy || !S.play) return; if (S.pick) { S.pick.done(-1); return; }
  const E = $('end'); S.play = false; floor();
  if (auto) phase('END'); else { const ok = await endPhase(); E.onclick = () => passTurn(); if (!ok) { S.play = true; panel(); floor(); restMsg(); return; } }
  busy = true; E.disabled = true; Snd.play('page'); S.turn++; mode();
  await S.tick?.(); S.used = [false, false, false, false]; S.summoned = false; S.sel = 0;
  const n = await openTurn(); busy = false; S.play = true; E.disabled = false;
  if (n || !S.tick) say(n ? `${S.turn}턴. ${n}장을 뽑았다` : `${S.turn}턴`); panel(); floor(); S.check?.();
}

/* ---------- 조사, 협상: 코스트 룰을 그대로 쓴다 ---------- */
const SKILL = { b: '조사', g: '협상', r: '힘', y: '재치' };
const purse = (col, not = []) => [...G.hand.map((k, i) => ({ k, id: 'h' + i, i })), ...[0, 1, 2, 3].filter((n) => G.field[n] && !S.used[n]).map((n) => ({ k: nm(n), id: 'f' + n, n }))].filter((p) => CARDS[p.k].col === col && !not.includes(p.id));
const need = (label, col, n = 1) => [label, `${SKILL[col]} · ${HUE[col][1]}색 ${n}장 필요, 지금 ${purse(col).length}장`];
async function pay(col, n, art) {
  const use = [], name = `${SKILL[col]} ${HUE[col][1]} ${n}`;
  if (purse(col).length < n) { await talk(name, art, `${HUE[col][1]}색 카드가 모자라다. 턴을 넘기면 더 뽑을 수 있다. 쓸모없는 카드는 엔드 페이즈에 버리면 된다.`, ['돌아선다']); return false; }
  while (use.length < n) {
    const l = purse(col, use.map((u) => u.id)), r = await talk(name, art, `낼 카드를 고르세요. ${use.length + 1} / ${n}`, [...l.map((p) => [p.k, p.n === undefined ? '패에서 묘지로 보낸다' : `${p.n + 1}번 칸에서 쉬게 한다`]), '그만둔다']);
    if (!l[r]) return false; use.push(l[r]);
  }
  use.filter((u) => u.n !== undefined).forEach((u) => { S.used[u.n] = true; });
  use.filter((u) => u.i !== undefined).sort((a, b) => b.i - a.i).forEach((u) => G.grave.push(...G.hand.splice(u.i, 1)));
  Snd.play('spell'); S.sel = nextSel(); return true;
}
// 이번 턴에 할 수 있는 일이 남았는지
const canPlay = () => G.hand.some(playable), stuck = () => S.play && nextSel() < 0 && !canPlay();
const restMsg = () => { if (nextSel() < 0) say(!danger() ? '모두 쉬고 있다. 연한 칸을 누르면 턴을 넘기고 걷는다' : canPlay() ? '모두 쉬고 있다. 패의 카드를 쓰면 더 이어 갈 수 있다' : '할 수 있는 행동을 다 했다. 턴을 넘기세요'); };
async function stepTo(x, y) {
  const n = S.sel, u = unit(n), to = moves(n).go.find((q) => q.x === x && q.y === y), ride = u === S.me && S.pal && S.pal.x === S.me.x && S.pal.y === S.me.y && G.field.slice(0, G.field.findIndex((f) => f?.k === '체셔')).every(Boolean);
  if (!to) return;
  busy = true; S.used[n] = true; const play = S.play; S.play = false; floor(); slots(); G.steps += to.path.length;
  for (const [a, b] of to.path) {
    if (ride) S.pal.hopTo(a, b, true); await u.hopTo(a, b);
    for (const p of S.props.filter((p) => p.step && !p.dead && p.x === a && p.y === b)) await p.step(p);
  }
  S.play = play;
  S.sel = nextSel(); restMsg();
  busy = false; if (S.play) { panel(); floor(); } S.check?.();
}
async function touch(p) {
  busy = true; const play = S.play; S.play = false; floor(); boing(p.e); Snd.boing(0.16, 1.1); await wait(calm ? 0 : 260); await p.on(p); busy = false; S.play = play;
  if (S.play) { panel(); floor(); } S.check?.();
}
let dragged = false;
$('stage').addEventListener('pointerdown', (e) => {
  dragged = false; if (!S?.play || !e.isPrimary) return;
  const x0 = e.clientX, y0 = e.clientY, vx = view.x, vy = view.y, xs = S.cells.map((c) => wx(c.x, c.y)), ys = S.cells.map((c) => wy(c.x, c.y));
  const mv = (m) => {
    if (m.pointerId !== e.pointerId) return; const dx = m.clientX - x0, dy = m.clientY - y0; if (!dragged && Math.hypot(dx, dy) < 9) return;
    if (!S.play) return end(); dragged = true; $('stage').style.cursor = 'grabbing'; $('here').hidden = false;
    cam({ x: Math.max(Math.min(...xs) - 40, Math.min(Math.max(...xs) + 40, vx - dx / view.s)), y: Math.max(Math.min(...ys) - 60, Math.min(Math.max(...ys) + 40, vy - dy / view.s)) }, 0);
  };
  const end = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); $('stage').style.cursor = ''; };
  addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
});
const home = () => { $('here').hidden = true; look(S.lock ? S.mid || { x: 3, y: 2.5 } : S.me, view.z, 400); };
$('here').onclick = home;
$('stage').addEventListener('click', async (e) => {
  if (dragged) { dragged = false; return; }
  if (swallow) { swallow = false; return; }
  if (S?.lab) { const r = $('stage').getBoundingClientRect(), X = (e.clientX - r.left - midX()) / view.s + view.x, Y = (e.clientY - r.top - mid()) / view.s + view.y; S.lab(X, Y); return; }
  if (!S || !S.play || busy) return;
  if (S.pick) { S.pick.done(-1); return; }
  const r = $('stage').getBoundingClientRect(), z = view.s, X = (e.clientX - r.left - midX()) / z + view.x, Y = (e.clientY - r.top - mid()) / z + view.y;
  const x = Math.round(X / TW + Y / TH), y = Math.round(Y / TH - X / TW), m = moves(S.sel), soon = nextWalk(), is = (l) => l.some((c) => c.x === x && c.y === y);
  if (is(m.hit)) return strike(x, y);
  const near = S.props.filter((p) => p.on && !p.dead).find((p) => { const px = wx(p.x, p.y), py = wy(p.x, p.y); return Math.abs(X - px) < p.w * 0.5 * (p.k || 1) && Y < py + 20 && Y > py - p.high(); });
  if (near && !((is(m.go) || is(soon)) && dist(near, { x, y }) > 1)) {
    if (dist(near, S.me) <= 1) return touch(near);
    const best = (l) => l.filter((q) => dist(q, near) <= 1).sort((a, b) => a.path.length - b.path.length)[0], later = S.used[0] && best(soon), c = later || (unit(S.sel) === S.me && best(m.go));
    if (c) { if (later) await passTurn(true); if (!S.play) return; await stepTo(c.x, c.y); if (S.play && dist(near, S.me) <= 1 && !near.dead) return touch(near); return; }
    boing(near.e); Snd.boing(0.1, 0.8); say('조금 더 가까이 가야 해요'); return;
  }
  if (is(m.go)) return stepTo(x, y);
  if (is(soon)) { await passTurn(true); if (S.play && moves(0).go.some((q) => q.x === x && q.y === y)) return stepTo(x, y); return; }
});
$('slots').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || !S.play || busy) return; const n = +b.dataset.n, c = card(n);
  if (S.pick) { if (S.pick.ok.includes(n)) S.pick.done(n); return; }
  if (!c) { say('빈 칸이다. 패에서 장비를 눌러 소환하세요'); return; }
  const k = nm(n);
  if (c.use && S.fight && !S.used[n]) { if (S.frozen) { say('시계는 이미 멈췄다'); return; } S.freeze = S.frozen = true; S.used[n] = true; Snd.play('tick'); say('찻잔도 창끝도 멈췄다. 적의 다음 턴을 건너뛴다'); slots(); return; }
  if (!usable(n)) { say(`${k} · ${S.used[n] ? '이번 턴에는 쉬고 있다' : c.t}`); return; }
  S.sel = n; say(c.hero ? `${k} · 이동 ${c.mv}${S.fight ? ` · 공격 ${c.at}` : ''}` : `${k} · ${c.t}`); slots(); floor();
});

async function banner(t, red) { const b = $('ban'); b.textContent = t; b.className = 'd ' + (red ? 'red' : ''); void b.offsetWidth; b.classList.add('go'); await wait(calm ? 200 : 780); }
/* ---------- 전투 ---------- */
function wound(f) { Snd.play('hit'); f.flash(); if (--f.hp > 0) return; G.got.push(f.card); f.leave('fly'); Snd.play('page'); }
async function strike(x, y) {
  const f = foeAt(x, y), n = S.sel; busy = true; S.used[n] = true; const u = unit(n), k = nm(n);
  u.e.style.transitionDuration = '90ms'; u.e.style.transform = `translate(${(wx(u.x, u.y) + wx(x, y)) / 2}px,${(wy(u.x, u.y) + wy(x, y)) / 2}px)`; await wait(90); u.put(120);
  wound(f); say(f.dead ? `스페이드 ${f.rank} 병정이 카드로 돌아갔다` : `${k}의 공격! 피해 1`);
  await wait(350); S.sel = nextSel(); if (S.sel < 0) { await wait(500); restMsg(); } busy = false; slots(); floor(); S.check?.();
}
// 적마다 대기 숫자를 따로 센다. 4칸 안에 플레이어가 있을 때 끝난 턴만 숫자를 줄이고, 0이 된 적만 움직인다.
// 한번 싸움에 들어온 적은 멀어져도 따라온다
const NEAR = 4, near4 = (f) => [S.me, S.pal].some((u) => u && dist(u, f) <= NEAR);
function tags() { S.foes.forEach((f) => { if (f.dead) return; if (near4(f)) f.awake = true; f.ask(f.awake ? `${f.left}턴` : '…'); }); const q = S.queen; if (q) { if (near4(q)) q.awake = true; q.ask(q.awake ? `${q.left}턴` : '…'); } }
function countDown() { const l = S.foes.filter((f) => { if (f.dead) return false; if (near4(f)) f.awake = true; return f.awake && --f.left <= 0; }); tags(); l.forEach((f) => { f.left = f.max; }); return l; }
async function foeTurn(extra) {
  if (S.freeze) { S.freeze = false; say('병정들이 멈춘 채 눈만 깜빡인다'); await wait(1000); return; }
  const line = countDown(), q = S.queen; if (extra) { const f = S.foes.filter((f) => !f.dead && !line.includes(f)).concat(line).sort((a, b) => dist(a, S.me) - dist(b, S.me))[0]; if (f) line.push(f); }
  if (q && near4(q)) q.awake = true; if (q?.awake && --q.left <= 0) { q.left = q.max; q.ask('명령!'); Snd.play('gong'); say('"무엇들 하느냐!" 여왕의 명령에 가장 가까운 병정이 한 번 더 움직인다'); await wait(1100); const f = S.foes.filter((f) => !f.dead).sort((a, b) => dist(a, S.me) - dist(b, S.me))[0]; if (f) line.push(f); }
  if (!line.length) { say('아직 아무도 움직이지 않는다'); await wait(700); }
  for (const f of line) {
    if (f.dead) continue;
    const us = [S.me, S.pal].filter(Boolean).sort((a, b) => dist(a, f) - dist(b, f)), t = us[0];
    // 병정은 이동 003, 공격 001. 다가온 뒤 곧바로 찌른다
    for (let k = 0; k < 3 && dist(t, f) > 1; k++) {
      let best = null, bd = Math.hypot(f.x - t.x, f.y - t.y);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const q = { x: f.x + dx, y: f.y + dy }, d = Math.hypot(q.x - t.x, q.y - t.y); if (open(q.x, q.y) && !us.some((u) => u.x === q.x && u.y === q.y) && d < bd) { bd = d; best = q; } }
      if (!best) break;
      await f.hopTo(best.x, best.y);
    }
    if (dist(t, f) > 1) continue;
    f.e.style.transitionDuration = '90ms'; f.e.style.transform = `translate(${(wx(f.x, f.y) + wx(t.x, t.y)) / 2}px,${(wy(f.x, f.y) + wy(t.x, t.y)) / 2}px)`; await wait(110); f.put(120);
    hurt(t); if (G.life <= 0) return; await wait(900);
  }
  tags();
}
// 맞은 칸의 카드는 전부 피해 1. 대신 맞기 카드가 있으면 그 카드만
function hurt(t) {
  if (t === S.me && S.tiny) { Snd.play('hop'); say('앨리스가 너무 작아 창이 빗나갔다'); return; }
  const here = [0, 1, 2, 3].filter((n) => G.field[n] && unit(n).x === t.x && unit(n).y === t.y), g = here.find((n) => CARDS[nm(n)].guard);
  Snd.play('hit'); shake(); t.flash();
  if (t === S.pal && !S.vanish && g === undefined) { S.vanish = true; t.e.classList.add('gone'); setTimeout(() => t.e.classList.remove('gone'), 900); say('체셔가 웃음만 남기고 사라져 피했다'); return; }
  const lost = [];
  (g !== undefined ? [g] : here).forEach((n) => {
    const u = G.field[n]; if (u.under.length) { G.grave.push(u.under.pop()); return; }
    if (--u.hp > 0) return;
    if (CARDS[u.k].hero) { G.life--; u.hp = 1; lost.push(`${u.k} 쓰러짐, 라이프 ${G.life}`); } else { lost.push(josa(u.k, '이', '가') + ' 묘지로 갔다'); G.grave.push(u.k); G.field[n] = null; }
  });
  say((g !== undefined ? '한 장이 대신 맞았다. ' : `같은 칸 ${here.length}장 모두 피해 1. `) + lost.join(', ')); slots();
}
