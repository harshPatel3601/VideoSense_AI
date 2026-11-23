import os

# Bind to Render's dynamic port (defaults to 10000)
port = os.environ.get("PORT", "10000")
bind = f"0.0.0.0:{port}"

# Concurrency & workers (1 worker is ideal for free/starter tiers with Whisper/Gemini)
workers = int(os.environ.get("WEB_CONCURRENCY", "1"))
threads = int(os.environ.get("GUNICORN_THREADS", "2"))
timeout = int(os.environ.get("GUNICORN_TIMEOUT", "300"))
keepalive = 5

# Log directly to stdout/stderr so requests show in Render Live Tail
accesslog = "-"
errorlog = "-"
loglevel = "info"
