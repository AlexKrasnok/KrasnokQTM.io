(function (root) {
  function C(re, im) { return { re: re, im: im || 0 }; }
  function add(a, b) { return C(a.re + b.re, a.im + b.im); }
  function sub(a, b) { return C(a.re - b.re, a.im - b.im); }
  function mul(a, b) { return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function div(a, b) {
    var d = b.re * b.re + b.im * b.im;
    return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
  }
  function scale(a, s) { return C(a.re * s, a.im * s); }
  function abs2(a) { return a.re * a.re + a.im * a.im; }

  function coefficients(m, x) {
    var nstop = Math.round(x + 4 * Math.pow(x, 1 / 3) + 2);
    var y = mul(m, C(x, 0));
    var ymod = Math.sqrt(abs2(y));
    var nmx = Math.round(Math.max(nstop, ymod)) + 16;
    var D = new Array(nmx + 1);
    D[nmx] = C(0, 0);
    for (var n = nmx; n > 0; n--) {
      var ny = div(C(n, 0), y);
      D[n - 1] = sub(ny, div(C(1, 0), add(D[n], ny)));
    }
    var psi0 = Math.cos(x), psi1 = Math.sin(x), chi0 = -Math.sin(x), chi1 = Math.cos(x);
    var xi1 = C(psi1, -chi1);
    var a = [], b = [];
    for (n = 1; n <= nstop; n++) {
      var psi = (2 * n - 1) * psi1 / x - psi0;
      var chi = (2 * n - 1) * chi1 / x - chi0;
      var xi = C(psi, -chi);
      var nx = C(n / x, 0);
      var da = add(div(D[n], m), nx);
      var db = add(mul(m, D[n]), nx);
      a.push(div(sub(scale(da, psi), C(psi1, 0)), sub(mul(da, xi), xi1)));
      b.push(div(sub(scale(db, psi), C(psi1, 0)), sub(mul(db, xi), xi1)));
      psi0 = psi1; psi1 = psi; chi0 = chi1; chi1 = chi; xi1 = C(psi1, -chi1);
    }
    return { a: a, b: b, nstop: nstop };
  }

  function efficiencies(m, x) {
    var c = coefficients(m, x), qs = 0, qe = 0, f = 2 / (x * x), mp = [];
    for (var i = 0; i < c.a.length; i++) {
      var n = i + 1, w = 2 * n + 1;
      var sa = w * abs2(c.a[i]), sb = w * abs2(c.b[i]);
      qs += sa + sb;
      qe += w * (c.a[i].re + c.b[i].re);
      mp.push({ e: f * sa, m: f * sb, eExt: f * w * c.a[i].re, mExt: f * w * c.b[i].re });
    }
    qs *= f; qe *= f;
    return { qsca: qs, qext: qe, qabs: qe - qs, multipoles: mp, coef: c };
  }

  function amplitudes(coef, thetas) {
    var out = [];
    for (var t = 0; t < thetas.length; t++) {
      var mu = Math.cos(thetas[t]), pprev = 0, pcur = 1, s1 = C(0, 0), s2 = C(0, 0);
      for (var i = 0; i < coef.a.length; i++) {
        var n = i + 1, pin = pcur, tau = n * mu * pin - (n + 1) * pprev, fn = (2 * n + 1) / (n * (n + 1));
        s1 = add(s1, scale(add(scale(coef.a[i], pin), scale(coef.b[i], tau)), fn));
        s2 = add(s2, scale(add(scale(coef.a[i], tau), scale(coef.b[i], pin)), fn));
        pcur = ((2 * n + 1) / n) * mu * pin - ((n + 1) / n) * pprev;
        pprev = pin;
      }
      out.push({ s1: abs2(s1), s2: abs2(s2) });
    }
    return out;
  }

  root.Mie = { C: C, coefficients: coefficients, efficiencies: efficiencies, amplitudes: amplitudes };
})(typeof window !== "undefined" ? window : globalThis);
