// Message to show for a failed API call. The input stays on screen, so that the user can try again.
export function errorMessage(error, fallback) {
  if (!error?.response) return `${fallback} Le serveur ne répond pas : vérifiez la connexion, puis réessayez.`;
  const { status, data } = error.response;
  if (status >= 500 || typeof data?.error !== 'string') return `${fallback} Réessayez dans un instant.`;
  return `${fallback} ${data.error}`;
}

// Errors that no open window can show (loading, drag and drop): displayed by App
export function notifyError(message) {
  window.dispatchEvent(new CustomEvent('app-error', { detail: message }));
}

// Refresh after a successful save: a failure here must not look like a failed save
export async function refreshQuietly(refresh, ...args) {
  if (!refresh) return;
  try {
    await refresh(...args);
  } catch {
    notifyError("Enregistré, mais l'affichage n'a pas pu être mis à jour. Rechargez la page.");
  }
}
