// Small shared helpers used by the chat components. Kept dependency-free
// so this feature doesn't need any new npm packages.

export function getInitial(name) {
  const trimmed = (name || "").trim();
  return trimmed ? trimmed[0].toUpperCase() : "?";
}

export function formatMessageTime(isoString) {
  if (!isoString) return "";

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatThreadTimestamp(isoString) {
  if (!isoString) return "";

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return date.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) return "Yesterday";

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

export function truncate(text, maxLength = 46) {
  const value = text || "";
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

/* ---------------------------------------------------------------------
   Message notifications
   ---------------------------------------------------------------------
   When a chat message is sent, the recipient should be notified even if
   they're looking elsewhere in the dashboard. We keep this dependency-free:
     - a native browser Notification (if the visitor has granted permission)
     - an in-app toast (rendered by ChatInbox), which always works even
       when Notification permission was never granted/denied.
   ------------------------------------------------------------------- */

// Ask once per browser session. Never nags — only fires while permission
// is still in its default (unasked) state, and never throws if the
// Notification API isn't supported (older browsers / some mobile browsers).
export function requestChatNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) return;

  if (Notification.permission === "default") {
    Notification.requestPermission().catch(() => {});
  }
}

// Shows a native OS/browser notification for an incoming chat message.
// Silently does nothing if unsupported or not permitted — the in-app
// toast is what guarantees the person still finds out about the message.
export function showChatBrowserNotification({ title, body, onClick }) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    const notification = new Notification(title, {
      body,
      icon: "/favicon.svg",
      tag: "naaribazar-chat-message",
    });

    notification.onclick = () => {
      window.focus();
      if (onClick) onClick();
      notification.close();
    };
  } catch (err) {
    // Some browsers (notably iOS Safari) don't support the Notification
    // constructor at all — fail quietly, the in-app toast still covers it.
    console.warn("Browser notification unavailable:", err);
  }
}