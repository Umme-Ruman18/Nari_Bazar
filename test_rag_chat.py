from app.database import SessionLocal
from app.services.rag_chat_service import ask_rag


db = SessionLocal()

try:
    question = "Who provides bridal mehendi in Hyderabad?"

    answer = ask_rag(
        db=db,
        question=question
    )

    print("Question:")
    print(question)

    print("\nAnswer:")
    print(answer)

finally:
    db.close()