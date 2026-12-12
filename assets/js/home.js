(function () {
  var doc = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var savedMotion = null;
  try { savedMotion = sessionStorage.getItem("qtm-motion"); } catch (e) {}
  var motionOn = savedMotion ? savedMotion === "on" : !reduce;
  if (!motionOn) doc.classList.add("motion-off");
  var listeners = [];
  function onMotion(fn) { listeners.push(fn); }
  function setMotion(on) {
    motionOn = on;
    try { sessionStorage.setItem("qtm-motion", on ? "on" : "off"); } catch (e) {}
    doc.classList.toggle("motion-off", !on);
    listeners.forEach(function (fn) { fn(on); });
    window.dispatchEvent(new CustomEvent("qtm:motion", { detail: { on: on } }));
  }

  var head = document.querySelector("[data-masthead]");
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

  var reveal = [].slice.call(document.querySelectorAll("[data-reveal]"));
  if (reduce || !motionOn || !("IntersectionObserver" in window)) {
    reveal.forEach(function (e) { e.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
    reveal.forEach(function (e) { io.observe(e); });
  }

  [].forEach.call(document.querySelectorAll("[data-count]"), function (el) {
    var target = parseInt(el.getAttribute("data-count"), 10), suffix = el.getAttribute("data-suffix") || "", final = el.textContent;
    if (reduce || !motionOn || !("IntersectionObserver" in window)) return;
    function fmt(v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
    el.textContent = "0" + suffix;
    var ob = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return;
      ob.disconnect();
      var t0 = null;
      function step(now) {
        if (t0 === null) t0 = now;
        var p = Math.min(1, (now - t0) / 1800), e = 1 - Math.pow(1 - p, 4);
        el.textContent = fmt(Math.round(target * e)) + suffix;
        if (p < 1) requestAnimationFrame(step); else el.textContent = final;
      }
      requestAnimationFrame(step);
    }, { threshold: 0.6 });
    ob.observe(el);
  });

  var toggle = document.querySelector("[data-motion-toggle]");
  if (toggle) {
    var label = function () {
      toggle.textContent = motionOn ? "Pause animation" : "Play animation";
      toggle.setAttribute("aria-pressed", motionOn ? "false" : "true");
    };
    toggle.addEventListener("click", function () { setMotion(!motionOn); label(); });
    if (!motionOn) window.dispatchEvent(new CustomEvent("qtm:motion", { detail: { on: false } }));
    label();
  }

  var cf = document.querySelector("[data-coverflow]");
  if (cf) {
    var items = [].slice.call(cf.querySelectorAll(".cf-item"));
    var n = items.length;
    var panel = cf.querySelector(".cf-panel");
    var btnPause = cf.querySelector("[data-pause]"), btnPrev = cf.querySelector("[data-prev]"), btnNext = cf.querySelector("[data-next]");
    var counter = cf.querySelector("[data-counter]");
    var interval = parseInt(cf.getAttribute("data-interval") || "6500", 10);
    var index = 0, timer = null, userPaused = !motionOn, hover = false, focus = false, seen = true;
    cf.classList.add("is-enhanced");
    var track = cf.querySelector(".cf-track");
    var controlsEl = cf.querySelector(".cf-controls");
    var dotsBar = document.createElement("div");
    dotsBar.className = "cf-dots";
    dotsBar.setAttribute("role", "group");
    dotsBar.setAttribute("aria-label", "Choose a journal cover");
    var dots = items.map(function (_, k) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "Cover " + (k + 1) + " of " + n);
      b.addEventListener("click", function () { show(k, true); schedule(); });
      dotsBar.appendChild(b);
      return b;
    });
    if (controlsEl && controlsEl.parentNode) controlsEl.parentNode.insertBefore(dotsBar, controlsEl.nextSibling);

    function hydrate(el) {
      [].forEach.call(el.querySelectorAll("[data-srcset]"), function (e) { e.setAttribute("srcset", e.getAttribute("data-srcset")); e.removeAttribute("data-srcset"); });
      [].forEach.call(el.querySelectorAll("img[data-src]"), function (e) { e.setAttribute("src", e.getAttribute("data-src")); e.removeAttribute("data-src"); });
    }
    function spread() { var w = cf.clientWidth; return w < 560 ? 0.55 : w < 860 ? 0.6 : 0.62; }
    function layout() {
      var s = spread();
      var itemW = items[0] ? items[0].offsetWidth : 224;
      items.forEach(function (el, k) {
        var dd = k - index;
        if (dd > n / 2) dd -= n;
        if (dd < -n / 2) dd += n;
        var ad = Math.abs(dd);
        var x = dd === 0 ? 0 : Math.sign(dd) * (itemW * s + (ad - 1) * itemW * 0.34);
        var rot = dd === 0 ? 0 : -Math.sign(dd) * 38;
        var sc = dd === 0 ? 1 : Math.max(0.6, 0.86 - 0.07 * (ad - 1));
        el.style.transform = "translateX(" + x.toFixed(1) + "px) translateZ(" + (-ad * 60) + "px) rotateY(" + rot + "deg) scale(" + sc + ")";
        el.style.opacity = ad > 3 ? 0 : 1 - ad * 0.16;
        el.style.zIndex = 50 - ad;
        el.style.pointerEvents = ad > 3 ? "none" : "auto";
        el.classList.toggle("is-active", dd === 0);
        el.setAttribute("aria-hidden", dd === 0 ? "false" : "true");
        if (ad <= 3) hydrate(el);
        var links = el.querySelectorAll("a");
        [].forEach.call(links, function (a) { a.tabIndex = -1; });
      });
    }
    function show(k, byUser) {
      index = (k + n) % n;
      layout();
      var text = items[index].querySelector(".cf-text");
      panel.innerHTML = text ? text.innerHTML : "";
      panel.classList.remove("swap"); void panel.offsetWidth; panel.classList.add("swap");
      panel.setAttribute("aria-live", byUser ? "polite" : "off");
      counter.textContent = (index + 1) + " / " + n;
      dots.forEach(function (d, j) {
        if (j === index) d.setAttribute("aria-current", "true");
        else d.removeAttribute("aria-current");
      });
    }
    function runningCf() { return motionOn && !userPaused && !hover && !focus && seen && !document.hidden; }
    function schedule() {
      clearTimeout(timer);
      if (runningCf()) timer = setTimeout(function () { show(index + 1, false); schedule(); }, interval);
    }
    function setPauseLabel() {
      var paused = userPaused || !motionOn;
      btnPause.textContent = paused ? "Play" : "Pause";
      btnPause.setAttribute("aria-label", (paused ? "Start" : "Stop") + " automatic cover changes");
    }
    btnNext.addEventListener("click", function () { show(index + 1, true); schedule(); });
    btnPrev.addEventListener("click", function () { show(index - 1, true); schedule(); });
    btnPause.addEventListener("click", function () {
      if (!motionOn) { userPaused = false; setMotion(true); if (toggle) { toggle.textContent = "Pause animation"; toggle.setAttribute("aria-pressed", "false"); } }
      else userPaused = !userPaused;
      setPauseLabel(); schedule();
    });
    var dragSuppress = false;
    items.forEach(function (el, k) {
      el.addEventListener("click", function (ev) {
        if (dragSuppress) { ev.preventDefault(); return; }
        if (k !== index) { ev.preventDefault(); show(k, true); schedule(); }
      });
    });
    cf.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowRight") { show(index + 1, true); schedule(); }
      else if (ev.key === "ArrowLeft") { show(index - 1, true); schedule(); }
    });
    if (track) {
      var pId = null, px0 = 0, pMoved = false;
      track.addEventListener("pointerdown", function (ev) {
        if (ev.button && ev.button !== 0) return;
        pId = ev.pointerId; px0 = ev.clientX; pMoved = false;
      });
      track.addEventListener("pointermove", function (ev) {
        if (pId === null || ev.pointerId !== pId) return;
        if (Math.abs(ev.clientX - px0) > 12) pMoved = true;
      });
      var endPointer = function (ev) {
        if (pId === null || ev.pointerId !== pId) return;
        var dx = ev.clientX - px0;
        pId = null;
        if (Math.abs(dx) > 40) {
          dragSuppress = true;
          setTimeout(function () { dragSuppress = false; }, 60);
          show(index + (dx < 0 ? 1 : -1), true);
          schedule();
        } else if (pMoved) {
          dragSuppress = true;
          setTimeout(function () { dragSuppress = false; }, 60);
        }
      };
      track.addEventListener("pointerup", endPointer);
      track.addEventListener("pointercancel", function () { pId = null; });
    }
    var lastWheel = 0;
    cf.addEventListener("wheel", function (ev) {
      if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY) && Math.abs(ev.deltaX) > 25) {
        ev.preventDefault();
        var now = Date.now();
        if (now - lastWheel < 360) return;
        lastWheel = now;
        show(index + (ev.deltaX > 0 ? 1 : -1), true);
        schedule();
      }
    }, { passive: false });
    cf.addEventListener("mouseenter", function () { hover = true; schedule(); });
    cf.addEventListener("mouseleave", function () { hover = false; schedule(); });
    cf.addEventListener("focusin", function () { focus = true; schedule(); });
    cf.addEventListener("focusout", function (ev) { if (!cf.contains(ev.relatedTarget)) { focus = false; schedule(); } });
    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("resize", layout);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { seen = en[0].isIntersecting; schedule(); }, { threshold: 0.3 }).observe(cf);
    }
    onMotion(function () { setPauseLabel(); schedule(); });
    setPauseLabel();
    show(0, false);
    schedule();
  }
})();
