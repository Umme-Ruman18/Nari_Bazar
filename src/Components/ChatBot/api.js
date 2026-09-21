const BASE_BACKEND = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/api\/v1\/?$/, "") : "http://localhost:8000";
const API_URL = import.meta.env.VITE_CHATBOT_API_URL || `${BASE_BACKEND}/chatbot`;

export async function sendMessageToAI(message) {
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message }),
    });

    if (!response.ok) {
      throw new Error("Failed to connect to server");
    }

    const data = await response.json();

    return data.reply;
  } catch (error) {
    console.error(error);

    return "⚠️ Sorry, I couldn't reach the server right now.";
  }
}