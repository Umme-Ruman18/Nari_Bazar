from app.models.rag_document import RagDocument
from app.services.embedding_service import create_embedding


def search_documents(db, question: str, limit: int = 5):
    question_embedding = create_embedding(question)

    results = (
        db.query(RagDocument)
        .order_by(
            RagDocument.embedding.cosine_distance(
                question_embedding
            )
        )
        .limit(limit)
        .all()
    )

    return results