import React, { useEffect, useRef, useState, useCallback } from "react";
import api from "../../services/api";
import { getInitial, formatMessageTime } from "./chatUtils";
import "./Chat.css";

const POLL_INTERVAL_MS = 4000;

const ChatThread = ({
  providerId,
  userId,
  viewerRole,
  partnerName,
  partnerImage,
  onClose,
  onDeleted,
}) => {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  const messagesScrollRef = useRef(null);
  const pollTimerRef = useRef(null);
  const isFirstLoadRef = useRef(true);
  const lastMessageSignatureRef = useRef("");

  const canChat = Boolean(providerId) && Boolean(userId) && Boolean(viewerRole);

  const fetchThread = useCallback(
    async ({ silent } = {}) => {
      if (!canChat) return;
      if (!silent) setLoading(true);

      try {
        const response = await api.get(`/chat/messages/${providerId}/${userId}`, {
          params: { viewer_role: viewerRole },
        });
        setMessages(Array.isArray(response.data) ? response.data : []);
        setError("");
      } catch (err) {
        console.error("Failed to load chat thread:", err);
        if (!silent) setError("Couldn't load this conversation. Please try again.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [providerId, userId, viewerRole, canChat]
  );

  useEffect(() => {
    isFirstLoadRef.current = true;
    lastMessageSignatureRef.current = "";
    fetchThread();
  }, [fetchThread]);

  useEffect(() => {
    if (!canChat) return undefined;
    pollTimerRef.current = setInterval(() => fetchThread({ silent: true }), POLL_INTERVAL_MS);
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [fetchThread, canChat]);

  useEffect(() => {
    const container = messagesScrollRef.current;
    if (!container) return;

    const lastMessage = messages[messages.length - 1];
    const signature = lastMessage
      ? `${lastMessage.id}-${lastMessage._optimistic ? "pending" : "sent"}`
      : "";
    const isFirstLoad = isFirstLoadRef.current;
    const hasNewMessage = signature !== lastMessageSignatureRef.current;

    if (isFirstLoad || hasNewMessage) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: isFirstLoad ? "auto" : "smooth",
      });
    }

    lastMessageSignatureRef.current = signature;
    isFirstLoadRef.current = false;
  }, [messages]);

  const handleSend = async (event) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending || !canChat) return;

    setSending(true);
    setError("");

    const optimisticMessage = {
      id: `temp-${Date.now()}`,
      provider_id: providerId,
      user_id: userId,
      sender_role: viewerRole,
      message: trimmed,
      is_read: false,
      created_at: new Date().toISOString(),
      _optimistic: true,
    };

    setMessages((prev) => [...prev, optimisticMessage]);
    setDraft("");

    try {
      const response = await api.post("/chat/messages", {
        provider_id: providerId,
        user_id: userId,
        sender_role: viewerRole,
        message: trimmed,
      });

      setMessages((prev) =>
        prev.map((m) => (m.id === optimisticMessage.id ? response.data : m))
      );
    } catch (err) {
      console.error("Failed to send chat message:", err);
      setError("Message didn't send. Please try again.");
      setMessages((prev) => prev.filter((m) => m.id !== optimisticMessage.id));
      setDraft(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleDeleteChat = async () => {
    if (viewerRole !== "provider" || deleting || !canChat) return;

    const confirmed = window.confirm(
      `Delete the chat with ${partnerName || "this customer"}? This removes the entire conversation for both sides.`
    );
    if (!confirmed) return;

    setDeleting(true);
    setError("");

    try {
      await api.delete(`/chat/threads/${providerId}/${userId}`, {
        params: { viewer_role: "provider" },
      });

      if (onDeleted) onDeleted();
      else if (onClose) onClose();
    } catch (err) {
      console.error("Failed to delete chat:", err);
      setError(err.response?.data?.detail || "Could not delete this chat. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  if (!canChat) {
    return (
      <div className="nb-chat-thread nb-chat-empty-state">
        <p>Select a conversation to start chatting.</p>
      </div>
    );
  }

  return (
    <div className="nb-chat-thread">
      <div className="nb-chat-thread-header">
        {onClose && (
          <button type="button" className="nb-chat-back-btn" onClick={onClose} aria-label="Back to conversations">
            ←
          </button>
        )}

        <div className="nb-chat-avatar" aria-hidden="true">
          {partnerImage ? <img src={partnerImage} alt="" /> : getInitial(partnerName)}
        </div>

        <div className="nb-chat-thread-header-info">
          <strong>{partnerName || "Conversation"}</strong>
          <span className="nb-chat-thread-header-sub">
            {viewerRole === "user" ? "Service Provider" : "Customer"}
          </span>
        </div>

        {viewerRole === "provider" && (
          <button
            type="button"
            className="nb-chat-delete-btn"
            onClick={handleDeleteChat}
            disabled={deleting}
            aria-label="Delete chat"
            title="Delete chat"
          >
            {deleting ? "…" : "Delete"}
          </button>
        )}
      </div>

      <div className="nb-chat-messages-scroll" ref={messagesScrollRef}>
        {loading && <p className="nb-chat-status-text">Loading messages…</p>}
        {!loading && messages.length === 0 && !error && (
          <p className="nb-chat-status-text">No messages yet — say hello 👋</p>
        )}

        {!loading && messages.map((message) => {
          const isMine = message.sender_role === viewerRole;
          return (
            <div key={message.id} className={`nb-chat-bubble-row ${isMine ? "nb-chat-mine" : "nb-chat-theirs"}`}>
              <div className={`nb-chat-bubble ${message._optimistic ? "nb-chat-bubble-pending" : ""}`}>
                <span className="nb-chat-bubble-text">{message.message}</span>
                <span className="nb-chat-bubble-time">{formatMessageTime(message.created_at)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {error && <p className="nb-chat-error-text">{error}</p>}

      <form className="nb-chat-input-row" onSubmit={handleSend}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message…"
          maxLength={2000}
          disabled={sending || deleting}
        />
        <button type="submit" className="nb-chat-send-btn" disabled={sending || deleting || !draft.trim()}>
          {sending ? "…" : "Send"}
        </button>
      </form>
    </div>
  );
};

export default ChatThread;
