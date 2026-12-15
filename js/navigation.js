(function () {
  "use strict";

  const INTRO_FADE_MS = 700;

  function createNavigation({ app, introScreen, desktopScreen }) {
    let hideTimer = null;

    function clearHideTimer() {
      if (hideTimer === null) return;
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }

    function showIntro() {
      clearHideTimer();
      app.dataset.screen = "intro";
      desktopScreen.hidden = true;
      introScreen.hidden = false;
      introScreen.classList.remove("is-hidden");
    }

    function showDesktop({ animate = true } = {}) {
      clearHideTimer();
      app.dataset.screen = "desktop";
      desktopScreen.hidden = false;
      introScreen.hidden = false;

      if (!animate) {
        introScreen.classList.remove("is-hidden");
        introScreen.hidden = true;
        return;
      }

      introScreen.classList.add("is-hidden");
      hideTimer = window.setTimeout(() => {
        hideTimer = null;
        introScreen.hidden = true;
        introScreen.classList.remove("is-hidden");
      }, INTRO_FADE_MS);
    }

    return { showIntro, showDesktop };
  }

  window.NNOS = window.NNOS || {};
  window.NNOS.createNavigation = createNavigation;
})();
