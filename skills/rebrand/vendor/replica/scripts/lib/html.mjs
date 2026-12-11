// report.html: one round as a page a person can check. Compare the stills by swipe, onion skin or
// diff; click a finding to see where it is on both sides; play both recordings frame by frame next to
// the curves Replica measured. Self-contained: data inline, images linked relative to the round.
import { CH_NAME } from './motion.mjs';

// A track's value on one channel at each time, rebuilt from its measured segments. A channel it never
// moves on holds its final value (opacity 1, no turn).
// ponytail: an element whose opacity rests below 1 without moving plots at 1 on that channel.
export function series(track, ch, times) {
  const segs = track.segs.filter((s) => s.ch === ch && typeof s.from === 'number').sort((a, b) => a.start - b.start);
  const rest = { x: track.box[0], y: track.box[1], w: track.box[2], h: track.box[3], o: 1, r: 0, rx: 0, ry: 0 }[ch];
  const at = (curve, p) => {
    const f = Math.min(1, Math.max(0, p)) * (curve.length - 1), i = Math.floor(f);
    return i >= curve.length - 1 ? curve.at(-1) : curve[i] + (curve[i + 1] - curve[i]) * (f - i);
  };
  return times.map((t) => {
    if (!segs.length) return rest;
    let v = segs[0].from;
    for (const s of segs) {
      if (t < s.start) break;
      if (t >= s.start + s.dur && !s.open) { v = s.to; continue; }
      const span = s.yoyo ? s.peak - s.from : s.to - s.from;
      v = s.from + span * (s.curve ? at(s.curve, (t - s.start) / (s.dur || 1)) : (t - s.start) / (s.dur || 1));
      break;
    }
    return Math.round(v * 100) / 100;
  });
}

// The channels a motion finding is about, reference against yours, over the recording.
export function plotOf(issue, times) {
  const a = issue.node, b = issue.clone;
  if (!a?.segs) return null;
  const chs = [...new Set([...a.segs, ...(b?.segs || [])].map((s) => s.ch))].filter((ch) => ch !== 'c' && ch !== 'bg');
  return chs.length ? chs.map((ch) => ({ ch: CH_NAME[ch], ref: series(a, ch, times), yours: b ? series(b, ch, times) : null })) : null;
}

export function reportHtml(data) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Replica · round ${data.round} · ${data.overall.toFixed(1)} ${data.pass ? 'PASS' : 'NOT YET'}</title>
<style>${CSS}</style>
</head>
<body>
<header>
  <div class="id"><span class="mark">Replica<i>.</i></span><span class="mono dim" id="meta"></span></div>
  <div class="score"><span class="big num" id="overall"></span><span class="verdict mono" id="verdict"></span></div>
  <div class="axes" id="axes"></div>
  <figure class="history"><svg id="history" viewBox="0 0 220 64" preserveAspectRatio="none"></svg><figcaption class="mono dim" id="history-cap"></figcaption></figure>
</header>
<main>
  <section class="viewer">
    <div class="bar">
      <div class="seg" id="tabs"></div>
      <div class="seg" id="modes"></div>
      <label class="onion mono dim" id="onion-ctl">yours <input type="range" id="onion" min="0" max="100" value="50"></label>
    </div>
    <div class="stage" id="stage" data-mode="swipe">
      <div class="panes" id="panes">
        <div class="pane" id="pane-ref"><img id="img-ref" alt="reference"><img id="img-diff" alt="differing pixels"><div class="marks" id="marks-ref"></div><span class="tag">reference</span></div>
        <div class="pane" id="pane-you"><img id="img-you" alt="yours"><div class="marks" id="marks-you"></div><span class="tag">yours</span></div>
        <div class="marks" id="marks"></div>
        <div class="handle" id="handle"></div>
      </div>
    </div>
  </section>
  <aside class="findings">
    <div class="bar"><span class="label">Fix next · highest gain first</span></div>
    <div class="seg filters" id="filters"></div>
    <div class="list" id="list"></div>
  </aside>
</main>
<section class="motion" id="motion">
  <div class="player">
    <div class="bar">
      <span class="label">Motion</span>
      <div class="seg" id="mmodes"></div>
      <div class="seg" id="speeds"></div>
    </div>
    <div class="screens" id="screens">
      <figure><canvas id="c-ref"></canvas><figcaption class="tag">reference</figcaption></figure>
      <figure><canvas id="c-you"></canvas><figcaption class="tag">yours</figcaption></figure>
    </div>
    <div class="transport">
      <button class="btn" id="play">Play</button>
      <input type="range" id="scrub" min="0" value="0">
      <span class="mono num" id="clock"></span>
    </div>
    <svg class="spark" id="spark" viewBox="0 0 600 56" preserveAspectRatio="none"></svg>
    <p class="mono dim small">differing pixels per frame · peak <span id="spark-max"></span> · space plays, ← → step</p>
  </div>
  <div class="curves">
    <div class="bar"><span class="label">Measured curves</span><span class="mono dim small" id="plot-name"></span></div>
    <div class="seg picks" id="picks"></div>
    <div id="plots"></div>
    <p class="mono dim small legend"><i class="k ref"></i>reference <i class="k you"></i>yours · rebuilt from the measured segments</p>
  </div>
</section>
<footer class="mono dim small" id="foot"></footer>
<script id="data" type="application/json">${json}</script>
<script>(${client})();</script>
</body>
</html>
`;
}

const CSS = `
:root { --bg: #0c0b0a; --panel: #161412; --raise: #1d1b18; --line: #2b2723; --text: #f5f1e8; --soft: #d9d3c7; --muted: #9d968b;
  --track: #25221e; --accent: #ff8a00; --red: #ff4d5e; --green: #2fd47a; }
* { box-sizing: border-box; }
html, body { margin: 0; background: var(--bg); color: var(--text); font: 14px/1.45 system-ui, -apple-system, sans-serif; -webkit-font-smoothing: antialiased; }
.mono, code, .num { font-family: ui-monospace, Menlo, monospace; }
.num { font-variant-numeric: tabular-nums; }
.dim { color: var(--muted); }
.small { font-size: 12px; }
code { font-size: 0.92em; color: var(--soft); }
b { color: #fff; font-weight: 650; }
.label { font: 600 11px/1 ui-monospace, Menlo, monospace; letter-spacing: 1.6px; text-transform: uppercase; color: var(--muted); }
button { font: inherit; color: inherit; }

header { display: grid; grid-template-columns: auto auto minmax(0, 1fr) 220px; gap: 36px; align-items: center; padding: 18px 28px; border-bottom: 1px solid var(--line); }
.id { display: grid; gap: 4px; }
.mark { font-size: 22px; font-weight: 800; letter-spacing: -0.6px; }
.mark i { font-style: normal; color: var(--accent); }
.score { display: flex; align-items: baseline; gap: 12px; }
.big { font-size: 44px; font-weight: 700; letter-spacing: -1.5px; line-height: 1; }
.verdict { font-size: 13px; font-weight: 700; padding: 4px 10px; border-radius: 999px; }
.verdict.ok { color: var(--green); box-shadow: inset 0 0 0 1.5px var(--green); }
.verdict.no { color: var(--red); box-shadow: inset 0 0 0 1.5px var(--red); }
.axes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 28px; }
.axis { display: grid; grid-template-columns: 56px minmax(60px, 1fr) 44px 28px; gap: 10px; align-items: center; font: 12px ui-monospace, Menlo, monospace; }
.meter { position: relative; height: 6px; border-radius: 3px; background: var(--track); }
.meter i { position: absolute; inset: 0 auto 0 0; border-radius: 3px; }
.meter i.ok { background: var(--green); } .meter i.no { background: var(--red); } .meter i.info { background: #4a453e; }
.meter b { position: absolute; top: -4px; bottom: -4px; width: 2px; background: #fff; border-radius: 1px; }
.axis .ok { color: var(--green); } .axis .no { color: var(--red); }
.history { margin: 0; }
.history svg { width: 220px; height: 64px; display: block; overflow: visible; }
.history figcaption { margin-top: 4px; font-size: 11px; }

main { display: grid; grid-template-columns: minmax(0, 1fr) 440px; height: min(76vh, 860px); border-bottom: 1px solid var(--line); }
.viewer { display: grid; grid-template-rows: auto minmax(0, 1fr); min-width: 0; padding: 16px 20px 20px 28px; gap: 12px; }
.bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; min-height: 32px; }
.seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: 9px; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); }
.seg button { border: 0; background: none; padding: 5px 11px; border-radius: 6px; cursor: pointer; color: var(--muted); font-size: 12.5px; }
.seg button:hover { color: var(--text); }
.seg button.on { background: var(--raise); color: var(--text); box-shadow: inset 0 0 0 1px #3a3631; }
.seg button:focus-visible, .finding:focus-visible, .btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.onion { display: none; align-items: center; gap: 8px; font-size: 12px; }
input[type=range] { accent-color: var(--accent); }

.stage { position: relative; align-self: start; max-height: 100%; overflow: auto; border-radius: 12px; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); padding: 14px; overscroll-behavior: contain; }
.panes { position: relative; width: 100%; aspect-ratio: var(--ar); }
.pane { position: absolute; inset: 0; overflow: hidden; background: #fff; }
.pane img { position: absolute; left: 0; top: 0; height: auto; display: block; user-select: none; -webkit-user-drag: none; }
#img-diff { display: none; }
.marks { position: absolute; inset: 0; pointer-events: none; }
.tag { position: absolute; top: 8px; padding: 3px 8px; border-radius: 6px; background: #0c0b0acc; color: var(--soft);
  font: 600 10.5px/1.2 ui-monospace, Menlo, monospace; letter-spacing: 1.4px; text-transform: uppercase; pointer-events: none; }
#pane-ref .tag { left: 8px; } #pane-you .tag { right: 8px; }
.handle { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--accent); pointer-events: none; display: none; }
.handle::after { content: ''; position: absolute; top: 50%; left: -7px; width: 16px; height: 34px; margin-top: -17px; border-radius: 5px; background: var(--accent);
  box-shadow: 0 0 0 3px var(--bg); }
[data-mode=swipe] .panes { cursor: ew-resize; touch-action: none; }
[data-mode=swipe] .handle { display: block; }
[data-mode=diff] #pane-you { display: none; }
[data-mode=diff] #img-ref { opacity: 0.22; }
[data-mode=diff] #img-diff { display: block; }
[data-mode=side] .panes { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; aspect-ratio: auto; }
[data-mode=side] .pane { position: relative; inset: auto; aspect-ratio: var(--ar); }
[data-mode=side] #marks, [data-mode=side] .handle { display: none; }
.box { position: absolute; border-radius: 3px; }
.box.ref { box-shadow: 0 0 0 2px var(--accent), 0 0 0 4px #0c0b0a99; }
.box.you { outline: 2px dashed var(--accent); outline-offset: 0; }
.box.hot { box-shadow: 0 0 0 1.5px var(--accent); }
.box.you span { left: auto; right: -2px; bottom: auto; top: 100%; margin: 4px 0 0; }
.box span { position: absolute; left: -2px; bottom: 100%; margin-bottom: 4px; padding: 1px 6px; border-radius: 4px; background: var(--accent); color: #1a1208;
  font: 700 10.5px/1.4 ui-monospace, Menlo, monospace; white-space: nowrap; }

.findings { display: grid; grid-template-rows: auto auto minmax(0, 1fr); gap: 10px; padding: 16px 0 0; border-left: 1px solid var(--line); min-height: 0; }
.findings > .bar, .filters { margin: 0 20px; }
.filters { justify-self: start; }
.list { overflow: auto; padding: 0 12px 20px; overscroll-behavior: contain; }
.finding { display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 4px 10px; width: 100%; text-align: left; border: 0; background: none; padding: 11px 10px; border-radius: 10px;
  cursor: pointer; color: var(--soft); font-size: 13px; line-height: 1.5; }
.finding:hover { background: var(--panel); }
.finding.on { background: var(--raise); box-shadow: inset 2px 0 0 var(--accent); }
.finding .n { color: var(--muted); font-size: 12px; padding-top: 1px; }
.finding .t { overflow-wrap: anywhere; }
.finding .gain { grid-column: 2; justify-self: start; font-size: 11.5px; font-weight: 700; color: var(--accent); }
.empty { padding: 24px 10px; color: var(--muted); }

.motion { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 0; }
.player { padding: 18px 20px 24px 28px; display: grid; gap: 12px; align-content: start; min-width: 0; }
.curves { padding: 18px 28px 24px 20px; border-left: 1px solid var(--line); display: grid; gap: 12px; align-content: start; min-width: 0; }
.screens { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.screens figure { position: relative; margin: 0; border-radius: 10px; overflow: hidden; background: #fff; box-shadow: 0 0 0 1px var(--line); }
.screens canvas { display: block; width: 100%; height: auto; }
.screens figcaption { left: 8px; }
.screens.onion { grid-template-columns: 1fr; }
.screens.onion figure + figure { display: none; }
.transport { display: grid; grid-template-columns: auto minmax(0, 1fr) 76px; gap: 12px; align-items: center; }
.btn { border: 0; cursor: pointer; padding: 7px 16px; border-radius: 8px; background: var(--accent); color: #1a1208; font-weight: 700; font-size: 13px; min-width: 72px; }
#scrub { width: 100%; }
#clock { text-align: right; color: var(--accent); font-size: 13px; }
.spark { width: 100%; height: 56px; display: block; }
.picks { flex-wrap: wrap; justify-self: start; max-width: 100%; }
.picks button { max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.plot { display: grid; gap: 4px; margin-bottom: 10px; }
.plot .head { display: flex; justify-content: space-between; gap: 12px; font: 12px ui-monospace, Menlo, monospace; color: var(--soft); }
.plot svg { width: 100%; height: 86px; display: block; background: var(--panel); border-radius: 8px; box-shadow: inset 0 0 0 1px var(--line); }
.legend .k { display: inline-block; width: 14px; height: 3px; border-radius: 2px; vertical-align: middle; margin: 0 6px 0 10px; }
.legend .k:first-child { margin-left: 0; }
.k.ref { background: var(--text); } .k.you { background: var(--accent); }
footer { padding: 14px 28px 28px; border-top: 1px solid var(--line); }
footer a { color: var(--soft); }
@media (max-width: 1100px) {
  header { grid-template-columns: 1fr auto; } .axes, .history { grid-column: 1 / -1; }
  main, .motion { grid-template-columns: 1fr; height: auto; } .stage { max-height: 70vh; } .findings, .curves { border-left: 0; border-top: 1px solid var(--line); } .list { max-height: 60vh; }
}
@media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto !important; } }
`;

// Runs in the page. Plain browser JavaScript, stringified into report.html.
function client() {
  const D = JSON.parse(document.getElementById('data').textContent);
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const url = (p) => encodeURI(p);
  const fix = (v, d = 1) => Number(v).toFixed(d);
  function seg(host, items, on, pick) {
    host.innerHTML = '';
    items.forEach(([key, text]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.dataset.key = key;
      b.classList.toggle('on', key === on);
      b.onclick = () => { host.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); pick(key); };
      host.append(b);
    });
  }

  // ── header
  $('#meta').textContent = `round ${D.round} · level ${D.level}`;
  $('#overall').textContent = fix(D.overall);
  $('#verdict').textContent = D.pass ? 'PASS ✓' : 'NOT YET ✗';
  $('#verdict').className = `verdict mono ${D.pass ? 'ok' : 'no'}`;
  $('#axes').innerHTML = Object.entries(D.axes).map(([k, a]) => {
    const st = a.gate == null ? 'info' : a.score >= a.gate ? 'ok' : 'no';
    return `<div class="axis" title="${esc(a.note || '')}"><span>${k}</span><div class="meter"><i class="${st}" style="width:${Math.max(0, Math.min(100, a.score))}%"></i>${a.gate == null ? '' : `<b style="left:${a.gate}%"></b>`}</div><span class="num">${fix(a.score)}</span><span class="${st}">${a.gate == null ? 'info' : st === 'ok' ? '✓' : '✗'}</span></div>`;
  }).join('');
  const hist = D.history, lo = Math.min(...hist.map((h) => h.overall), 60), hy = (v) => 58 - (52 * (v - lo)) / (100 - lo || 1);
  const hx = (i) => (hist.length < 2 ? 110 : 6 + (208 * i) / (hist.length - 1));
  $('#history').innerHTML = `<polyline fill="none" stroke="#5f594f" stroke-width="1.5" vector-effect="non-scaling-stroke" points="${hist.map((h, i) => `${hx(i)},${hy(h.overall)}`).join(' ')}"/>${hist.map((h, i) => `<circle cx="${hx(i)}" cy="${hy(h.overall)}" r="${i === hist.length - 1 ? 4.5 : 3}" fill="${h.pass ? '#2fd47a' : '#ff4d5e'}"><title>round ${h.round}: ${fix(h.overall)}</title></circle>`).join('')}`;
  $('#history-cap').textContent = hist.length > 1 ? `rounds ${hist.map((h) => fix(h.overall)).join(' → ')}` : 'first round';

  // ── stills
  let vi = 0, mode = 'swipe', cut = 50, sel = null, filter = 'all';
  const stage = $('#stage'), panes = $('#panes');
  const pct = (b, [W, H]) => `left:${(100 * b[0]) / W}%;top:${(100 * b[1]) / H}%;width:${(100 * b[2]) / W}%;height:${(100 * b[3]) / H}%`;
  const viewOf = (i) => Math.max(0, D.views.findIndex((v) => v.name === (i.vp || D.views[0].name)));
  function mark(layer, b, cls, text) {
    const d = document.createElement('div');
    d.className = `box ${cls}`;
    d.style.cssText = pct(b, D.views[vi].size);
    if (text) d.innerHTML = `<span>${esc(text)}</span>`;
    layer.append(d);
    return d;
  }
  function drawMarks(scroll) {
    const v = D.views[vi], side = mode === 'side';
    document.querySelectorAll('.marks').forEach((m) => (m.innerHTML = ''));
    const onRef = side ? $('#marks-ref') : $('#marks'), onYou = side ? $('#marks-you') : $('#marks');
    if (mode === 'diff') v.hotspots.forEach((b, k) => mark($('#marks'), b, 'hot', String(k + 1)));
    const i = sel == null ? null : D.issues[sel];
    if (!i || viewOf(i) !== vi) return;
    const a = i.box && mark(onRef, i.box, 'ref', side ? '' : 'reference');
    const b = i.yours && mark(onYou, i.yours, 'you', side ? '' : 'yours');
    if (scroll && (a || b)) (a || b).scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
  }
  function applyMode() {
    stage.dataset.mode = mode;
    $('#onion-ctl').style.display = mode === 'onion' ? 'inline-flex' : 'none';
    $('#pane-you').style.clipPath = mode === 'swipe' ? `inset(0 0 0 ${cut}%)` : '';
    $('#pane-you').style.opacity = mode === 'onion' ? $('#onion').value / 100 : '';
    $('#handle').style.left = `${cut}%`;
    drawMarks(false);
  }
  function showView(i) {
    vi = i;
    const v = D.views[i], [W, H] = v.size;
    panes.style.setProperty('--ar', `${W} / ${H}`);
    for (const [img, p, [w]] of [[$('#img-ref'), v.ref, v.refSize], [$('#img-you'), v.yours, v.cloneSize], [$('#img-diff'), v.diff, v.size]]) {
      img.src = url(p);
      img.style.width = `${(100 * w) / W}%`;
    }
    seg($('#tabs'), D.views.map((x, k) => [k, x.name]), i, (k) => showView(+k));
    drawMarks(false);
  }
  seg($('#modes'), [['swipe', 'Swipe'], ['onion', 'Onion'], ['diff', 'Diff'], ['side', 'Side by side']], mode, (m) => { mode = m; applyMode(); });
  $('#onion').oninput = applyMode;
  panes.addEventListener('pointerdown', (e) => {
    if (mode !== 'swipe') return;
    panes.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const r = panes.getBoundingClientRect();
      cut = Math.max(0, Math.min(100, ((ev.clientX - r.left) / r.width) * 100));
      applyMode();
    };
    move(e);
    panes.onpointermove = move;
    panes.onpointerup = panes.onpointercancel = () => (panes.onpointermove = null);
  });

  // ── findings
  const axisOf = (i) => i.axis;
  const counts = D.issues.reduce((m, i) => m.set(axisOf(i), (m.get(axisOf(i)) || 0) + 1), new Map());
  seg($('#filters'), [['all', `All ${D.issues.length}`], ...[...counts].map(([k, n]) => [k, `${k} ${n}`])], 'all', (f) => { filter = f; renderList(); });
  function renderList() {
    const list = $('#list');
    list.innerHTML = '';
    if (!D.issues.length) list.innerHTML = '<p class="empty">Nothing left above tolerance.</p>';
    D.issues.forEach((i, k) => {
      if (filter !== 'all' && axisOf(i) !== filter) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `finding${sel === k ? ' on' : ''}`;
      b.innerHTML = `<span class="n">${k + 1}</span><span class="t">${md(i.text)}</span><span class="gain">+${fix(i.gain)} ${esc(i.axis)}${i.vps ? ` · ${esc(i.vps.join(', '))}` : ''}</span>`;
      b.onclick = () => select(k);
      list.append(b);
    });
  }
  function select(k) {
    sel = sel === k ? null : k;
    const i = sel == null ? null : D.issues[sel];
    if (i && viewOf(i) !== vi) showView(viewOf(i));
    renderList();
    drawMarks(true);
    if (i && i.plot != null) pickPlot(i.plot);
  }

  // ── motion
  const M = D.motion;
  let pickPlot = () => {};
  if (!M) $('#motion').remove();
  else {
    const n = M.ref.length, step = 1000 / M.fps;
    const load = (list) => list.map((p) => Object.assign(new Image(), { src: url(p) }));
    const R = load(M.ref), Y = load(M.yours);
    const cR = $('#c-ref'), cY = $('#c-you');
    let k = 0, playing = false, speed = 1, last = 0, acc = 0, onion = false, plot = null;
    const draw = (c, img, alpha = 1) => {
      if (!img.complete || !img.naturalWidth) return;
      if (c.width !== img.naturalWidth) [c.width, c.height] = [img.naturalWidth, img.naturalHeight];
      const x = c.getContext('2d');
      x.globalAlpha = alpha;
      x.drawImage(img, 0, 0);
      x.globalAlpha = 1;
    };
    function frame(to) {
      k = ((to % n) + n) % n;
      draw(cR, R[k]);
      if (onion) draw(cR, Y[k], 0.5);
      else draw(cY, Y[k]);
      $('#scrub').value = k;
      $('#clock').textContent = `${Math.round(M.times[k])} ms`;
      const at = k / Math.max(1, n - 1);
      document.querySelectorAll('.ph').forEach((l) => { l.setAttribute('x1', l.dataset.w * at); l.setAttribute('x2', l.dataset.w * at); });
      if (plot) readout();
    }
    [...R, ...Y].forEach((img) => (img.onload = () => frame(k)));
    function loop(ts) {
      if (!playing) return;
      acc += (ts - last) * speed;
      last = ts;
      if (acc >= step) {
        const by = Math.floor(acc / step);
        acc -= by * step;
        frame(k + by);
      }
      requestAnimationFrame(loop);
    }
    function play(on) {
      playing = on;
      $('#play').textContent = on ? 'Pause' : 'Play';
      if (on) { last = performance.now(); acc = 0; requestAnimationFrame(loop); }
    }
    $('#play').onclick = () => play(!playing);
    $('#scrub').max = n - 1;
    $('#scrub').oninput = (e) => { play(false); frame(+e.target.value); };
    seg($('#mmodes'), [['side', 'Side by side'], ['onion', 'Onion']], 'side', (m) => { onion = m === 'onion'; $('#screens').classList.toggle('onion', onion); frame(k); });
    seg($('#speeds'), [['1', '1×'], ['0.5', '½×'], ['0.25', '¼×']], '1', (s) => (speed = +s));
    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea')) return;
      if (e.key === ' ') { e.preventDefault(); play(!playing); }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); play(false); frame(k + (e.key === 'ArrowRight' ? 1 : -1)); }
    });

    // Differing pixels per frame, with the playhead.
    const top = Math.max(...M.ratios, 0.001);
    const sx = (i) => (600 * i) / Math.max(1, n - 1), sy = (r) => 52 - (46 * r) / top;
    $('#spark').innerHTML = `<path d="M0 52 ${M.ratios.map((r, i) => `L${sx(i).toFixed(1)} ${sy(r).toFixed(1)}`).join(' ')} L600 52 Z" fill="#ff8a0024"/><path d="${M.ratios.map((r, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)} ${sy(r).toFixed(1)}`).join(' ')}" fill="none" stroke="#ff8a00" stroke-width="1.5" vector-effect="non-scaling-stroke"/><line class="ph" data-w="600" y1="0" y2="56" stroke="#f5f1e8" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
    $('#spark-max').textContent = `${(top * 100).toFixed(2)}%`;

    // Measured curves for the chosen motion finding: one small chart per channel.
    const W = 600, H = 86, P = 8;
    function readout() {
      document.querySelectorAll('.plot').forEach((el, c) => {
        const ch = plot.channels[c];
        el.querySelector('.v').textContent = `ref ${fix(ch.ref[k], 1)}${ch.yours ? ` · yours ${fix(ch.yours[k], 1)}` : ' · yours: nothing moves'}`;
      });
    }
    pickPlot = (p) => {
      plot = M.plots[p];
      $('#picks').querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.key === p));
      $('#plot-name').textContent = plot.name;
      $('#plots').innerHTML = plot.channels.map((ch) => {
        const all = [...ch.ref, ...(ch.yours || [])], lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo || 1) * 0.12;
        const y = (v) => H - P - ((H - 2 * P) * (v - lo + pad)) / (hi - lo + 2 * pad);
        const path = (vs) => vs.map((v, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
        return `<div class="plot"><div class="head"><span>${esc(ch.ch)}</span><span class="v dim"></span></div><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${path(ch.ref)}" fill="none" stroke="#f5f1e8" stroke-width="2" vector-effect="non-scaling-stroke"/>${ch.yours ? `<path d="${path(ch.yours)}" fill="none" stroke="#ff8a00" stroke-width="2" stroke-dasharray="${ch.yours.every((v) => v === ch.yours[0]) ? '5 5' : ''}" vector-effect="non-scaling-stroke"/>` : ''}<line class="ph" data-w="${W}" y1="0" y2="${H}" stroke="#ff8a00" stroke-width="1" opacity="0.7" vector-effect="non-scaling-stroke"/></svg></div>`;
      }).join('');
      frame(k);
    };
    if (M.plots.length) {
      seg($('#picks'), M.plots.map((p, i) => [i, p.name]), 0, (i) => pickPlot(+i));
      pickPlot(0);
    } else $('.curves').innerHTML = '<p class="empty">No moving element needs fixing.</p>';
    frame(0);
  }

  $('#foot').innerHTML = `Same round as text: <a href="report.md">report.md</a> · <a href="issues.json">issues.json</a> · <a href="score.json">score.json</a>. Boxes: solid = reference, dashed = yours. Swipe drags the line; reference on the left.`;
  showView(0);
  applyMode();
  renderList();
}
