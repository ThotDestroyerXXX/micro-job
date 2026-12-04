/**
 * Navigates with a full page load. Used when the signed-in user changes, so
 * that nothing cached in memory for the previous visitor survives.
 */
export function reloadAt(path: string) {
  window.location.assign(path);
}
