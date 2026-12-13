export function createNavigation({ app, introScreen, desktopScreen }) {
  function showIntro() {
    app.dataset.screen = "intro";
    desktopScreen.classList.remove("is-visible");
    desktopScreen.hidden = true;
    introScreen.hidden = false;
  }

  function showDesktop({ animate = true } = {}) {
    app.dataset.screen = "desktop";
    desktopScreen.hidden = false;
    introScreen.hidden = true;

    if (!animate) {
      desktopScreen.classList.add("is-visible");
      return;
    }

    desktopScreen.classList.remove("is-visible");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => desktopScreen.classList.add("is-visible"));
    });
  }

  return { showIntro, showDesktop };
}
