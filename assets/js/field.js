(function () {
  var canvas = document.querySelector("[data-field]");
  if (!canvas) return;

  var doc = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var saved = null;
  try { saved = sessionStorage.getItem("qtm-motion"); } catch (e) {}
  var motionOn = saved ? saved === "on" : !reduce;

  var motifMap = { "pole-zero": 0, "wavepacket": 1, "lattice": 2, "interference": 3 };
  var motif = canvas.getAttribute("data-field") || "pole-zero";
  var mode = motifMap.hasOwnProperty(motif) ? motifMap[motif] : 0;
  var seed = (document.title.length % 7) * 0.9;

  var t = seed * 3.0;
  var last = null;
  var running = false;
  var visible = true;
  var mx = 0.72, my = 0.5;
  var cmx = 0.72, cmy = 0.5;
  var targetHover = 0, curHover = 0;

  var host = canvas.closest("section") || canvas.parentElement || document;
  host.addEventListener("pointermove", function (ev) {
    var r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    mx = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
    my = Math.max(0, Math.min(1, 1 - (ev.clientY - r.top) / r.height));
    targetHover = 1;
    if (!running && motionOn) play();
  }, { passive: true });
  host.addEventListener("pointerleave", function () {
    targetHover = 0;
  }, { passive: true });

  var gl = null;
  try {
    var opts = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true };
    gl = canvas.getContext("webgl", opts) || canvas.getContext("experimental-webgl", opts);
  } catch (e) { gl = null; }

  var drawFrame = null;
  var sizeFn = null;

  if (gl) {
    var vsSrc = "attribute vec2 a_pos; void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }";
    var fsSrc = [
      "#ifdef GL_FRAGMENT_PRECISION_HIGH",
      "precision highp float;",
      "#else",
      "precision mediump float;",
      "#endif",
      "uniform vec2 u_res;",
      "uniform float u_time;",
      "uniform vec2 u_mouse;",
      "uniform float u_hover;",
      "uniform float u_seed;",
      "uniform int u_mode;",
      "void main(){",
      "  vec2 uv = gl_FragCoord.xy / u_res;",
      "  float aspect = u_res.x / max(u_res.y, 1.0);",
      "  vec2 p = vec2(uv.x * aspect, uv.y);",
      "  vec2 m = vec2(u_mouse.x * aspect, u_mouse.y);",
      "  float ring = 0.0;",
      "  float gold = 0.0;",
      "  if (u_mode == 0) {",
      "    float phase = 0.0;",
      "    float amp = 0.0;",
      "    for (int k = 0; k < 3; k++) {",
      "      float fk = float(k);",
      "      float ph = u_time * (0.05 + 0.02 * fk) + fk * 2.1 + u_seed;",
      "      float px = (0.38 + 0.52 * (fk / 2.0) + 0.06 * cos(ph)) * aspect;",
      "      float g = 0.17 + 0.07 * sin(ph * 1.3 + fk);",
      "      vec2 ctr = vec2(px, 0.5);",
      "      if (k == 1 && u_hover > 0.001) {",
      "        ctr = mix(ctr, m, u_hover * 0.42);",
      "      }",
      "      vec2 dz = p - vec2(ctr.x, ctr.y - g);",
      "      vec2 dq = p - vec2(ctr.x, ctr.y + g);",
      "      phase += atan(dz.y, dz.x) - atan(dq.y, dq.x);",
      "      amp += log((dot(dz, dz) + 1e-5) / (dot(dq, dq) + 1e-5));",
      "    }",
      "    ring = 0.5 + 0.5 * cos(4.0 * phase + u_time * 0.35);",
      "    ring = ring * ring * ring;",
      "    gold = clamp((-amp - 1.5) * 0.22, 0.0, 1.0);",
      "  } else if (u_mode == 1) {",
      "    float sumW = 0.0;",
      "    float envSum = 0.0;",
      "    for (int k = 0; k < 3; k++) {",
      "      float fk = float(k);",
      "      float cx = fract(0.28 + 0.29 * fk + u_time * (0.03 + 0.01 * fk) + u_seed * 0.1) * aspect;",
      "      float cy = 0.5 + 0.22 * sin(u_time * 0.22 + fk * 2.2 + u_seed);",
      "      vec2 ctr = vec2(cx, cy);",
      "      vec2 d = p - ctr;",
      "      float r2 = dot(d, d);",
      "      float env = exp(-r2 * 3.8);",
      "      float wave = cos(16.0 * d.x + 7.0 * d.y - u_time * 1.1 + fk * 1.7);",
      "      sumW += env * wave;",
      "      envSum += env;",
      "    }",
      "    vec2 dm = p - m;",
      "    float rm = length(dm);",
      "    float mEnv = exp(-rm * rm * 6.5) * u_hover;",
      "    sumW += mEnv * cos(22.0 * rm - u_time * 1.8) * 0.75;",
      "    envSum += mEnv * 0.7;",
      "    ring = clamp(0.45 * abs(sumW) + 0.35 * envSum, 0.0, 1.0);",
      "    gold = clamp(0.6 * max(0.0, sumW) + 0.55 * mEnv, 0.0, 1.0);",
      "  } else if (u_mode == 2) {",
      "    float a1 = 0.22 + 0.04 * sin(u_time * 0.18 + u_seed);",
      "    float a2 = -0.22 + 0.04 * cos(u_time * 0.15 + u_seed);",
      "    vec2 k1 = vec2(cos(a1), sin(a1)) * 18.0;",
      "    vec2 k2 = vec2(cos(a1 + 1.0472), sin(a1 + 1.0472)) * 18.0;",
      "    vec2 k3 = vec2(cos(a2), sin(a2)) * 18.0;",
      "    vec2 k4 = vec2(cos(a2 + 1.0472), sin(a2 + 1.0472)) * 18.0;",
      "    vec2 dm = p - m;",
      "    float mWarp = exp(-dot(dm, dm) * 5.0) * u_hover;",
      "    vec2 q = p + dm * (mWarp * 0.14);",
      "    float g1 = (cos(dot(q, k1) + u_time * 0.25) + cos(dot(q, k2) - u_time * 0.2)) * 0.5;",
      "    float g2 = (cos(dot(q, k3) - u_time * 0.22) + cos(dot(q, k4) + u_time * 0.18)) * 0.5;",
      "    float moire = 0.5 + 0.25 * (g1 + g2);",
      "    ring = moire * moire;",
      "    gold = clamp((g1 * g2 + 0.15) * 0.8 + mWarp * 0.45, 0.0, 1.0);",
      "  } else {",
      "    float acc = 0.0;",
      "    float peak = 0.0;",
      "    for (int k = 0; k < 4; k++) {",
      "      float fk = float(k);",
      "      float sx = (0.35 + 0.19 * fk + 0.04 * cos(u_time * 0.2 + fk * 1.5)) * aspect;",
      "      float sy = 0.5 + 0.26 * sin(u_time * 0.24 + fk * 1.9 + u_seed);",
      "      float d = length(p - vec2(sx, sy));",
      "      acc += cos(15.0 * d - u_time * 0.75 + fk) / (1.0 + 1.8 * d);",
      "      peak += exp(-d * d * 7.0);",
      "    }",
      "    float dm = length(p - m);",
      "    float mp = exp(-dm * dm * 6.0) * u_hover;",
      "    acc += mp * cos(18.0 * dm - u_time * 1.4);",
      "    float w = 0.5 + 0.5 * sin(acc * 1.6);",
      "    ring = w * w;",
      "    gold = clamp(peak * 0.48 + mp * 0.65, 0.0, 1.0);",
      "  }",
      "  float fade = aspect < 1.2 ? 0.42 : mix(0.14, 1.0, smoothstep(0.26, 0.62, uv.x));",
      "  float a = ring * fade * 0.84;",
      "  vec3 bg = vec3(0.9686, 0.9804, 0.9922);",
      "  vec3 blue = vec3(0.7686, 0.8471, 0.9333);",
      "  vec3 gcol = vec3(0.9137, 0.8392, 0.6745);",
      "  float lift = 0.133 * gold * (1.0 - gold);",
      "  vec3 col = mix(blue, gcol, gold) + vec3(lift, lift, lift * 0.6);",
      "  gl_FragColor = vec4(mix(bg, col, a), 1.0);",
      "}"
    ].join("\n");

    function compile(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    var vs = compile(gl.VERTEX_SHADER, vsSrc);
    var fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    var prog = null;
    if (vs && fs) {
      prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        prog = null;
      }
    }

    if (prog) {
      canvas.setAttribute("data-field-engine", "webgl");
      gl.useProgram(prog);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var aPos = gl.getAttribLocation(prog, "a_pos");
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      var uRes = gl.getUniformLocation(prog, "u_res");
      var uTime = gl.getUniformLocation(prog, "u_time");
      var uMouse = gl.getUniformLocation(prog, "u_mouse");
      var uHover = gl.getUniformLocation(prog, "u_hover");
      var uSeed = gl.getUniformLocation(prog, "u_seed");
      var uMode = gl.getUniformLocation(prog, "u_mode");

      gl.uniform1f(uSeed, seed);
      gl.uniform1i(uMode, mode);

      var gw = 0, gh = 0;
      sizeFn = function () {
        var r = canvas.getBoundingClientRect();
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var w = Math.max(64, Math.round(r.width * dpr));
        var h = Math.max(48, Math.round(r.height * dpr));
        if (w !== gw || h !== gh) {
          gw = w; gh = h;
          canvas.width = gw; canvas.height = gh;
          gl.viewport(0, 0, gw, gh);
        }
      };

      drawFrame = function (time) {
        cmx += (mx - cmx) * 0.07;
        cmy += (my - cmy) * 0.07;
        curHover += (targetHover - curHover) * 0.06;
        gl.uniform2f(uRes, gw, gh);
        gl.uniform1f(uTime, time);
        gl.uniform2f(uMouse, cmx, cmy);
        gl.uniform1f(uHover, curHover);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
    } else {
      gl = null;
    }
  }

  if (!gl && canvas.getContext) {
    var ctx = canvas.getContext("2d");
    if (ctx) {
      canvas.setAttribute("data-field-engine", "2d");
      var W = 0, H = 0, img = null, SCALE = 3;
      var BG = [247, 250, 253], BLUE = [196, 216, 238], GOLD = [233, 214, 172];
      sizeFn = function () {
        var r = canvas.getBoundingClientRect();
        var w = Math.max(40, Math.ceil(r.width / SCALE));
        var h = Math.max(30, Math.ceil(r.height / SCALE));
        if (w !== W || h !== H) { W = w; H = h; canvas.width = W; canvas.height = H; img = ctx.createImageData(W, H); }
      };
      drawFrame = function (time) {
        var d = img.data, aspect = W / H, pr = [], k;
        for (k = 0; k < 3; k++) {
          var ph = time * (0.05 + 0.02 * k) + k * 2.1 + seed;
          var x = 0.38 + 0.52 * (k / 2) + 0.06 * Math.cos(ph);
          var g = 0.17 + 0.07 * Math.sin(ph * 1.3 + k);
          pr.push([x * aspect, 0.5 + g, x * aspect, 0.5 - g]);
        }
        var i = 0;
        for (var py = 0; py < H; py++) {
          var y = py / H;
          for (var px = 0; px < W; px++) {
            var xx = px / H, phase = 0, amp = 0;
            for (k = 0; k < 3; k++) {
              var p = pr[k], zx = xx - p[2], zy = y - p[3], qx = xx - p[0], qy = y - p[1];
              phase += Math.atan2(zy, zx) - Math.atan2(qy, qx);
              amp += Math.log((zx * zx + zy * zy + 1e-6) / (qx * qx + qy * qy + 1e-6));
            }
            var ring = 0.5 + 0.5 * Math.cos(4 * phase + time * 0.35);
            ring = ring * ring * ring;
            var gold = Math.max(0, Math.min(1, (-amp - 1.5) * 0.22));
            var fx = px / W, fade = fx < 0.28 ? 0.16 : fx < 0.6 ? 0.16 + 0.84 * (fx - 0.28) / 0.32 : 1;
            if (W < H * 1.2) fade = 0.42;
            var a = ring * fade * 0.82, lift = 34 * gold * (1 - gold);
            var cr = BLUE[0] + (GOLD[0] - BLUE[0]) * gold + lift;
            var cg = BLUE[1] + (GOLD[1] - BLUE[1]) * gold + lift;
            var cb = BLUE[2] + (GOLD[2] - BLUE[2]) * gold + lift * 0.6;
            d[i] = BG[0] + (cr - BG[0]) * a; d[i + 1] = BG[1] + (cg - BG[1]) * a; d[i + 2] = BG[2] + (cb - BG[2]) * a; d[i + 3] = 255;
            i += 4;
          }
        }
        ctx.putImageData(img, 0, 0);
      };
    }
  }

  if (!drawFrame || !sizeFn) return;

  var lastDraw = 0;
  function frame(now) {
    if (!running) return;
    if (last !== null) t += Math.min(0.1, (now - last) / 1000);
    last = now;
    if (gl || now - lastDraw > 40) {
      drawFrame(t);
      lastDraw = now;
    }
    requestAnimationFrame(frame);
  }
  function play() {
    if (running || !motionOn || !visible || document.hidden) return;
    running = true; last = null;
    requestAnimationFrame(frame);
  }
  function stop() { running = false; }

  sizeFn();
  drawFrame(t);
  window.addEventListener("resize", function () { sizeFn(); drawFrame(t); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else play(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en) {
      visible = en[0].isIntersecting;
      if (visible) play(); else stop();
    }).observe(canvas);
  }
  window.addEventListener("qtm:motion", function (ev) {
    motionOn = !!(ev.detail && ev.detail.on);
    if (motionOn) play(); else stop();
  });
  if (!motionOn) doc.classList.add("motion-off");
  play();
})();
