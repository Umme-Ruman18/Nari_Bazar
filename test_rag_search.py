from app.database import SessionLocal
from app.services.rag_service import search_documents


db = SessionLocal()

try:
    question = "Who provides bridal mehendi in Hyderabad?"

    results = search_documents(
        db=db,
        question=question,
        limit=5
    )

    print("Question:", question)
    print()

    for doc in results:
        print("Document ID:", doc.id)
        print("Type:", doc.document_type)
        print("Source ID:", doc.source_id)
        print("Content:")
        print(doc.content)
        print("-" * 50)

finally:
    db.close()