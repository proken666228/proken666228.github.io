(function () {
  "use strict";

  const CLOCK_TICK_MS = 30_000;
  const PANEL_TICK_MS = 1_000;

  function createTaskbar(screen, { onOpen } = {}) {
    const clockButton = screen.querySelector("#clock-button");
    const clockLabel = screen.querySelector("#desktop-clock");
    const panel = screen.querySelector("#clock-panel");
    const panelTime = screen.querySelector("#clock-panel-time");
    const panelSeconds = screen.querySelector("#clock-panel-seconds");
    const panelDate = screen.querySelector("#clock-panel-date");
    const taskbar = screen.querySelector(".taskbar");

    let clockTimer = null;
    let panelTimer = null;
    let isOpen = false;

    function formatTime(now) {
      return new Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(now);
    }

    function formatSeconds(now) {
      return String(now.getSeconds()).padStart(2, "0");
    }

    function formatDate(now) {
      return new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(now);
    }

    function updateClock() {
      const now = new Date();
      if (clockLabel) {
        clockLabel.textContent = formatTime(now);
        clockLabel.dateTime = now.toISOString();
      }
    }

    function updatePanel(now = new Date()) {
      if (panelTime) {
        panelTime.textContent = formatTime(now);
        panelTime.dateTime = now.toISOString();
      }
      if (panelSeconds) panelSeconds.textContent = formatSeconds(now);
      if (panelDate) panelDate.textContent = formatDate(now);
    }

    function measureTaskbar() {
      if (!taskbar) return;
      const height = taskbar.offsetHeight;
      if (height > 0) screen.style.setProperty("--taskbar-height", `${height}px`);
    }

    function open() {
      if (!panel || isOpen) return;
      isOpen = true;
      onOpen?.();
      measureTaskbar();
      updatePanel();
      panel.dataset.open = "true";
      panel.setAttribute("aria-hidden", "false");
      clockButton?.setAttribute("aria-expanded", "true");
      panelTimer = window.setInterval(() => updatePanel(), PANEL_TICK_MS);
      document.addEventListener("pointerdown", handleDocumentPointerDown, true);
      document.addEventListener("keydown", handleKeydown, true);
    }

    function close() {
      if (!panel || !isOpen) return;
      isOpen = false;
      panel.dataset.open = "false";
      panel.setAttribute("aria-hidden", "true");
      clockButton?.setAttribute("aria-expanded", "false");
      if (panelTimer !== null) {
        window.clearInterval(panelTimer);
        panelTimer = null;
      }
      document.removeEventListener("pointerdown", handleDocumentPointerDown, true);
      document.removeEventListener("keydown", handleKeydown, true);
    }

    function toggle() {
      if (isOpen) close();
      else open();
    }

    function handleDocumentPointerDown(event) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panel?.contains(target)) return;
      if (clockButton?.contains(target)) return;
      close();
    }

    function handleKeydown(event) {
      if (event.key !== "Escape") return;
      close();
      clockButton?.focus();
    }

    function mount() {
      updateClock();
      measureTaskbar();
      if (clockTimer === null) {
        clockTimer = window.setInterval(updateClock, CLOCK_TICK_MS);
      }
      clockButton?.addEventListener("click", toggle);
      window.addEventListener("resize", measureTaskbar);
      window.addEventListener("orientationchange", measureTaskbar);
      if (taskbar && "ResizeObserver" in window) {
        new ResizeObserver(measureTaskbar).observe(taskbar);
      }
    }

    return { mount, close, refresh: measureTaskbar };
  }

  window.NNOS = window.NNOS || {};
  window.NNOS.createTaskbar = createTaskbar;
})();
