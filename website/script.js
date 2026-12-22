(() => {
  const nav = document.querySelector(".nav");
  if (nav) {
    const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  const toggle = document.getElementById("navToggle");
  const panel = document.getElementById("mobilePanel");
  const desktopLinks = document.querySelector(".nav-links");
  const closePanel = () => {
    if (!toggle || !panel) return;
    panel.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
  };
  const buildPanel = () => {
    if (!panel || !desktopLinks || panel.childElementCount > 0) return;
    desktopLinks.querySelectorAll("a").forEach((link) => {
      panel.appendChild(link.cloneNode(true));
    });
    const cta = document.createElement("div");
    cta.className = "mobile-cta";
    [".nav-cta .btn-ghost", ".nav-cta .btn-primary"].forEach((sel) => {
      const source = document.querySelector(sel);
      if (!source) return;
      const clone = source.cloneNode(true);
      clone.classList.add("btn-block");
      cta.appendChild(clone);
    });
    if (cta.childElementCount > 0) panel.appendChild(cta);
  };
  if (toggle && panel) {
    toggle.addEventListener("click", () => {
      buildPanel();
      const open = panel.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    panel.addEventListener("click", (event) => {
      if (event.target.closest("a")) closePanel();
    });
    document.addEventListener("click", (event) => {
      if (!panel.classList.contains("open")) return;
      if (panel.contains(event.target) || toggle.contains(event.target)) return;
      closePanel();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closePanel();
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth >= 1100) closePanel();
    });
  }

  const reveals = Array.from(document.querySelectorAll(".reveal"));
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("in"));
  }
  // Safety net: never leave content hidden (screenshots, no-JS scroll, fast jumps).
  window.setTimeout(() => reveals.forEach((el) => el.classList.add("in")), 900);

  const stage = document.getElementById("bodyStage");
  const viewButtons = Array.from(document.querySelectorAll(".view-toggle button"));
  viewButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      viewButtons.forEach((b) => b.classList.toggle("on", b === btn));
      if (stage) stage.dataset.view = btn.dataset.view || "front";
    });
  });

  const search = document.getElementById("spotSearch");
  const spots = Array.from(document.querySelectorAll(".spot-item"));
  if (search) {
    search.addEventListener("input", () => {
      const q = search.value.trim().toLowerCase();
      spots.forEach((item) => {
        const hay = (item.dataset.search || item.textContent || "").toLowerCase();
        item.classList.toggle("hide", q.length > 0 && !hay.includes(q));
      });
    });
  }
})();
