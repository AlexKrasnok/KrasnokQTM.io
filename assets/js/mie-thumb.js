(function () {
  var c = document.querySelector("[data-mie-thumb]");
  if (!c || !window.Mie || !window.MIE_MATERIALS) return;
  var M = window.Mie, d = window.MIE_MATERIALS.Au.data, ctx = c.getContext("2d"), W = c.width, H = c.height;
  function nk(l) { for (var i = 1; i < d.length; i++) if (d[i][0] >= l) { var t = (l - d[i - 1][0]) / (d[i][0] - d[i - 1][0]); return [d[i - 1][1] + t * (d[i][1] - d[i - 1][1]), d[i - 1][2] + t * (d[i][2] - d[i - 1][2])]; } return d[d.length - 1].slice(1); }
  var sizes = [40, 80, 120, 160], cols = ["#1f5fbf", "#0b4f9c", "#b6862c", "#7b4fb3"], curves = [], mx = 0;
  sizes.forEach(function (D) {
    var ys = [];
    for (var l = 400; l <= 900; l += 4) { var v = nk(l), x = 2 * Math.PI * 1.333 * D / 2 / l, q = M.efficiencies(M.C(v[0] / 1.333, v[1] / 1.333), x); ys.push(q.qext); if (q.qext > mx) mx = q.qext; }
    curves.push(ys);
  });
  ctx.fillStyle = "#f7fafd"; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#e3eaf3"; for (var g = 1; g < 5; g++) { ctx.beginPath(); ctx.moveTo(0, H * g / 5); ctx.lineTo(W, H * g / 5); ctx.stroke(); }
  curves.forEach(function (ys, k) {
    ctx.strokeStyle = cols[k]; ctx.lineWidth = 3; ctx.beginPath();
    ys.forEach(function (y, i) { var px = 20 + (W - 40) * i / (ys.length - 1), py = H - 20 - (H - 40) * y / mx; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
    ctx.stroke();
  });
})();
