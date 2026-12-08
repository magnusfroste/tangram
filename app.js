/* Tangram – qīqiǎobǎn 七巧板. Drag, turn (tap or the button) and flip seven pieces into a figure.
   Pieces snap corner to corner; a figure is done when the pieces cover its shape (checked on a fine grid).
   Kotten gives hints (first shows where a piece goes, then lays it). Test hook: window.__tg. */
(function () {
  'use strict';
  var V = window.VARLDEN, FIG = window.FIGURER;
  var NS = 'http://www.w3.org/2000/svg';
  window.__errs = [];
  window.addEventListener('error', function (e) { window.__errs.push(String(e.message)); });

  var URSPRUNG = {
    plats: { namn: 'Kina', varldsdel: 'Asien', lat: 23.13, lon: 113.26 },
    tid: [
      { ar: -2000, text: 'Sam Loyds påhittade ”4 000 år gamla” saga (skriven 1903)', saga: true },
      { ar: 1802, text: 'de äldsta säkra tangramlådorna' },
      { ar: 1813, text: 'den äldsta kända boken om tangram' }
    ],
    ord: { sprak: 'kinesiska', skrift: '七巧板', lang: 'zh-Hans', latin: 'qīqiǎobǎn',
      betyder: 'ungefär ”sju skickliga brädor”', uttal: 'tji-tjiao-pan' },
    visste: [
      'Den äldsta kända boken om tangram trycktes i Kina 1813. De äldsta lådorna med bitar är från 1802.',
      'Fartyg tog med pusslet från hamnstaden Kanton (Guangzhou) till Europa och Amerika. På 1810- och 1820-talen ville alla lägga tangram.',
      'De sju bitarna kommer från en enda kvadrat. Den stora triangeln är en fjärdedel av kvadraten, den lilla en sextondel.',
      'Med alla sju bitar kan man lägga exakt 13 figurer utan inåtböjda hörn. Alla 13 finns här i spelet.'
    ],
    osaker: 'Det sägs att tangram är 4 000 år gammalt. Det är inte sant: pusselmakaren Sam Loyd hittade på den berättelsen 1903. Spelet är ungefär 200 år gammalt.',
    slakt: 'Läggpussel där bitarna ur en figur blir nya figurer: Stomachion (antikens Grekland) · tangram (Kina) · Sei Shōnagon-pusslet (Japan, 1742).'
  };

  /* ---------------- geometry ---------------- */
  var BASE = {
    L: [[0, 0], [2, 0], [0, 2]], M: [[0, 0], [2, 0], [1, 1]], S: [[0, 0], [1, 0], [0, 1]],
    Q: [[0, 0], [1, 0], [1, 1], [0, 1]], P: [[0, 0], [1, 0], [2, 1], [1, 1]]
  };
  var SET = ['L', 'L', 'M', 'S', 'S', 'Q', 'P'];
  var NAMN = { L: 'den stora triangeln', M: 'den mellanstora triangeln', S: 'den lilla triangeln', Q: 'kvadraten', P: 'parallellogrammen' };
  var FARG = ['#c4532d', '#e08a3c', '#2f7d6b', '#3a6fb0', '#7a5ab5', '#e0b53c', '#8a6236'];

  function verts(t, k, flip, dx, dy) {
    var a = Math.PI / 4 * k, ca = Math.cos(a), sa = Math.sin(a);
    return BASE[t].map(function (p) {
      var x = flip ? -p[0] : p[0], y = p[1];
      return [x * ca - y * sa + dx, x * sa + y * ca + dy];
    });
  }
  function centroid(v) {
    var x = 0, y = 0;
    v.forEach(function (p) { x += p[0]; y += p[1]; });
    return [x / v.length, y / v.length];
  }
  function inPoly(x, y, v) {
    var ins = false;
    for (var i = 0, j = v.length - 1; i < v.length; j = i++) {
      if (((v[i][1] > y) !== (v[j][1] > y)) && (x < (v[j][0] - v[i][0]) * (y - v[i][1]) / (v[j][1] - v[i][1]) + v[i][0])) ins = !ins;
    }
    return ins;
  }
  /* same polygon (as a set of corners)? */
  function samma(a, b, tol) {
    if (a.length !== b.length) return false;
    return a.every(function (p) { return b.some(function (q) { return Math.abs(p[0] - q[0]) < tol && Math.abs(p[1] - q[1]) < tol; }); });
  }

  /* ---------------- state ---------------- */
  var G = {
    fig: 0, linjer: true, bitar: [], mal: [], klar: false, vald: -1, lektion: -1, W: 16, H: 9, ox: 0, oy: 0,
    tips: null, tipsN: {}, lost: {}, drag: null
  };
  var LOST = {};
  try { LOST = JSON.parse(localStorage.getItem('tangram-lost') || '{}') || {}; } catch (e) { LOST = {}; }
  function spara() { try { localStorage.setItem('tangram-lost', JSON.stringify(LOST)); } catch (e) { /* private mode */ } }

  var LEKTION = [
    { fig: 'Sköldpadda', bit: { t: 'S', k: 0 }, text: 'Dra den blå biten till sin plats i figuren. Den fastnar när den är nära.' },
    { fig: 'Båt', bit: { t: 'S', k: 2 }, text: 'Den här biten ligger fel håll. Tryck på den för att vrida den. Dra den sedan på plats.' },
    { fig: 'Gran', bit: { t: 'P' }, text: 'Parallellogrammen måste vändas. Tryck på den och sedan på Vänd. Dra den på plats.' },
    { fig: 'Kvadrat', alla: true, text: 'Nu alla sju bitar! Linjerna visar var de ska ligga. Alla bitar kommer från samma kvadrat.' }
  ];

  function figIndex(namn) { for (var i = 0; i < FIG.length; i++) if (FIG[i].namn === namn) return i; return 0; }

  /* the layout: shape area and tray, in units, fitted to the screen's shape */
  function layout() {
    var plan = document.getElementById('plan');
    var w = plan.clientWidth || 800, h = plan.clientHeight || 600;
    var asp = w / Math.max(h, 1);
    if (asp >= 1.15) { G.H = 9; G.W = Math.max(14.5, 9 * asp); G.liggande = true; }
    else { G.W = 9; G.H = Math.max(14, 9 / asp); G.liggande = false; }
  }

  function trayPos() {
    /* top-left of each piece's slot (k = 0, flip = 0), relative to the tray's top-left */
    var land = [[0, 0], [2.5, 0], [0, 2.6], [1.5, 4.2], [3, 4.2], [0, 4.2], [2.5, 2.6]];
    var port = [[0, 0], [2.4, 0], [4.8, 0.5], [1.4, 2.4], [2.8, 2.4], [0, 2.4], [4.2, 2.4]];
    var p = G.liggande ? land : port, tw = G.liggande ? 4.5 : 6.8, th = G.liggande ? 5.2 : 3.4;
    var x0, y0;
    if (G.liggande) { x0 = 8 + (G.W - 8 - tw) / 2; y0 = (G.H - th) / 2; }
    else { x0 = (G.W - tw) / 2; y0 = 7.9 + (G.H - 7.9 - th) / 2; }
    return p.map(function (q) { return [x0 + q[0], y0 + q[1]]; });
  }

  function oppna(i, lek) {
    G.fig = i; G.klar = false; G.vald = -1; G.tips = null; G.tipsN = {};
    layout();
    var f = FIG[i];
    var polys = f.sol.map(function (s) { return verts(s[0], s[1], s[2], s[3], s[4]); });
    var minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    polys.forEach(function (v) { v.forEach(function (p) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }); });
    var ax = G.liggande ? 0.4 : 0.4, aw = G.liggande ? 7.4 : G.W - 0.8, ay = 0.4, ah = G.liggande ? G.H - 0.8 : 7.2;
    G.ox = ax + (aw - (maxx - minx)) / 2 - minx; G.oy = ay + (ah - (maxy - miny)) / 2 - miny;
    G.mal = f.sol.map(function (s) { return { t: s[0], v: verts(s[0], s[1], s[2], s[3] + G.ox, s[4] + G.oy), sol: s }; });
    G.box = [minx + G.ox, miny + G.oy, maxx + G.ox, maxy + G.oy];
    var tp = trayPos();
    G.bitar = SET.map(function (t, j) { return { t: t, k: 0, flip: 0, dx: tp[j][0], dy: tp[j][1], las: false, farg: FARG[j] }; });
    if (lek) {
      /* the lesson: all pieces but one are laid already */
      var L = lek, saknad = -1;
      G.mal.forEach(function (m, j) {
        if (saknad < 0 && !L.alla && m.t === L.bit.t && (L.bit.k == null || m.sol[1] === L.bit.k)) saknad = j;
      });
      if (!L.alla) {
        var anv = {};
        G.mal.forEach(function (m, j) {
          if (j === saknad) return;
          for (var b = 0; b < 7; b++) {
            if (anv[b] || G.bitar[b].t !== m.t) continue;
            anv[b] = 1;
            var bit = G.bitar[b];
            bit.k = m.sol[1]; bit.flip = m.sol[2]; bit.dx = m.sol[3] + G.ox; bit.dy = m.sol[4] + G.oy; bit.las = true;
            break;
          }
        });
      }
    }
    rita();
  }

  function bitV(b) { return verts(b.t, b.k, b.flip, b.dx, b.dy); }

  /* rotate or flip a piece about its centre */
  function vrid(i, steg) {
    var b = G.bitar[i]; if (!b || b.las || G.klar) return;
    var c = centroid(bitV(b));
    b.k = (b.k + (steg || 1) + 8) % 8;
    var c2 = centroid(verts(b.t, b.k, b.flip, 0, 0));
    b.dx = c[0] - c2[0]; b.dy = c[1] - c2[1];
    V.sma('plock');
    snapp(i); rita(); koll();
  }
  function vand(i) {
    var b = G.bitar[i]; if (!b || b.las || G.klar) return;
    var c = centroid(bitV(b));
    b.flip = b.flip ? 0 : 1; b.k = (8 - b.k) % 8;
    var c2 = centroid(verts(b.t, b.k, b.flip, 0, 0));
    b.dx = c[0] - c2[0]; b.dy = c[1] - c2[1];
    V.sma('plock');
    snapp(i); rita(); koll();
  }

  /* snap: the corner nearest to a corner of the shape (or of another piece) is moved onto it */
  function snapp(i) {
    var b = G.bitar[i], v = bitV(b), best = null, bd = 0.42;
    var mal = [];
    G.mal.forEach(function (m) { mal = mal.concat(m.v); });
    G.bitar.forEach(function (o, j) { if (j !== i) mal = mal.concat(bitV(o)); });
    v.forEach(function (p) {
      mal.forEach(function (q) {
        var d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d < bd) { bd = d; best = [q[0] - p[0], q[1] - p[1]]; }
      });
    });
    if (best) { b.dx += best[0]; b.dy += best[1]; return true; }
    return false;
  }

  /* is the shape covered? (a fine grid over the shape's box) */
  function tackning() {
    var st = 0.08, bx = G.box, mal = 0, miss = 0, extra = 0, dubbel = 0;
    var bv = G.bitar.map(bitV);
    for (var y = bx[1] - 0.3 + st / 2; y < bx[3] + 0.3; y += st) {
      for (var x = bx[0] - 0.3 + st / 2; x < bx[2] + 0.3; x += st) {
        var i, inM = false, n = 0;
        for (i = 0; i < G.mal.length && !inM; i++) if (inPoly(x, y, G.mal[i].v)) inM = true;
        for (i = 0; i < bv.length; i++) if (inPoly(x, y, bv[i])) n++;
        if (inM) { mal++; if (!n) miss++; } else if (n) extra++;
        if (n > 1) dubbel++;
      }
    }
    return { mal: mal, miss: miss, extra: extra, dubbel: dubbel, fylld: mal ? 1 - miss / mal : 0 };
  }

  function koll() {
    if (G.klar) return true;
    var t = tackning();
    G.fylld = t.fylld;
    var ok = t.miss <= t.mal * 0.012 && t.extra <= t.mal * 0.012 && t.dubbel <= t.mal * 0.012;
    if (!ok) return false;
    G.klar = true; G.vald = -1;
    var f = FIG[G.fig];
    V.sma('stjarna');
    if (G.lektion >= 0) {
      prata(G.lektion < LEKTION.length - 1 ? 'Bra! Den satt.' : 'Kvadraten är klar! Nu kan du lägga vilken figur som helst.');
      V.rapport('lektion', G.lektion + 1);
    } else {
      LOST[f.namn] = 1; spara();
      prata(f.typ === 'bild' ? 'Du lade ' + artikel(f.namn) + '! Snyggt.' : 'Du lade ' + f.namn.toLowerCase().replace(/ [a-d]$/, '') + 'en! Alla sju bitar, inga hål.');
      V.rapport('runda', { figur: f.namn, tips: Object.keys(G.tipsN).length });
    }
    var n = document.getElementById('nasta');
    n.textContent = G.lektion >= 0 ? (G.lektion < LEKTION.length - 1 ? 'Nästa' : 'Välj en figur') : 'Nästa figur';
    n.classList.remove('dold');
    var pl = document.getElementById('plan'); pl.classList.add('fest'); setTimeout(function () { pl.classList.remove('fest'); }, 800);
    rita();
    return true;
  }
  function artikel(namn) {
    var ett = { 'Hus': 1 };
    return (ett[namn] ? 'ett ' : 'en ') + namn.toLowerCase();
  }

  /* Kotten's hint: first show where a piece goes, the second time lay it */
  function tips() {
    if (G.klar) return null;
    var bv = G.bitar.map(bitV), anv = {};
    var lediga = [];
    G.mal.forEach(function (m, j) {
      for (var b = 0; b < 7; b++) if (!anv[b] && G.bitar[b].t === m.t && samma(bv[b], m.v, 0.05)) { anv[b] = 1; return; }
      lediga.push(j);
    });
    if (!lediga.length) return null;
    /* prefer the big pieces first, as a person would */
    var ordn = { L: 0, M: 1, P: 2, Q: 3, S: 4 };
    lediga.sort(function (a, b) { return ordn[G.mal[a].t] - ordn[G.mal[b].t]; });
    var j = lediga[0], m = G.mal[j];
    if (G.tips === j) {
      /* lay it: the piece of that kind that is not in place */
      for (var b = 0; b < 7; b++) {
        if (anv[b] || G.bitar[b].t !== m.t || G.bitar[b].las) continue;
        var bit = G.bitar[b];
        bit.k = m.sol[1]; bit.flip = m.sol[2]; bit.dx = m.sol[3] + G.ox; bit.dy = m.sol[4] + G.oy;
        G.tips = null; G.tipsN[j] = 2;
        prata('Kotten lade ' + NAMN[m.t] + ' åt dig.');
        V.sma('plats');
        rita(); koll();
        return { lade: m.t };
      }
    }
    G.tips = j; G.tipsN[j] = 1;
    prata('Titta! ' + NAMN[m.t][0].toUpperCase() + NAMN[m.t].slice(1) + ' ska ligga där det lyser. Tryck på frågetecknet igen så lägger jag den.');
    rita();
    return { visar: m.t };
  }

  function prata(t) { document.getElementById('prat').textContent = t; V.kotte(document.getElementById('spelKotte')); }

  /* ---------------- drawing ---------------- */
  function el(tag, a, p, t) {
    var e = document.createElementNS(NS, tag);
    for (var k in a) e.setAttribute(k, a[k]);
    if (t != null) e.textContent = t;
    if (p) p.appendChild(e);
    return e;
  }
  function pts(v) { return v.map(function (p) { return p[0].toFixed(4) + ',' + p[1].toFixed(4); }).join(' '); }

  function rita() {
    var svg = document.getElementById('bord');
    svg.setAttribute('viewBox', '0 0 ' + G.W.toFixed(3) + ' ' + G.H.toFixed(3));
    svg.innerHTML = '';
    el('rect', { x: 0.1, y: 0.1, width: G.W - 0.2, height: G.H - 0.2, rx: 0.35, class: 'duk' }, svg);
    if (G.liggande) el('line', { x1: 7.9, y1: 0.5, x2: 7.9, y2: G.H - 0.5, class: 'skiljelinje' }, svg);
    else el('line', { x1: 0.5, y1: 7.7, x2: G.W - 0.5, y2: 7.7, class: 'skiljelinje' }, svg);
    var sil = el('g', { class: 'silhuett' + (G.klar ? ' klar' : '') }, svg);
    G.mal.forEach(function (m) { el('polygon', { points: pts(m.v) }, sil); });
    if (G.linjer || G.lektion >= 0) {
      var li = el('g', { class: 'linjer' }, svg);
      G.mal.forEach(function (m) { el('polygon', { points: pts(m.v) }, li); });
    }
    if (G.tips != null && G.mal[G.tips]) el('polygon', { points: pts(G.mal[G.tips].v), class: 'tipsyta' }, svg);
    G.bitar.forEach(function (b, i) {
      if (i === G.vald) return;
      ritaBit(svg, b, i);
    });
    if (G.vald >= 0) ritaBit(svg, G.bitar[G.vald], G.vald);   /* the chosen piece on top */
    var ft = document.getElementById('figurnamn');
    ft.textContent = G.lektion >= 0 ? '' : FIG[G.fig].namn + (G.klar ? ' ✓' : '');
    var verktyg = !G.klar;
    document.getElementById('vridKnapp').disabled = !verktyg || G.vald < 0;
    document.getElementById('vandKnapp').disabled = !verktyg || G.vald < 0;
  }
  function ritaBit(svg, b, i) {
    var poly = el('polygon', { points: pts(bitV(b)), class: 'bit' + (b.las ? ' last' : '') + (i === G.vald ? ' vald' : ''),
      fill: b.farg, 'data-i': i, tabindex: b.las ? -1 : 0, role: 'button', 'aria-label': NAMN[b.t] }, svg);
    return poly;
  }

  /* ---------------- touch ---------------- */
  function svgPunkt(e) {
    var svg = document.getElementById('bord'), pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    var q = pt.matrixTransform(svg.getScreenCTM().inverse());
    return [q.x, q.y];
  }
  function koppla() {
    var svg = document.getElementById('bord');
    svg.addEventListener('pointerdown', function (e) {
      var t = e.target;
      if (!t.getAttribute || t.getAttribute('data-i') == null || G.klar) return;
      var i = +t.getAttribute('data-i'), b = G.bitar[i];
      if (b.las) return;
      e.preventDefault();
      try { svg.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      var p = svgPunkt(e);
      G.drag = { i: i, x: p[0], y: p[1], dx: b.dx, dy: b.dy, t: Date.now(), flyttat: false, id: e.pointerId };
      G.vald = i;
      if (G.tips != null) { G.tips = null; }
      rita();
    });
    svg.addEventListener('pointermove', function (e) {
      var d = G.drag; if (!d || e.pointerId !== d.id) return;
      var p = svgPunkt(e), b = G.bitar[d.i];
      var mx = p[0] - d.x, my = p[1] - d.y;
      if (Math.hypot(mx, my) > 0.15) d.flyttat = true;
      if (!d.flyttat) return;
      b.dx = d.dx + mx; b.dy = d.dy + my;
      /* keep it on the table */
      var c = centroid(bitV(b));
      if (c[0] < 0.3) b.dx += 0.3 - c[0]; if (c[0] > G.W - 0.3) b.dx -= c[0] - (G.W - 0.3);
      if (c[1] < 0.3) b.dy += 0.3 - c[1]; if (c[1] > G.H - 0.3) b.dy -= c[1] - (G.H - 0.3);
      var poly = svg.querySelector('[data-i="' + d.i + '"]');
      if (poly) poly.setAttribute('points', pts(bitV(b)));
    });
    function slapp(e) {
      var d = G.drag; if (!d || e.pointerId !== d.id) return;
      G.drag = null;
      if (!d.flyttat && Date.now() - d.t < 600) { vrid(d.i, 1); return; }   /* a tap turns the piece */
      if (snapp(d.i)) V.sma('plats');
      rita(); koll();
    }
    svg.addEventListener('pointerup', slapp);
    svg.addEventListener('pointercancel', slapp);
    svg.addEventListener('keydown', function (e) {
      var t = e.target; if (!t.getAttribute || t.getAttribute('data-i') == null) return;
      var i = +t.getAttribute('data-i'); G.vald = i;
      var b = G.bitar[i], s = e.shiftKey ? 1 : 0.25;
      if (e.key === 'r' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vrid(i, 1); }
      else if (e.key === 'f') vand(i);
      else if (e.key.indexOf('Arrow') === 0) {
        e.preventDefault();
        if (e.key === 'ArrowLeft') b.dx -= s; if (e.key === 'ArrowRight') b.dx += s;
        if (e.key === 'ArrowUp') b.dy -= s; if (e.key === 'ArrowDown') b.dy += s;
        snapp(i); rita(); koll();
        var p2 = document.querySelector('#bord [data-i="' + i + '"]'); if (p2) p2.focus();
      }
    });
  }

  /* ---------------- screens ---------------- */
  function spela(i) {
    G.lektion = -1;
    V.visa('spel');
    document.getElementById('nasta').classList.add('dold');
    document.getElementById('titel').textContent = 'Tangram';
    oppna(i);
    var f = FIG[i];
    prata(f.typ === 'bild' ? 'Lägg alla sju bitarna så att de blir ' + artikel(f.namn) + '. Dra, tryck för att vrida.' :
      'Lägg alla sju bitarna så att de fyller formen. Dra, tryck för att vrida.');
  }
  function lektion(i) {
    G.lektion = i;
    V.visa('spel');
    document.getElementById('nasta').classList.add('dold');
    document.getElementById('titel').textContent = 'Lär dig · ' + (i + 1) + ' av ' + LEKTION.length;
    oppna(figIndex(LEKTION[i].fig), LEKTION[i]);
    prata(LEKTION[i].text);
  }
  function nastaFigur() {
    for (var k = 1; k <= FIG.length; k++) { var j = (G.fig + k) % FIG.length; if (!LOST[FIG[j].namn]) return j; }
    return (G.fig + 1) % FIG.length;
  }

  function ritaFigurval() {
    var lista = document.getElementById('figurer');
    lista.innerHTML = '';
    FIG.forEach(function (f, i) {
      var b = document.createElement('button');
      b.className = 'figurknapp' + (LOST[f.namn] ? ' lost' : '');
      b.setAttribute('aria-label', f.namn + (LOST[f.namn] ? ', klar' : ''));
      var polys = f.sol.map(function (s) { return verts(s[0], s[1], s[2], s[3], s[4]); });
      var mx = 0, my = 0;
      polys.forEach(function (v) { v.forEach(function (p) { mx = Math.max(mx, p[0]); my = Math.max(my, p[1]); }); });
      var s = Math.max(mx, my);
      var svg = '<svg viewBox="' + (-0.3 + (mx - s) / 2) + ' ' + (-0.3 + (my - s) / 2) + ' ' + (s + 0.6) + ' ' + (s + 0.6) + '" aria-hidden="true">' +
        polys.map(function (v) { return '<polygon points="' + pts(v) + '"/>'; }).join('') + '</svg>';
      b.innerHTML = svg + '<span>' + f.namn + (LOST[f.namn] ? ' ✓' : '') + '</span>';
      b.addEventListener('click', function () { spela(i); });
      lista.appendChild(b);
    });
  }

  function meny() {
    document.getElementById('larDig').addEventListener('click', function () { lektion(0); });
    document.getElementById('spela').addEventListener('click', function () { G.fig = FIG.length - 1; spela(nastaFigur()); });
    document.getElementById('hem').addEventListener('click', function () { G.lektion = -1; ritaFigurval(); V.visa('meny'); V.kotte(document.getElementById('menyKotte')); });
    document.getElementById('tipsKnapp').addEventListener('click', tips);
    document.getElementById('vridKnapp').addEventListener('click', function () { if (G.vald >= 0) vrid(G.vald, 1); });
    document.getElementById('vandKnapp').addEventListener('click', function () { if (G.vald >= 0) vand(G.vald); });
    document.getElementById('omstart').addEventListener('click', function () {
      if (G.lektion >= 0) lektion(G.lektion); else { oppna(G.fig); prata('Alla bitar tillbaka. Försök igen!'); }
      document.getElementById('nasta').classList.add('dold');
    });
    document.getElementById('nasta').addEventListener('click', function () {
      if (G.lektion >= 0) { if (G.lektion < LEKTION.length - 1) lektion(G.lektion + 1); else { G.lektion = -1; ritaFigurval(); V.visa('meny'); document.getElementById('figurer').scrollIntoView(); } }
      else spela(nastaFigur());
    });
    var lb = document.querySelectorAll('#linjeval .knapp');
    for (var i = 0; i < lb.length; i++) lb[i].addEventListener('click', function () {
      G.linjer = this.dataset.v === 'med';
      for (var j = 0; j < lb.length; j++) lb[j].classList.toggle('vald', lb[j] === this);
      V.sma('knapp');
    });
    window.addEventListener('resize', function () {
      if (!document.getElementById('spel').classList.contains('aktiv')) return;
      /* keep the pieces where they are relative to the shape: simplest is to lay out again only when nothing is placed */
      var was = G.liggande; layout();
      if (was !== G.liggande) { if (G.lektion >= 0) lektion(G.lektion); else oppna(G.fig); } else rita();
    });
    koppla();
    ritaFigurval();
    V.ursprung(document.getElementById('ursprung'), URSPRUNG);
    V.kotte(document.getElementById('menyKotte'));
  }
  meny();

  function skarm(p) {
    var svg = document.getElementById('bord'), pt = svg.createSVGPoint();
    pt.x = p[0]; pt.y = p[1];
    var q = pt.matrixTransform(svg.getScreenCTM());
    return [q.x, q.y];
  }
  window.__tg = {
    figures: function () { return FIG.map(function (f) { return f.namn; }); },
    start: function (i, linjer) { if (linjer != null) G.linjer = !!linjer; spela(i || 0); return this.state(); },
    lesson: function (i) { lektion(i || 0); return this.state(); },
    /* put piece i with turn k (x 45 degrees) and flip at the figure's own coordinates (dx, dy) */
    place: function (i, k, flip, dx, dy) {
      var b = G.bitar[i]; if (!b || b.las || G.klar) return false;
      b.k = k; b.flip = flip; b.dx = dx + G.ox; b.dy = dy + G.oy; G.vald = i;
      snapp(i); rita(); return koll();
    },
    /* lay every piece that is not in place as in the stored solution */
    solve: function () { var n = 0; while (!G.klar && n++ < 10) tips() && tips(); return this.state(); },
    hint: function () { return tips(); },
    turn: function (i) { G.vald = i; vrid(i, 1); return this.state(); },
    flip: function (i) { G.vald = i; vand(i); return this.state(); },
    next: function () { document.getElementById('nasta').click(); return this.state(); },
    /* screen points for a real drag: the centre of piece i, and the centre of where its kind goes */
    screenOf: function (i) { return skarm(centroid(bitV(G.bitar[i]))); },
    screenTarget: function (i) {
      var b = G.bitar[i];
      var m = G.mal.filter(function (x) { return x.t === b.t; });
      var best = m[0];
      for (var j = 0; j < m.length; j++) {
        var a = verts(b.t, b.k, b.flip, 0, 0), c1 = centroid(a), c2 = centroid(m[j].v);
        var moved = a.map(function (p) { return [p[0] - c1[0] + c2[0], p[1] - c1[1] + c2[1]]; });
        if (samma(moved, m[j].v, 0.05)) { best = m[j]; break; }
      }
      return skarm(centroid(best.v));
    },
    state: function () {
      return { figure: G.fig, name: FIG[G.fig].namn, kind: FIG[G.fig].typ, solved: G.klar, lesson: G.lektion, lines: G.linjer,
        selected: G.vald, filled: Math.round((G.fylld || tackning().fylld) * 1000) / 1000, landscape: G.liggande,
        pieces: G.bitar.map(function (b) { var c = centroid(bitV(b)); return { t: b.t, k: b.k, flip: b.flip, cx: +c[0].toFixed(3), cy: +c[1].toFixed(3), locked: b.las }; }),
        done: Object.keys(LOST), text: document.getElementById('prat').textContent, errs: window.__errs.slice() };
    }
  };
})();
