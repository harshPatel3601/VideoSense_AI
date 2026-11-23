from functools import lru_cache
import os

from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnableLambda, RunnablePassthrough
from langchain_google_genai import ChatGoogleGenerativeAI

from core.vector import build_vector_store, get_retriver, load_vector_store

SYSTEM_PROMPT = """You are an expert meeting assistant. Answer the user's question
based ONLY on the meeting transcript context provided below.

If the answer is not found in the context, say:
"I could not find this information in the meeting transcript."

Always be concise and precise. If quoting someone, mention it clearly.

Context from meeting transcript:
{context}"""


@lru_cache(maxsize=1)
def get_llm():
    return ChatGoogleGenerativeAI(
        model="gemini-3.5-flash-lite",
        api_key=os.getenv("GOOGLE_API_KEY"),
        max_retries=3,
    )


def format_docs(docs) -> str:
    return "\n\n".join(doc.page_content for doc in docs)


def _create_rag_chain(vector_store, k: int = 5):
    retriever = get_retriver(vector_store, k=k)
    llm = get_llm()

    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", SYSTEM_PROMPT),
            ("human", "{question}"),
        ]
    )

    return (
        {
            "context": retriever | RunnableLambda(format_docs),
            "question": RunnablePassthrough(),
        }
        | prompt
        | llm
        | StrOutputParser()
    )


def build_rag_chain(transcript: str):
    vector_store = build_vector_store(transcript)
    return _create_rag_chain(vector_store, k=5)


def load_rag_chain():
    vector_store = load_vector_store()
    return _create_rag_chain(vector_store, k=5)


def ask_question(rag_chain, question: str) -> str:
    answer = rag_chain.invoke(question)
    return answer.strip()