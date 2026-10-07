import os

from dotenv import load_dotenv
from google import genai

from app.services.rag_service import search_documents


load_dotenv()

client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY")
)


def ask_rag(db, question: str):
    documents = search_documents(
        db=db,
        question=question,
        limit=3
    )

    if not documents:
        return "I could not find relevant information."

    context = "\n\n".join(
        document.content
        for document in documents
    )

    prompt = f"""
You are the NariBazar assistant.

Answer briefly using only the provided context.

If the answer is unavailable, say:
"I don't have enough information."

Context:
{context}

Question:
{question}
"""

    response = client.models.generate_content(
        model="gemini-3.6-flash",
        contents=prompt
    )

    if not response.text:
        return "I could not generate an answer right now."

    return response.text