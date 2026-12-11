// Draws Flowgorithm-style flowcharts as SVG.
// Usage: window.FC = { name: [nodes...] }; <div data-fc="name"></div>; renderFlowcharts();
// Node: {t:'start'|'end'|'decl'|'in'|'out'|'set', x:'text'} or {t:'if', x:'cond', y:[True nodes], n:[False nodes]}
//       or {t:'while', x:'cond', b:[body nodes]} or {t:'for', x:'i = 1 to n', b:[body nodes]}
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const H = 42, GAP = 24, DH = 58, FS = 16, DOWN = 26, MERGE = 22, PAD = 12, BACK = 20, EXIT = 22;
  const FONT = '"Segoe UI", Arial, sans-serif';
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = '600 ' + FS + 'px ' + FONT;
  const tw = s => ctx.measureText(s).width;
  const STY = {
    term: ['#dbe8f5', '#1d6fb8'], decl: ['#fff6d6', '#b8901a'], set: ['#eef1f4', '#5b6776'],
    in: ['#e5f5ec', '#1f8a4c'], out: ['#efe7fb', '#7a4fc1'], if: ['#fdf2e3', '#e08a1e'],
    while: ['#fce8f0', '#c2417a'], for: ['#e3f4f3', '#14857c']
  };

  function label(n) {
    if (n.t === 'start') return 'Main';
    if (n.t === 'end') return 'End';
    if (n.t === 'in') return 'Input ' + n.x;
    if (n.t === 'out') return 'Output ' + n.x;
    return n.x;
  }
  function nodeW(n) {
    const w = tw(label(n));
    if (n.t === 'if') return Math.max(130, w + 80);
    if (n.t === 'while' || n.t === 'for') return Math.max(130, w + 56);
    if (n.t === 'in' || n.t === 'out') return Math.max(110, w + 50);
    return Math.max(90, w + 34);
  }
  function measure(seq) {
    let l = 0, r = 0, h = 0;
    seq.forEach((n, i) => {
      const m = measureNode(n);
      l = Math.max(l, m.l); r = Math.max(r, m.r); h += m.h + (i ? GAP : 0);
    });
    return { l, r, h };
  }
  function ifGeom(n) {
    const dw = nodeW(n), L = measure(n.n || []), R = measure(n.y || []);
    return {
      dw, L, R,
      offL: Math.max(dw / 2 + 46, L.r + 24),
      offR: Math.max(dw / 2 + 46, R.l + 24)
    };
  }
  function whileGeom(n) {
    const dw = nodeW(n), B = measure(n.b || []);
    return {
      dw, B,
      offL: Math.max(dw / 2 + 28, B.l + 24),
      offR: Math.max(dw / 2 + 56, B.r + 24)
    };
  }
  function measureNode(n) {
    if (n.t === 'while' || n.t === 'for') {
      const g = whileGeom(n);
      return { l: g.offL + 4, r: g.offR + 4, h: DH + DOWN + g.B.h + BACK + EXIT };
    }
    if (n.t !== 'if') { const w = nodeW(n); return { l: w / 2, r: w / 2, h: H }; }
    const g = ifGeom(n);
    return {
      l: Math.max(g.dw / 2, g.offL + g.L.l, g.offL + 4),
      r: Math.max(g.dw / 2, g.offR + g.R.r, g.offR + 4),
      h: DH / 2 + DOWN + Math.max(g.L.h, g.R.h) + MERGE
    };
  }

  function el(parent, tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    parent.appendChild(e);
    return e;
  }
  function txt(svg, x, y, s, size, color, weight) {
    el(svg, 'text', {
      x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central',
      'font-size': size || FS, 'font-weight': weight || 600, 'font-family': FONT, fill: color || '#1f2a37'
    }, s);
  }
  function line(svg, x1, y1, x2, y2, arrow) {
    el(svg, 'line', {
      x1, y1, x2, y2, stroke: '#7d8a97', 'stroke-width': 2,
      'marker-end': arrow ? 'url(#' + svg.__mid + ')' : undefined
    });
  }

  function drawNode(svg, n, x, y) {
    if (n.t === 'if') return drawIf(svg, n, x, y);
    if (n.t === 'while' || n.t === 'for') return drawWhile(svg, n, x, y);
    const [fill, stroke] = STY[n.t === 'start' || n.t === 'end' ? 'term' : n.t];
    const w = nodeW(n), c = { fill, stroke, 'stroke-width': 2 };
    if (n.t === 'start' || n.t === 'end') {
      el(svg, 'rect', Object.assign({ x: x - w / 2, y, width: w, height: H, rx: H / 2 }, c));
    } else if (n.t === 'in' || n.t === 'out') {
      const s = 14;
      el(svg, 'polygon', Object.assign({
        points: `${x - w / 2 + s},${y} ${x + w / 2},${y} ${x + w / 2 - s},${y + H} ${x - w / 2},${y + H}`
      }, c));
    } else {
      el(svg, 'rect', Object.assign({ x: x - w / 2, y, width: w, height: H, rx: 4 }, c));
    }
    txt(svg, x, y + H / 2, label(n));
    return y + H;
  }
  function drawSeq(svg, seq, x, y) {
    let cur = y;
    seq.forEach((n, i) => {
      if (i) { line(svg, x, cur, x, cur + GAP, true); cur += GAP; }
      cur = drawNode(svg, n, x, cur);
    });
    return cur;
  }
  function drawIf(svg, n, x, y) {
    const [fill, stroke] = STY.if;
    const g = ifGeom(n), cy = y + DH / 2, xl = x - g.offL, xr = x + g.offR;
    el(svg, 'polygon', {
      points: `${x},${y} ${x + g.dw / 2},${cy} ${x},${y + DH} ${x - g.dw / 2},${cy}`,
      fill, stroke, 'stroke-width': 2
    });
    txt(svg, x, cy, n.x);
    const my = cy + DOWN + Math.max(g.L.h, g.R.h) + MERGE;
    [[xl, n.n || [], 'False', x - g.dw / 2], [xr, n.y || [], 'True', x + g.dw / 2]].forEach(([bx, seq, lab, tip]) => {
      line(svg, tip, cy, bx, cy);
      txt(svg, (tip + bx) / 2, cy - 11, lab, 13, lab === 'True' ? '#1f8a4c' : '#c0392b', 700);
      if (seq.length) {
        line(svg, bx, cy, bx, cy + DOWN, true);
        const b = drawSeq(svg, seq, bx, cy + DOWN);
        line(svg, bx, b, bx, my);
      } else {
        line(svg, bx, cy, bx, my);
      }
      line(svg, bx, my, x, my);
    });
    el(svg, 'circle', { cx: x, cy: my, r: 5, fill: '#7d8a97' });
    return my;
  }

  // While/For: hexagon (For shows Next/Done instead of True/False); True goes down into the body, the body loops back to the left
  // corner; False leaves from the right corner and rejoins below the loop.
  function drawWhile(svg, n, x, y) {
    const [fill, stroke] = STY[n.t];
    const yes = n.t === 'for' ? 'Next' : 'True', no = n.t === 'for' ? 'Done' : 'False';
    const g = whileGeom(n), cy = y + DH / 2, s = 16, hw = g.dw / 2;
    const xl = x - g.offL, xr = x + g.offR;
    el(svg, 'polygon', {
      points: `${x - hw},${cy} ${x - hw + s},${y} ${x + hw - s},${y} ${x + hw},${cy} ${x + hw - s},${y + DH} ${x - hw + s},${y + DH}`,
      fill, stroke, 'stroke-width': 2
    });
    txt(svg, x, cy, n.x);
    line(svg, x, y + DH, x, y + DH + DOWN, true);
    txt(svg, x + 24, y + DH + DOWN / 2, yes, 13, '#1f8a4c', 700);
    const b = (n.b && n.b.length) ? drawSeq(svg, n.b, x, y + DH + DOWN) : y + DH + DOWN;
    const by = b + BACK, ey = by + EXIT;
    line(svg, x, b, x, by);
    line(svg, x, by, xl, by);
    line(svg, xl, by, xl, cy);
    line(svg, xl, cy, x - hw, cy, true);
    line(svg, x + hw, cy, xr, cy);
    txt(svg, (x + hw + xr) / 2, cy - 11, no, 13, '#c0392b', 700);
    line(svg, xr, cy, xr, ey);
    line(svg, xr, ey, x, ey);
    el(svg, 'circle', { cx: x, cy: ey, r: 5, fill: '#7d8a97' });
    return ey;
  }

  let uid = 0;
  window.renderFlowcharts = function (maxScale) {
    document.querySelectorAll('[data-fc]').forEach(box => {
      const spec = window.FC[box.dataset.fc];
      const m = measure(spec);
      const W = m.l + m.r + PAD * 2, HH = m.h + PAD * 2;
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', `0 0 ${W} ${HH}`);
      const k = Math.min(box.clientWidth / W, box.clientHeight / HH, maxScale || 1.4);
      svg.setAttribute('width', W * k);
      svg.setAttribute('height', HH * k);
      svg.__mid = 'ah' + (uid++);
      const mk = el(el(svg, 'defs', {}), 'marker', {
        id: svg.__mid, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto'
      });
      el(mk, 'path', { d: 'M0,0 L10,5 L0,10 z', fill: '#7d8a97' });
      drawSeq(svg, spec, PAD + m.l, PAD);
      box.appendChild(svg);
    });
  };
})();

// Shorthand builders for specs
const S = { t: 'start' }, E = { t: 'end' };
const D = x => ({ t: 'decl', x }), I = x => ({ t: 'in', x }), O = x => ({ t: 'out', x });
const A = x => ({ t: 'set', x }), IF = (x, y, n) => ({ t: 'if', x, y, n });
const WH = (x, b) => ({ t: 'while', x, b });
const FOR = (x, b) => ({ t: 'for', x, b });
