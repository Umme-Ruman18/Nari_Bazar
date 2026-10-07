// chatbotLogic.js

export function getLocalReply(message) {
  const msg = message.toLowerCase().trim();

  // Greetings
  if (
    msg === "hi" ||
    msg === "hello" ||
    msg === "hey" ||
    msg === "hii" ||
    msg === "good morning" ||
    msg === "good evening"
  ) {
    return `👋 Welcome to NariBazar!

I'm your AI Assistant.

You can ask me about:
• Service providers
• Categories
• Offers and prices
• Provider locations
• Available services
• Booking help

How can I help you today?`;
  }

  // Small conversation replies
  if (["ok", "okay", "kk", "k"].includes(msg)) {
    return "😊 Great! Let me know if you need anything else.";
  }

  if (
    ["yes", "yeah", "yep", "sure", "continue"].includes(msg)
  ) {
    return "👍 Sure! What would you like to know?";
  }

  if (
    ["no", "nope", "not now"].includes(msg)
  ) {
    return "😊 No problem. I'm here whenever you need me.";
  }

  if (
    ["thanks", "thank you", "thx", "thanku"].includes(msg)
  ) {
    return "😊 You're welcome!";
  }

  if (
    ["bye", "goodbye", "see you"].includes(msg)
  ) {
    return "👋 Bye! Have a wonderful day.";
  }

  // Anything else goes to RAG
  return null;
}