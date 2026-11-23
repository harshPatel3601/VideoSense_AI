import logging
import threading
import traceback
from django.db import connection

from assistant.models import Meeting

logger = logging.getLogger(__name__)


def process_meeting_background(meeting_id: str):
    """
    Background worker function that executes the GenAI pipeline
    without blocking Django's HTTP request-response cycle.
    Heavy GenAI modules are imported lazily here to ensure fast server startup.
    """
    # Lazy imports to keep web server startup instant and prevent Render 502 timeouts
    from core.extracter import (
        extract_action_items,
        extract_key_decisions,
        extract_questions,
    )
    from core.rag_engine import build_rag_chain
    from core.summarizer import generate_title, summarize
    from core.transcriber import transcribe_all
    from utils.audio_processor import process_input
    # Close any existing connection inherited from the parent thread
    connection.close()

    try:
        meeting = Meeting.objects.get(id=meeting_id)

        # Step 1: Prepare audio input
        meeting.status = 'downloading'
        meeting.progress_percent = 15
        meeting.status_detail = 'Downloading / Preparing audio input...'
        meeting.save(update_fields=['status', 'progress_percent', 'status_detail'])

        if meeting.source_type == 'youtube':
            source = meeting.source_input
        else:
            source = meeting.uploaded_file.path

        chunks = process_input(source)
        if not chunks:
            raise ValueError("No audio chunks could be generated from the provided source.")

        # Step 2: Transcription
        meeting.status = 'transcribing'
        meeting.progress_percent = 40
        meeting.status_detail = f"Transcribing {len(chunks)} chunk(s) using {meeting.language.title()}..."
        meeting.save(update_fields=['status', 'progress_percent', 'status_detail'])

        transcript = transcribe_all(chunks, language=meeting.language)
        if not transcript or not transcript.strip():
            raise ValueError("Transcription returned empty text. Please check the audio input.")

        meeting.transcript = transcript
        meeting.progress_percent = 60
        meeting.status_detail = 'Transcription complete. Analyzing meeting insights...'
        meeting.save(update_fields=['transcript', 'progress_percent', 'status_detail'])

        # Step 3: Summarization & Extraction
        meeting.status = 'analyzing'
        meeting.progress_percent = 75
        meeting.status_detail = 'Generating title, summary, action items, and decisions...'
        meeting.save(update_fields=['status', 'progress_percent', 'status_detail'])

        title = generate_title(transcript)
        summary = summarize(transcript)
        action_items = extract_action_items(transcript)
        key_decisions = extract_key_decisions(transcript)
        open_questions = extract_questions(transcript)

        # Step 4: Indexing ChromaDB for RAG
        meeting.status = 'indexing'
        meeting.progress_percent = 90
        meeting.status_detail = 'Building ChromaDB knowledge index for interactive chat...'
        meeting.save(update_fields=['status', 'progress_percent', 'status_detail'])

        build_rag_chain(transcript)

        # Step 5: Completion
        meeting.status = 'completed'
        meeting.progress_percent = 100
        meeting.status_detail = 'Analysis completed successfully!'
        meeting.title = title
        meeting.summary = summary
        meeting.action_items = action_items
        meeting.key_decisions = key_decisions
        meeting.open_questions = open_questions
        meeting.save()

        logger.info(f"Meeting {meeting_id} analysis completed successfully.")

    except Exception as e:
        logger.error(f"Error processing meeting {meeting_id}: {e}", exc_info=True)
        try:
            meeting = Meeting.objects.get(id=meeting_id)
            meeting.status = 'failed'
            meeting.status_detail = f"Processing failed: {str(e)}"
            meeting.error_message = traceback.format_exc()
            meeting.save(update_fields=['status', 'status_detail', 'error_message'])
        except Exception:
            pass
    finally:
        connection.close()


def start_pipeline_thread(meeting_id: str):
    """Spawn an asynchronous daemon thread to process the meeting."""
    worker = threading.Thread(
        target=process_meeting_background,
        args=(str(meeting_id),),
        daemon=True,
    )
    worker.start()
    return worker


def query_meeting_rag(meeting: Meeting, question: str) -> str:
    """Query the RAG chain for a given meeting."""
    from core.rag_engine import ask_question, build_rag_chain, load_rag_chain
    try:
        rag_chain = load_rag_chain()
    except Exception:
        if meeting.transcript:
            rag_chain = build_rag_chain(meeting.transcript)
        else:
            raise ValueError("Meeting transcript is not available to answer questions.")

    return ask_question(rag_chain, question)
