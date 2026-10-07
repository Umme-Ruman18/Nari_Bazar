import React, { useEffect } from "react";
import ChatThread from "./ChatThread";
import "./Chat.css";

/**
 * Full-screen-friendly overlay used on the Provider Profile page, so a
 * logged-in customer can message that provider directly without needing
 * an inbox — they already know exactly who they're chatting with.
 */
const ChatModal = ({ providerId, userId, providerName, providerImage, onClose }) => {
  // Let Escape close the modal, and stop the page behind it from scrolling.
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="nb-chat-modal-overlay" onClick={onClose}>
      <div
        className="nb-chat-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <ChatThread
          providerId={providerId}
          userId={userId}
          viewerRole="user"
          partnerName={providerName}
          partnerImage={providerImage}
          onClose={onClose}
        />
      </div>
    </div>
  );
};

export default ChatModal;