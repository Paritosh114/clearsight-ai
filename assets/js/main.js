/* ===== ClearSight AI — site interactions (vanilla, dependency-free) ===== */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- Nav: scrolled state + mobile menu ---- */
  var nav = document.getElementById("nav");
  var burger = document.getElementById("burger");
  var navLinks = document.getElementById("navLinks");
  function onScroll() { if (nav) nav.classList.toggle("scrolled", window.scrollY > 40); }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  if (burger && navLinks) {
    burger.addEventListener("click", function () {
      var open = navLinks.classList.toggle("open");
      burger.classList.toggle("open", open);
      nav.classList.toggle("menu-open", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    navLinks.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        navLinks.classList.remove("open"); burger.classList.remove("open");
        nav.classList.remove("menu-open");
        burger.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---- Reveal on scroll ---- */
  var reveals = document.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -8% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  }

  /* ---- Animated counters ---- */
  function animateCount(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    var dec = parseInt(el.getAttribute("data-dec") || "0", 10);
    var suffix = el.getAttribute("data-suffix") || "";
    if (reduce) { el.textContent = target.toFixed(dec) + suffix; return; }
    var start = null, dur = 1600;
    function tick(t) {
      if (!start) start = t;
      var p = Math.min((t - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * eased).toFixed(dec) + suffix;
      if (p < 1) requestAnimationFrame(tick); else el.textContent = target.toFixed(dec) + suffix;
    }
    requestAnimationFrame(tick);
  }
  var counters = document.querySelectorAll("[data-count]");
  if ("IntersectionObserver" in window && !reduce) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { animateCount(e.target); cio.unobserve(e.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { cio.observe(el); });
  } else {
    counters.forEach(animateCount);
  }

  /* ---- Eye explorer hotspots ---- */
  var PARTS = {
    cornea: { tag: "Cornea", name: "The Cornea", desc: "The clear front window of the eye. It focuses incoming light and protects the structures inside." },
    lens: { tag: "Lens", name: "The Lens", desc: "Sits just behind the iris and fine-tunes focus, bending light so a sharp image lands on the retina." },
    retina: { tag: "Retina", name: "The Retina", desc: "A highly sensitive layer at the back of the eye. It converts light into electrical signals — and it's where diabetic retinopathy first appears, which is why AI analyses it." },
    macula: { tag: "Macula / Fovea", name: "The Macula", desc: "The central part of the retina responsible for sharp, detailed vision — reading, faces, fine work. Damage here hits quality of life hardest." },
    optic: { tag: "Optic Nerve", name: "The Optic Nerve", desc: "The cable that sends the retina's signals to the brain, where they become the images you see." }
  };
  var tagEl = document.getElementById("eyeTag");
  var nameEl = document.getElementById("eyeName");
  var descEl = document.getElementById("eyeDesc");
  var hots = document.querySelectorAll(".hot");
  function selectPart(key, node) {
    var p = PARTS[key]; if (!p) return;
    if (tagEl) tagEl.textContent = p.tag;
    if (nameEl) nameEl.textContent = p.name;
    if (descEl) descEl.textContent = p.desc;
    hots.forEach(function (h) { h.classList.remove("active"); });
    if (node) node.classList.add("active");
  }
  hots.forEach(function (h) {
    h.addEventListener("click", function () { selectPart(h.getAttribute("data-part"), h); });
    h.setAttribute("tabindex", "0"); h.setAttribute("role", "button");
    h.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); selectPart(h.getAttribute("data-part"), h); }
    });
  });

  /* ---- Healthy vs diabetic compare slider ---- */
  var range = document.getElementById("compareRange");
  var top = document.getElementById("compareTop");
  var handle = document.getElementById("compareHandle");
  if (range && top && handle) {
    function setCompare(v) {
      top.style.width = v + "%";
      handle.style.left = v + "%";
      var inner = top.querySelector(".retina");
      if (inner) inner.style.width = (100 * 100 / Math.max(v, 1)) + "%";
    }
    range.addEventListener("input", function () { setCompare(this.value); });
    setCompare(range.value);
  }

  /* ---- Hero iris canvas: concentric scanning rings ---- */
  var canvas = document.getElementById("irisCanvas");
  if (canvas && !reduce) {
    var ctx = canvas.getContext("2d"), w, h, cx, cy, dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = w * 0.72; cy = h * 0.42;
    }
    window.addEventListener("resize", resize); resize();
    var t = 0;
    function draw() {
      ctx.clearRect(0, 0, w, h);
      var maxR = Math.min(w, h) * 0.55;
      // iris radial lines
      ctx.save(); ctx.translate(cx, cy);
      for (var i = 0; i < 90; i++) {
        var a = (i / 90) * Math.PI * 2;
        var r1 = maxR * 0.16, r2 = maxR * (0.34 + 0.12 * Math.sin(a * 7 + t * 0.4));
        ctx.strokeStyle = "rgba(185,154,103," + (0.05 + 0.05 * Math.abs(Math.sin(a * 5))) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.stroke();
      }
      ctx.restore();
      // scanning concentric rings
      for (var k = 0; k < 5; k++) {
        var pr = ((t * 0.18 + k / 5) % 1);
        ctx.beginPath();
        ctx.arc(cx, cy, maxR * pr, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(168,182,160," + (0.28 * (1 - pr)) + ")";
        ctx.lineWidth = 1.4; ctx.stroke();
      }
      // pupil glow
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.2);
      g.addColorStop(0, "rgba(16,42,36,0.9)"); g.addColorStop(1, "rgba(16,42,36,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, maxR * 0.2, 0, Math.PI * 2); ctx.fill();
      t += 0.016; requestAnimationFrame(draw);
    }
    draw();
  }

  /* ---- Apple-style pinned journey (scroll-driven zoom into the eye) ---- */
  var journey = document.getElementById("journey");
  var viz = document.getElementById("journeyViz");
  var bar = document.getElementById("journeyBar");
  var caps = journey ? journey.querySelectorAll(".jcap") : [];
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
  function updateJourney() {
    if (!journey || !viz || reduce) return;
    var rect = journey.getBoundingClientRect();
    var total = journey.offsetHeight - window.innerHeight;
    if (total <= 0) return;
    var p = clamp(-rect.top / total, 0, 1);
    viz.style.setProperty("--jscale", (1 + p * 7).toFixed(3));
    viz.style.setProperty("--jiris", (1 - smooth(0.18, 0.5, p)).toFixed(3));
    viz.style.setProperty("--jpupil", (1 - smooth(0.42, 0.62, p)).toFixed(3));
    viz.style.setProperty("--jretina", smooth(0.5, 0.8, p).toFixed(3));
    viz.style.setProperty("--jretscale", (0.4 + smooth(0.5, 0.9, p) * 0.8).toFixed(3));
    viz.style.setProperty("--jglow", (0.3 + 0.5 * Math.sin(p * Math.PI)).toFixed(3));
    if (bar) bar.style.width = (p * 100).toFixed(1) + "%";
    caps.forEach(function (c) {
      var f = parseFloat(c.getAttribute("data-from"));
      var t = parseFloat(c.getAttribute("data-to"));
      var on = (p >= f && p < t);
      c.style.opacity = on ? "1" : "0";
      c.style.transform = on ? "translateY(0) scale(1)" : "translateY(24px) scale(.98)";
    });
  }
  var ticking = false;
  function onScrollJourney() {
    if (!ticking) { ticking = true; requestAnimationFrame(function () { updateJourney(); ticking = false; }); }
  }
  if (journey && !reduce) {
    window.addEventListener("scroll", onScrollJourney, { passive: true });
    window.addEventListener("resize", onScrollJourney, { passive: true });
    updateJourney();
  }

  /* ---- Footer year ---- */
  var yr = document.getElementById("year");
  if (yr) yr.textContent = new Date().getFullYear();

  /* ---- Safety net: force reveals visible after 2.6s (slow scripts / crawlers) ---- */
  setTimeout(function () { reveals.forEach(function (el) { el.classList.add("in"); }); }, 2600);
})();
