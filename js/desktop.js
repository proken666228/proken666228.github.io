(function () {
  "use strict";

  function createDesktop(screen, { onOpen } = {}) {
    const icons = Array.from(screen.querySelectorAll(".desktop-icon"));
    let mounted = false;

    function setSelected(selectedIcon) {
      for (const icon of icons) {
        const selected = icon === selectedIcon;
        icon.classList.toggle("is-selected", selected);
        icon.setAttribute("aria-pressed", String(selected));
      }
    }

    function clearSelection() {
      setSelected(null);
    }

    function handleClick(event) {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const icon = target.closest(".desktop-icon");
      if (icon && screen.contains(icon)) {
        setSelected(icon);
        return;
      }

      if (target.closest(".taskbar, .clock-panel")) return;
      clearSelection();
    }

    function handleDoubleClick(event) {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const icon = target.closest(".desktop-icon");
      if (!icon || !screen.contains(icon)) return;
      onOpen?.(icon);
    }

    function handleKeydown(event) {
      if (event.key === "Escape") clearSelection();
    }

    function mount() {
      if (mounted) return;
      mounted = true;
      screen.addEventListener("click", handleClick);
      screen.addEventListener("dblclick", handleDoubleClick);
      document.addEventListener("keydown", handleKeydown);
    }

    return { mount, clearSelection };
  }

  window.NNOS = window.NNOS || {};
  window.NNOS.createDesktop = createDesktop;
})();
