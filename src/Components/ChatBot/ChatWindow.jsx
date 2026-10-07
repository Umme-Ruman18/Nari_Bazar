import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

import { getLocalReply } from "./chatbotLogic";
import { sendMessageToAI } from "./api";

import ChatMessage from "./ChatMessage";
import ChatInput from "./ChatInput";
import TypingIndicator from "./TypingIndicator";
import SuggestedReplies from "./SuggestedReplies";


export default function ChatWindow({
  messages,
  setMessages,
  loading,
  setLoading,
}) {
  const navigate = useNavigate();
  const bottomRef = useRef(null);


  // -------------------------------------------------------
  // AUTO SCROLL TO LATEST MESSAGE
  // -------------------------------------------------------
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);


  // -------------------------------------------------------
  // SERVICE CATEGORIES
  // -------------------------------------------------------
  const categoryMap = {
    "Beauty & Wellness": "beauty-wellness",
    "Mehndi & Bridal": "mehndi-bridal",
    "Tailoring & Fashion": "tailoring-fashion",
    "Food & Catering": "food-catering",
    "Education & Tutoring": "education",
    "Yoga & Fitness": "yoga-fitness",
    "Home Services": "home-services",
    "Arts & Crafts": "arts-crafts",
  };


  const serviceCategories = Object.keys(
    categoryMap
  );


  // -------------------------------------------------------
  // CHECK WHETHER MESSAGE EXACTLY MATCHES CATEGORY
  // -------------------------------------------------------
  const findMatchingCategory = (text) => {
    return serviceCategories.find(
      (category) =>
        category.toLowerCase() ===
        text.trim().toLowerCase()
    );
  };


  // -------------------------------------------------------
  // HANDLE USER MESSAGE
  // -------------------------------------------------------
  const handleUserMessage = async (text) => {
    if (!text || !text.trim()) {
      return;
    }

    const cleanText = text.trim();


    // -----------------------------------------------------
    // SHOW USER MESSAGE
    // -----------------------------------------------------
    setMessages((prev) => [
      ...prev,
      {
        sender: "user",
        text: cleanText,
      },
    ]);


    // -----------------------------------------------------
    // SHOW TYPING INDICATOR
    // -----------------------------------------------------
    setLoading(true);


    try {
      // ---------------------------------------------------
      // FIRST CHECK SIMPLE LOCAL CONVERSATION
      // hi / hello / thanks / bye etc.
      // ---------------------------------------------------
      const localReply =
        getLocalReply(cleanText);


      if (localReply) {
        setMessages((prev) => [
          ...prev,
          {
            sender: "bot",
            text: localReply,
          },
        ]);

        return;
      }


      // ---------------------------------------------------
      // ALL REAL PROJECT QUESTIONS GO TO RAG
      // ---------------------------------------------------
      const ragReply =
        await sendMessageToAI(
          cleanText
        );


      // ---------------------------------------------------
      // DISPLAY RAG RESPONSE
      // ---------------------------------------------------
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: ragReply,
        },
      ]);


      // ---------------------------------------------------
      // OPTIONAL CATEGORY NAVIGATION
      // ---------------------------------------------------
      const matchingCategory =
        findMatchingCategory(
          cleanText
        );


      if (matchingCategory) {
        setTimeout(() => {
          navigate(
            `/explore?category=${encodeURIComponent(
              matchingCategory
            )}`
          );
        }, 1000);
      }

    } catch (error) {
      console.error(
        "Chatbot error:",
        error
      );


      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text:
            "Sorry, I could not process your question. " +
            "Please try again.",
        },
      ]);

    } finally {
      setLoading(false);
    }
  };


  // -------------------------------------------------------
  // UI
  // -------------------------------------------------------
  return (
    <>
      <div className="nb-chat-body">

        {messages.map(
          (message, index) => (
            <ChatMessage
              key={index}
              message={message}
            />
          )
        )}


        {/* ------------------------------------------------
            SUGGESTED QUESTIONS
        ------------------------------------------------ */}

        {messages.length === 1 && (
          <SuggestedReplies
            onSelect={(text) => {
              handleUserMessage(text);
            }}
          />
        )}


        {/* ------------------------------------------------
            TYPING INDICATOR
        ------------------------------------------------ */}

        {loading && (
          <TypingIndicator />
        )}


        <div ref={bottomRef}></div>

      </div>


      {/* --------------------------------------------------
          CHAT INPUT
      -------------------------------------------------- */}

      <ChatInput
        onSend={handleUserMessage}
        setMessages={setMessages}
        setLoading={setLoading}
      />
    </>
  );
}