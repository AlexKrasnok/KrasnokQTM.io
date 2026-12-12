(function () {
  var fig = document.querySelector("[data-bloch]");
  if (!fig) return;
  var NS = "http://www.w3.org/2000/svg";
  var LOOP = 6.0, RADIUS = 216, DRAW_SPEED = 154;
  var loops = parseInt(fig.getAttribute("data-loops") || "3", 10);
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var saved = null;
  try { saved = sessionStorage.getItem("qtm-motion"); } catch (e) {}
  var initialOff = saved ? saved === "off" : reduce;

  var az0 = 38 * Math.PI / 180, el0 = 23 * Math.PI / 180;
  var az = az0, el = el0;
  var right = [0, 0, 0], up = [0, 0, 0], front = [0, 0, 0];

  function computeBasis(a, e) {
    var r = [Math.cos(a), Math.sin(a), 0];
    var u = [-Math.sin(a) * Math.sin(e), Math.cos(a) * Math.sin(e), Math.cos(e)];
    var f = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
    return [r, u, f];
  }
  var b0 = computeBasis(az0, el0);
  var right0 = b0[0], up0 = b0[1], front0 = b0[2];
  function setBasis(a, e) {
    var b = computeBasis(a, e);
    right = b[0]; up = b[1]; front = b[2];
  }
  setBasis(az, el);

  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function proj(p) { return [dot(p, right), -dot(p, up), dot(p, front)]; }
  function norm3(p) {
    var n = Math.hypot(p[0], p[1], p[2]) || 1;
    return [p[0] / n, p[1] / n, p[2] / n];
  }
  function r3(x) { return Math.round(x * 1000) / 1000; }
  function make(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  var strokes = [], i, t;
  var q = [];
  for (i = 0; i < 145; i++) { t = Math.PI / 4 + 2 * Math.PI * i / 144; q.push([-0.49 + 0.17 * Math.cos(t), 0.01 + 0.25 * Math.sin(t)]); }
  strokes.push(q);
  strokes.push([[-0.48, -0.13], [-0.29, -0.31]]);
  strokes.push([[-0.18, 0.26], [0.18, 0.26]]);
  strokes.push([[0.0, 0.26], [0.0, -0.26]]);
  strokes.push([[0.29, -0.26], [0.29, 0.26], [0.49, -0.055], [0.69, 0.26], [0.69, -0.26]]);
  strokes = strokes.map(function (s) { return s.map(function (p) { return [p[0] * 1.15, -p[1] * 1.18]; }); });

  var strokes3 = strokes.map(function (s) {
    return s.map(function (p) {
      var u = p[0], v = p[1];
      var zc = Math.sqrt(Math.max(0.05, 1 - u * u - v * v));
      return norm3([
        u * right0[0] - v * up0[0] + zc * front0[0],
        u * right0[1] - v * up0[1] + zc * front0[1],
        u * right0[2] - v * up0[2] + zc * front0[2]
      ]);
    });
  });

  var cum = strokes.map(function (s) {
    var c = [0];
    for (var j = 1; j < s.length; j++) c.push(c[j - 1] + Math.hypot(s[j][0] - s[j - 1][0], s[j][1] - s[j - 1][1]));
    return c;
  });
  function along3(k, frac) {
    var s = strokes3[k], c = cum[k], d = Math.min(1, Math.max(0, frac)) * c[c.length - 1], j = 1;
    while (j < c.length - 1 && c[j] < d) j++;
    var a = (d - c[j - 1]) / ((c[j] - c[j - 1]) || 1);
    var A = s[j - 1], B = s[j];
    return norm3([A[0] + (B[0] - A[0]) * a, A[1] + (B[1] - A[1]) * a, A[2] + (B[2] - A[2]) * a]);
  }
  function slerpApprox(a, b, e) {
    return norm3([a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]);
  }

  var segs = [], clock = 0;
  function seg(o, dur) { o.start = clock; o.end = clock + dur; clock += dur; segs.push(o); }
  var first3 = strokes3[0][0], prev3 = first3;
  seg({ kind: "idle", tip: first3 }, 0.4);
  strokes3.forEach(function (s, k) {
    if (k) seg({ kind: "travel", a: prev3, b: s[0], done: k }, 0.2);
    seg({ kind: "draw", k: k }, cum[k][cum[k].length - 1] * RADIUS / DRAW_SPEED);
    prev3 = s[s.length - 1];
  });
  seg({ kind: "hold", tip: prev3 }, 1.85);
  seg({ kind: "fade", a: prev3, b: first3 }, 0.85);
  seg({ kind: "idle", tip: first3 }, 0.2);
  var scale = LOOP / clock;
  segs.forEach(function (s) { s.start *= scale; s.end *= scale; });
  var POSTER = segs.filter(function (s) { return s.kind === "hold"; })[0].start + 0.5;

  var svg = make("svg", { viewBox: "-125 -116 250 232", role: "img", "aria-label": fig.getAttribute("data-label") || "Interactive 3D Bloch sphere showing a qubit state vector writing QTM" });
  var defs = make("defs", {}, svg);
  var grad = make("radialGradient", { id: "bl-shade", cx: "0.42", cy: "0.38", r: "0.7" }, defs);
  make("stop", { offset: "0", "class": "bl-shade-0" }, grad);
  make("stop", { offset: "1", "class": "bl-shade-1" }, grad);
  var world = make("g", { transform: "scale(100)" }, svg);
  make("circle", { cx: 0, cy: 0, r: 1, fill: "url(#bl-shade)" }, world);
  var back = make("g", { "class": "bl-grid bl-back" }, world);
  var frontG = make("g", { "class": "bl-grid bl-front" }, world);
  var backPath = make("path", { d: "", "vector-effect": "non-scaling-stroke" }, back);
  var frontPath = make("path", { d: "", "vector-effect": "non-scaling-stroke" }, frontG);

  var curves = [], n = 120, lat, lon;
  [-60, -30, 0, 30, 60].forEach(function (d) {
    lat = d * Math.PI / 180;
    var c = [];
    for (var j = 0; j <= n; j++) { t = 2 * Math.PI * j / n; c.push([Math.cos(lat) * Math.cos(t), Math.cos(lat) * Math.sin(t), Math.sin(lat)]); }
    curves.push(c);
  });
  for (i = 0; i < 6; i++) {
    lon = Math.PI * i / 6;
    var c2 = [];
    for (var j2 = 0; j2 <= n; j2++) { t = 2 * Math.PI * j2 / n; c2.push([Math.cos(t) * Math.cos(lon), Math.cos(t) * Math.sin(lon), Math.sin(t)]); }
    curves.push(c2);
  }

  make("circle", { cx: 0, cy: 0, r: 1, "class": "bl-rim", "vector-effect": "non-scaling-stroke" }, world);
  var axesG = make("g", { "class": "bl-axis" }, world);
  var axisLines = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(function (ax) {
    return { ax: ax, el: make("line", { "vector-effect": "non-scaling-stroke" }, axesG) };
  });
  var poleN = make("circle", { r: 0.022, "class": "bl-pole" }, world);
  var poleS = make("circle", { r: 0.022, "class": "bl-pole" }, world);
  var l0 = make("text", { "font-size": 14, "class": "bl-label", "text-anchor": "middle" }, svg);
  l0.textContent = "|0⟩";
  var l1 = make("text", { "font-size": 14, "class": "bl-label", "text-anchor": "middle" }, svg);
  l1.textContent = "|1⟩";
  var lx = make("text", { "class": "bl-axis-lbl", "text-anchor": "middle", "dominant-baseline": "central" }, svg);
  lx.textContent = "x";
  var ly = make("text", { "class": "bl-axis-lbl", "text-anchor": "middle", "dominant-baseline": "central" }, svg);
  ly.textContent = "y";

  var traceG = make("g", { "class": "bl-traces" }, world);
  var paths = strokes3.map(function () {
    var glow = make("path", { d: "", pathLength: 1, "class": "bl-glow", "stroke-width": 0.075 }, traceG);
    var line = make("path", { d: "", pathLength: 1, "class": "bl-trace", "stroke-width": 0.032 }, traceG);
    return [glow, line];
  });

  var projDrop = make("line", { "class": "bl-proj", "vector-effect": "non-scaling-stroke" }, world);
  var projRad = make("line", { "class": "bl-proj", "vector-effect": "non-scaling-stroke" }, world);
  var eqDot = make("circle", { r: 0.015, "class": "bl-eq-dot" }, world);

  var vec = make("g", { "class": "bl-vector" }, world);
  var shaft = make("line", { x1: 0, y1: 0, x2: 0, y2: 0, "stroke-width": 0.016 }, vec);
  var head = make("polygon", { points: "0,0 0,0 0,0" }, vec);
  var halo = make("circle", { r: 0.055, "class": "bl-halo" }, vec);
  var tipDot = make("circle", { r: 0.024, "class": "bl-tip" }, vec);
  make("circle", { cx: 0, cy: 0, r: 0.018, "class": "bl-origin" }, world);

  function updateCamera() {
    setBasis(az, el);
    var dBack = "", dFront = "";
    curves.forEach(function (c) {
      var pts = c.map(proj), prevFront = null;
      for (var j = 0; j < pts.length - 1; j++) {
        var a = pts[j], b = pts[j + 1], isFront = a[2] >= 0;
        var piece = (prevFront === isFront ? "" : "M" + r3(a[0]) + " " + r3(a[1])) + "L" + r3(b[0]) + " " + r3(b[1]);
        if (isFront) dFront += piece; else dBack += piece;
        prevFront = isFront;
      }
    });
    backPath.setAttribute("d", dBack);
    frontPath.setAttribute("d", dFront);

    axisLines.forEach(function (item) {
      var a = proj(item.ax.map(function (v) { return -1.045 * v; }));
      var b = proj(item.ax.map(function (v) { return 1.045 * v; }));
      item.el.setAttribute("x1", r3(a[0])); item.el.setAttribute("y1", r3(a[1]));
      item.el.setAttribute("x2", r3(b[0])); item.el.setAttribute("y2", r3(b[1]));
    });

    var north = proj([0, 0, 1]), south = proj([0, 0, -1]);
    poleN.setAttribute("cx", r3(north[0])); poleN.setAttribute("cy", r3(north[1]));
    poleS.setAttribute("cx", r3(south[0])); poleS.setAttribute("cy", r3(south[1]));
    var nSign = north[1] <= south[1] ? -1 : 1;
    l0.setAttribute("x", r3(north[0] * 100));
    l0.setAttribute("y", r3((north[1] + nSign * 0.085 + (nSign > 0 ? 0.05 : 0)) * 100));
    l1.setAttribute("x", r3(south[0] * 100));
    l1.setAttribute("y", r3((south[1] - nSign * 0.145) * 100));

    var px = proj([1.11, 0, 0]), py = proj([0, 1.11, 0]);
    lx.setAttribute("x", r3(px[0] * 100)); lx.setAttribute("y", r3(px[1] * 100));
    ly.setAttribute("x", r3(py[0] * 100)); ly.setAttribute("y", r3(py[1] * 100));

    strokes3.forEach(function (s, idx) {
      var d = s.map(function (p3, j) {
        var pt = proj(p3);
        return (j ? "L" : "M") + r3(pt[0]) + " " + r3(pt[1]);
      }).join("");
      paths[idx][0].setAttribute("d", d);
      paths[idx][1].setAttribute("d", d);
    });
  }

  function setStroke(k, mode, frac) {
    paths[k].forEach(function (p) {
      p.style.visibility = mode === "hidden" ? "hidden" : "visible";
      p.style.strokeDashoffset = mode === "full" ? 0 : 1 - frac;
    });
  }
  function render(timeNow) {
    var s = segs[segs.length - 1];
    for (var j = 0; j < segs.length; j++) if (timeNow >= segs[j].start && timeNow < segs[j].end) { s = segs[j]; break; }
    var p = Math.min(1, Math.max(0, (timeNow - s.start) / (s.end - s.start)));
    var e = p * p * (3 - 2 * p), full = 0, current = -1, tip3, opacity = 1;
    if (s.kind === "draw") { full = s.k; current = s.k; tip3 = along3(s.k, p); }
    else if (s.kind === "travel") { full = s.done; tip3 = slerpApprox(s.a, s.b, e); }
    else if (s.kind === "hold") { full = strokes3.length; tip3 = s.tip; }
    else if (s.kind === "fade") { full = strokes3.length; tip3 = slerpApprox(s.a, s.b, e); opacity = 1 - e; }
    else { tip3 = s.tip; }

    for (var k = 0; k < strokes3.length; k++) {
      if (k < full) setStroke(k, "full"); else if (k === current) setStroke(k, "part", p); else setStroke(k, "hidden");
    }
    traceG.style.opacity = opacity;

    var tip = proj(tip3);
    var peq = proj([tip3[0], tip3[1], 0]);
    projDrop.setAttribute("x1", r3(tip[0])); projDrop.setAttribute("y1", r3(tip[1]));
    projDrop.setAttribute("x2", r3(peq[0])); projDrop.setAttribute("y2", r3(peq[1]));
    projRad.setAttribute("x1", 0); projRad.setAttribute("y1", 0);
    projRad.setAttribute("x2", r3(peq[0])); projRad.setAttribute("y2", r3(peq[1]));
    eqDot.setAttribute("cx", r3(peq[0])); eqDot.setAttribute("cy", r3(peq[1]));

    shaft.setAttribute("x2", r3(tip[0])); shaft.setAttribute("y2", r3(tip[1]));
    halo.setAttribute("cx", r3(tip[0])); halo.setAttribute("cy", r3(tip[1]));
    tipDot.setAttribute("cx", r3(tip[0])); tipDot.setAttribute("cy", r3(tip[1]));
    var norm = Math.hypot(tip[0], tip[1]);
    if (norm > 0.08) {
      var dx = tip[0] / norm, dy = tip[1] / norm, bx = tip[0] - dx * 0.075, by = tip[1] - dy * 0.075;
      head.setAttribute("points", [r3(tip[0]) + "," + r3(tip[1]), r3(bx - dy * 0.03) + "," + r3(by + dx * 0.03), r3(bx + dy * 0.03) + "," + r3(by - dx * 0.03)].join(" "));
      head.style.visibility = "visible";
    } else head.style.visibility = "hidden";
  }

  var stage = fig.querySelector(".bloch-stage") || fig;
  var still = stage.querySelector("img");
  if (still) still.remove();
  stage.appendChild(svg);
  stage.setAttribute("title", "Drag to rotate, click to pause, double-click to reset");
  updateCamera();

  var playing = false, userPaused = initialOff, visible = true, time = 0, last = null, loopsDone = 0;
  function frame(now) {
    if (!playing) return;
    if (last !== null) time += Math.min(0.1, (now - last) / 1000);
    last = now;
    if (loops && loopsDone >= loops - 1 && time >= POSTER) {
      time = POSTER; render(time); playing = false; return;
    }
    if (time >= LOOP) { time -= LOOP; loopsDone++; }
    render(time);
    requestAnimationFrame(frame);
  }
  function play() { if (playing) return; playing = true; last = null; requestAnimationFrame(frame); }
  function pause() { playing = false; }

  var dragging = false, dragged = false, ptrId = null, sx = 0, sy = 0, saz = 0, sel = 0, resetRaf = null;
  stage.addEventListener("pointerdown", function (ev) {
    if (ev.button && ev.button !== 0) return;
    if (resetRaf) { cancelAnimationFrame(resetRaf); resetRaf = null; }
    dragging = true; dragged = false; ptrId = ev.pointerId;
    sx = ev.clientX; sy = ev.clientY; saz = az; sel = el;
    if (stage.setPointerCapture) try { stage.setPointerCapture(ptrId); } catch (e) {}
  });
  stage.addEventListener("pointermove", function (ev) {
    if (!dragging || ev.pointerId !== ptrId) return;
    var dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (!dragged && Math.hypot(dx, dy) >= 5) {
      dragged = true;
      stage.classList.add("is-dragging");
    }
    if (dragged) {
      az = saz - dx * 0.009;
      el = Math.max(-1.18, Math.min(1.18, sel + dy * 0.009));
      updateCamera();
      render(time);
    }
  });
  function endDrag(ev) {
    if (!dragging || ev.pointerId !== ptrId) return;
    dragging = false;
    stage.classList.remove("is-dragging");
    if (stage.releasePointerCapture) try { stage.releasePointerCapture(ptrId); } catch (e) {}
    if (!dragged && !reduce) {
      if (playing) { userPaused = true; pause(); }
      else { userPaused = false; play(); }
    }
  }
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);
  stage.addEventListener("dblclick", function () {
    var a0 = az, e0 = el, t0 = null;
    function stepReset(now) {
      if (t0 === null) t0 = now;
      var p = Math.min(1, (now - t0) / 340);
      var k = 1 - Math.pow(1 - p, 3);
      az = a0 + (az0 - a0) * k;
      el = e0 + (el0 - e0) * k;
      updateCamera();
      render(time);
      if (p < 1) resetRaf = requestAnimationFrame(stepReset);
      else resetRaf = null;
    }
    resetRaf = requestAnimationFrame(stepReset);
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (!visible && playing) { pause(); }
      else if (visible && !playing && !userPaused && !reduce) { play(); }
    }, { threshold: 0.2 }).observe(fig);
  }
  window.addEventListener("qtm:motion", function (ev) {
    if (ev.detail && ev.detail.on) { userPaused = false; if (visible) play(); }
    else { userPaused = true; pause(); }
  });
  if (initialOff) { time = POSTER; render(time); }
  else { render(0); play(); }
})();
