import uuid
from django.db import models


class Meeting(models.Model):
    STATUS_CHOICES = [
        ('queued', 'Queued'),
        ('downloading', 'Downloading / Preparing Audio'),
        ('transcribing', 'Transcribing Audio'),
        ('analyzing', 'Extracting Summary & Insights'),
        ('indexing', 'Indexing Knowledge Base'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    source_type = models.CharField(max_length=20, choices=[('youtube', 'YouTube'), ('upload', 'File Upload')])
    source_input = models.CharField(max_length=500, blank=True, null=True)
    uploaded_file = models.FileField(upload_to='uploads/', blank=True, null=True)
    language = models.CharField(max_length=20, default='english')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='queued')
    progress_percent = models.IntegerField(default=0)
    status_detail = models.CharField(max_length=255, default='Task initialized...')
    error_message = models.TextField(blank=True, null=True)

    # Generated Content
    title = models.CharField(max_length=255, blank=True, null=True)
    summary = models.TextField(blank=True, null=True)
    action_items = models.TextField(blank=True, null=True)
    key_decisions = models.TextField(blank=True, null=True)
    open_questions = models.TextField(blank=True, null=True)
    transcript = models.TextField(blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title or f"Meeting ({self.created_at.strftime('%b %d, %Y %H:%M')})"


class ChatMessage(models.Model):
    ROLE_CHOICES = [
        ('user', 'User'),
        ('assistant', 'Assistant'),
    ]

    meeting = models.ForeignKey(Meeting, on_delete=models.CASCADE, related_name='messages')
    role = models.CharField(max_length=15, choices=ROLE_CHOICES)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"{self.role}: {self.content[:40]}"
