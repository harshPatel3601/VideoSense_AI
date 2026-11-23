import json
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, render
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from assistant.models import ChatMessage, Meeting
from assistant.services import query_meeting_rag, start_pipeline_thread


def healthz(request):
    """Instant health check endpoint for Render proxy."""
    return JsonResponse({'status': 'ok'})


def index(request, pk=None):
    """Render main dashboard with optional pre-selected meeting."""
    try:
        # Wrap in list() to force evaluation immediately inside try-except
        recent_meetings = list(Meeting.objects.all()[:15])
    except Exception:
        recent_meetings = []

    selected_meeting = None
    chat_history = []

    if pk:
        try:
            selected_meeting = get_object_or_404(Meeting, pk=pk)
            chat_history = list(selected_meeting.messages.all())
        except Exception:
            selected_meeting = None
            chat_history = []

    return render(
        request,
        'assistant/index.html',
        {
            'recent_meetings': recent_meetings,
            'selected_meeting': selected_meeting,
            'chat_history': chat_history,
        },
    )


@require_POST
def api_process(request):
    """
    Initiate processing of a YouTube video or uploaded audio/video file.
    Runs asynchronously and returns a job/meeting ID.
    """
    source_type = request.POST.get('source_type', 'youtube').strip()
    language = request.POST.get('language', 'english').strip().lower()
    if language not in {'english', 'hinglish'}:
        language = 'english'

    youtube_url = request.POST.get('youtube_url', '').strip()
    uploaded_file = request.FILES.get('audio_file')

    if source_type == 'youtube':
        if not youtube_url:
            return JsonResponse({'success': False, 'error': 'Please provide a valid YouTube URL.'}, status=400)
        meeting = Meeting.objects.create(
            source_type='youtube',
            source_input=youtube_url,
            language=language,
            status='queued',
            status_detail='Queued for download...',
        )
    elif source_type == 'upload':
        if not uploaded_file:
            return JsonResponse({'success': False, 'error': 'Please upload an audio or video file.'}, status=400)
        meeting = Meeting.objects.create(
            source_type='upload',
            source_input=uploaded_file.name,
            uploaded_file=uploaded_file,
            language=language,
            status='queued',
            status_detail='File uploaded. Queued for processing...',
        )
    else:
        return JsonResponse({'success': False, 'error': 'Invalid source type specified.'}, status=400)

    # Launch background thread
    start_pipeline_thread(meeting.id)

    return JsonResponse(
        {
            'success': True,
            'meeting_id': str(meeting.id),
            'message': 'Analysis initiated successfully.',
        }
    )


@require_GET
def api_status(request, pk):
    """Poll meeting processing status and fetch results upon completion."""
    try:
        meeting = Meeting.objects.get(pk=pk)
    except Meeting.DoesNotExist:
        return JsonResponse({'success': False, 'error': 'Meeting not found.'}, status=404)

    return JsonResponse(
        {
            'success': True,
            'id': str(meeting.id),
            'status': meeting.status,
            'progress_percent': meeting.progress_percent,
            'status_detail': meeting.status_detail,
            'error_message': meeting.error_message,
            'title': meeting.title or 'Untitled Meeting',
            'summary': meeting.summary,
            'action_items': meeting.action_items,
            'key_decisions': meeting.key_decisions,
            'open_questions': meeting.open_questions,
            'transcript': meeting.transcript,
            'language': meeting.language,
            'source_type': meeting.source_type,
            'created_at': meeting.created_at.strftime('%b %d, %Y %H:%M'),
        }
    )


@require_POST
def api_chat(request, pk):
    """Interact with meeting via Gemini RAG engine."""
    meeting = get_object_or_404(Meeting, pk=pk)

    if meeting.status != 'completed':
        return JsonResponse(
            {'success': False, 'error': 'Meeting analysis is not yet completed.'},
            status=400,
        )

    # Parse question from JSON body or form data
    question = ''
    if request.content_type == 'application/json':
        try:
            body = json.loads(request.body.decode('utf-8'))
            question = body.get('question', '').strip()
        except Exception:
            pass
    else:
        question = request.POST.get('question', '').strip()

    if not question:
        return JsonResponse({'success': False, 'error': 'Question cannot be empty.'}, status=400)

    # Save user message
    user_msg = ChatMessage.objects.create(
        meeting=meeting,
        role='user',
        content=question,
    )

    try:
        answer = query_meeting_rag(meeting, question)
        # Save assistant message
        asst_msg = ChatMessage.objects.create(
            meeting=meeting,
            role='assistant',
            content=answer,
        )
        return JsonResponse(
            {
                'success': True,
                'answer': answer,
                'created_at': asst_msg.created_at.strftime('%H:%M'),
            }
        )
    except Exception as e:
        return JsonResponse(
            {'success': False, 'error': f"Failed to get answer: {str(e)}"},
            status=500,
        )


@require_GET
def api_history(request):
    """List recent meetings."""
    meetings = Meeting.objects.all().values('id', 'title', 'status', 'created_at')[:20]
    return JsonResponse(
        {
            'success': True,
            'meetings': list(meetings),
        }
    )
