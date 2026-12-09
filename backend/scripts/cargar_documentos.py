"""Carga los documentos farmacológicos en Supabase (pgvector) usando embeddings de Gemini.

Ejecutar desde la carpeta backend:
    python -m scripts.cargar_documentos
"""
from __future__ import annotations

import sys
import uuid
import warnings
from pathlib import Path

warnings.filterwarnings("ignore", message=".*langchain-community.*")

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from langchain_community.vectorstores import SupabaseVectorStore  # noqa: E402
from langchain_core.documents import Document  # noqa: E402

from app.config import settings  # noqa: E402
from app.infrastructure.persistencia.supabase_repos import cliente_supabase  # noqa: E402
from app.infrastructure.rag.documentos import cargar_fragmentos  # noqa: E402
from app.infrastructure.rag.rag_gemini import crear_embeddings  # noqa: E402


def main() -> None:
    if not (settings.usa_supabase and settings.usa_gemini):
        sys.exit("Configura SUPABASE_URL, SUPABASE_KEY y GOOGLE_API_KEY en backend/.env")

    db = cliente_supabase()
    print("Borrando documentos anteriores...")
    db.table("documentos").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()

    docs = [Document(page_content=t, metadata={"fuente": f}) for t, f in cargar_fragmentos()]
    print(f"Generando embeddings de {len(docs)} fragmentos con Gemini...")
    SupabaseVectorStore.from_documents(
        docs, crear_embeddings(), client=db, table_name="documentos",
        query_name="match_documents", chunk_size=50,
        ids=[str(uuid.uuid4()) for _ in docs],
    )
    print("Listo. Documentos cargados en Supabase (pgvector).")


if __name__ == "__main__":
    main()
