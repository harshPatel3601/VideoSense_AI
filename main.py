from dotenv import load_dotenv

# Load .env BEFORE importing local modules so env vars (like SARVAM_API_KEY) are available at import time
load_dotenv()

from core.extracter import (
    extract_action_items,
    extract_key_decisions,
    extract_questions,
)
from core.rag_engine import ask_question, build_rag_chain
from core.summarizer import generate_title, summarize
from core.transcriber import transcribe_all
from utils.audio_processor import process_input


def run_pipeline(source: str, language: str = "english") -> dict:
    print("Starting AI Video Assistant...")
    chunks = process_input(source)
    transcript = transcribe_all(chunks, language)

    if not transcript or not transcript.strip():
        raise ValueError("Transcription returned empty text. Check the audio source.")

    print(f"Raw transcription (first 300 characters): {transcript[:300]}...")

    print("Generating title and summary...")
    title = generate_title(transcript)
    summary = summarize(transcript)

    print("Extracting action items, decisions, and open questions...")
    action_items = extract_action_items(transcript)
    decisions = extract_key_decisions(transcript)
    questions = extract_questions(transcript)

    rag_chain = build_rag_chain(transcript)

    return {
        "title": title,
        "transcript": transcript,
        "summary": summary,
        "action_items": action_items,
        "key_decisions": decisions,
        "open_questions": questions,
        "rag_chain": rag_chain,
    }


if __name__ == "__main__":
    source = input("Enter YouTube URL or local file path: ").strip().strip('"').strip("'")
    if not source:
        print("❌ No URL or file path provided. Exiting.")
        raise SystemExit(1)

    language = (input("Language (english/hinglish): ").strip().lower() or "english")
    if language not in {"english", "hinglish"}:
        print(f"⚠️ Unknown language '{language}', defaulting to 'english'.")
        language = "english"

    result = run_pipeline(source, language)

    print("\n" + "=" * 60)
    print(f"📌 Title: {result['title']}")
    print(f"\n📋 Summary:\n{result['summary']}")
    print(f"\n✅ Action Items:\n{result['action_items']}")
    print(f"\n🔑 Key Decisions:\n{result['key_decisions']}")
    print(f"\n❓ Open Questions:\n{result['open_questions']}")
    print("=" * 60)

    # Phase 2 — Chat with your meeting via RAG
    print("\n💬 Chat with your meeting (type 'exit' to quit)\n")
    rag_chain = result["rag_chain"]

    while True:
        try:
            question = input("You: ").strip()
        except (KeyboardInterrupt, EOFError):
            print("\n👋 Goodbye!")
            break

        if question.lower() in {"exit", "quit", "q"}:
            print("👋 Goodbye!")
            break
        if not question:
            continue

        try:
            answer = ask_question(rag_chain, question)
            print(f"\n🤖 Assistant: {answer}\n")
        except Exception as e:
            print(f"\n⚠️ Could not get an answer: {e}\n")
            