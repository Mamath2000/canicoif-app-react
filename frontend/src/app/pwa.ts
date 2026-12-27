// Installed application: page shown without network (see public/sw.js). Not in development, where Vite serves the files.
export function startPwa() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    // Refused over plain HTTP, or by the settings of the browser: the application works without it
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  // A page left open across an update asks for files that no longer exist: load the new version, once
  window.addEventListener('vite:preloadError', (event) => {
    const last = Number(sessionStorage.getItem('reloadedAt'));
    if (Date.now() - last < 60_000) return;
    event.preventDefault();
    sessionStorage.setItem('reloadedAt', String(Date.now()));
    window.location.reload();
  });
}
