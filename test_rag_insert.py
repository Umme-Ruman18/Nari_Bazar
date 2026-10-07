from app.database import SessionLocal
from app.models.rag_document import RagDocument
from app.services.embedding_service import create_embedding


db = SessionLocal()

try:
    text = """
    Provider Name: Jala Mehendi
    Category: Mehendi
    City: Hyderabad
    Service: Bridal Mehendi
    Description: Professional bridal mehendi services for weddings.
    Price: 2500
    """

    print("Creating embedding...")

    embedding = create_embedding(text)

    print("Embedding created.")
    print("Embedding dimensions:", len(embedding))

    document = RagDocument(
        document_type="service",
        source_id=1,
        content=text,
        embedding=embedding
    )

    db.add(document)
    db.commit()
    db.refresh(document)

    print("RAG document inserted successfully.")
    print("Document ID:", document.id)

except Exception as error:
    db.rollback()
    print("Error:", repr(error))
    raise

finally:
    db.close()