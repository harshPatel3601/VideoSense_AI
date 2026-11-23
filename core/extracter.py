# Action items, decisions, and open questions extractor
from functools import lru_cache
import os

from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnableLambda, RunnablePassthrough
from langchain_google_genai import ChatGoogleGenerativeAI


@lru_cache(maxsize=1)
def get_llm():
    return ChatGoogleGenerativeAI(
        model="gemini-3.5-flash-lite",
        api_key=os.getenv("GOOGLE_API_KEY"),
        max_retries=3,
    )


def build_chain(system_prompt: str):
    llm = get_llm()

    return (
        RunnablePassthrough()
        | RunnableLambda(lambda x: {"text": x})
        | ChatPromptTemplate.from_messages(
            [
                ("system", system_prompt),
                ("human", "{text}"),
            ]
        )
        | llm
        | StrOutputParser()
    )


def extract_action_items(transcript: str) -> str:
    if not transcript or not transcript.strip():
        return "No action items identified."

    chain = build_chain(
        "You are an AI video assistant. Identify and list all action items, ongoing tasks, "
        "work in progress, and planned next steps from the transcript.\n"
        "For each item provide:\n"
        "- Task: description\n"
        "- Owner: who is responsible (or team/role, or Not specified)\n"
        "- Status/Timeline: In progress, Planned, or deadline if mentioned\n\n"
        "Format as a clean numbered list."
    )
    return chain.invoke(transcript).strip()


def extract_key_decisions(transcript: str) -> str:
    if not transcript or not transcript.strip():
        return "No key decisions recorded."

    chain = build_chain(
        "You are an AI video assistant. Identify and list all key decisions made, "
        "agreed plans, design choices, and established conclusions from the transcript.\n\n"
        "Format as a numbered list with a clear title and brief explanation for each."
    )
    return chain.invoke(transcript).strip()


def extract_questions(transcript: str) -> str:
    if not transcript or not transcript.strip():
        return "No open questions pending."

    chain = build_chain(
        "You are an AI video assistant. Identify and list all open questions, "
        "unresolved topics, future choices under consideration, or points needing follow-up from the transcript.\n\n"
        "Format as a numbered list with a brief explanation for each."
    )
    return chain.invoke(transcript).strip()
