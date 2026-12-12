(function () {
  "use strict";
  var root = document.querySelector("[data-circuit]");
  if (!root) return;

  var COLS = 12, MAXQ = 5;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var S2 = Math.SQRT1_2;

  var GATES = {
    H: { label: "H", name: "Hadamard", m: [[S2, 0], [S2, 0], [S2, 0], [-S2, 0]] },
    X: { label: "X", name: "Pauli X (NOT)", m: [[0, 0], [1, 0], [1, 0], [0, 0]] },
    Y: { label: "Y", name: "Pauli Y", m: [[0, 0], [0, -1], [0, 1], [0, 0]] },
    Z: { label: "Z", name: "Pauli Z", m: [[1, 0], [0, 0], [0, 0], [-1, 0]] },
    S: { label: "S", name: "S, a quarter turn about z", m: [[1, 0], [0, 0], [0, 0], [0, 1]] },
    T: { label: "T", name: "T, an eighth turn about z", m: [[1, 0], [0, 0], [0, 0], [S2, S2]] },
    RX: { label: "R<sub>x</sub>", name: "Rotation about x", rot: "x" },
    RY: { label: "R<sub>y</sub>", name: "Rotation about y", rot: "y" },
    RZ: { label: "R<sub>z</sub>", name: "Rotation about z", rot: "z" },
    CX: { label: "CNOT", name: "Controlled NOT", two: true },
    CZ: { label: "CZ", name: "Controlled Z", two: true },
    SW: { label: "SWAP", name: "Swap two qubits", two: true },
    M: { label: "M", name: "Measurement", meas: true }
  };

  function rotM(axis, th) {
    var c = Math.cos(th / 2), s = Math.sin(th / 2);
    if (axis === "x") return [[c, 0], [0, -s], [0, -s], [c, 0]];
    if (axis === "y") return [[c, 0], [-s, 0], [s, 0], [c, 0]];
    return [[c, -s], [0, 0], [0, 0], [c, s]];
  }
  function gateMatrix(g) {
    var d = GATES[g.type];
    return d.rot ? rotM(d.rot, g.theta) : d.m;
  }

  var state = { n: 2, gates: [], step: null, armed: null, noise: false, p1: 0.01, p2: 0.03, gamma: 0.02, lambda: 0.02, ro: 0.02, shots: 1024, counts: null };
  var uid = 1;

  function Rho(n) {
    var D = 1 << n;
    this.n = n; this.D = D;
    this.re = new Float64Array(D * D); this.im = new Float64Array(D * D);
    this.re[0] = 1;
  }
  Rho.prototype.clone = function () {
    var r = new Rho(this.n); r.re.set(this.re); r.im.set(this.im); return r;
  };
  function bitOf(n, q) { return 1 << (n - 1 - q); }

  function apply1(r, q, u) {
    var D = r.D, b = bitOf(r.n, q), re = r.re, im = r.im, i, j, a, c;
    var ar = u[0][0], ai = u[0][1], br = u[1][0], bi = u[1][1], cr = u[2][0], ci = u[2][1], dr = u[3][0], di = u[3][1];
    for (i = 0; i < D; i++) {
      if (i & b) continue;
      var i1 = i | b;
      for (j = 0; j < D; j++) {
        a = i * D + j; c = i1 * D + j;
        var xr = re[a], xi = im[a], yr = re[c], yi = im[c];
        re[a] = ar * xr - ai * xi + br * yr - bi * yi; im[a] = ar * xi + ai * xr + br * yi + bi * yr;
        re[c] = cr * xr - ci * xi + dr * yr - di * yi; im[c] = cr * xi + ci * xr + dr * yi + di * yr;
      }
    }
    for (j = 0; j < D; j++) {
      if (j & b) continue;
      var j1 = j | b;
      for (i = 0; i < D; i++) {
        a = i * D + j; c = i * D + j1;
        var pr = re[a], pi = im[a], qr = re[c], qi = im[c];
        re[a] = pr * ar + pi * ai + qr * br + qi * bi; im[a] = pi * ar - pr * ai + qi * br - qr * bi;
        re[c] = pr * cr + pi * ci + qr * dr + qi * di; im[c] = pi * cr - pr * ci + qi * dr - qr * di;
      }
    }
  }

  function permute(r, f) {
    var D = r.D, re = new Float64Array(D * D), im = new Float64Array(D * D), i, j, k, ph;
    var map = new Int32Array(D), sg = new Float64Array(D);
    for (i = 0; i < D; i++) { var o = f(i); map[i] = o[0]; sg[i] = o[1]; }
    for (i = 0; i < D; i++) for (j = 0; j < D; j++) {
      k = map[i] * D + map[j]; ph = sg[i] * sg[j];
      re[k] = ph * r.re[i * D + j]; im[k] = ph * r.im[i * D + j];
    }
    r.re = re; r.im = im;
  }
  function apply2(r, g) {
    var bc = bitOf(r.n, g.q), bt = bitOf(r.n, g.t);
    if (g.type === "CX") permute(r, function (i) { return [(i & bc) ? i ^ bt : i, 1]; });
    else if (g.type === "CZ") permute(r, function (i) { return [i, ((i & bc) && (i & bt)) ? -1 : 1]; });
    else permute(r, function (i) { var x = !!(i & bc), y = !!(i & bt); return [x === y ? i : i ^ bc ^ bt, 1]; });
  }

  function kraus(r, q, ks) {
    var acc = null;
    ks.forEach(function (k) {
      var c = r.clone(); apply1(c, q, k);
      if (!acc) acc = c; else for (var i = 0; i < acc.re.length; i++) { acc.re[i] += c.re[i]; acc.im[i] += c.im[i]; }
    });
    r.re = acc.re; r.im = acc.im;
  }
  function depol(r, q, p) {
    if (p <= 0) return;
    var a = Math.sqrt(1 - p), b = Math.sqrt(p / 3);
    kraus(r, q, [[[a, 0], [0, 0], [0, 0], [a, 0]], [[0, 0], [b, 0], [b, 0], [0, 0]], [[0, 0], [0, -b], [0, b], [0, 0]], [[b, 0], [0, 0], [0, 0], [-b, 0]]]);
  }
  function ampDamp(r, q, g) {
    if (g <= 0) return;
    kraus(r, q, [[[1, 0], [0, 0], [0, 0], [Math.sqrt(1 - g), 0]], [[0, 0], [Math.sqrt(g), 0], [0, 0], [0, 0]]]);
  }
  function phaseDamp(r, q, l) {
    if (l <= 0) return;
    kraus(r, q, [[[1, 0], [0, 0], [0, 0], [Math.sqrt(1 - l), 0]], [[0, 0], [0, 0], [0, 0], [Math.sqrt(l), 0]]]);
  }
  function measure(r, q) {
    kraus(r, q, [[[1, 0], [0, 0], [0, 0], [0, 0]], [[0, 0], [0, 0], [0, 0], [1, 0]]]);
  }

  function lastCol() {
    var m = -1; state.gates.forEach(function (g) { if (g.col > m) m = g.col; }); return m;
  }

  function simulate() {
    var n = state.n, r = new Rho(n), out = [r.clone()], L = lastCol();
    for (var c = 0; c <= L; c++) {
      var col = state.gates.filter(function (g) { return g.col === c; });
      col.forEach(function (g) {
        var d = GATES[g.type];
        if (d.two) { apply2(r, g); if (state.noise) { depol(r, g.q, state.p2); depol(r, g.t, state.p2); } }
        else if (d.meas) measure(r, g.q);
        else { apply1(r, g.q, gateMatrix(g)); if (state.noise) depol(r, g.q, state.p1); }
      });
      if (state.noise) for (var q = 0; q < n; q++) { ampDamp(r, q, state.gamma); phaseDamp(r, q, state.lambda); }
      out.push(r.clone());
    }
    return out;
  }

  function bloch(r, q) {
    var D = r.D, b = bitOf(r.n, q), x = 0, y = 0, z = 0;
    for (var i = 0; i < D; i++) {
      var d = r.re[i * D + i];
      if (i & b) z -= d; else { z += d; var k = i * D + (i | b); x += 2 * r.re[k]; y -= 2 * r.im[k]; }
    }
    return [x, y, z];
  }
  function probs(r) {
    var D = r.D, p = new Float64Array(D), i;
    for (i = 0; i < D; i++) p[i] = Math.max(0, r.re[i * D + i]);
    if (state.noise && state.ro > 0) {
      for (var q = 0; q < r.n; q++) {
        var b = bitOf(r.n, q), np = new Float64Array(D);
        for (i = 0; i < D; i++) { np[i] += (1 - state.ro) * p[i]; np[i ^ b] += state.ro * p[i]; }
        p = np;
      }
    }
    return p;
  }
  function purity(r) {
    var s = 0; for (var i = 0; i < r.re.length; i++) s += r.re[i] * r.re[i] + r.im[i] * r.im[i]; return s;
  }
  function label(i, n) { var s = ""; for (var q = 0; q < n; q++) s += (i & bitOf(n, q)) ? "1" : "0"; return s; }

  function fmtNum(v) {
    var s = Math.abs(v) < 5e-4 ? "0" : v.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
    return s.replace("-", "−");
  }
  function ket(r) {
    if (purity(r) < 0.999) return null;
    var D = r.D, j = 0, i;
    for (i = 1; i < D; i++) if (r.re[i * D + i] > r.re[j * D + j]) j = i;
    var nrm = Math.sqrt(r.re[j * D + j]), terms = [];
    for (i = 0; i < D; i++) {
      var ar = r.re[i * D + j] / nrm, ai = r.im[i * D + j] / nrm;
      if (ar * ar + ai * ai < 1e-6) continue;
      var c;
      if (Math.abs(ai) < 5e-4) c = fmtNum(ar);
      else if (Math.abs(ar) < 5e-4) c = fmtNum(ai) + "<i>i</i>";
      else c = "(" + fmtNum(ar) + (ai < 0 ? " − " : " + ") + fmtNum(Math.abs(ai)) + "<i>i</i>)";
      terms.push({ c: c, k: label(i, r.n) });
    }
    return terms.map(function (t, ix) {
      var c = t.c;
      if (ix > 0) c = c.charAt(0) === "−" ? " − " + c.slice(1) : " + " + c;
      return c + "|" + t.k + "⟩";
    }).join("");
  }

  var grid = root.querySelector("[data-grid]"), palette = root.querySelector("[data-palette]");
  var spheres = root.querySelector("[data-spheres]"), hist = root.querySelector("[data-hist]");
  var stepIn = root.querySelector("[data-step]"), stepOut = root.querySelector("[data-step-out]");
  var ketOut = root.querySelector("[data-ket]"), pop = root.querySelector("[data-pop]");
  var live = root.querySelector("[data-live]");
  var results = [], shown = [], anim = null, cell = 56;

  function cellSize() {
    var c = parseFloat(getComputedStyle(grid).getPropertyValue("--cell")); return c > 0 ? c : 56;
  }

  function occupied(col, q, skip) {
    return state.gates.some(function (g) {
      if (g === skip || g.col !== col) return false;
      var two = GATES[g.type].two, lo = two ? Math.min(g.q, g.t) : g.q, hi = two ? Math.max(g.q, g.t) : g.q;
      return q >= lo && q <= hi;
    });
  }
  function spanFree(col, a, b, skip) {
    for (var q = Math.min(a, b); q <= Math.max(a, b); q++) if (occupied(col, q, skip)) return false;
    return true;
  }
  function place(type, col, q, g) {
    var d = GATES[type];
    if (d.two) {
      if (state.n < 2) return false;
      var t = g ? g.t + (q - g.q) : (q + 1 < state.n ? q + 1 : q - 1);
      if (t < 0 || t >= state.n || t === q) t = q + 1 < state.n ? q + 1 : q - 1;
      if (!spanFree(col, q, t, g)) return false;
      if (g) { g.col = col; g.q = q; g.t = t; } else state.gates.push({ id: uid++, type: type, col: col, q: q, t: t });
    } else {
      if (occupied(col, q, g)) return false;
      if (g) { g.col = col; g.q = q; } else state.gates.push({ id: uid++, type: type, col: col, q: q, theta: Math.PI / 2 });
    }
    return true;
  }

  function drawGrid() {
    cell = cellSize();
    grid.style.width = (cell * (COLS + 1)) + "px";
    grid.style.height = (cell * state.n) + "px";
    var h = "";
    for (var q = 0; q < state.n; q++) {
      h += '<div class="qc-wire" style="top:' + (q * cell + cell / 2) + 'px;left:' + cell + 'px"></div>';
      h += '<div class="qc-qlabel" style="top:' + (q * cell) + 'px;height:' + cell + 'px;width:' + cell + 'px"><span>q<sub>' + q + '</sub> <span class="qc-k0">|0⟩</span></span></div>';
    }
    var sv = state.step === null ? lastCol() + 1 : state.step;
    if (lastCol() >= 0 && sv <= lastCol()) h += '<div class="qc-playhead" style="left:' + ((sv + 1) * cell) + 'px;height:' + (state.n * cell) + 'px;width:' + cell + 'px"></div>';
    state.gates.forEach(function (g) {
      var d = GATES[g.type], x = (g.col + 1) * cell;
      if (d.two) {
        var lo = Math.min(g.q, g.t), hi = Math.max(g.q, g.t);
        h += '<div class="qc-g2" data-id="' + g.id + '" style="left:' + x + 'px;top:' + (lo * cell) + 'px;width:' + cell + 'px;height:' + ((hi - lo + 1) * cell) + 'px" title="' + d.name + '">';
        h += '<span class="qc-line" style="top:' + ((Math.min(g.q, g.t) - lo) * cell + cell / 2) + 'px;height:' + ((hi - lo) * cell) + 'px"></span>';
        var cy = (g.q - lo) * cell, ty = (g.t - lo) * cell;
        if (g.type === "CX") h += '<span class="qc-ctrl" data-part="c" style="top:' + cy + 'px"></span><span class="qc-targ" data-part="t" style="top:' + ty + 'px" title="Drag to another wire"></span>';
        else if (g.type === "CZ") h += '<span class="qc-ctrl" data-part="c" style="top:' + cy + 'px"></span><span class="qc-ctrl" data-part="t" style="top:' + ty + 'px" title="Drag to another wire"></span>';
        else h += '<span class="qc-swap" data-part="c" style="top:' + cy + 'px"></span><span class="qc-swap" data-part="t" style="top:' + ty + 'px" title="Drag to another wire"></span>';
        h += "</div>";
      } else {
        var lab = '<span class="qc-gl">' + d.label + "</span>";
        if (d.rot) lab += '<small>' + angleText(g.theta) + "</small>";
        h += '<button type="button" class="qc-g qc-' + g.type.toLowerCase() + (d.rot ? " qc-rot" : "") + '" data-id="' + g.id + '" style="left:' + x + 'px;top:' + (g.q * cell) + 'px;width:' + cell + 'px;height:' + cell + 'px" title="' + d.name + '" aria-label="' + d.name + " on qubit " + g.q + ", step " + (g.col + 1) + '">' + lab + "</button>";
      }
    });
    if (state.armed) {
      for (var c = 0; c < COLS; c++) for (var r = 0; r < state.n; r++)
        if (!occupied(c, r)) h += '<button type="button" class="qc-slot" data-col="' + c + '" data-q="' + r + '" style="left:' + ((c + 1) * cell) + 'px;top:' + (r * cell) + 'px;width:' + cell + 'px;height:' + cell + 'px" aria-label="Place on qubit ' + r + ', step ' + (c + 1) + '"></button>';
    }
    grid.innerHTML = h;
  }

  function angleText(th) {
    var k = Math.round(th / (Math.PI / 8));
    var names = { 0: "0", 1: "π/8", 2: "π/4", 3: "3π/8", 4: "π/2", 5: "5π/8", 6: "3π/4", 7: "7π/8", 8: "π", 12: "3π/2", 16: "2π" };
    return names[k] || (k + "π/8");
  }

  function drawSpheres(vecs) {
    var cvs = spheres.querySelectorAll("canvas");
    vecs.forEach(function (v, q) { drawBloch(cvs[q], v); });
    spheres.querySelectorAll("[data-len]").forEach(function (el, q) {
      var L = Math.sqrt(vecs[q][0] * vecs[q][0] + vecs[q][1] * vecs[q][1] + vecs[q][2] * vecs[q][2]);
      el.textContent = (L > 0.999 ? "1" : L.toFixed(2));
    });
  }

  function proj(v, R, cx, cy) {
    var ph = 0.62, el = 0.32;
    var sx = v[1] * Math.cos(ph) - v[0] * Math.sin(ph), d = v[0] * Math.cos(ph) + v[1] * Math.sin(ph);
    return [cx + R * sx, cy - R * (v[2] * Math.cos(el) - d * Math.sin(el)), d];
  }
  function drawBloch(c, v) {
    var dpr = window.devicePixelRatio || 1, w = c.clientWidth || 150, h = w;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    var x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    var R = w * 0.36, cx = w / 2, cy = h / 2 + 2, t, p;
    var g = x.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#dbe6f3");
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 2 * Math.PI); x.fill();
    x.strokeStyle = "#8aa2bf"; x.lineWidth = 1; x.stroke();
    function ring(f, dashBack) {
      for (var pass = 0; pass < 2; pass++) {
        x.beginPath(); var started = false;
        for (t = 0; t <= 96; t++) {
          var a = t / 96 * 2 * Math.PI; p = proj(f(a), R, cx, cy);
          var front = p[2] >= 0;
          if ((pass === 0) !== front) { started = false; continue; }
          if (!started) { x.moveTo(p[0], p[1]); started = true; } else x.lineTo(p[0], p[1]);
        }
        x.setLineDash(pass === 0 && dashBack ? [3, 3] : []);
        x.strokeStyle = pass === 0 ? "#a9bbd1" : "#7a93b2"; x.stroke();
      }
      x.setLineDash([]);
    }
    ring(function (a) { return [Math.cos(a), Math.sin(a), 0]; }, true);
    ring(function (a) { return [Math.cos(a), 0, Math.sin(a)]; }, true);
    x.font = "600 11px system-ui, sans-serif"; x.fillStyle = "#33496a"; x.textAlign = "center"; x.textBaseline = "middle";
    [[[0, 0, 1], "|0⟩", 0, -11], [[0, 0, -1], "|1⟩", 0, 12], [[1, 0, 0], "x", -6, 6], [[0, 1, 0], "y", 9, 0]].forEach(function (a) {
      var s = proj(a[0], R, cx, cy), e = proj(a[0].map(function (u) { return u * 1.0; }), R, cx, cy);
      x.strokeStyle = "#b9c8da"; x.beginPath(); var o = proj([0, 0, 0], R, cx, cy); x.moveTo(o[0], o[1]); x.lineTo(e[0], e[1]); x.stroke();
      x.fillText(a[1], s[0] + a[2], s[1] + a[3]);
    });
    var o2 = proj([0, 0, 0], R, cx, cy), tip = proj(v, R, cx, cy), L = Math.hypot(v[0], v[1], v[2]);
    var sh = proj([v[0], v[1], 0], R, cx, cy);
    x.setLineDash([2, 3]); x.strokeStyle = "rgba(11,79,156,.45)"; x.beginPath(); x.moveTo(o2[0], o2[1]); x.lineTo(sh[0], sh[1]); x.lineTo(tip[0], tip[1]); x.stroke(); x.setLineDash([]);
    x.strokeStyle = "#0b4f9c"; x.lineWidth = 2.6; x.beginPath(); x.moveTo(o2[0], o2[1]); x.lineTo(tip[0], tip[1]); x.stroke();
    if (L > 0.03) {
      var ang = Math.atan2(tip[1] - o2[1], tip[0] - o2[0]), hl = Math.min(9, 4 + L * 6);
      x.fillStyle = "#0b4f9c"; x.beginPath(); x.moveTo(tip[0], tip[1]);
      x.lineTo(tip[0] - hl * Math.cos(ang - 0.45), tip[1] - hl * Math.sin(ang - 0.45));
      x.lineTo(tip[0] - hl * Math.cos(ang + 0.45), tip[1] - hl * Math.sin(ang + 0.45)); x.fill();
    }
    x.fillStyle = "#b6862c"; x.beginPath(); x.arc(tip[0], tip[1], 3.2, 0, 2 * Math.PI); x.fill();
    x.fillStyle = "#33496a"; x.beginPath(); x.arc(o2[0], o2[1], 1.8, 0, 2 * Math.PI); x.fill();
  }

  function buildSpheres() {
    var h = "";
    for (var q = 0; q < state.n; q++) h += '<figure class="qc-sphere"><canvas role="img" aria-label="Bloch sphere of qubit ' + q + '"></canvas><figcaption>q<sub>' + q + '</sub>, length <span data-len>1</span></figcaption></figure>';
    spheres.innerHTML = h;
  }

  function drawHist(p) {
    var D = p.length, h = "", n = state.n;
    hist.style.setProperty("--bars", D);
    hist.classList.toggle("tight", n >= 4);
    for (var i = 0; i < D; i++) {
      var c = state.counts ? state.counts[i] / state.shots : null;
      h += '<div class="qc-bar" title="|' + label(i, n) + '⟩: probability ' + p[i].toFixed(3) + (c !== null ? ", measured " + c.toFixed(3) : "") + '">' +
        '<span class="qc-fill" style="height:' + (p[i] * 100).toFixed(2) + '%"></span>' +
        (c !== null ? '<span class="qc-mark" style="bottom:' + (c * 100).toFixed(2) + '%"></span>' : "") +
        '<span class="qc-pv" style="bottom:calc(' + (p[i] * 100).toFixed(2) + '% + 3px)">' + (p[i] >= 0.005 ? Math.round(p[i] * 100) + "%" : "") + '</span>' +
        '<span class="qc-bl">' + label(i, n) + "</span></div>";
    }
    hist.innerHTML = h;
  }

  function sample(p) {
    var cnt = new Array(p.length).fill(0), cum = [], s = 0, i;
    for (i = 0; i < p.length; i++) { s += p[i]; cum.push(s); }
    for (var k = 0; k < state.shots; k++) {
      var u = Math.random() * s, lo = 0, hi = p.length - 1;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (cum[mid] < u) lo = mid + 1; else hi = mid; }
      cnt[lo]++;
    }
    return cnt;
  }

  function currentIndex() {
    var L = lastCol() + 1; return state.step === null ? L : Math.min(state.step, L);
  }

  function render(animate) {
    results = simulate();
    var L = lastCol() + 1;
    stepIn.max = Math.max(L, 0);
    var k = currentIndex();
    stepIn.value = k;
    stepOut.textContent = L === 0 ? "empty circuit" : (k === L ? "after the last step" : (k === 0 ? "before the first step" : "after step " + k + " of " + L));
    drawGrid();
    var r = results[k], target = [];
    for (var q = 0; q < state.n; q++) target.push(bloch(r, q));
    var kt = ket(r);
    ketOut.innerHTML = kt ? "State: " + kt : "The state is mixed (purity " + purity(r).toFixed(3) + "), so it has no single wave function. The histogram still gives the probabilities.";
    drawHist(probs(r));
    tween(target, animate && !reduced);
  }

  function tween(target, animate) {
    if (anim) cancelAnimationFrame(anim);
    if (!animate || shown.length !== target.length) { shown = target; drawSpheres(shown); return; }
    var from = shown.map(function (v) { return v.slice(); }), t0 = performance.now(), dur = 450;
    (function f(now) {
      var s = Math.min(1, (now - t0) / dur), e = s < 0.5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2;
      shown = from.map(function (a, i) { return [0, 1, 2].map(function (j) { return a[j] + (target[i][j] - a[j]) * e; }); });
      drawSpheres(shown);
      if (s < 1) anim = requestAnimationFrame(f); else anim = null;
    })(t0);
  }

  function changed() {
    state.counts = null; state.step = null; closePop();
    render(true);
  }

  function gridPos(cx, cy) {
    var b = grid.getBoundingClientRect(), col = Math.floor((cx - b.left) / cell) - 1, q = Math.floor((cy - b.top) / cell);
    if (col < 0 || col >= COLS || q < 0 || q >= state.n) return null;
    return { col: col, q: q };
  }

  var drag = null;
  function startDrag(e, info) {
    drag = info; drag.x0 = e.clientX; drag.y0 = e.clientY; drag.moved = false;
    window.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp); window.addEventListener("pointercancel", onCancel);
  }
  function ghost(type) {
    var el = document.createElement("div"); el.className = "qc-ghost"; el.innerHTML = GATES[type].label; document.body.appendChild(el); return el;
  }
  function onMove(e) {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
    if (!drag.moved) {
      drag.moved = true; closePop();
      if (drag.kind !== "retarget") drag.el = ghost(drag.type);
      root.classList.add("dragging");
    }
    e.preventDefault();
    if (drag.kind === "retarget") {
      var p = gridPos(e.clientX, e.clientY), g = drag.gate;
      if (p && p.q !== g.q) {
        var old = g.t; g.t = p.q;
        if (!spanFree(g.col, g.q, g.t, g)) g.t = old; else if (old !== g.t) { drawGrid(); }
      }
      return;
    }
    drag.el.style.left = e.clientX + "px"; drag.el.style.top = e.clientY + "px";
    var pos = gridPos(e.clientX, e.clientY), hi = grid.querySelector(".qc-hover");
    if (hi) hi.remove();
    if (pos) {
      var d = document.createElement("div"); d.className = "qc-hover";
      d.style.left = ((pos.col + 1) * cell) + "px"; d.style.top = (pos.q * cell) + "px"; d.style.width = d.style.height = cell + "px";
      grid.appendChild(d);
    }
  }
  function onUp(e) {
    var d = drag; cleanup();
    if (!d) return;
    if (!d.moved) { if (d.click) d.click(); return; }
    if (d.kind === "retarget") { changed(); return; }
    var pos = gridPos(e.clientX, e.clientY);
    if (d.kind === "new") {
      if (pos && place(d.type, pos.col, pos.q)) { say(GATES[d.type].name + " placed on qubit " + pos.q); changed(); }
    } else if (d.kind === "move") {
      if (!pos) { remove(d.gate); return; }
      if (place(d.gate.type, pos.col, pos.q, d.gate)) changed(); else drawGrid();
    }
  }
  function onCancel() { cleanup(); drawGrid(); }
  function cleanup() {
    window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); window.removeEventListener("pointercancel", onCancel);
    if (drag && drag.el) drag.el.remove();
    var hi = grid.querySelector(".qc-hover"); if (hi) hi.remove();
    root.classList.remove("dragging");
    drag = null;
  }
  function remove(g) {
    state.gates = state.gates.filter(function (x) { return x !== g; });
    say(GATES[g.type].name + " removed"); changed();
  }
  function say(t) { if (live) live.textContent = t; }

  palette.addEventListener("pointerdown", function (e) {
    var b = e.target.closest("[data-gate]"); if (!b) return;
    e.preventDefault();
    var type = b.getAttribute("data-gate");
    startDrag(e, { kind: "new", type: type, click: function () { arm(type); } });
  });
  palette.addEventListener("keydown", function (e) {
    var b = e.target.closest("[data-gate]");
    if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); arm(b.getAttribute("data-gate")); }
  });
  function arm(type) {
    state.armed = state.armed === type ? null : type;
    palette.querySelectorAll("[data-gate]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-gate") === state.armed ? "true" : "false"); });
    root.classList.toggle("armed", !!state.armed);
    drawGrid();
    if (state.armed) say(GATES[type].name + " selected. Choose a place on the circuit.");
  }

  grid.addEventListener("pointerdown", function (e) {
    var slot = e.target.closest(".qc-slot");
    if (slot) return;
    var part = e.target.closest("[data-part='t']"), g2 = e.target.closest(".qc-g2"), g1 = e.target.closest(".qc-g");
    var el = g2 || g1; if (!el) return;
    e.preventDefault();
    var g = state.gates.filter(function (x) { return x.id === +el.getAttribute("data-id"); })[0];
    if (part && g2) startDrag(e, { kind: "retarget", gate: g, click: function () { openPop(g, el); } });
    else startDrag(e, { kind: "move", type: g.type, gate: g, click: function () { openPop(g, el); } });
  });
  grid.addEventListener("click", function (e) {
    var slot = e.target.closest(".qc-slot");
    if (slot && state.armed) {
      var col = +slot.getAttribute("data-col"), q = +slot.getAttribute("data-q");
      if (place(state.armed, col, q)) { say(GATES[state.armed].name + " placed on qubit " + q); changed(); }
    }
  });
  grid.addEventListener("keydown", function (e) {
    var el = e.target.closest(".qc-g"); if (!el) return;
    var g = state.gates.filter(function (x) { return x.id === +el.getAttribute("data-id"); })[0];
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(g); }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPop(g, el); }
  });

  var popGate = null;
  function openPop(g, el) {
    popGate = g;
    var d = GATES[g.type], h = "<p><b>" + d.name + "</b></p>";
    if (d.rot) h += '<label>Angle <output>' + angleText(g.theta) + '</output><input type="range" min="0" max="16" step="1" value="' + Math.round(g.theta / (Math.PI / 8)) + '" data-angle aria-label="Rotation angle in steps of π/8"></label>';
    if (d.two) h += '<button type="button" class="btn-line" data-flip>' + (g.type === "CX" ? "Swap control and target" : "Move the lower end down") + "</button>";
    h += '<button type="button" class="btn-line" data-del>Remove</button>';
    pop.innerHTML = h; pop.hidden = false;
    var b = el.getBoundingClientRect(), rb = root.getBoundingClientRect();
    pop.style.left = Math.max(0, Math.min(b.left - rb.left, rb.width - 240)) + "px";
    pop.style.top = (b.bottom - rb.top + 6) + "px";
    var a = pop.querySelector("[data-angle]");
    if (a) a.addEventListener("input", function () { g.theta = a.value * Math.PI / 8; pop.querySelector("output").textContent = angleText(g.theta); state.counts = null; render(true); });
    var fl = pop.querySelector("[data-flip]");
    if (fl) fl.addEventListener("click", function () {
      if (g.type === "CX") { var t = g.q; g.q = g.t; g.t = t; }
      else { var hi = Math.max(g.q, g.t), lo = Math.min(g.q, g.t), nh = hi + 1 < state.n ? hi + 1 : lo + 1; if (nh === hi || !spanFree(g.col, lo, nh, g)) return; if (g.q === hi) g.q = nh; else g.t = nh; }
      changed();
    });
    pop.querySelector("[data-del]").addEventListener("click", function () { remove(g); });
    (pop.querySelector("input,button") || pop).focus();
  }
  function closePop() { pop.hidden = true; popGate = null; }
  document.addEventListener("pointerdown", function (e) { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest(".qc-g,.qc-g2")) closePop(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { closePop(); if (state.armed) arm(state.armed); } });

  stepIn.addEventListener("input", function () { state.step = +stepIn.value; stopPlay(); render(true); });
  var playBtn = root.querySelector("[data-play]"), playT = null;
  function stopPlay() { if (playT) { clearInterval(playT); playT = null; playBtn.textContent = "Play step by step"; playBtn.setAttribute("aria-pressed", "false"); } }
  playBtn.addEventListener("click", function () {
    if (playT) { stopPlay(); return; }
    var L = lastCol() + 1; if (L === 0) return;
    state.step = 0; render(false);
    playBtn.textContent = "Stop"; playBtn.setAttribute("aria-pressed", "true");
    playT = setInterval(function () {
      if (state.step >= L) { stopPlay(); state.step = null; render(false); return; }
      state.step++; render(true);
    }, reduced ? 1200 : 900);
  });

  var nSel = root.querySelector("[data-nq]");
  nSel.addEventListener("change", function () {
    state.n = +nSel.value;
    state.gates = state.gates.filter(function (g) { return g.q < state.n && (!GATES[g.type].two || g.t < state.n); });
    buildSpheres(); shown = []; changed();
  });

  root.querySelector("[data-clear]").addEventListener("click", function () { state.gates = []; stopPlay(); changed(); say("Circuit cleared"); });

  var noiseBox = root.querySelector("[data-noise]"), noisePanel = root.querySelector("[data-noise-panel]");
  noiseBox.addEventListener("change", function () { state.noise = noiseBox.checked; noisePanel.hidden = !state.noise; changed(); });
  root.querySelectorAll("[data-par]").forEach(function (inp) {
    var out = inp.parentNode.querySelector("output");
    function upd() { state[inp.getAttribute("data-par")] = inp.value / 100; out.textContent = (+inp.value).toFixed(1) + "%"; }
    upd();
    inp.addEventListener("input", function () { upd(); state.counts = null; render(false); });
  });

  var shotsSel = root.querySelector("[data-shots]");
  root.querySelector("[data-run]").addEventListener("click", function () {
    state.shots = +shotsSel.value;
    var r = results[currentIndex()]; state.counts = sample(probs(r));
    drawHist(probs(r));
    say("Ran " + state.shots + " shots");
  });

  var PRESETS = {
    plus: { n: 1, g: [["H", 0, 0]] },
    interf: { n: 1, g: [["H", 0, 0], ["Z", 1, 0], ["H", 2, 0]] },
    bell: { n: 2, g: [["H", 0, 0], ["CX", 1, 0, 1]] },
    bellm: { n: 2, g: [["H", 0, 0], ["CX", 1, 0, 1], ["M", 2, 0]] },
    ghz: { n: 3, g: [["H", 0, 0], ["CX", 1, 0, 1], ["CX", 2, 1, 2]] },
    rabi: { n: 1, g: [["RX", 0, 0], ["RX", 1, 0], ["RX", 2, 0], ["RX", 3, 0]] }
  };
  root.querySelector("[data-presets]").addEventListener("click", function (e) {
    var b = e.target.closest("[data-preset]"); if (!b) return;
    var p = PRESETS[b.getAttribute("data-preset")];
    stopPlay();
    state.n = p.n; nSel.value = p.n;
    state.gates = p.g.map(function (a) {
      var g = { id: uid++, type: a[0], col: a[1], q: a[2] };
      if (GATES[a[0]].two) g.t = a[3]; else g.theta = a[0] === "RX" ? Math.PI / 4 : Math.PI / 2;
      return g;
    });
    buildSpheres(); shown = []; changed();
    say(b.textContent + " loaded");
  });

  window.addEventListener("resize", function () { var c = cellSize(); if (c !== cell) render(false); else drawSpheres(shown); });

  buildSpheres();
  state.gates = [{ id: uid++, type: "H", col: 0, q: 0, theta: Math.PI / 2 }, { id: uid++, type: "CX", col: 1, q: 0, t: 1 }];
  render(false);
})();
