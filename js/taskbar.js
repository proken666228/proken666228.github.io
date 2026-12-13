export function createTaskbar(screen) {
  const clock = screen.querySelector("#desktop-clock");
  let intervalId = null;

  function updateClock() {
    if (!clock) return;
    const now = new Date();
    clock.textContent = new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
    clock.dateTime = now.toISOString();
  }

  function mount() {
    if (intervalId !== null) return;
    updateClock();
    intervalId = window.setInterval(updateClock, 30_000);
  }

  return { mount };
}
