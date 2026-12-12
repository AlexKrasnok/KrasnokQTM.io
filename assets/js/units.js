(function () {
  var root = document.querySelector("[data-units]");
  if (!root) return;
  var h = 6.62607015e-34, e = 1.602176634e-19, c = 299792458, kB = 1.380649e-23;
  var GAMMA_E = 28.02495e9, GAMMA_P = 42.57748e6;
  var mediumN = 1, nEl = root.querySelector("#u-medium-n");
  if (nEl && parseFloat(nEl.value) >= 1) mediumN = parseFloat(nEl.value);

  var TABLES = {
    photon: { base: "J", rows: [
      ["Wavelength in vacuum", "nm", function (v) { return h * c / (v * 1e-9); }, function (E) { return h * c / E * 1e9; }, 1],
      ["Wavelength in vacuum", "µm", function (v) { return h * c / (v * 1e-6); }, function (E) { return h * c / E * 1e6; }, 1],
      ["Wavelength in vacuum", "Å", function (v) { return h * c / (v * 1e-10); }, function (E) { return h * c / E * 1e10; }, 1],
      ["Wavelength in the medium", "nm", function (v) { return h * c / (v * 1e-9 * mediumN); }, function (E) { return h * c / E * 1e9 / mediumN; }, 1],
      ["Frequency", "kHz", function (v) { return h * v * 1e3; }, function (E) { return E / h / 1e3; }, 1],
      ["Frequency", "MHz", function (v) { return h * v * 1e6; }, function (E) { return E / h / 1e6; }, 1],
      ["Frequency", "GHz", function (v) { return h * v * 1e9; }, function (E) { return E / h / 1e9; }, 1],
      ["Frequency", "THz", function (v) { return h * v * 1e12; }, function (E) { return E / h / 1e12; }, 1],
      ["Frequency", "PHz", function (v) { return h * v * 1e15; }, function (E) { return E / h / 1e15; }, 1],
      ["Angular frequency ω = 2πf", "rad/s", function (v) { return h * v / (2 * Math.PI); }, function (E) { return E / h * 2 * Math.PI; }, 1],
      ["Period of one oscillation", "fs", function (v) { return h / (v * 1e-15); }, function (E) { return h / E * 1e15; }, 1],
      ["Period of one oscillation", "ps", function (v) { return h / (v * 1e-12); }, function (E) { return h / E * 1e12; }, 1],
      ["Period of one oscillation", "ns", function (v) { return h / (v * 1e-9); }, function (E) { return h / E * 1e9; }, 1],
      ["Wavenumber 1/λ", "cm⁻¹", function (v) { return h * c * v * 100; }, function (E) { return E / (h * c) / 100; }, 1],
      ["Photon energy", "meV", function (v) { return v * 1e-3 * e; }, function (E) { return E / e * 1e3; }, 1],
      ["Photon energy", "eV", function (v) { return v * e; }, function (E) { return E / e; }, 1],
      ["Photon energy", "keV", function (v) { return v * 1e3 * e; }, function (E) { return E / e / 1e3; }, 1],
      ["Photon energy", "J", function (v) { return v; }, function (E) { return E; }, 1],
      ["Photon energy", "kJ/mol", function (v) { return v * 1e3 / 6.02214076e23; }, function (E) { return E * 6.02214076e23 / 1e3; }, 1],
      ["Temperature with <i>k</i><sub>B</sub><i>T</i> = hf", "K", function (v) { return kB * v; }, function (E) { return E / kB; }, 1]
    ] },
    temp: { base: "K", rows: [
      ["Temperature", "K", function (v) { return v; }, function (T) { return T; }, 0, 0],
      ["Temperature", "mK", function (v) { return v / 1e3; }, function (T) { return T * 1e3; }, 0, 0],
      ["Temperature", "°C", function (v) { return v + 273.15; }, function (T) { return T - 273.15; }],
      ["Temperature", "°F", function (v) { return (v - 32) * 5 / 9 + 273.15; }, function (T) { return (T - 273.15) * 9 / 5 + 32; }],
      ["Thermal energy <i>k</i><sub>B</sub><i>T</i>", "meV", function (v) { return v * 1e-3 * e / kB; }, function (T) { return kB * T / e * 1e3; }, 0, 0],
      ["Thermal energy <i>k</i><sub>B</sub><i>T</i>", "µeV", function (v) { return v * 1e-6 * e / kB; }, function (T) { return kB * T / e * 1e6; }, 0, 0],
      ["Photon frequency with hf = <i>k</i><sub>B</sub><i>T</i>", "GHz", function (v) { return h * v * 1e9 / kB; }, function (T) { return kB * T / h / 1e9; }, 0, 0],
      ["Photon frequency with hf = <i>k</i><sub>B</sub><i>T</i>", "THz", function (v) { return h * v * 1e12 / kB; }, function (T) { return kB * T / h / 1e12; }, 0, 0],
      ["Wavelength with hc/λ = <i>k</i><sub>B</sub><i>T</i>", "µm", function (v) { return h * c / (v * 1e-6) / kB; }, function (T) { return h * c / (kB * T) * 1e6; }, 1],
      ["Peak of the blackbody spectrum (Wien)", "µm", function (v) { return 2897.771955 / v; }, function (T) { return 2897.771955 / T; }, 1]
    ] },
    power: { base: "W", rows: [
      ["Power", "W", function (v) { return v; }, function (P) { return P; }, 1],
      ["Power", "mW", function (v) { return v * 1e-3; }, function (P) { return P * 1e3; }, 1],
      ["Power", "µW", function (v) { return v * 1e-6; }, function (P) { return P * 1e6; }, 1],
      ["Power", "nW", function (v) { return v * 1e-9; }, function (P) { return P * 1e9; }, 1],
      ["Power", "pW", function (v) { return v * 1e-12; }, function (P) { return P * 1e12; }, 1],
      ["Power level", "dBm", function (v) { return 1e-3 * Math.pow(10, v / 10); }, function (P) { return 10 * Math.log10(P / 1e-3); }],
      ["Power level", "dBW", function (v) { return Math.pow(10, v / 10); }, function (P) { return 10 * Math.log10(P); }],
      ["Voltage amplitude on 50 Ω (peak)", "V", function (v) { return v * v / 100; }, function (P) { return Math.sqrt(100 * P); }, 1],
      ["Voltage on 50 Ω (rms)", "mV", function (v) { return (v * 1e-3) * (v * 1e-3) / 50; }, function (P) { return Math.sqrt(50 * P) * 1e3; }, 1]
    ] },
    field: { base: "T", rows: [
      ["Magnetic flux density", "T", function (v) { return v; }, function (B) { return B; }],
      ["Magnetic flux density", "mT", function (v) { return v * 1e-3; }, function (B) { return B * 1e3; }],
      ["Magnetic flux density", "µT", function (v) { return v * 1e-6; }, function (B) { return B * 1e6; }],
      ["Magnetic flux density", "nT", function (v) { return v * 1e-9; }, function (B) { return B * 1e9; }],
      ["Magnetic flux density", "G (gauss)", function (v) { return v * 1e-4; }, function (B) { return B * 1e4; }],
      ["Magnetic field H in vacuum", "A/m", function (v) { return v * 4e-7 * Math.PI; }, function (B) { return B / (4e-7 * Math.PI); }],
      ["Magnetic field H in vacuum", "Oe", function (v) { return v * 1e-4; }, function (B) { return B * 1e4; }],
      ["Spin precession of a free electron", "GHz", function (v) { return v * 1e9 / GAMMA_E; }, function (B) { return B * GAMMA_E / 1e9; }],
      ["Spin precession of a free electron", "MHz", function (v) { return v * 1e6 / GAMMA_E; }, function (B) { return B * GAMMA_E / 1e6; }],
      ["Spin precession of a proton (MRI)", "MHz", function (v) { return v * 1e6 / GAMMA_P; }, function (B) { return B * GAMMA_P / 1e6; }]
    ] },
    pressure: { base: "Pa", rows: [
      ["Pressure", "Pa", function (v) { return v; }, function (p) { return p; }, 0, 0],
      ["Pressure", "kPa", function (v) { return v * 1e3; }, function (p) { return p / 1e3; }, 0, 0],
      ["Pressure", "mbar", function (v) { return v * 100; }, function (p) { return p / 100; }, 0, 0],
      ["Pressure", "bar", function (v) { return v * 1e5; }, function (p) { return p / 1e5; }, 0, 0],
      ["Pressure", "Torr", function (v) { return v * 101325 / 760; }, function (p) { return p * 760 / 101325; }, 0, 0],
      ["Pressure", "atm", function (v) { return v * 101325; }, function (p) { return p / 101325; }, 0, 0],
      ["Pressure", "psi", function (v) { return v * 6894.757293; }, function (p) { return p / 6894.757293; }, 0, 0]
    ] },
    ratio: { base: "power ratio", rows: [
      ["Gain or loss", "dB", function (v) { return Math.pow(10, v / 10); }, function (r) { return 10 * Math.log10(r); }],
      ["Power ratio P₂/P₁", "×", function (v) { return v; }, function (r) { return r; }, 1],
      ["Amplitude ratio (voltage, field)", "×", function (v) { return v * v; }, function (r) { return Math.sqrt(r); }, 1],
      ["Power ratio in percent", "%", function (v) { return v / 100; }, function (r) { return r * 100; }, 1],
      ["Optical density OD = −log₁₀ T", "OD", function (v) { return Math.pow(10, -v); }, function (r) { return -Math.log10(r); }],
      ["Attenuation", "Np (neper)", function (v) { return Math.exp(2 * v); }, function (r) { return Math.log(r) / 2; }]
    ] }
  };
  var START = { photon: [0, 532], temp: [0, 4], power: [5, 0], field: [0, 1], pressure: [5, 1], ratio: [0, -3] };

  function fmt(v) {
    if (!isFinite(v)) return "";
    if (v === 0) return "0";
    var a = Math.abs(v);
    if (a >= 1e-4 && a < 1e7) {
      var s = v.toPrecision(7);
      if (s.indexOf("e") < 0 && s.indexOf(".") >= 0) s = s.replace(/0+$/, "").replace(/\.$/, "");
      return s;
    }
    var p = v.toExponential(6).split("e");
    return p[0].replace(/0+$/, "").replace(/\.$/, "") + "e" + p[1].replace("+", "");
  }
  function parse(s) {
    s = String(s).trim().replace(/−/g, "-").replace(/\s/g, "").replace(/,/g, "").replace(/[×x]10\^?/i, "e");
    if (s === "" || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
    return parseFloat(s);
  }

  Object.keys(TABLES).forEach(function (key) {
    var tb = root.querySelector('[data-table="' + key + '"] tbody');
    if (!tb) return;
    var T = TABLES[key], inputs = [];
    T.rows.forEach(function (r, i) {
      var tr = document.createElement("tr");
      var id = "u-" + key + "-" + i;
      tr.innerHTML = '<th scope="row"><label for="' + id + '">' + r[0] + '</label></th><td class="u-val"><input id="' + id + '" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"></td><td class="u-unit">' + r[1] + "</td>";
      tb.appendChild(tr);
      inputs.push(tr.querySelector("input"));
    });
    function update(from, v) {
      var r = T.rows[from];
      if (isNaN(v) || (r[4] && v <= 0)) { inputs[from].setAttribute("aria-invalid", "true"); return; }
      var base = r[2](v);
      if (key === "temp" && base < 0) { inputs[from].setAttribute("aria-invalid", "true"); return; }
      inputs[from].removeAttribute("aria-invalid");
      inputs.forEach(function (inp, j) {
        if (j === from) return;
        var out = T.rows[j][3](base);
        inp.value = fmt(out);
        var cell = inp.parentNode;
        cell.classList.remove("flash"); void cell.offsetWidth; cell.classList.add("flash");
      });
      T.last = [from, v];
    }
    inputs.forEach(function (inp, i) {
      inp.addEventListener("input", function () { update(i, parse(inp.value)); });
      inp.addEventListener("blur", function () { var v = parse(inp.value); if (!isNaN(v)) inp.value = fmt(v); });
    });
    var st = START[key]; inputs[st[0]].value = String(st[1]); update(st[0], st[1]);
    T.inputs = inputs; T.update = update;
  });

  var nInput = root.querySelector("#u-medium-n");
  if (nInput) nInput.addEventListener("input", function () {
    var v = parse(nInput.value);
    if (isNaN(v) || v < 1) { nInput.setAttribute("aria-invalid", "true"); return; }
    nInput.removeAttribute("aria-invalid"); mediumN = v;
    var T = TABLES.photon; if (T.last) T.update(T.last[0], T.last[1]);
  });
})();
