(function () {
  var main = document.querySelector("main");
  var selSec = document.getElementById("selected");
  if (!main || !selSec) return;

  var TOPICS = [
    { id: "all", label: "All" },
    { id: "complex", label: "Complex-frequency", re: /(complex[- ]frequency|pole|zero|virtual|non-hermitian|bound state|trapped|chirped|embedded eigenstate)/i },
    { id: "quantum", label: "Quantum control & QED", re: /(qubit|circuit qed|cavity|superconducting|quantum control|fano|nonreciprocity|purcell|quantum computer|hardware|majorana|hubbard)/i },
    { id: "sensing", label: "Sensing & MRI", re: /(sens|mri|magnetomet|cryogenic|biosens|diamond|\bnv\b)/i },
    { id: "nanophotonics", label: "Nanophotonics", re: /(nanophoton|metasurface|metamaterial|nanoantenna|polariton|metalens|plasmon|mie|superdirectiv|wireless power|twist|skyrmion|fano|exciton|nonlinear)/i },
    { id: "reviews", label: "Reviews", re: /(review|tutorial|perspective|comment|nature reviews|applied physics reviews|chemical reviews|advances in optics|physics-uspekhi|science 387)/i },
    { id: "covers", label: "Covers", coverOnly: true }
  ];

  var toolsSec = document.createElement("section");
  toolsSec.className = "section pub-tools-sec";
  toolsSec.setAttribute("aria-label", "Filter publications");
  var wrap = document.createElement("div");
  wrap.className = "wrap pub-tools";

  var row = document.createElement("div");
  row.className = "pub-search-row";
  var input = document.createElement("input");
  input.type = "search";
  input.className = "pub-search";
  input.placeholder = "Search title, author, journal, or year...";
  input.setAttribute("aria-label", "Search publications");
  var clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "btn-clear";
  clearBtn.textContent = "Clear";
  clearBtn.hidden = true;
  var status = document.createElement("span");
  status.className = "pub-status";
  status.setAttribute("aria-live", "polite");
  row.appendChild(input);
  row.appendChild(clearBtn);
  row.appendChild(status);

  var bar = document.createElement("div");
  bar.className = "filter-bar";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Filter by topic");
  var activeTopic = "all";
  var chipEls = TOPICS.map(function (t) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "filter-chip";
    b.textContent = t.label;
    b.setAttribute("aria-pressed", t.id === "all" ? "true" : "false");
    b.addEventListener("click", function () {
      activeTopic = t.id;
      chipEls.forEach(function (c, idx) {
        c.setAttribute("aria-pressed", TOPICS[idx].id === activeTopic ? "true" : "false");
      });
      applyFilter();
    });
    bar.appendChild(b);
    return b;
  });

  var emptyMsg = document.createElement("p");
  emptyMsg.className = "pub-empty";
  emptyMsg.hidden = true;
  emptyMsg.textContent = "No publications match that search or filter.";

  wrap.appendChild(row);
  wrap.appendChild(bar);
  wrap.appendChild(emptyMsg);
  toolsSec.appendChild(wrap);
  selSec.parentNode.insertBefore(toolsSec, selSec);

  function cleanKeyPart(str) {
    return (str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }
  function firstTitleWord(title) {
    var skip = { a: 1, an: 1, the: 1, on: 1, of: 1, in: 1, for: 1, from: 1, to: 1, with: 1, via: 1, what: 1, which: 1 };
    var words = title.split(/\s+/);
    for (var i = 0; i < words.length; i++) {
      var w = cleanKeyPart(words[i]);
      if (w && !skip[w]) return w;
    }
    return "paper";
  }
  function makeBibtex(li, secYear) {
    var tEl = li.querySelector(".t");
    var aEl = li.querySelector(".a");
    var vEl = li.querySelector(".v");
    if (!tEl || !aEl || !vEl) return "";
    var title = tEl.textContent.trim();
    var link = tEl.querySelector("a");
    var href = link ? link.getAttribute("href") || "" : "";
    var authorsRaw = aEl.textContent.trim();
    var vClone = vEl.cloneNode(true);
    [].forEach.call(vClone.querySelectorAll("button"), function (b) { b.remove(); });
    var venueText = vClone.textContent.trim();
    var jEl = vClone.querySelector("i");
    var journal = jEl ? jEl.textContent.trim() : "";

    var ym = venueText.match(/\b(19|20)\d{2}\b/);
    var year = ym ? ym[0] : (secYear || "2026");

    var firstAuth = authorsRaw.split(",")[0].replace(/\s*\(incl\..*?\)/i, "").trim();
    var surname = cleanKeyPart(firstAuth.split(/\s+/).pop() || "krasnok");
    var key = surname + year + "_" + firstTitleWord(title);

    var doi = "";
    if (href.indexOf("doi.org/") >= 0) doi = href.split("doi.org/")[1];
    var arxiv = "";
    var axm = href.match(/arxiv\.org\/abs\/([^\s?#]+)/i) ||
              href.match(/arXiv\.(\d{4}\.\d+(?:v\d+)?)/i) ||
              venueText.match(/arXiv:(\d{4}\.\d+(?:v\d+)?)/i);
    if (axm) arxiv = axm[1];

    var authorsBib = authorsRaw
      .replace(/\s+et\s+al\.\s*(?:\([^)]*\))?/gi, " and others")
      .replace(/,\s+and\s+/g, " and ")
      .replace(/\s+and\s+/g, " and ")
      .replace(/,\s+/g, " and ");
    var isPreprint = !journal || /arXiv preprint|under consideration|submitted/i.test(venueText);
    var fields = [];
    fields.push("  author = {" + authorsBib + "}");
    fields.push("  title = {" + title + "}");
    if (isPreprint && arxiv) {
      fields.push("  year = {" + year + "}");
      fields.push("  eprint = {" + arxiv + "}");
      fields.push("  archivePrefix = {arXiv}");
      if (doi) fields.push("  doi = {" + doi + "}");
      if (href) fields.push("  url = {" + href + "}");
      return "@misc{" + key + ",\n" + fields.join(",\n") + "\n}";
    }
    if (journal) fields.push("  journal = {" + journal + "}");
    var rest = journal ? venueText.replace(journal, "").trim() : venueText;
    var volMatch = rest.match(/^(\d+)(?:\(([^)]+)\))?,\s*([A-Za-z0-9–-]+)\s*\(/);
    if (volMatch) {
      fields.push("  volume = {" + volMatch[1] + "}");
      if (volMatch[2]) fields.push("  number = {" + volMatch[2] + "}");
      fields.push("  pages = {" + volMatch[3].replace(/–/g, "--") + "}");
    }
    fields.push("  year = {" + year + "}");
    if (doi) fields.push("  doi = {" + doi + "}");
    if (href) fields.push("  url = {" + href + "}");
    return "@article{" + key + ",\n" + fields.join(",\n") + "\n}";
  }

  function copyText(txt, btn) {
    var done = function () {
      btn.textContent = "Copied";
      btn.classList.add("is-copied");
      setTimeout(function () { btn.textContent = "BibTeX"; btn.classList.remove("is-copied"); }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(txt, done); });
    } else {
      fallbackCopy(txt, done);
    }
  }
  function fallbackCopy(txt, cb) {
    var ta = document.createElement("textarea");
    ta.value = txt;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    ta.remove();
    cb();
  }

  [].forEach.call(main.querySelectorAll("ol.papers:not(.cites) > li"), function (li) {
    var v = li.querySelector(".v");
    if (!v) return;
    var sec = li.closest("section");
    var secYear = sec && /^y\d{4}$/.test(sec.id) ? sec.id.slice(1) : "";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bib-btn";
    btn.textContent = "BibTeX";
    btn.setAttribute("aria-label", "Copy BibTeX citation");
    btn.addEventListener("click", function () {
      var bib = makeBibtex(li, secYear);
      if (bib) copyText(bib, btn);
    });
    v.appendChild(document.createTextNode(" "));
    v.appendChild(btn);
  });

  var sections = [].slice.call(main.querySelectorAll("section.section")).filter(function (s) {
    return s !== toolsSec && s !== selSec;
  });
  var countEls = sections.map(function (s) {
    var c = s.querySelector("h2 .count");
    return c ? { el: c, orig: c.textContent } : null;
  });

  function applyFilter() {
    var q = input.value.trim().toLowerCase();
    var words = q ? q.split(/\s+/) : [];
    var isFiltered = words.length > 0 || activeTopic !== "all";
    clearBtn.hidden = !q && activeTopic === "all";

    selSec.hidden = isFiltered;

    var topicObj = TOPICS.filter(function (t) { return t.id === activeTopic; })[0];
    var totalShown = 0;

    sections.forEach(function (sec, sIdx) {
      var isCoversSec = sec.id === "covers";
      if (!isFiltered) {
        sec.hidden = false;
        [].forEach.call(sec.querySelectorAll("li, h3"), function (el) { el.hidden = false; });
        if (countEls[sIdx]) countEls[sIdx].el.textContent = countEls[sIdx].orig;
        return;
      }

      if (isCoversSec) {
        var coverLis = [].slice.call(sec.querySelectorAll("ul.covers > li"));
        var cVis = 0;
        coverLis.forEach(function (li) {
          var txt = li.textContent.toLowerCase();
          var ok = (activeTopic === "all" || activeTopic === "covers") && words.every(function (w) { return txt.indexOf(w) >= 0; });
          li.hidden = !ok;
          if (ok) cVis++;
        });
        sec.hidden = cVis === 0;
        totalShown += cVis;
        return;
      }

      var secTitle = (sec.querySelector("h2") ? sec.querySelector("h2").textContent : "").toLowerCase();
      var lis = [].slice.call(sec.querySelectorAll("ol.papers > li"));
      var sVis = 0;
      lis.forEach(function (li) {
        var txt = (li.textContent + " " + secTitle).toLowerCase();
        var matchQ = words.every(function (w) { return txt.indexOf(w) >= 0; });
        var matchT = true;
        if (topicObj && topicObj.coverOnly) {
          var note = li.querySelector(".note");
          matchT = !!(note && /cover|frontispiece/i.test(note.textContent));
        } else if (topicObj && topicObj.re) {
          matchT = topicObj.re.test(txt);
        }
        var ok = matchQ && matchT;
        li.hidden = !ok;
        if (ok) sVis++;
      });

      if (sec.id === "other") {
        [].forEach.call(sec.querySelectorAll("h3"), function (h3) {
          var nextOl = h3.nextElementSibling;
          if (nextOl && nextOl.tagName === "OL") {
            var any = [].some.call(nextOl.children, function (c) { return !c.hidden; });
            h3.hidden = !any;
          }
        });
      }

      sec.hidden = sVis === 0;
      totalShown += sVis;
      if (countEls[sIdx]) {
        countEls[sIdx].el.textContent = sVis + " match" + (sVis === 1 ? "" : "es");
      }
    });

    emptyMsg.hidden = !isFiltered || totalShown > 0;
    status.textContent = isFiltered ? totalShown + " item" + (totalShown === 1 ? "" : "s") + " shown" : "";
  }

  input.addEventListener("input", applyFilter);
  clearBtn.addEventListener("click", function () {
    input.value = "";
    activeTopic = "all";
    chipEls.forEach(function (c, idx) {
      c.setAttribute("aria-pressed", idx === 0 ? "true" : "false");
    });
    applyFilter();
    input.focus();
  });
})();
