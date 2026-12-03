import { useEffect, useState } from "react";
import nariSakhiIcon from "../../assets/Images/nari-sakhi-icon.png";
import ChatHeader from "./ChatHeader";
import ChatWindow from "./ChatWindow";
import { WELCOME_MESSAGE } from "./constants";

import "./ChatBot.css";

export default function ChatBot() {
  const initialMessages = [WELCOME_MESSAGE];

  const [isOpen, setIsOpen] = useState(false);
// Disable background scrolling only on mobile when chatbot is open
useEffect(() => {
  if (!isOpen) return;

  const mediaQuery = window.matchMedia("(max-width: 768px)");

  const previousBodyOverflow = document.body.style.overflow;
  const previousHtmlOverflow = document.documentElement.style.overflow;

  const updateScrollLock = () => {
    if (mediaQuery.matches) {
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    }
  };

  updateScrollLock();

  mediaQuery.addEventListener("change", updateScrollLock);

  return () => {
    document.body.style.overflow = previousBodyOverflow;
    document.documentElement.style.overflow = previousHtmlOverflow;

    mediaQuery.removeEventListener("change", updateScrollLock);
  };
}, [isOpen]);
  // Controls whether "Ask NariSakhi AI" text is visible
  const [showLauncherText, setShowLauncherText] = useState(true);

  const [messages, setMessages] = useState(initialMessages);
  const [loading, setLoading] = useState(false);

  /*
   * After 4 seconds:
   * hide the text and keep only the chatbot icon.
   */
  useEffect(() => {
    if (isOpen) return;

    const timer = setTimeout(() => {
      setShowLauncherText(false);
    }, 4000);

    return () => clearTimeout(timer);
  }, [isOpen]);

  /*
   * Open chatbot
   */
  const openChatbot = () => {
    setIsOpen(true);
    setShowLauncherText(false);
  };

  /*
   * Close chatbot
   */
  const closeChatbot = () => {
    setIsOpen(false);

    // Stop any ongoing chatbot voice when closing
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    // Show text again for a few seconds
    setShowLauncherText(true);
  };

  /*
   * Refresh chatbot
   */
  const handleRefresh = () => {
    setMessages(initialMessages);
    setLoading(false);

    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  return (
    <>
    {/* Background blur overlay - Mobile only */}
{isOpen && (
  <div
    className="nb-chat-backdrop"
    aria-hidden="true"
  />
)}
      {/* =========================================
          FLOATING NARISAKHI ICON
      ========================================= */}

     {!isOpen && (
  <button
    type="button"
    className={`ask-narisakhi-launcher ${
      showLauncherText
        ? "launcher-expanded"
        : "launcher-icon-only"
    }`}
    onClick={openChatbot}
    aria-label="Ask NariSakhi AI"
  >
    <span className="ask-narisakhi-logo">
      <img
        src={nariSakhiIcon}
        alt="NariSakhi"
      />
    </span>

    {showLauncherText && (
      <span className="ask-narisakhi-label label-visible">
        Ask NariSakhi AI
      </span>
    )}
  </button>
)}

      {/* =========================================
          CHATBOT WINDOW
          OPENS AT TOP-RIGHT
      ========================================= */}

      {isOpen && (
        <div className="nb-chat-window chatbot-open-top">
          <ChatHeader
            onClose={closeChatbot}
            onRefresh={handleRefresh}
          />

          <ChatWindow
            messages={messages}
            setMessages={setMessages}
            loading={loading}
            setLoading={setLoading}
          />
        </div>
      )}
    </>
  );
}

