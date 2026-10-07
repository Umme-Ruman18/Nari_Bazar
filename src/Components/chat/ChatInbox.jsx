import React, { useEffect, useRef, useState, useCallback } from "react";
import api from "../../services/api";
import {
  getInitial,
  formatThreadTimestamp,
  truncate,
  requestChatNotificationPermission,
  showChatBrowserNotification,
} from "./chatUtils";
import "./Chat.css";

const POLL_INTERVAL_MS = 8000;
const TOAST_AUTO_DISMISS_MS = 6000;

const ChatInbox = ({
  role,
  currentId,
  selectedPartnerId,
  onSelectThread,
  refreshToken = 0,
}) => {
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toasts, setToasts] = useState([]);

  const previousThreadsRef = useRef(new Map());
  const isFirstFetchRef = useRef(true);

  const dismissToast = (toastId) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== toastId));
  };

  const notifyNewMessage = useCallback(
    (thread) => {
      const toastId = `${thread.provider_id}-${thread.user_id}-${Date.now()}`;

      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id: toastId,
          name: thread.partner_name || "New message",
          preview: truncate(thread.last_message, 64),
          image: thread.partner_image,
          thread,
        },
      ]);

      setTimeout(() => dismissToast(toastId), TOAST_AUTO_DISMISS_MS);

      showChatBrowserNotification({
        title: `New message from ${thread.partner_name || "someone"}`,
        body: thread.last_message || "You've received a new message.",
        onClick: () => onSelectThread(thread),
      });
    },
    [onSelectThread]
  );

  const fetchThreads = useCallback(
    async ({ silent } = {}) => {
      if (!currentId) return;
      if (!silent) setLoading(true);

      try {
        const endpoint =
          role === "provider"
            ? `/chat/threads/provider/${currentId}`
            : `/chat/threads/user/${currentId}`;

        const response = await api.get(endpoint);
        const nextThreads = Array.isArray(response.data) ? response.data : [];

        if (!isFirstFetchRef.current) {
          nextThreads.forEach((thread) => {
            const key = `${thread.provider_id}-${thread.user_id}`;
            const previous = previousThreadsRef.current.get(key);
            const lastFromMe = thread.last_sender_role === role;
            const isNewIncomingMessage =
              !lastFromMe &&
              previous &&
              previous.last_message_at !== thread.last_message_at;

            if (isNewIncomingMessage) notifyNewMessage(thread);
          });
        }

        previousThreadsRef.current = new Map(
          nextThreads.map((thread) => [
            `${thread.provider_id}-${thread.user_id}`,
            {
              last_message_at: thread.last_message_at,
              unread_count: thread.unread_count,
            },
          ])
        );
        isFirstFetchRef.current = false;
        setThreads(nextThreads);
        setError("");
      } catch (err) {
        console.error("Failed to load chat inbox:", err);
        if (!silent) setError("Couldn't load your conversations.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [role, currentId, notifyNewMessage]
  );

  useEffect(() => {
    requestChatNotificationPermission();
  }, []);

  useEffect(() => {
    isFirstFetchRef.current = true;
    previousThreadsRef.current = new Map();
    fetchThreads();
  }, [fetchThreads, refreshToken]);

  useEffect(() => {
    if (!currentId) return undefined;
    const timer = setInterval(() => fetchThreads({ silent: true }), POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [fetchThreads, currentId]);

  if (!currentId) {
    return (
      <div className="nb-chat-inbox">
        <p className="nb-chat-status-text">Please log in to view your messages.</p>
      </div>
    );
  }

  return (
    <div className="nb-chat-inbox">
      {toasts.length > 0 && (
        <div className="nb-chat-toast-stack" role="status" aria-live="polite">
          {toasts.map((toast) => (
            <button
              type="button"
              key={toast.id}
              className="nb-chat-toast"
              onClick={() => {
                onSelectThread(toast.thread);
                dismissToast(toast.id);
              }}
            >
              <span className="nb-chat-avatar nb-chat-toast-avatar" aria-hidden="true">
                {toast.image ? <img src={toast.image} alt="" /> : getInitial(toast.name)}
              </span>
              <span className="nb-chat-toast-body">
                <strong>{toast.name}</strong>
                <span className="nb-chat-toast-preview">{toast.preview}</span>
              </span>
              <span
                className="nb-chat-toast-close"
                aria-label="Dismiss"
                onClick={(e) => {
                  e.stopPropagation();
                  dismissToast(toast.id);
                }}
              >
                ✕
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="nb-chat-inbox-header">
        <h3>Messages</h3>
      </div>

      {loading && <p className="nb-chat-status-text">Loading conversations…</p>}
      {!loading && error && <p className="nb-chat-error-text">{error}</p>}
      {!loading && !error && threads.length === 0 && (
        <p className="nb-chat-status-text">
          {role === "provider"
            ? "No messages from customers yet."
            : "No conversations yet — message a provider from their profile page."}
        </p>
      )}

      <ul className="nb-chat-thread-list">
        {threads.map((thread) => {
          const isSelected = thread.partner_id === selectedPartnerId;
          const lastFromMe = thread.last_sender_role === role;

          return (
            <li key={`${thread.provider_id}-${thread.user_id}`}>
              <button
                type="button"
                className={`nb-chat-thread-row ${isSelected ? "nb-chat-thread-row-active" : ""}`}
                onClick={() => onSelectThread(thread)}
              >
                <div className="nb-chat-avatar" aria-hidden="true">
                  {thread.partner_image ? (
                    <img src={thread.partner_image} alt="" />
                  ) : (
                    getInitial(thread.partner_name)
                  )}
                </div>
                <div className="nb-chat-thread-row-body">
                  <div className="nb-chat-thread-row-top">
                    <strong>{thread.partner_name}</strong>
                    <span className="nb-chat-thread-row-time">
                      {formatThreadTimestamp(thread.last_message_at)}
                    </span>
                  </div>
                  <div className="nb-chat-thread-row-bottom">
                    <span className="nb-chat-thread-row-preview">
                      {lastFromMe ? "You: " : ""}{truncate(thread.last_message)}
                    </span>
                    {thread.unread_count > 0 && (
                      <span className="nb-chat-unread-badge">{thread.unread_count}</span>
                    )}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default ChatInbox;
