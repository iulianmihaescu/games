// Keep the footer copyright year current.
document.querySelectorAll("[data-current-year]").forEach((el) => {
  el.textContent = String(new Date().getFullYear());
});

(() => {
  const header = document.querySelector(".site-header");
  if (!header) return;

  const menuButton = header.querySelector(".nav-toggle");
  const menuLabel = menuButton.querySelector(".nav-toggle-label");
  const groups = [...header.querySelectorAll(".nav-disclosure")];
  const mobile = window.matchMedia("(max-width: 760px)");
  const hover = window.matchMedia("(hover: hover) and (pointer: fine)");
  let hoverTimer;

  function cancelHover() {
    window.clearTimeout(hoverTimer);
  }

  function closeGroups(except) {
    for (const group of groups) {
      if (group !== except) group.open = false;
    }
  }

  function setMobileOpen(open) {
    cancelHover();
    menuButton.setAttribute("aria-expanded", String(open));
    const ro = document.documentElement.lang === "ro";
    menuLabel.textContent = open ? (ro ? "Închide" : "Close") : ro ? "Meniu" : "Menu";
    if (!open) closeGroups();
  }

  menuButton.addEventListener("click", () => {
    setMobileOpen(menuButton.getAttribute("aria-expanded") !== "true");
  });

  for (const group of groups) {
    const summary = group.querySelector("summary");

    summary.addEventListener("click", () => {
      cancelHover();
      closeGroups(group);
    });

    summary.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown") return;
      event.preventDefault();
      cancelHover();
      closeGroups(group);
      group.open = true;
      group.querySelector("a").focus();
    });

    group.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" || mobile.matches || !hover.matches) return;
      cancelHover();
      if (group.open) return;
      if (groups.some((item) => item.open && item.contains(document.activeElement))) return;
      hoverTimer = window.setTimeout(() => {
        closeGroups(group);
        group.open = true;
      }, 200);
    });

    group.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "mouse" || mobile.matches || !hover.matches) return;
      cancelHover();
      if (group.open && !group.contains(document.activeElement)) {
        hoverTimer = window.setTimeout(() => {
          group.open = false;
        }, 280);
      }
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    cancelHover();
    const openGroup = groups.find((group) => group.open);
    if (openGroup) {
      openGroup.open = false;
      openGroup.querySelector("summary").focus();
    } else if (mobile.matches && menuButton.getAttribute("aria-expanded") === "true") {
      setMobileOpen(false);
      menuButton.focus();
    }
  });

  function closeOutside(target) {
    cancelHover();
    if (!header.contains(target)) {
      setMobileOpen(false);
    } else {
      closeGroups(target.closest(".nav-disclosure"));
    }
  }

  document.addEventListener("pointerdown", (event) => closeOutside(event.target));
  document.addEventListener("focusin", (event) => closeOutside(event.target));
  mobile.addEventListener("change", () => setMobileOpen(false));
  window.addEventListener("pageshow", () => setMobileOpen(false));
  menuButton.hidden = false;
  header.setAttribute("data-navigation-ready", "");
})();
