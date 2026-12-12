(function () {
  var app = document.querySelector("[data-mie]");
  if (!app || !window.Mie) return;
  var M = window.Mie, MAT = window.MIE_MATERIALS;
  var $ = function (s) { return app.querySelector(s); };
  var el = {
    material: $("#mie-material"), n: $("#mie-n"), k: $("#mie-k"), custom: $("[data-custom]"),
    dR: $("#mie-d-range"), d: $("#mie-d"), medium: $("#mie-medium"), nm: $("#mie-nm"), mediumCustom: $("[data-medium-custom]"),
    lmin: $("#mie-lmin"), lmax: $("#mie-lmax"), lR: $("#mie-l-range"), l: $("#mie-l"),
    unitQ: $("#mie-unit-q"), source: $("[data-source]"), warn: $("[data-warn]"), readout: $("[data-readout]"),
    spec: $("#mie-spec"), multi: $("#mie-multi"), polar: $("#mie-polar"), csv: $("[data-csv]")
  };
  var COLORS = { sca: "#0b4f9c", abs: "#b6862c", ext: "#0b1f3a", ED: "#1f5fbf", MD: "#d9822b", EQ: "#2e8b57", MQ: "#7b4fb3", rest: "#8a5a44" };

  Object.keys(MAT).forEach(function (key) {
    var o = document.createElement("option"); o.value = key; o.textContent = MAT[key].name; el.material.appendChild(o);
  });
  var oc = document.createElement("option"); oc.value = "custom"; oc.textContent = "Custom refractive index"; el.material.appendChild(oc);
  el.material.value = "Au";

  function rangeOf(key) {
    var m = MAT[key];
    if (m.data) return [m.data[0][0], m.data[m.data.length - 1][0]];
    return m.range;
  }
  function nk(key, lam) {
    if (key === "custom") return [parseFloat(el.n.value) || 1, Math.max(0, parseFloat(el.k.value) || 0)];
    var m = MAT[key], r = rangeOf(key);
    if (lam < r[0] - 1e-9 || lam > r[1] + 1e-9) return null;
    if (m.formula) {
      var L = lam / 1000, L2 = L * L, n2;
      if (m.formula === "devore") n2 = 5.913 + 0.2441 / (L2 - 0.0803);
      else n2 = 1 + 0.6961663 * L2 / (L2 - 0.0684043 * 0.0684043) + 0.4079426 * L2 / (L2 - 0.1162414 * 0.1162414) + 0.8974794 * L2 / (L2 - 9.896161 * 9.896161);
      return [Math.sqrt(n2), 0];
    }
    var d = m.data, lo = 0, hi = d.length - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (d[mid][0] <= lam) lo = mid; else hi = mid; }
    var t = (lam - d[lo][0]) / ((d[hi][0] - d[lo][0]) || 1);
    return [d[lo][1] + t * (d[hi][1] - d[lo][1]), d[lo][2] + t * (d[hi][2] - d[lo][2])];
  }
  function mediumIndex() {
    var v = el.medium.value;
    return v === "custom" ? Math.max(1, parseFloat(el.nm.value) || 1) : parseFloat(v);
  }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  function sup(e) { return String(e).replace(/-/g, "−").replace(/\d/g, function (c) { return "⁰¹²³⁴⁵⁶⁷⁸⁹".charAt(+c); }); }
  function fmt(v, digits) {
    if (v === null || !isFinite(v)) return "–";
    if (v === 0) return "0";
    var a = Math.abs(v);
    if (a >= 1000 && a < 1e6) return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    if (a >= 0.01 && a < 1e5) return v.toPrecision(digits || 4).replace(/\.?0+$/, function (s) { return s.indexOf(".") >= 0 ? "" : s; });
    var e = Math.floor(Math.log10(a)), mant = v / Math.pow(10, e);
    return mant.toFixed(2) + "×10" + sup(e);
  }
  function niceTicks(lo, hi, n) {
    var span = hi - lo || 1, step = Math.pow(10, Math.floor(Math.log10(span / n))), err = n / span * step;
    if (err <= 0.15) step *= 10; else if (err <= 0.35) step *= 5; else if (err <= 0.75) step *= 2;
    var t = [], s = Math.ceil(lo / step) * step;
    for (var v = s; v <= hi + step * 1e-6; v += step) t.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return t;
  }
  function tickLabel(v, maxAbs) {
    if (v === 0) return "0";
    if (maxAbs >= 1e4 || maxAbs < 0.01) {
      var e = Math.floor(Math.log10(maxAbs)), m = v / Math.pow(10, e);
      return (Math.round(m * 100) / 100) + "×10" + sup(e);
    }
    return String(Math.round(v * 1000) / 1000);
  }

  function setupCanvas(c) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), r = c.getBoundingClientRect();
    var w = Math.max(200, Math.round(r.width)), h = Math.round(r.height || w * 0.6);
    if (c.width !== w * dpr || c.height !== h * dpr) { c.width = w * dpr; c.height = h * dpr; }
    var ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }

  function lineChart(c, opt) {
    var s = setupCanvas(c), ctx = s.ctx, W = s.w, H = s.h;
    var pad = { l: 64, r: 16, t: 14, b: 46 };
    ctx.clearRect(0, 0, W, H);
    var xs = opt.x, x0 = opt.xmin, x1 = opt.xmax, ymax = 0;
    opt.series.forEach(function (se) { se.y.forEach(function (v) { if (v !== null && v > ymax) ymax = v; }); });
    if (!(ymax > 0)) ymax = 1;
    ymax *= 1.06;
    var X = function (v) { return pad.l + (v - x0) / (x1 - x0) * (W - pad.l - pad.r); };
    var Y = function (v) { return H - pad.b - v / ymax * (H - pad.t - pad.b); };
    ctx.font = "13px 'Noto Sans', Arial, sans-serif"; ctx.fillStyle = "#1f3555"; ctx.strokeStyle = "#e3eaf3"; ctx.lineWidth = 1;
    var yt = niceTicks(0, ymax, 5);
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    yt.forEach(function (v) { var y = Y(v); ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke(); ctx.fillText(tickLabel(v, yt[yt.length - 1]), pad.l - 8, y); });
    var xt = niceTicks(x0, x1, Math.max(3, Math.floor((W - 100) / 90)));
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    xt.forEach(function (v) { var x = X(v); ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, H - pad.b); ctx.stroke(); ctx.fillText(String(v), x, H - pad.b + 7); });
    ctx.strokeStyle = "#0b1f3a"; ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, H - pad.b); ctx.lineTo(W - pad.r, H - pad.b); ctx.stroke();
    ctx.fillText(opt.xlabel, (pad.l + W - pad.r) / 2, H - 20);
    ctx.save(); ctx.translate(14, (pad.t + H - pad.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textBaseline = "middle"; ctx.fillText(opt.ylabel, 0, 0); ctx.restore();
    if (opt.marker !== null && opt.marker >= x0 && opt.marker <= x1) {
      ctx.strokeStyle = "rgba(182,134,44,.8)"; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(opt.marker), pad.t); ctx.lineTo(X(opt.marker), H - pad.b); ctx.stroke(); ctx.setLineDash([]);
    }
    opt.series.forEach(function (se) {
      ctx.strokeStyle = se.color; ctx.lineWidth = se.width || 2.2; ctx.setLineDash(se.dash || []);
      ctx.beginPath(); var pen = false;
      for (var i = 0; i < xs.length; i++) {
        var v = se.y[i];
        if (v === null) { pen = false; continue; }
        if (!pen) { ctx.moveTo(X(xs[i]), Y(v)); pen = true; } else ctx.lineTo(X(xs[i]), Y(v));
      }
      ctx.stroke(); ctx.setLineDash([]);
    });
    if (opt.hover !== null && opt.hover !== undefined) {
      var i = opt.hover, hx = X(xs[i]);
      ctx.strokeStyle = "rgba(11,31,58,.35)"; ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, H - pad.b); ctx.stroke();
      var lines = [fmt(xs[i], 4) + " nm"];
      opt.series.forEach(function (se) { lines.push(se.name + ": " + fmt(se.y[i], 3)); });
      ctx.font = "12px 'Noto Sans', Arial, sans-serif";
      var bw = 0; lines.forEach(function (t) { bw = Math.max(bw, ctx.measureText(t).width); }); bw += 18;
      var bh = lines.length * 17 + 10, bx = hx + 12 + bw > W - pad.r ? hx - 12 - bw : hx + 12, by = pad.t + 6;
      ctx.fillStyle = "rgba(255,255,255,.95)"; ctx.strokeStyle = "#cfd9e6"; ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);
      ctx.textAlign = "left"; ctx.textBaseline = "top";
      lines.forEach(function (t, k) {
        if (k > 0) { ctx.fillStyle = opt.series[k - 1].color; ctx.fillRect(bx + 7, by + 7 + k * 17 + 4, 8, 8); }
        ctx.fillStyle = "#0b1f3a"; ctx.fillText(t, bx + (k > 0 ? 20 : 8), by + 6 + k * 17);
      });
    }
    c._map = { X0: pad.l, X1: W - pad.r, x0: x0, x1: x1, xs: xs };
  }

  function polarChart(c, angles, perp, par) {
    var s = setupCanvas(c), ctx = s.ctx, W = s.w, H = s.h;
    ctx.clearRect(0, 0, W, H);
    var cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 30, mx = 0;
    perp.concat(par).forEach(function (v) { if (v > mx) mx = v; });
    if (!(mx > 0)) mx = 1;
    ctx.strokeStyle = "#e3eaf3"; ctx.lineWidth = 1; ctx.font = "12px 'Noto Sans', Arial, sans-serif"; ctx.fillStyle = "#1f3555";
    [0.25, 0.5, 0.75, 1].forEach(function (f) { ctx.beginPath(); ctx.arc(cx, cy, R * f, 0, 2 * Math.PI); ctx.stroke(); });
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (var a = 0; a < 360; a += 30) {
      var r = a * Math.PI / 180;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + R * Math.cos(r), cy - R * Math.sin(r)); ctx.stroke();
      ctx.fillText((a <= 180 ? a : 360 - a) + "°", cx + (R + 16) * Math.cos(r), cy - (R + 16) * Math.sin(r));
    }
    ctx.strokeStyle = "#0b1f3a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx - R - 4, cy); ctx.lineTo(cx - R * 0.55, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - R * 0.55, cy); ctx.lineTo(cx - R * 0.55 - 9, cy - 5); ctx.lineTo(cx - R * 0.55 - 9, cy + 5); ctx.closePath(); ctx.fillStyle = "#0b1f3a"; ctx.fill();
    function trace(vals, color, dash) {
      ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.setLineDash(dash || []); ctx.fillStyle = color;
      ctx.beginPath();
      for (var i = 0; i < angles.length; i++) {
        var rr = R * vals[i] / mx, th = angles[i];
        var px = cx + rr * Math.cos(th), py = cy - rr * Math.sin(th);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      for (i = angles.length - 2; i > 0; i--) { var r2 = R * vals[i] / mx, t2 = angles[i]; ctx.lineTo(cx + r2 * Math.cos(t2), cy + r2 * Math.sin(t2)); }
      ctx.closePath(); ctx.globalAlpha = 0.08; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke(); ctx.setLineDash([]);
    }
    trace(par, COLORS.sca);
    trace(perp, COLORS.abs, [6, 4]);
  }

  var state = null, hoverSpec = null, hoverMulti = null;
  function compute() {
    var key = el.material.value, nmed = mediumIndex();
    var d = clamp(parseFloat(el.d.value) || 100, 1, 5000), r = d / 2;
    var lmin = clamp(parseFloat(el.lmin.value) || 300, 150, 5000), lmax = clamp(parseFloat(el.lmax.value) || 1000, 160, 6000);
    if (lmax <= lmin + 5) lmax = lmin + 5;
    var N = 361, xs = [], sca = [], abs = [], ext = [], mp = { ED: [], MD: [], EQ: [], MQ: [], rest: [] }, missing = false;
    for (var i = 0; i < N; i++) {
      var lam = lmin + (lmax - lmin) * i / (N - 1); xs.push(lam);
      var v = nk(key, lam);
      if (!v) { missing = true; sca.push(null); abs.push(null); ext.push(null); Object.keys(mp).forEach(function (q) { mp[q].push(null); }); continue; }
      var x = 2 * Math.PI * nmed * r / lam, q = M.efficiencies(M.C(v[0] / nmed, v[1] / nmed), x);
      var g = el.unitQ.checked ? 1 : Math.PI * r * r;
      sca.push(q.qsca * g); abs.push(Math.max(0, q.qabs) * g); ext.push(q.qext * g);
      var m1 = q.multipoles[0] || { e: 0, m: 0 }, m2 = q.multipoles[1] || { e: 0, m: 0 };
      mp.ED.push(m1.e * g); mp.MD.push(m1.m * g); mp.EQ.push(m2.e * g); mp.MQ.push(m2.m * g);
      mp.rest.push(Math.max(0, q.qsca - m1.e - m1.m - m2.e - m2.m) * g);
    }
    state = { key: key, nmed: nmed, d: d, r: r, lmin: lmin, lmax: lmax, xs: xs, sca: sca, abs: abs, ext: ext, mp: mp, missing: missing };
    var rr = key === "custom" ? null : rangeOf(key);
    el.warn.textContent = missing && rr ? "Optical data for this material cover " + Math.round(rr[0]) + " to " + Math.round(rr[1]) + " nm; the curves stop outside this range." : "";
    el.source.innerHTML = key === "custom" ? "Constant refractive index entered above." : "Optical constants: " + MAT[key].ref + ", via the refractiveindex.info database.";
    el.lR.min = lmin; el.lR.max = lmax;
    var lsel = clamp(parseFloat(el.l.value) || 532, lmin, lmax);
    el.l.value = Math.round(lsel); el.lR.value = lsel;
    drawAll(lsel);
  }

  function drawAll(lsel) {
    var s = state, unit = el.unitQ.checked ? "Efficiency (σ / πr²)" : "Cross section (nm²)";
    lineChart(el.spec, { x: s.xs, xmin: s.lmin, xmax: s.lmax, xlabel: "Wavelength in vacuum (nm)", ylabel: unit, marker: lsel, hover: hoverSpec,
      series: [{ name: "Scattering", color: COLORS.sca, y: s.sca }, { name: "Absorption", color: COLORS.abs, y: s.abs }, { name: "Extinction", color: COLORS.ext, y: s.ext, dash: [6, 4], width: 1.6 }] });
    lineChart(el.multi, { x: s.xs, xmin: s.lmin, xmax: s.lmax, xlabel: "Wavelength in vacuum (nm)", ylabel: "Scattering, " + (el.unitQ.checked ? "efficiency" : "nm²"), marker: lsel, hover: hoverMulti,
      series: [{ name: "Electric dipole", color: COLORS.ED, y: s.mp.ED }, { name: "Magnetic dipole", color: COLORS.MD, y: s.mp.MD }, { name: "Electric quadrupole", color: COLORS.EQ, y: s.mp.EQ }, { name: "Magnetic quadrupole", color: COLORS.MQ, y: s.mp.MQ }, { name: "Higher orders", color: COLORS.rest, y: s.mp.rest, width: 1.4, dash: [2, 3] }, { name: "Total", color: COLORS.ext, y: s.sca, dash: [6, 4], width: 1.6 }] });
    var v = nk(s.key, lsel), rows = [];
    if (!v) { el.readout.innerHTML = "<p>No optical data at " + Math.round(lsel) + " nm for this material.</p>"; polarChart(el.polar, [0], [0], [0]); return; }
    var x = 2 * Math.PI * s.nmed * s.r / lsel, q = M.efficiencies(M.C(v[0] / s.nmed, v[1] / s.nmed), x), G = Math.PI * s.r * s.r;
    var angles = [], K = 181;
    for (var i = 0; i < K; i++) angles.push(Math.PI * i / (K - 1));
    var amp = M.amplitudes(q.coef, angles), perp = amp.map(function (a) { return a.s1; }), par = amp.map(function (a) { return a.s2; });
    polarChart(el.polar, angles, perp, par);
    var fb = perp[0] / (perp[K - 1] || 1e-300);
    rows.push(["Wavelength in vacuum", Math.round(lsel) + " nm"]);
    rows.push(["Particle index n + ik", v[0].toFixed(3) + " + " + v[1].toFixed(3) + "i"]);
    rows.push(["Size parameter x = 2πnₘr/λ", x.toFixed(3)]);
    rows.push(["Scattering", "Q = " + fmt(q.qsca) + ", σ = " + fmt(q.qsca * G) + " nm²"]);
    rows.push(["Absorption", "Q = " + fmt(Math.max(0, q.qabs)) + ", σ = " + fmt(Math.max(0, q.qabs) * G) + " nm²"]);
    rows.push(["Extinction", "Q = " + fmt(q.qext) + ", σ = " + fmt(q.qext * G) + " nm²"]);
    rows.push(["Forward to backward scattering", fmt(fb, 3)]);
    rows.push(["Multipole orders summed", String(q.coef.nstop)]);
    el.readout.innerHTML = "<table><tbody>" + rows.map(function (r) { return "<tr><th scope=\"row\">" + r[0] + "</th><td>" + r[1] + "</td></tr>"; }).join("") + "</tbody></table>";
  }

  function pickIndex(c, ev, clampEdge) {
    var m = c._map; if (!m) return null;
    var rect = c.getBoundingClientRect(), px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left;
    if (!clampEdge && (px < m.X0 || px > m.X1)) return null;
    px = Math.max(m.X0, Math.min(m.X1, px));
    var lam = m.x0 + (px - m.X0) / (m.X1 - m.X0) * (m.x1 - m.x0);
    return { i: Math.round((lam - m.x0) / (m.x1 - m.x0) * (m.xs.length - 1)), lam: lam };
  }
  [el.spec, el.multi].forEach(function (c) {
    var dragging = false, dragId = null, rafPending = false, latestLam = null;
    var applyScrub = function (lam) {
      el.l.value = Math.round(lam);
      el.lR.value = lam;
      latestLam = lam;
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(function () {
        rafPending = false;
        if (latestLam !== null) drawAll(latestLam);
      });
    };
    c.style.touchAction = "pan-y";
    c.addEventListener("pointerdown", function (ev) {
      if (ev.button && ev.button !== 0) return;
      var p = pickIndex(c, ev, false);
      if (!p) return;
      dragging = true; dragId = ev.pointerId;
      if (c.setPointerCapture) try { c.setPointerCapture(dragId); } catch (e) {}
      if (c === el.spec) hoverSpec = p.i; else hoverMulti = p.i;
      applyScrub(p.lam);
    });
    c.addEventListener("pointermove", function (ev) {
      if (dragging && ev.pointerId === dragId) {
        var pd = pickIndex(c, ev, true);
        if (pd) {
          if (c === el.spec) hoverSpec = pd.i; else hoverMulti = pd.i;
          applyScrub(pd.lam);
        }
        return;
      }
      var p = pickIndex(c, ev, false), idx = p ? p.i : null;
      if (c === el.spec) hoverSpec = idx; else hoverMulti = idx;
      drawAll(parseFloat(el.l.value));
    });
    var endScrub = function (ev) {
      if (!dragging || ev.pointerId !== dragId) return;
      dragging = false;
      if (c.releasePointerCapture) try { c.releasePointerCapture(dragId); } catch (e) {}
    };
    c.addEventListener("pointerup", endScrub);
    c.addEventListener("pointercancel", endScrub);
    c.addEventListener("mouseleave", function () { if (!dragging) { hoverSpec = hoverMulti = null; drawAll(parseFloat(el.l.value)); } });
  });

  var pending = false;
  function schedule() { if (pending) return; pending = true; requestAnimationFrame(function () { pending = false; compute(); }); }
  el.dR.addEventListener("input", function () { el.d.value = el.dR.value; schedule(); });
  el.d.addEventListener("input", function () { el.dR.value = el.d.value; schedule(); });
  el.lR.addEventListener("input", function () { el.l.value = Math.round(el.lR.value); drawAll(parseFloat(el.lR.value)); });
  el.l.addEventListener("input", function () { el.lR.value = el.l.value; schedule(); });
  el.material.addEventListener("change", function () {
    el.custom.hidden = el.material.value !== "custom";
    if (el.material.value !== "custom") {
      var r = rangeOf(el.material.value);
      if (parseFloat(el.lmin.value) < r[0]) el.lmin.value = Math.ceil(r[0]);
      if (parseFloat(el.lmax.value) > r[1]) el.lmax.value = Math.floor(r[1]);
    }
    schedule();
  });
  el.medium.addEventListener("change", function () { el.mediumCustom.hidden = el.medium.value !== "custom"; schedule(); });
  [el.n, el.k, el.nm, el.lmin, el.lmax].forEach(function (e) { e.addEventListener("input", schedule); });
  [].forEach.call(app.querySelectorAll("input[name=mie-unit]"), function (e) { e.addEventListener("change", schedule); });
  [].forEach.call(app.querySelectorAll("[data-preset]"), function (b) {
    b.addEventListener("click", function () {
      var p = b.getAttribute("data-preset").split(",");
      el.material.value = p[0]; el.custom.hidden = true; el.d.value = el.dR.value = p[1]; el.medium.value = p[2]; el.mediumCustom.hidden = true;
      el.lmin.value = p[3]; el.lmax.value = p[4]; el.l.value = p[5]; schedule();
    });
  });
  el.csv.addEventListener("click", function () {
    var s = state, u = el.unitQ.checked ? "efficiency" : "cross_section_nm2";
    var lines = ["# Mie calculation, krasnokqtm.com/playground-mie.html", "# material=" + (s.key === "custom" ? "custom n=" + el.n.value + " k=" + el.k.value : MAT[s.key].name) + ", diameter_nm=" + s.d + ", medium_index=" + s.nmed + ", units=" + u,
      "wavelength_nm,scattering,absorption,extinction,ED,MD,EQ,MQ,higher_orders"];
    for (var i = 0; i < s.xs.length; i++) {
      if (s.sca[i] === null) continue;
      lines.push([s.xs[i].toFixed(2), s.sca[i], s.abs[i], s.ext[i], s.mp.ED[i], s.mp.MD[i], s.mp.EQ[i], s.mp.MQ[i], s.mp.rest[i]].map(function (v) { return typeof v === "number" ? +v.toPrecision(7) : v; }).join(","));
    }
    var blob = new Blob([lines.join("\n")], { type: "text/csv" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "mie-" + s.key + "-" + Math.round(s.d) + "nm.csv"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  if ("ResizeObserver" in window) {
    var t = null; new ResizeObserver(function () { clearTimeout(t); t = setTimeout(function () { if (state) drawAll(parseFloat(el.l.value)); }, 60); }).observe(app);
  }
  compute();
})();
