import { useState } from "react";

import {
  speakText,
  stopSpeaking,
} from "./speech";

import { PLACEHOLDER } from "./constants";

import {
  FaPaperPlane,
  FaMicrophone,
  FaVolumeUp,
  FaVolumeMute,
} from "react-icons/fa";


export default function ChatInput({
  onSend,
}) {
  const [input, setInput] = useState("");
  const [speakerOn, setSpeakerOn] = useState(true);
  const [isListening, setIsListening] = useState(false);


  // -------------------------------------------------------
  // SEND TEXT MESSAGE
  // -------------------------------------------------------
  const handleSend = () => {
    const cleanMessage = input.trim();

    if (!cleanMessage) {
      return;
    }

    setInput("");

    // Send message to ChatWindow
    // ChatWindow decides:
    // local reply OR RAG API
    onSend(cleanMessage);
  };


  // -------------------------------------------------------
  // VOICE INPUT
  // -------------------------------------------------------
  const startListening = () => {
    if (
      !("webkitSpeechRecognition" in window)
    ) {
      alert(
        "Speech Recognition is not supported in this browser."
      );

      return;
    }

    const recognition =
      new window.webkitSpeechRecognition();

    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setIsListening(true);

    recognition.start();


    recognition.onresult = (event) => {
      const voiceText =
        event.results[0][0].transcript;

      setInput("");

      // Voice message also follows
      // exactly the same RAG flow
      onSend(voiceText);
    };


    recognition.onerror = (error) => {
      console.error(
        "Speech recognition error:",
        error
      );
    };


    recognition.onend = () => {
      setIsListening(false);
    };
  };


  // -------------------------------------------------------
  // SPEAKER TOGGLE
  // -------------------------------------------------------
  const toggleSpeaker = () => {
    if (speakerOn) {
      stopSpeaking();
    }

    setSpeakerOn(
      (previous) => !previous
    );
  };


  // -------------------------------------------------------
  // UI
  // -------------------------------------------------------
  return (
    <div className="nb-chat-footer">

      <input
        type="text"
        value={input}
        placeholder={
          isListening
            ? "🎤 Listening..."
            : PLACEHOLDER
        }
        onChange={(event) =>
          setInput(event.target.value)
        }
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            handleSend();
          }
        }}
      />


      {/* Voice Input */}
      <button
        type="button"
        className="footer-icon"
        onClick={startListening}
        aria-label="Voice input"
      >
        <FaMicrophone />
      </button>


      {/* Speaker */}
      <button
        type="button"
        className={`footer-speaker ${
          speakerOn ? "" : "off"
        }`}
        onClick={toggleSpeaker}
        aria-label="Toggle speaker"
      >
        {speakerOn ? (
          <FaVolumeUp />
        ) : (
          <FaVolumeMute />
        )}
      </button>


      {/* Send */}
      <button
        type="button"
        className="footer-send"
        onClick={handleSend}
        aria-label="Send message"
      >
        <FaPaperPlane />
      </button>

    </div>
  );
}