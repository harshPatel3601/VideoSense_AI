# 🎬 VideoSense AI — Video & Meeting Assistant

A full-stack AI web application that transforms video recordings, YouTube videos, and meetings into executive summaries, actionable checklists, key decisions, and an interactive RAG (Retrieval-Augmented Generation) chat assistant.

Built with **Django**, **Tailwind CSS**, **Vanilla JavaScript**, **OpenAI Whisper**, **Sarvam AI**, **Google Gemini 3.5 Flash Lite**, and **ChromaDB**.

---

## ✨ Features

- **Dual Input Modes**:
  - **YouTube URL**: Paste any YouTube link to download and transcribe audio via `yt-dlp`.
  - **Local File Upload**: Drag-and-drop audio or video files (`.mp4`, `.mkv`, `.mov`, `.wav`, `.mp3`, `.m4a`).
- **Multilingual Transcription**:
  - **English**: Powered by local OpenAI Whisper (`tiny`, `base`, `small`, or `medium`).
  - **Hinglish**: Powered by Sarvam AI (`saaras:v2.5` speech-to-text translation).
- **Intelligent Insight Extraction (Gemini 3.5 Flash Lite)**:
  - **Executive Summary**: Core highlights and structured takeaways.
  - **Interactive Action Items Checklist**: Tasks with assigned owners and timelines, complete with interactive checkboxes.
  - **Key Decisions**: Clear summary of confirmed choices, layout plans, and conclusions.
  - **Open Questions**: Unresolved topics and follow-up points.
- **RAG Meeting Chatbot**:
  - Chat directly with the video transcript powered by **ChromaDB vector database** and **Google Gemini 3.5 Flash Lite**.
  - Instant quick-prompt suggestions.
- **Non-blocking Background Processing**:
  - Asynchronous background worker threads with real-time UI progress polling (`0%` to `100%`) so large video processing never times out.
- **Export Tools**:
  - One-click copy for summaries.
  - One-click text/report export (`.txt`).
  - Full searchable transcript explorer with real-time keyword highlighting.

---

## 🏗️ Architecture & Tech Stack

```mermaid
flowchart TD
    User["User Interface (HTML5 + Tailwind CSS + JS)"] -->|POST /api/process/| Django["Django Web Framework"]
    Django -->|Worker Thread| Pipeline["AI Pipeline"]
    
    subgraph AudioEngine ["1. Acquisition & STT"]
        Pipeline --> AudioProc["utils.audio_processor (yt-dlp + pydub + FFmpeg)"]
        AudioProc --> STT["core.transcriber (Whisper / Sarvam AI)"]
    end

    subgraph LLMEngine ["2. Analysis & Extraction"]
        STT --> Summarizer["core.summarizer (Gemini 3.5 Flash Lite)"]
        STT --> Extractor["core.extracter (Gemini 3.5 Flash Lite)"]
    end

    subgraph RAGEngine ["3. Knowledge Base"]
        STT --> Vector["core.vector (ChromaDB + HuggingFace Embeddings)"]
        Vector --> RAG["core.rag_engine (LangChain + Gemini RAG)"]
    end

    Pipeline -->|Save Record| DB[("SQLite Database")]
    User -->|GET /api/status/:id| Django
    User -->|POST /api/chat/:id| RAG
```

---

## 🚀 Quickstart: Local Development

### 1. Prerequisites
- Python 3.10, 3.11, or 3.12
- [FFmpeg](https://ffmpeg.org/download.html) installed and added to your system `PATH`
- Google Gemini API Key ([Google AI Studio](https://aistudio.google.com/))
- (Optional) Sarvam AI API Key ([Sarvam AI](https://www.sarvam.ai/))

### 2. Clone and Setup Environment

```bash
git clone https://github.com/your-username/video-assistant.git
cd video-assistant

# Create virtual environment
python -m venv .venv

# Activate virtual environment
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Open `.env` and fill in your API keys:
```env
GOOGLE_API_KEY=your_gemini_api_key
SARVAM_API_KEY=your_sarvam_api_key
WHISPER_MODEL=small
```

### 4. Run Migrations & Start Server

```bash
python manage.py migrate
python manage.py runserver
```

Open your browser and navigate to:
**[http://127.0.0.1:8000/](http://127.0.0.1:8000/)**

---

## 🌐 Deployment on Render

This repository is pre-configured for one-click deployment on [Render](https://render.com/) using `render.yaml` and `build.sh`.

### Method 1: Deploy with Render Blueprint (Recommended)

1. Push your repository to **GitHub** or **GitLab**.
2. Log in to your [Render Dashboard](https://dashboard.render.com/).
3. Click **New +** and select **Blueprint**.
4. Connect your repository. Render will automatically detect `render.yaml`.
5. Set the required secret environment variables:
   - `GOOGLE_API_KEY`: Your Gemini API key.
   - `SARVAM_API_KEY`: Your Sarvam API key (if using Hinglish mode).
6. Click **Apply**. Render will automatically build and deploy your service.

---

### Method 2: Manual Web Service Setup on Render

If you prefer setting up the web service manually:

1. In Render, click **New +** -> **Web Service**.
2. Connect your Git repository.
3. Configure the following fields:
   - **Name**: `ai-video-assistant`
   - **Region**: Choose the closest region (e.g., Oregon or Frankfurt).
   - **Branch**: `main`
   - **Runtime**: `Python`
   - **Build Command**: `chmod +x build.sh && ./build.sh`
   - **Start Command**: `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --timeout 300`
4. Under **Advanced** -> **Environment Variables**, add:
   | Key | Value / Note |
   |---|---|
   | `PYTHON_VERSION` | `3.11.9` |
   | `DEBUG` | `False` |
   | `SECRET_KEY` | Generate a random string or click **Generate** |
   | `GOOGLE_API_KEY` | Your Google Gemini API key |
   | `SARVAM_API_KEY` | Your Sarvam API key |
   | `WHISPER_MODEL` | `tiny` (recommended for Free/Starter tier) or `base` |
   | `SARVAM_SST_MODEL` | `saaras:v2.5` |
5. Click **Deploy Web Service**.

> [!TIP]
> **Memory & Tier Recommendation for Render**:
> OpenAI Whisper runs inference on CPU in cloud containers.
> - **Render Free Tier / Starter Tier (512MB RAM)**: Set `WHISPER_MODEL=tiny` in environment variables. `tiny` runs with minimal RAM (~150MB).
> - **Render Standard Tier (2GB+ RAM)**: You can comfortably set `WHISPER_MODEL=small` or `base`.

---

## 📂 Project Structure

```
├── assistant/                  # Django App for UI & APIs
│   ├── models.py               # Meeting & ChatMessage database models
│   ├── services.py             # Background thread pipeline runner
│   ├── views.py                # REST endpoints & dashboard rendering
│   └── urls.py                 # URL routing for app
├── config/                     # Django Project Configuration
│   ├── settings.py             # WhiteNoise, CORS, and storage settings
│   ├── urls.py                 # Root URL configuration
│   └── wsgi.py                 # Gunicorn WSGI entrypoint
├── core/                       # GenAI Core Engine
│   ├── extracter.py            # Gemini 3.5 Flash Lite insights extractor
│   ├── rag_engine.py           # Gemini RAG engine with ChromaDB
│   ├── summarizer.py           # Gemini summarization & title generation
│   ├── transcriber.py          # Whisper & Sarvam speech-to-text
│   └── vector.py               # ChromaDB vector store builder
├── utils/                      # Audio & Video Utilities
│   └── audio_processor.py      # yt-dlp downloading, WAV conversion & chunking
├── templates/                  # Frontend HTML Templates
│   ├── base.html               # Base layout with Tailwind CSS & Lucide icons
│   └── assistant/index.html    # Main dashboard, stepper, insights & chat drawer
├── static/                     # Static assets (JS & CSS)
│   ├── js/app.js               # Polling, DOM rendering & RAG chat handler
│   └── css/custom.css          # Custom styling & print utilities
├── build.sh                    # Linux build script for Render
├── render.yaml                 # Render Blueprint configuration
├── render.yml                  # Render configuration alias
├── .gitignore                  # Git ignore rules
├── .env.example                # Template for environment variables
└── requirements.txt            # Python dependencies
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Dashboard homepage |
| `GET` | `/meeting/<uuid:id>/` | View a specific analyzed meeting permalink |
| `POST` | `/api/process/` | Accepts YouTube URL or audio/video upload; spawns background job |
| `GET` | `/api/status/<uuid:id>/` | Polls progress percentage and returns completed results |
| `POST` | `/api/chat/<uuid:id>/` | Interacts with meeting transcript via Gemini ChromaDB RAG |
| `GET` | `/api/history/` | Returns list of recent meetings |

---

## 📄 License
This project is open-source and available under the [MIT License](LICENSE).
