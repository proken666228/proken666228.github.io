export function createDesktop(screen) {
  const clock = screen.querySelector("#desktop-clock");
  let intervalId = null;
  let mounted = false;

  function updateClock() {
    if (!clock) return;

    const now = new Date();
    clock.textContent = new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    }).format(now);
    clock.dateTime = now.toISOString();
  }

  function mount() {
    if (mounted) return;
    mounted = true;
    screen.dataset.mounted = "true";
    updateClock();
    intervalId = window.setInterval(updateClock, 60_000);
  }

  function destroy() {
    if (intervalId !== null) window.clearInterval(intervalId);
    intervalId = null;
    mounted = false;
    delete screen.dataset.mounted;
  }

  return { mount, destroy };
}
