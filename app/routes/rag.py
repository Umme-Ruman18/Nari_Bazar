from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.rag_chat_service import ask_rag


router = APIRouter()


class RagQuestionRequest(BaseModel):
    question: str


class RagQuestionResponse(BaseModel):
    question: str
    answer: str


@router.post(
    "/chat",
    response_model=RagQuestionResponse
)
def rag_chat(
    data: RagQuestionRequest,
    db: Session = Depends(get_db)
):
    question = data.question.strip()

    if not question:
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty."
        )

    try:
        answer = ask_rag(
            db=db,
            question=question
        )

        return {
            "question": question,
            "answer": answer
        }

    except Exception as error:
        print("RAG chat error:", repr(error))

        raise HTTPException(
            status_code=500,
            detail="Unable to process the question."
        ) from error