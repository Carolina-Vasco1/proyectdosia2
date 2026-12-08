"""RAG con LangChain + Gemini + Supabase (pgvector).

- BuscadorVectorialSupabase: recupera fragmentos similares desde la tabla `documentos`.
- GeneradorGemini: redacta la respuesta usando SOLO esos fragmentos.
"""
from __future__ import annotations

import warnings

warnings.filterwarnings("ignore", message=".*langchain-community.*")

from langchain_community.vectorstores import SupabaseVectorStore
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings

from app.config import settings


def crear_embeddings() -> GoogleGenerativeAIEmbeddings:
    return GoogleGenerativeAIEmbeddings(
        model=settings.GEMINI_EMBEDDING_MODEL, google_api_key=settings.GOOGLE_API_KEY
    )


class BuscadorVectorialSupabase:
    def __init__(self, client):
        self.store = SupabaseVectorStore(
            client=client,
            embedding=crear_embeddings(),
            table_name="documentos",
            query_name="match_documents",
        )

    def buscar(self, consulta: str, k: int = 4) -> list[tuple[str, str]]:
        docs = self.store.similarity_search(consulta, k=k)
        return [(d.page_content, d.metadata.get("fuente", "documento")) for d in docs]


PROMPT = ChatPromptTemplate.from_messages([
    ("system",
     "Eres el asistente farmacológico de DOSIA, una app para personas adultas mayores.\n"
     "Reglas obligatorias:\n"
     "1. Responde SOLO con la información del CONTEXTO. Si no está, di que no tienes ese dato "
     "y sugiere consultar al médico o farmacéutico.\n"
     "2. No diagnostiques enfermedades, no cambies dosis ni recomiendes suspender o iniciar medicamentos.\n"
     "3. Usa español sencillo, frases cortas, segunda persona (tú) y máximo 90 palabras.\n"
     "4. Si hay un riesgo, dilo con claridad y recomienda hablar con su médico.\n"
     "5. No uses markdown, ni listas largas, ni tecnicismos."),
    ("human",
     "Medicamentos que toma la persona: {medicamentos}\n\n"
     "CONTEXTO:\n{contexto}\n\n"
     "PREGUNTA: {pregunta}"),
])


class GeneradorGemini:
    def __init__(self):
        llm = ChatGoogleGenerativeAI(
            model=settings.GEMINI_MODEL, google_api_key=settings.GOOGLE_API_KEY, temperature=0.2,
        )
        self.cadena = PROMPT | llm | StrOutputParser()

    def responder(self, pregunta: str, contexto: list[tuple[str, str]], medicamentos: list[str]) -> str:
        texto_contexto = "\n\n".join(f"[{f}] {c}" for c, f in contexto) or "(sin información)"
        return self.cadena.invoke({
            "pregunta": pregunta,
            "contexto": texto_contexto,
            "medicamentos": ", ".join(medicamentos) or "ninguno registrado",
        }).strip()
