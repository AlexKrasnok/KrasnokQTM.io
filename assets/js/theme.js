(function () {
  var doc = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var savedMotion = null;
  try { savedMotion = sessionStorage.getItem("qtm-motion"); } catch (e) {}
  var motionOn = savedMotion ? savedMotion === "on" : !reduce;
  if (!motionOn) doc.classList.add("motion-off");
  var listeners = [];

  var head = document.querySelector(".masthead");
  if (head) {
    var onScroll = function () { head.classList.toggle("is-scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    var navBtn = head.querySelector(".nav-toggle");
    if (navBtn) {
      var closeNav = function () { head.classList.remove("nav-open"); navBtn.setAttribute("aria-expanded", "false"); };
      navBtn.addEventListener("click", function () {
        var open = head.classList.toggle("nav-open");
        navBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && head.classList.contains("nav-open")) { closeNav(); navBtn.focus(); } });
      document.addEventListener("click", function (ev) { if (head.classList.contains("nav-open") && !head.contains(ev.target)) closeNav(); });
      window.addEventListener("resize", function () { if (window.innerWidth > 900 && head.classList.contains("nav-open")) closeNav(); });
    }
  }

  var groups = [
    [".section h2", null],
    [".prose .box", null], [".story", null], [".courses > li", null], [".prose .resource-card", "y"],
    [".grid-people > li", null], [".prose .figure-box", null], [".prose .stat-item", null],
    [".dated > li", null],
    [".fig-row > *", null], [".fig-stack > *", null], [".fig-wide", null], [".cover-row > *", "cover"],
    [".covers > li", "cover"], [".video-grid > li", null], [".teams > li", null], [".collab-list", null],
    [".section .split > aside", null], [".pi", null], [".book", null]
  ];
  var tagged = [];
  groups.forEach(function (g) {
    [].forEach.call(document.querySelectorAll("main " + g[0]), function (el) {
      if (el.hasAttribute("data-reveal") || el.closest(".page-head")) return;
      var sib = el.parentElement ? [].indexOf.call(el.parentElement.children, el) : 0;
      el.setAttribute("data-reveal", "");
      el.style.setProperty("--d", sib % 4);
      if (g[1] && g[1] !== "y") el.setAttribute("data-lift", g[1]);
      else if (g[1] === "y") el.setAttribute("data-lift", "");
      tagged.push(el);
    });
  });
  if (reduce || !("IntersectionObserver" in window)) {
    tagged.forEach(function (e) { e.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.08, rootMargin: "0px 0px -4% 0px" });
    tagged.forEach(function (e) {
      var r = e.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) { e.classList.add("in"); } else io.observe(e);
    });
  }

  var ph = document.querySelector(".page-head");
  if (ph) {
    var k = 0;
    [].forEach.call(ph.querySelectorAll("h1, h1 ~ p, h1 ~ ul, figure"), function (el) {
      el.classList.add("rise"); el.style.setProperty("--d", k++);
    });
  }

  [].forEach.call(document.querySelectorAll(".prose .stat-item strong"), function (el) {
    var txt = el.textContent, m = txt.match(/^([\d,]+)(.*)$/);
    if (!m || reduce || !("IntersectionObserver" in window)) return;
    var target = parseInt(m[1].replace(/,/g, ""), 10), rest = m[2], comma = m[1].indexOf(",") >= 0;
    function fmt(v) { var s = String(v); return comma ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : s; }
    var ob = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return;
      ob.disconnect();
      var t0 = null;
      function step(now) {
        if (t0 === null) t0 = now;
        var p = Math.min(1, (now - t0) / 1400), e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(Math.round(target * e)) + rest;
        if (p < 1) requestAnimationFrame(step); else el.textContent = txt;
      }
      requestAnimationFrame(step);
    });
    ob.observe(el);
  });

  var toggle = document.querySelector("[data-motion-toggle]");
  if (toggle) {
    var label = function () {
      toggle.textContent = motionOn ? "Pause animation" : "Play animation";
      toggle.setAttribute("aria-pressed", motionOn ? "false" : "true");
    };
    toggle.addEventListener("click", function () {
      motionOn = !motionOn;
      try { sessionStorage.setItem("qtm-motion", motionOn ? "on" : "off"); } catch (e) {}
      doc.classList.toggle("motion-off", !motionOn);
      listeners.forEach(function (fn) { fn(motionOn); });
      window.dispatchEvent(new CustomEvent("qtm:motion", { detail: { on: motionOn } }));
      label();
    });
    label();
  }

  var newsFirst = document.getElementById("news-2026");
  var stories = [].slice.call(document.querySelectorAll("main article.story"));
  if (newsFirst && stories.length > 0) {
    var CATS = [
      { id: "all", label: "All" },
      { id: "pub", label: "Publications", re: /^(publication|publications|preprint|perspective|perspectives)$/i },
      { id: "cov", label: "Covers", re: /cover feature/i },
      { id: "sup", label: "Research support", re: /research support/i },
      { id: "rec", label: "Recognition", re: /recognition/i },
      { id: "fiu", label: "FIU Quantum", re: /(fiu quantum|quantum partnerships|student event|education)/i },
      { id: "ppl", label: "People & talks", re: /(people|invited talk|research and people|research and outreach|lab milestone)/i }
    ];
    var fSec = document.createElement("section");
    fSec.className = "section news-filter-sec";
    fSec.setAttribute("aria-label", "Filter news by category");
    var fWrap = document.createElement("div");
    fWrap.className = "wrap";
    var fBar = document.createElement("div");
    fBar.className = "filter-bar";
    fBar.setAttribute("role", "group");
    fBar.setAttribute("aria-label", "News categories");
    var fStat = document.createElement("span");
    fStat.className = "pub-status";
    fStat.setAttribute("aria-live", "polite");
    var yearSecs = [].slice.call(document.querySelectorAll("main section[id^='news-']"));
    var activeCat = "all";
    var nChips = CATS.map(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "filter-chip";
      b.textContent = c.label;
      b.setAttribute("aria-pressed", c.id === "all" ? "true" : "false");
      b.addEventListener("click", function () {
        activeCat = c.id;
        nChips.forEach(function (btn, j) { btn.setAttribute("aria-pressed", CATS[j].id === activeCat ? "true" : "false"); });
        var shown = 0;
        yearSecs.forEach(function (sec) {
          var sCount = 0;
          [].forEach.call(sec.querySelectorAll("article.story"), function (st) {
            var metaSpan = st.querySelector(".meta span");
            var catText = metaSpan ? metaSpan.textContent.trim() : "";
            var ok = activeCat === "all" || (c.re && c.re.test(catText));
            st.hidden = !ok;
            if (ok) { sCount++; shown++; }
          });
          sec.hidden = sCount === 0;
        });
        fStat.textContent = activeCat === "all" ? "" : shown + " stor" + (shown === 1 ? "y" : "ies");
      });
      fBar.appendChild(b);
      return b;
    });
    fWrap.appendChild(fBar);
    fWrap.appendChild(fStat);
    fSec.appendChild(fWrap);
    newsFirst.parentNode.insertBefore(fSec, newsFirst);
  }

  if (typeof HTMLDialogElement === "function") {
    var zoomImgs = [].slice.call(document.querySelectorAll("main figure img, main .figure-box img, main .photos img")).filter(function (im) {
      return !im.closest("a") && !im.closest(".bloch") && !im.closest(".play-card");
    });
    if (zoomImgs.length > 0) {
      var dlg = null, lbImg = null, lbCap = null, lbClose = null, lastTrigger = null;
      var bestSrc = function (im) {
        var cur = im.currentSrc || "";
        var pic = im.closest("picture");
        var list = [];
        if (pic && /\.avif(?:$|[?#])/i.test(cur)) {
          var avif = pic.querySelector('source[type="image/avif"]');
          if (avif && avif.getAttribute("srcset")) list.push(avif.getAttribute("srcset"));
        }
        if (im.getAttribute("srcset")) list.push(im.getAttribute("srcset"));
        for (var i = 0; i < list.length; i++) {
          var parts = list[i].split(",").map(function (s) { return s.trim().split(/\s+/); });
          var best = parts[parts.length - 1];
          if (best && best[0]) return best[0];
        }
        return cur || im.getAttribute("src") || "";
      };
      var openLb = function (im) {
        lastTrigger = im.closest("picture") || im;
        if (!dlg) {
          dlg = document.createElement("dialog");
          dlg.className = "qtm-lb";
          dlg.setAttribute("aria-label", "Enlarged figure");
          var bar = document.createElement("div");
          bar.className = "qtm-lb-bar";
          lbClose = document.createElement("button");
          lbClose.type = "button";
          lbClose.className = "qtm-lb-close";
          lbClose.textContent = "Close";
          lbClose.addEventListener("click", function () { dlg.close(); });
          bar.appendChild(lbClose);
          var fig = document.createElement("figure");
          lbImg = document.createElement("img");
          lbCap = document.createElement("figcaption");
          fig.appendChild(lbImg);
          fig.appendChild(lbCap);
          dlg.appendChild(bar);
          dlg.appendChild(fig);
          dlg.addEventListener("click", function (ev) { if (ev.target === dlg) dlg.close(); });
          dlg.addEventListener("close", function () {
            if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
          });
          document.body.appendChild(dlg);
        }
        lbImg.src = bestSrc(im);
        lbImg.alt = im.alt || "";
        var figParent = im.closest("figure");
        var capEl = figParent ? figParent.querySelector("figcaption") : null;
        lbCap.innerHTML = capEl ? capEl.innerHTML : (im.alt || "");
        lbCap.hidden = !lbCap.textContent.trim();
        dlg.showModal();
        lbClose.focus();
      };
      zoomImgs.forEach(function (im) {
        var target = im.closest("picture") || im;
        if (target.hasAttribute("data-zoom")) return;
        target.setAttribute("data-zoom", "");
        target.setAttribute("tabindex", "0");
        target.setAttribute("role", "button");
        target.setAttribute("aria-label", "Enlarge image" + (im.alt ? ": " + im.alt : ""));
        target.addEventListener("click", function () { openLb(im); });
        target.addEventListener("keydown", function (ev) {
          if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); openLb(im); }
        });
      });
    }
  }
})();
