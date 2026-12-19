(function () {
  "use strict";

  const { playIntro } = window.NNOS;
  const { createNavigation } = window.NNOS;
  const { createTaskbar } = window.NNOS;
  const { createDesktop } = window.NNOS;
  const { createBioWindow } = window.NNOS;
  const { createMusicPanel } = window.NNOS;

  const INTRO_SESSION_KEY = "personal-os:intro-complete:v31";

  const app = document.querySelector("#app");
  const introScreen = document.querySelector("#intro-screen");
  const desktopScreen = document.querySelector("#desktop-screen");
  const introCanvas = document.querySelector("#intro-canvas");
  const announcement = document.querySelector("#intro-announcement");

  const navigation = createNavigation({ app, introScreen, desktopScreen });
  let musicPanel = null;
  const taskbar = createTaskbar(desktopScreen, {
    onOpen: () => musicPanel?.close(),
  });
  musicPanel = createMusicPanel(desktopScreen, {
    onOpen: () => {
      taskbar.close();
      taskbar.refresh();
    },
  });
  const bioWindow = createBioWindow(desktopScreen);
  const desktop = createDesktop(desktopScreen, {
    onOpen: (icon) => {
      if (icon.id === "bio-file") bioWindow.open();
    },
  });

  function hasSeenIntroThisSession() {
    try {
      return window.sessionStorage.getItem(INTRO_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  }

  function markIntroSeenThisSession() {
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    } catch {
    }
  }

  function openDesktop({ animate = true } = {}) {
    document.title = "NNOS";
    taskbar.mount();
    desktop.mount();
    bioWindow.mount();
    musicPanel.mount();
    navigation.showDesktop({ animate });
    taskbar.refresh();
  }

  function finishIntro() {
    markIntroSeenThisSession();
    openDesktop();
    if (announcement) announcement.textContent = "Welcome to NNOS.";
  }

  async function boot() {
    const forceIntro = new URLSearchParams(window.location.search).get("intro") === "1";
    const shouldPlayIntro = forceIntro || !hasSeenIntroThisSession();

    if (!shouldPlayIntro) {
      openDesktop({ animate: false });
      if (announcement) announcement.textContent = "NNOS is ready.";
      return;
    }

    navigation.showIntro();

    try {
      await playIntro({ canvas: introCanvas, onComplete: finishIntro });
    } catch (error) {
      console.error("Intro could not be rendered.", error);
      if (announcement) announcement.textContent = "The intro could not start.";
      openDesktop();
    }
  }

  void boot();
})();
