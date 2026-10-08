const API_URL = "https://api.naribazar.in/api/v1/rag/chat";

export async function sendMessageToAI(message) {
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question: message,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);

      console.error(
        "RAG API Error:",
        errorData
      );

      throw new Error(
        errorData?.detail ||
        "Failed to connect to RAG server"
      );
    }

    const data = await response.json();

    return data.answer;

  } catch (error) {
    console.error(
      "Chatbot RAG Error:",
      error
    );

    return "⚠️ Sorry, I couldn't get an answer right now. Please try again.";
  }
}