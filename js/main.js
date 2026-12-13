import { playIntro } from "./intro/intro.js?v=23";

const INTRO_SESSION_KEY = "personal-os:intro-complete:v23";
const DESKTOP_ENABLED = false;

const introCanvas = document.querySelector("#intro-canvas");
const desktopScreen = document.querySelector("#desktop-screen");
const announcement = document.querySelector("#intro-announcement");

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

function finishIntro() {
  markIntroSeenThisSession();
  if (announcement) announcement.textContent = "Intro complete. The screen remains black.";
}

async function boot() {
  const forceIntro = new URLSearchParams(window.location.search).get("intro") === "1";
  const shouldPlayIntro = forceIntro || !DESKTOP_ENABLED || !hasSeenIntroThisSession();

  if (desktopScreen) desktopScreen.hidden = true;

  if (!shouldPlayIntro) {
    if (announcement) announcement.textContent = "The intro has already been shown in this session.";
    return;
  }

  try {
    await playIntro({ canvas: introCanvas, onComplete: finishIntro });
  } catch (error) {
    console.error("Intro could not be rendered.", error);
    if (announcement) announcement.textContent = "The intro could not start. Reload the page.";
  }
}

void boot();
