(function () {
  "use strict";

  const DEFAULT_VOLUME = 15;

  const TRACKS = [
    {
      title: "Sea, Swallow Me",
      artist: "Cocteau Twins",
      src: "Assets/Musics/sea-swallow-me.mp3",
      cover: "Assets/Musics/sea-swallow-me.webp",
    },
    {
      title: "Punkrocker (feat. Iggy Pop)",
      artist: "Teddybears",
      src: "Assets/Musics/punkrocker.mp3",
      cover: "Assets/Musics/punkrocker.webp",
    },
  ];

  function shuffleTracks() {
    const list = TRACKS.slice();
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function createMusicPanel(screen, { onOpen } = {}) {
    const button = screen.querySelector("#music-button");
    const panel = screen.querySelector("#music-panel");
    const title = screen.querySelector("#music-title");
    const artist = screen.querySelector("#music-artist");
    const art = screen.querySelector(".music-panel-art img");
    const prevButton = screen.querySelector("#music-prev");
    const nextButton = screen.querySelector("#music-next");
    const toggleButton = screen.querySelector("#music-toggle");
    const playIcon = screen.querySelector(".music-icon-play");
    const pauseIcon = screen.querySelector(".music-icon-pause");
    const volumeInput = screen.querySelector("#music-volume");
    const audio = screen.querySelector("#music-audio");
    const playlist = shuffleTracks();

    let mounted = false;
    let isOpen = false;
    let trackIndex = 0;
    let isPlaying = false;
    let playRequest = 0;

    function describePlaybackError(error) {
      if (audio?.error) {
        if (audio.error.code === 4) return "Source error 4";
        if (audio.error.code === 3) return "Decode error 3";
        if (audio.error.code === 2) return "Network error 2";
        return "Audio error";
      }
      if (error?.name === "NotAllowedError") return "Autoplay blocked";
      if (error?.name === "NotSupportedError") return "Format not supported";
      if (error?.name === "NotReadableError") return "Audio unavailable";
      if (error?.name === "AbortError") return "Playback interrupted";
      return "Playback failed";
    }

    function renderTrack() {
      const track = playlist[trackIndex];
      if (!track) return;
      if (title) title.textContent = track.title;
      if (artist) artist.textContent = track.artist;
      if (art) art.src = track.cover || "Assets/Music.png";
      if (!audio) return;
      if (track.src) {
        if (audio.getAttribute("src") !== track.src) audio.src = track.src;
      } else {
        audio.removeAttribute("src");
      }
    }

    function updateToggle() {
      if (playIcon) playIcon.toggleAttribute("hidden", isPlaying);
      if (pauseIcon) pauseIcon.toggleAttribute("hidden", !isPlaying);
      toggleButton?.setAttribute("aria-label", isPlaying ? "Pause" : "Play");
      button?.classList.toggle("is-playing", isPlaying);
    }

    function play() {
      const track = playlist[trackIndex];
      if (!audio || !track?.src) return;
      const request = ++playRequest;
      if (artist) artist.textContent = track.artist;
      isPlaying = true;
      updateToggle();
      audio
        .play()
        .then(() => {
          if (request !== playRequest) return;
          isPlaying = true;
          updateToggle();
        })
        .catch((error) => {
          if (request !== playRequest) return;
          isPlaying = false;
          updateToggle();
          if (artist) artist.textContent = describePlaybackError(error);
        });
    }

    function pause() {
      playRequest += 1;
      if (audio) audio.pause();
      isPlaying = false;
      updateToggle();
    }

    function togglePlayback() {
      if (isPlaying) {
        pause();
      } else {
        play();
      }
    }

    function changeTrack(step) {
      if (playlist.length === 0) return;
      const shouldResume = isPlaying;
      trackIndex = (trackIndex + step + playlist.length) % playlist.length;
      isPlaying = false;
      playRequest += 1;
      if (audio) {
        audio.pause();
        if (audio.readyState > 0) audio.currentTime = 0;
      }
      renderTrack();
      updateToggle();
      if (shouldResume) play();
    }

    function handleEnded() {
      if (playlist.length === 1) {
        if (!audio) return;
        audio.currentTime = 0;
        play();
        return;
      }
      changeTrack(1);
    }

    function setVolume(value) {
      if (audio) audio.volume = value;
    }

    function openPanel() {
      if (!panel || isOpen) return;
      isOpen = true;
      onOpen?.();
      panel.dataset.open = "true";
      panel.setAttribute("aria-hidden", "false");
      button?.setAttribute("aria-expanded", "true");
      document.addEventListener("pointerdown", handleDocumentPointerDown, true);
      document.addEventListener("keydown", handleKeydown, true);
    }

    function closePanel() {
      if (!panel || !isOpen) return;
      isOpen = false;
      panel.dataset.open = "false";
      panel.setAttribute("aria-hidden", "true");
      button?.setAttribute("aria-expanded", "false");
      document.removeEventListener("pointerdown", handleDocumentPointerDown, true);
      document.removeEventListener("keydown", handleKeydown, true);
    }

    function handleDocumentPointerDown(event) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panel?.contains(target)) return;
      if (button?.contains(target)) return;
      closePanel();
    }

    function handleKeydown(event) {
      if (event.key !== "Escape") return;
      closePanel();
      button?.focus();
    }

    function mount() {
      if (mounted) return;
      mounted = true;
      button?.addEventListener("click", () => {
        if (isOpen) {
          closePanel();
        } else {
          openPanel();
        }
      });
      toggleButton?.addEventListener("click", togglePlayback);
      prevButton?.addEventListener("click", () => changeTrack(-1));
      nextButton?.addEventListener("click", () => changeTrack(1));
      audio?.addEventListener("ended", handleEnded);
      volumeInput?.addEventListener("input", () => {
        setVolume(Number(volumeInput.value) / 100);
      });
      if (volumeInput) volumeInput.value = String(DEFAULT_VOLUME);
      setVolume(DEFAULT_VOLUME / 100);
      renderTrack();
      updateToggle();
    }

    return { mount, open: openPanel, close: closePanel };
  }

  window.NNOS = window.NNOS || {};
  window.NNOS.createMusicPanel = createMusicPanel;
})();
