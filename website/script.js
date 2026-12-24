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

  const releaseList = document.getElementById("releaseList");
  if (releaseList) {
    const REPO = "KashifKhn/actiderm";
    const latestCard = document.getElementById("latest");
    const latestVersion = document.getElementById("latestVersion");
    const latestMeta = document.getElementById("latestMeta");
    const latestDownload = document.getElementById("latestDownload");
    const latestNotes = document.getElementById("latestNotes");
    const latestChecksum = document.getElementById("latestChecksum");

    const el = (tag, cls, text) => {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text != null) node.textContent = text;
      return node;
    };

    const fmtSize = (bytes) => {
      if (!Number.isFinite(bytes) || bytes <= 0) return "";
      if (bytes >= 1024 * 1024 * 1024) return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
      return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    };

    const fmtDate = (iso) => {
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return "";
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
    };

    const externalLink = (cls, text, href) => {
      const a = el("a", cls, text);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      return a;
    };

    const showFallback = () => {
      const fallback = el("p", "release-state", "Live release data could not be loaded. ");
      fallback.appendChild(
        externalLink(null, "Browse all releases on GitHub", `https://github.com/${REPO}/releases`)
      );
      fallback.append(".");
      releaseList.replaceChildren(fallback);
      latestMeta.textContent = "Showing a link to GitHub Releases (live data unavailable).";
      latestDownload.href = `https://github.com/${REPO}/releases/latest`;
      latestDownload.target = "_blank";
      latestDownload.rel = "noopener";
      latestNotes.hidden = false;
      latestNotes.href = `https://github.com/${REPO}/releases/latest`;
      latestChecksum.hidden = true;
    };

    const loadReleases = async () => {
      try {
        const res = await fetch(
          `https://api.github.com/repos/${REPO}/releases?per_page=100`,
          {
            headers: { Accept: "application/vnd.github+json" },
            cache: "no-store",
          }
        );
        if (!res.ok) throw new Error(`GitHub API returned ${res.status}`);
        const data = await res.json();
        const releases = (Array.isArray(data) ? data : [])
          .filter((r) => r && !r.draft && r.tag_name)
          .map((r) => {
            const assets = Array.isArray(r.assets) ? r.assets : [];
            return {
              tag: r.tag_name,
              name: r.name || r.tag_name,
              date: r.published_at || r.created_at || "",
              url: r.html_url || `https://github.com/${REPO}/releases`,
              prerelease: Boolean(r.prerelease),
              apk: assets.find((a) => /\.apk$/i.test(a.name || "")),
              sha: assets.find((a) => /\.sha256$/i.test(a.name || "")),
            };
          })
          .sort((a, b) => new Date(b.date) - new Date(a.date));

        if (releases.length === 0) {
          latestMeta.textContent = "No published releases yet.";
          releaseList.replaceChildren(
            el("p", "release-state", "No releases have been published yet. Check back soon.")
          );
          return;
        }

        const latest = releases.find((r) => !r.prerelease) || releases[0];
        latestVersion.textContent = latest.name;
        const latestSize = latest.apk ? fmtSize(latest.apk.size) : "";
        latestMeta.textContent = [
          latest.tag,
          fmtDate(latest.date),
          latestSize ? `${latestSize} APK` : "",
          "arm64-v8a",
        ]
          .filter(Boolean)
          .join(" · ");

        const label = latestDownload.querySelector("[data-download-label]");
        if (latest.apk) {
          latestDownload.href = latest.apk.browser_download_url;
          latestDownload.setAttribute("download", latest.apk.name);
          latestDownload.removeAttribute("target");
          latestDownload.removeAttribute("rel");
          if (label) {
            label.textContent = latestSize
              ? `Download latest APK (${latestSize})`
              : "Download latest APK";
          }
        } else {
          latestDownload.href = latest.url;
          latestDownload.target = "_blank";
          latestDownload.rel = "noopener";
          if (label) label.textContent = "View latest release";
        }

        latestNotes.hidden = false;
        latestNotes.href = latest.url;

        const digest = latest.apk && latest.apk.digest
          ? String(latest.apk.digest).replace(/^sha256:/i, "")
          : "";
        latestChecksum.replaceChildren();
        if (digest || latest.sha) {
          latestChecksum.hidden = false;
          if (digest) {
            const digestLine = el("span", "release-checksum-line");
            digestLine.append(document.createTextNode("SHA-256: "), el("code", null, digest));
            latestChecksum.appendChild(digestLine);
          }
          if (latest.sha) {
            const fileLine = el("span", "release-checksum-line");
            fileLine.append(document.createTextNode("Checksum file: "));
            fileLine.appendChild(
              externalLink(null, latest.sha.name, latest.sha.browser_download_url)
            );
            latestChecksum.appendChild(fileLine);
          }
        } else {
          latestChecksum.hidden = true;
        }

        const history = releases.filter((r) => r !== latest);
        if (history.length === 0) {
          releaseList.replaceChildren(
            el(
              "p",
              "release-state",
              "This is the first published release. Older APKs will appear here after future releases."
            )
          );
          return;
        }

        const fragment = document.createDocumentFragment();
        history.forEach((r) => {
          const row = el("article", "release-row");
          const info = el("div", "release-row-info");
          const title = el("h3", "release-row-title");
          title.appendChild(el("span", null, r.name));
          title.appendChild(el("span", "release-badge", r.tag));
          if (r.prerelease) title.appendChild(el("span", "release-badge pre", "Pre-release"));

          const metaParts = [
            r.apk ? r.apk.name : "",
            fmtDate(r.date),
            r.apk ? fmtSize(r.apk.size) : "",
          ].filter(Boolean);
          info.append(title, el("p", "release-row-meta", metaParts.join(" · ")));

          const actions = el("div", "release-row-actions");
          if (r.apk) {
            const download = el("a", "btn btn-ghost btn-sm", "Download APK");
            download.href = r.apk.browser_download_url;
            download.setAttribute("download", r.apk.name);
            actions.appendChild(download);
          }
          if (r.sha) {
            actions.appendChild(
              externalLink("release-mini", "SHA-256", r.sha.browser_download_url)
            );
          }
          actions.appendChild(externalLink("release-mini", "Notes", r.url));

          row.append(info, actions);
          fragment.appendChild(row);
        });
        releaseList.replaceChildren(fragment);
      } catch (error) {
        showFallback();
      } finally {
        latestCard.setAttribute("aria-busy", "false");
        releaseList.setAttribute("aria-busy", "false");
      }
    };

    loadReleases();
  }
})();
