from app.database import SessionLocal
from app.services.rag_index_service import index_all_services


db = SessionLocal()

try:
    print("Starting RAG indexing...")

    count = index_all_services(db)

    print(
        f"RAG indexing completed. "
        f"{count} service(s) indexed."
    )

finally:
    db.close()