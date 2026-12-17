(function () {
  "use strict";

  const OPEN_MS = 240;
  const CLOSE_MS = 170;
  const MINIMIZE_MS = 320;
  const RESTORE_MS = 340;

  function prefersReducedMotion() {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  }

  function createBioWindow(screen) {
    const win = screen.querySelector("#bio-window");
    const titleBar = screen.querySelector("#bio-window-bar");
    const minimizeButton = screen.querySelector("#bio-window-minimize");
    const closeButton = screen.querySelector("#bio-window-close");
    const taskbar = screen.querySelector(".taskbar");
    const taskbarButton = screen.querySelector("#bio-taskbar-button");

    let mounted = false;
    let active = false;
    let minimized = false;
    let positioned = false;
    let moved = false;
    let drag = null;
    let animation = null;
    let transitionId = 0;

    function getWorkspace() {
      const taskbarHeight = taskbar ? taskbar.offsetHeight : 0;
      return {
        width: screen.clientWidth,
        height: Math.max(0, screen.clientHeight - taskbarHeight),
      };
    }

    function clampPosition(left, top) {
      const workspace = getWorkspace();
      const maxLeft = Math.max(0, workspace.width - win.offsetWidth);
      const maxTop = Math.max(0, workspace.height - win.offsetHeight);
      return {
        left: Math.min(Math.max(0, left), maxLeft),
        top: Math.min(Math.max(0, top), maxTop),
      };
    }

    function setPosition(left, top) {
      const position = clampPosition(left, top);
      win.style.left = `${Math.round(position.left)}px`;
      win.style.top = `${Math.round(position.top)}px`;
    }

    function center() {
      const workspace = getWorkspace();
      setPosition(
        (workspace.width - win.offsetWidth) / 2,
        (workspace.height - win.offsetHeight) / 2,
      );
    }

    function currentPosition() {
      const left = Number.parseFloat(win.style.left);
      const top = Number.parseFloat(win.style.top);
      return {
        left: Number.isFinite(left) ? left : 0,
        top: Number.isFinite(top) ? top : 0,
      };
    }

    function placeWindow() {
      positioned = true;
      if (!moved) {
        center();
        return;
      }
      const { left, top } = currentPosition();
      setPosition(left, top);
    }

    function syncTaskbar() {
      if (!taskbarButton) return;
      const visible = active && !minimized;
      taskbarButton.hidden = !active;
      taskbarButton.classList.toggle("is-open", visible);
      taskbarButton.classList.toggle("is-minimized", active && minimized);
      taskbarButton.setAttribute("aria-pressed", String(visible));
    }

    function cancelAnimation() {
      transitionId += 1;
      if (animation) {
        animation.cancel();
        animation = null;
      }
      win.classList.remove("is-animating");
      return transitionId;
    }

    function runAnimation(keyframes, options, onFinish) {
      const id = transitionId;
      win.classList.add("is-animating");
      const currentAnimation = win.animate(keyframes, options);
      animation = currentAnimation;
      currentAnimation.finished
        .then(() => {
          if (id !== transitionId) return;
          animation = null;
          win.classList.remove("is-animating");
          onFinish?.();
        })
        .catch(() => {});
    }

    function getTaskbarOrigin() {
      if (!taskbarButton) return null;
      const winRect = win.getBoundingClientRect();
      const buttonRect = taskbarButton.getBoundingClientRect();
      if (!winRect.width || !winRect.height || !buttonRect.width || !buttonRect.height) {
        return null;
      }
      return {
        x: buttonRect.left + buttonRect.width / 2 - winRect.left,
        y: buttonRect.top + buttonRect.height / 2 - winRect.top,
        scaleX: Math.max(0.04, buttonRect.width / winRect.width),
        scaleY: Math.max(0.04, buttonRect.height / winRect.height),
      };
    }

    function playOpenAnimation() {
      if (prefersReducedMotion()) return;
      runAnimation(
        [
          { transform: "scale(0.92)", opacity: 0 },
          { transform: "scale(1)", opacity: 1 },
        ],
        { duration: OPEN_MS, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
    }

    function resetWindow() {
      win.hidden = true;
      win.classList.remove("is-animating");
      win.style.removeProperty("left");
      win.style.removeProperty("top");
      positioned = false;
      moved = false;
      animation = null;
    }

    function open() {
      if (!win) return;
      if (active) {
        if (minimized) restore();
        return;
      }
      active = true;
      minimized = false;
      win.hidden = false;
      placeWindow();
      syncTaskbar();
      cancelAnimation();
      playOpenAnimation();
    }

    function restore() {
      if (!active) {
        open();
        return;
      }
      if (!minimized && !win.hidden) return;
      minimized = false;
      cancelAnimation();
      win.hidden = false;
      placeWindow();
      syncTaskbar();

      if (prefersReducedMotion()) return;
      const origin = getTaskbarOrigin();
      if (!origin) {
        playOpenAnimation();
        return;
      }

      const originCss = `${origin.x}px ${origin.y}px`;
      runAnimation(
        [
          {
            transformOrigin: originCss,
            transform: `scale(${origin.scaleX}, ${origin.scaleY})`,
            opacity: 0.3,
          },
          { transformOrigin: originCss, transform: "scale(1, 1)", opacity: 1 },
        ],
        { duration: RESTORE_MS, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
    }

    function stopDrag(pointerId) {
      if (!drag) return;
      if (pointerId !== undefined && pointerId !== drag.pointerId) return;
      const activePointerId = drag.pointerId;
      drag = null;
      win.classList.remove("is-dragging");
      if (titleBar?.hasPointerCapture?.(activePointerId)) {
        titleBar.releasePointerCapture(activePointerId);
      }
    }

    function minimize() {
      if (!active || minimized) return;
      stopDrag();
      minimized = true;
      cancelAnimation();
      syncTaskbar();

      const origin = getTaskbarOrigin();
      if (prefersReducedMotion() || !origin) {
        win.hidden = true;
        return;
      }

      const originCss = `${origin.x}px ${origin.y}px`;
      runAnimation(
        [
          { transformOrigin: originCss, transform: "scale(1, 1)", opacity: 1, offset: 0 },
          {
            transformOrigin: originCss,
            transform: "scale(0.7, 0.32)",
            opacity: 0.85,
            offset: 0.55,
          },
          {
            transformOrigin: originCss,
            transform: `scale(${origin.scaleX}, ${origin.scaleY})`,
            opacity: 0,
            offset: 1,
          },
        ],
        { duration: MINIMIZE_MS, easing: "cubic-bezier(0.5, 0, 0.3, 1)" },
        () => {
          win.hidden = true;
        },
      );
    }

    function close() {
      if (!active) return;
      active = false;
      minimized = false;
      stopDrag();
      syncTaskbar();
      cancelAnimation();

      if (win.hidden || prefersReducedMotion()) {
        resetWindow();
        return;
      }

      runAnimation(
        [
          { transform: "scale(1)", opacity: 1 },
          { transform: "scale(0.95)", opacity: 0 },
        ],
        { duration: CLOSE_MS, easing: "cubic-bezier(0.4, 0, 1, 1)" },
        resetWindow,
      );
    }

    function toggle() {
      if (!active) {
        open();
      } else if (minimized) {
        restore();
      } else {
        minimize();
      }
    }

    function handleBarPointerDown(event) {
      if (event.button !== 0 || !active || minimized || win.hidden) return;
      if (event.target instanceof Element && event.target.closest("button")) return;

      const rect = win.getBoundingClientRect();
      const screenRect = screen.getBoundingClientRect();
      drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        left: rect.left - screenRect.left,
        top: rect.top - screenRect.top,
      };
      win.classList.add("is-dragging");
      titleBar.setPointerCapture(event.pointerId);
      event.preventDefault();
    }

    function handleBarPointerMove(event) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      moved = true;
      setPosition(
        drag.left + event.clientX - drag.startX,
        drag.top + event.clientY - drag.startY,
      );
    }

    function handleBarPointerUp(event) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      stopDrag(event.pointerId);
    }

    function handleResize() {
      if (!win || win.hidden || !positioned) return;
      if (!moved) {
        center();
        return;
      }
      const { left, top } = currentPosition();
      setPosition(left, top);
    }

    function mount() {
      if (mounted || !win) return;
      mounted = true;
      titleBar?.addEventListener("pointerdown", handleBarPointerDown);
      titleBar?.addEventListener("pointermove", handleBarPointerMove);
      titleBar?.addEventListener("pointerup", handleBarPointerUp);
      titleBar?.addEventListener("pointercancel", handleBarPointerUp);
      minimizeButton?.addEventListener("click", minimize);
      closeButton?.addEventListener("click", close);
      taskbarButton?.addEventListener("click", toggle);
      window.addEventListener("resize", handleResize);
      syncTaskbar();
    }

    return { mount, open, close, minimize };
  }

  window.NNOS = window.NNOS || {};
  window.NNOS.createBioWindow = createBioWindow;
})();
