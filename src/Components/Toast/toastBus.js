// Minimal event bus for toast notifications.
// Lets any component call showToast(...) without needing a Context provider
// or prop drilling. ToastContainer (mounted once in Layout) listens for
// "app:toast" events and renders them.

let idCounter = 0;

/**
 * Fire a toast notification.
 * @param {string} message - text to show
 * @param {"success"|"error"|"info"|"warning"} [type="info"]
 * @param {number} [duration=3200] - ms before auto-dismiss
 * @param {"mailsent"|"success"|"error"|"warning"|"invalid"|"alreadyexists"|"notfound"|"logout"|"delete"|null} [icon=null]
 *   Optional key naming one of the custom SVG icons in /public/videos/svgs/.
 *   When omitted, ToastContainer falls back to a default icon based on `type`.
 */
export function showToast(message, type = "info", duration = 3200, icon = null) {
  idCounter += 1;

  window.dispatchEvent(
    new CustomEvent("app:toast", {
      detail: {
        id: `toast-${Date.now()}-${idCounter}`,
        message,
        type,
        duration,
        icon,
      },
    })
  );
}
