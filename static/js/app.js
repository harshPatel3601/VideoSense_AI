/**
 * VideoSense AI - Frontend Interactive Controller
 * Handles: Tabs, Drag & Drop, Async Processing, Polling, Dynamic Rendering, and RAG Chat.
 */

document.addEventListener('DOMContentLoaded', () => {
    // -------------------------------------------------------------
    // 1. Element Selectors
    // -------------------------------------------------------------
    const csrfToken = document.querySelector('#csrfForm [name=csrfmiddlewaretoken]')?.value;

    const tabYoutubeBtn = document.getElementById('tabYoutubeBtn');
    const tabUploadBtn = document.getElementById('tabUploadBtn');
    const youtubeTabContent = document.getElementById('youtubeTabContent');
    const uploadTabContent = document.getElementById('uploadTabContent');
    const sourceTypeInput = document.getElementById('sourceTypeInput');
    const youtubeUrlInput = document.getElementById('youtubeUrlInput');
    const pasteUrlBtn = document.getElementById('pasteUrlBtn');

    const dropZone = document.getElementById('dropZone');
    const audioFileInput = document.getElementById('audioFileInput');
    const selectedFileInfo = document.getElementById('selectedFileInfo');
    const selectedFileName = document.getElementById('selectedFileName');
    const selectedFileSize = document.getElementById('selectedFileSize');

    const processForm = document.getElementById('processForm');
    const submitProcessBtn = document.getElementById('submitProcessBtn');
    const submitBtnIcon = document.getElementById('submitBtnIcon');
    const submitBtnText = document.getElementById('submitBtnText');

    const inputSection = document.getElementById('inputSection');
    const progressSection = document.getElementById('progressSection');
    const progressBar = document.getElementById('progressBar');
    const progressPercentText = document.getElementById('progressPercentText');
    const progressDetailText = document.getElementById('progressDetailText');
    const errorContainer = document.getElementById('errorContainer');
    const errorMessage = document.getElementById('errorMessage');
    const retryBtn = document.getElementById('retryBtn');

    const resultsSection = document.getElementById('resultsSection');
    const meetingTitle = document.getElementById('meetingTitle');
    const badgeLanguage = document.getElementById('badgeLanguage');
    const badgeDate = document.getElementById('badgeDate');
    const summaryContent = document.getElementById('summaryContent');
    const actionItemsContent = document.getElementById('actionItemsContent');
    const decisionsContent = document.getElementById('decisionsContent');
    const questionsContent = document.getElementById('questionsContent');

    const toggleTranscriptBtn = document.getElementById('toggleTranscriptBtn');
    const toggleTranscriptText = document.getElementById('toggleTranscriptText');
    const toggleTranscriptIcon = document.getElementById('toggleTranscriptIcon');
    const transcriptContainer = document.getElementById('transcriptContainer');
    const transcriptSearchInput = document.getElementById('transcriptSearchInput');
    const transcriptContent = document.getElementById('transcriptContent');

    const copySummaryBtn = document.getElementById('copySummaryBtn');
    const downloadReportBtn = document.getElementById('downloadReportBtn');
    const analyzeAnotherBtn = document.getElementById('analyzeAnotherBtn');

    const chatForm = document.getElementById('chatForm');
    const chatInput = document.getElementById('chatInput');
    const chatSendBtn = document.getElementById('chatSendBtn');
    const chatMessages = document.getElementById('chatMessages');

    let pollInterval = null;
    let currentRawData = null;

    // Format any initial markdown elements if pre-rendered
    if (window.marked) {
        if (summaryContent && summaryContent.textContent.trim()) {
            summaryContent.innerHTML = marked.parse(summaryContent.textContent.trim());
        }
        if (actionItemsContent && actionItemsContent.textContent.trim()) {
            actionItemsContent.innerHTML = formatActionItems(actionItemsContent.textContent.trim());
        }
        if (decisionsContent && decisionsContent.textContent.trim()) {
            decisionsContent.innerHTML = marked.parse(decisionsContent.textContent.trim());
        }
        if (questionsContent && questionsContent.textContent.trim()) {
            questionsContent.innerHTML = marked.parse(questionsContent.textContent.trim());
        }
    }

    // -------------------------------------------------------------
    // 2. Tab Navigation (YouTube URL vs Upload File)
    // -------------------------------------------------------------
    function switchTab(type) {
        if (type === 'youtube') {
            sourceTypeInput.value = 'youtube';
            tabYoutubeBtn.className = 'flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 border-brand-600 text-brand-600 transition';
            tabUploadBtn.className = 'flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 border-transparent text-slate-500 hover:text-slate-800 transition';
            youtubeTabContent.classList.remove('hidden');
            uploadTabContent.classList.add('hidden');
        } else {
            sourceTypeInput.value = 'upload';
            tabUploadBtn.className = 'flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 border-brand-600 text-brand-600 transition';
            tabYoutubeBtn.className = 'flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 border-transparent text-slate-500 hover:text-slate-800 transition';
            uploadTabContent.classList.remove('hidden');
            youtubeTabContent.classList.add('hidden');
        }
    }

    if (tabYoutubeBtn) tabYoutubeBtn.addEventListener('click', () => switchTab('youtube'));
    if (tabUploadBtn) tabUploadBtn.addEventListener('click', () => switchTab('upload'));

    // Quick Paste URL button
    if (pasteUrlBtn) {
        pasteUrlBtn.addEventListener('click', async () => {
            try {
                const text = await navigator.clipboard.readText();
                if (text) {
                    youtubeUrlInput.value = text;
                }
            } catch (err) {
                console.log('Clipboard access denied.');
            }
        });
    }

    // -------------------------------------------------------------
    // 3. File Drag and Drop
    // -------------------------------------------------------------
    if (dropZone && audioFileInput) {
        dropZone.addEventListener('click', () => audioFileInput.click());

        ['dragenter', 'dragover'].forEach(name => {
            dropZone.addEventListener(name, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropZone.classList.add('border-brand-500', 'bg-brand-50/40');
            });
        });

        ['dragleave', 'drop'].forEach(name => {
            dropZone.addEventListener(name, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropZone.classList.remove('border-brand-500', 'bg-brand-50/40');
            });
        });

        dropZone.addEventListener('drop', (e) => {
            const files = e.dataTransfer.files;
            if (files && files.length > 0) {
                audioFileInput.files = files;
                displaySelectedFile(files[0]);
            }
        });

        audioFileInput.addEventListener('change', () => {
            if (audioFileInput.files && audioFileInput.files.length > 0) {
                displaySelectedFile(audioFileInput.files[0]);
            }
        });
    }

    function displaySelectedFile(file) {
        if (!file) return;
        selectedFileName.textContent = file.name;
        selectedFileSize.textContent = `(${(file.size / (1024 * 1024)).toFixed(1)} MB)`;
        selectedFileInfo.classList.remove('hidden');
    }

    // -------------------------------------------------------------
    // 4. Form Submission & Starting Job
    // -------------------------------------------------------------
    if (processForm) {
        processForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const sourceType = sourceTypeInput.value;
            if (sourceType === 'youtube' && !youtubeUrlInput.value.trim()) {
                alert('Please enter a YouTube video URL.');
                youtubeUrlInput.focus();
                return;
            }

            if (sourceType === 'upload' && (!audioFileInput.files || audioFileInput.files.length === 0)) {
                alert('Please select or drop an audio/video file to upload.');
                return;
            }

            // Set loading state
            submitProcessBtn.disabled = true;
            submitBtnIcon.setAttribute('data-lucide', 'loader');
            submitBtnIcon.classList.add('animate-spin');
            submitBtnText.textContent = 'Submitting Job...';
            lucide.createIcons();

            const formData = new FormData(processForm);

            try {
                const response = await fetch('/api/process/', {
                    method: 'POST',
                    headers: {
                        'X-CSRFToken': csrfToken || '',
                    },
                    body: formData,
                });

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(data.error || 'Failed to initiate video analysis.');
                }

                window.CURRENT_MEETING_ID = data.meeting_id;

                // Show progress UI
                inputSection.classList.add('hidden');
                resultsSection.classList.add('hidden');
                progressSection.classList.remove('hidden');
                errorContainer.classList.add('hidden');

                // Start polling status
                startPolling(data.meeting_id);

            } catch (err) {
                alert('Error: ' + err.message);
                submitProcessBtn.disabled = false;
                submitBtnIcon.setAttribute('data-lucide', 'sparkles');
                submitBtnIcon.classList.remove('animate-spin');
                submitBtnText.textContent = 'Start AI Analysis';
                lucide.createIcons();
            }
        });
    }

    // -------------------------------------------------------------
    // 5. Polling Job Status
    // -------------------------------------------------------------
    function startPolling(meetingId) {
        if (pollInterval) clearInterval(pollInterval);

        updateStepper(1);

        pollInterval = setInterval(async () => {
            try {
                const res = await fetch(`/api/status/${meetingId}/`);
                const data = await res.json();

                if (!res.ok || !data.success) {
                    throw new Error(data.error || 'Could not fetch status.');
                }

                const percent = data.progress_percent || 0;
                progressBar.style.width = `${Math.max(percent, 8)}%`;
                progressPercentText.textContent = `${percent}%`;
                progressDetailText.textContent = data.status_detail || 'Working...';

                // Update Stepper
                if (data.status === 'downloading') updateStepper(1);
                else if (data.status === 'transcribing') updateStepper(2);
                else if (data.status === 'analyzing') updateStepper(3);
                else if (data.status === 'indexing' || data.status === 'completed') updateStepper(4);

                // If completed
                if (data.status === 'completed') {
                    clearInterval(pollInterval);
                    setTimeout(() => {
                        progressSection.classList.add('hidden');
                        renderResults(data);
                        // Update browser URL silently without page refresh
                        window.history.pushState({}, '', `/meeting/${data.id}/`);
                    }, 600);
                }

                // If failed
                if (data.status === 'failed') {
                    clearInterval(pollInterval);
                    errorContainer.classList.remove('hidden');
                    errorMessage.textContent = data.error_message || data.status_detail || 'An unknown error occurred.';
                }

            } catch (err) {
                console.error('Polling error:', err);
            }
        }, 2000);
    }

    function updateStepper(step) {
        for (let i = 1; i <= 4; i++) {
            const stepEl = document.getElementById(`step-${i}`);
            if (!stepEl) continue;
            if (i <= step) {
                stepEl.className = 'flex items-center gap-2 text-brand-600 font-semibold';
            } else {
                stepEl.className = 'flex items-center gap-2 text-slate-400';
            }
        }
    }

    if (retryBtn) {
        retryBtn.addEventListener('click', () => {
            progressSection.classList.add('hidden');
            inputSection.classList.remove('hidden');
            submitProcessBtn.disabled = false;
            submitBtnIcon.setAttribute('data-lucide', 'sparkles');
            submitBtnIcon.classList.remove('animate-spin');
            submitBtnText.textContent = 'Start AI Analysis';
            lucide.createIcons();
        });
    }

    // -------------------------------------------------------------
    // 6. Render Results Dashboard
    // -------------------------------------------------------------
    function renderResults(data) {
        currentRawData = data;
        resultsSection.classList.remove('hidden');

        meetingTitle.textContent = data.title || 'Meeting Overview';
        badgeLanguage.textContent = (data.language || 'English').toUpperCase();
        badgeDate.textContent = data.created_at || 'Just now';

        // Render Markdown
        if (window.marked) {
            summaryContent.innerHTML = marked.parse(data.summary || 'No summary available.');
            actionItemsContent.innerHTML = formatActionItems(data.action_items || '');
            decisionsContent.innerHTML = marked.parse(data.key_decisions || 'No decisions recorded.');
            questionsContent.innerHTML = marked.parse(data.open_questions || 'No open questions pending.');
        } else {
            summaryContent.textContent = data.summary;
            actionItemsContent.textContent = data.action_items;
            decisionsContent.textContent = data.key_decisions;
            questionsContent.textContent = data.open_questions;
        }

        // Transcript
        transcriptContent.textContent = data.transcript || 'No transcript text available.';

        // Re-bind Lucide icons
        lucide.createIcons();
    }

    // Interactive Action Items Formatter (turns numbered lists into clickable checklist)
    function formatActionItems(rawText) {
        if (!rawText || !rawText.trim()) return '<p class="text-slate-400 text-xs">No action items identified.</p>';

        const lines = rawText.split('\n');
        let html = '<div class="space-y-3">';
        let currentItem = null;

        lines.forEach(line => {
            const trimmed = line.trim();
            if (!trimmed) return;

            // Check if line starts a new top-level item (e.g. "1.", "2.", or "### 1.")
            const isTopLevel = /^(\d+\.|\#+\s*\d+\.)/.test(trimmed);

            if (isTopLevel) {
                if (currentItem) {
                    html += renderActionItemCard(currentItem);
                }
                const titleText = trimmed.replace(/^(\d+\.|\#+\s*\d+\.)\s*/, '');
                currentItem = { title: titleText, details: [] };
            } else if (currentItem) {
                // Detail line under current item
                currentItem.details.push(trimmed.replace(/^(\-|\*)\s*/, ''));
            } else {
                // Standalone text before first numbered item
                if (trimmed.length > 0 && !trimmed.toLowerCase().includes('here is the list') && !trimmed.toLowerCase().includes('action items')) {
                    html += `<p class="text-xs text-slate-500 mb-2">${marked.parseInline ? marked.parseInline(trimmed) : trimmed}</p>`;
                }
            }
        });

        if (currentItem) {
            html += renderActionItemCard(currentItem);
        }

        html += '</div>';
        return html;
    }

    function renderActionItemCard(item) {
        let detailsHtml = '';
        if (item.details && item.details.length > 0) {
            detailsHtml = `
                <div class="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-600">
                    ${item.details.map(d => `
                        <span class="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 border border-slate-200/80 shadow-xs">
                            ${marked.parseInline ? marked.parseInline(d) : d}
                        </span>
                    `).join('')}
                </div>
            `;
        }

        return `
            <div class="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-slate-100/70 transition group">
                <label class="flex items-start gap-3 cursor-pointer select-none">
                    <input type="checkbox" class="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 action-item-check">
                    <div class="flex-1">
                        <span class="text-xs font-medium text-slate-800 leading-relaxed group-has-[:checked]:line-through group-has-[:checked]:text-slate-400 select-text">
                            ${marked.parseInline ? marked.parseInline(item.title) : item.title}
                        </span>
                        ${detailsHtml}
                    </div>
                </label>
            </div>
        `;
    }

    // -------------------------------------------------------------
    // 7. Interactive Controls (Transcript Toggle, Search, Export)
    // -------------------------------------------------------------
    if (toggleTranscriptBtn && transcriptContainer) {
        toggleTranscriptBtn.addEventListener('click', () => {
            const isHidden = transcriptContainer.classList.contains('hidden');
            if (isHidden) {
                transcriptContainer.classList.remove('hidden');
                toggleTranscriptText.textContent = 'Hide Transcript';
                toggleTranscriptIcon.setAttribute('data-lucide', 'chevron-up');
            } else {
                transcriptContainer.classList.add('hidden');
                toggleTranscriptText.textContent = 'Show Transcript';
                toggleTranscriptIcon.setAttribute('data-lucide', 'chevron-down');
            }
            lucide.createIcons();
        });
    }

    if (transcriptSearchInput && transcriptContent) {
        transcriptSearchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase().trim();
            const text = transcriptContent.textContent;
            if (!query) {
                transcriptContent.innerHTML = text;
                return;
            }

            const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
            transcriptContent.innerHTML = text.replace(regex, '<mark class="bg-amber-200 text-slate-900 rounded px-0.5">$1</mark>');
        });
    }

    if (copySummaryBtn) {
        copySummaryBtn.addEventListener('click', () => {
            const text = summaryContent.innerText || summaryContent.textContent;
            navigator.clipboard.writeText(text).then(() => {
                copySummaryBtn.innerHTML = '<i data-lucide="check" class="h-3.5 w-3.5 text-emerald-600"></i><span class="text-emerald-700">Copied!</span>';
                lucide.createIcons();
                setTimeout(() => {
                    copySummaryBtn.innerHTML = '<i data-lucide="copy" class="h-3.5 w-3.5 text-slate-400"></i><span>Copy Summary</span>';
                    lucide.createIcons();
                }, 2000);
            });
        });
    }

    if (downloadReportBtn) {
        downloadReportBtn.addEventListener('click', () => {
            const title = meetingTitle.innerText || 'Meeting_Report';
            const content = [
                `========================================`,
                `TITLE: ${title}`,
                `DATE: ${badgeDate.innerText}`,
                `========================================\n`,
                `EXECUTIVE SUMMARY:\n${summaryContent.innerText}\n`,
                `ACTION ITEMS:\n${actionItemsContent.innerText}\n`,
                `KEY DECISIONS:\n${decisionsContent.innerText}\n`,
                `OPEN QUESTIONS:\n${questionsContent.innerText}\n`,
                `TRANSCRIPT:\n${transcriptContent.innerText}`,
            ].join('\n');

            const blob = new Blob([content], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_report.txt`;
            a.click();
            URL.revokeObjectURL(url);
        });
    }

    if (analyzeAnotherBtn) {
        analyzeAnotherBtn.addEventListener('click', () => {
            inputSection.classList.remove('hidden');
            inputSection.scrollIntoView({ behavior: 'smooth' });
            submitProcessBtn.disabled = false;
            submitBtnIcon.setAttribute('data-lucide', 'sparkles');
            submitBtnIcon.classList.remove('animate-spin');
            submitBtnText.textContent = 'Start AI Analysis';
            youtubeUrlInput.value = '';
            audioFileInput.value = '';
            selectedFileInfo.classList.add('hidden');
            lucide.createIcons();
        });
    }

    // -------------------------------------------------------------
    // 8. RAG Chat Engine (Q&A Interface)
    // -------------------------------------------------------------
    // Quick prompt suggestion buttons
    document.querySelectorAll('.quick-prompt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            chatInput.value = btn.innerText.trim();
            chatForm.dispatchEvent(new Event('submit'));
        });
    });

    if (chatForm && chatInput && chatMessages) {
        chatForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const question = chatInput.value.trim();
            if (!question) return;

            const meetingId = window.CURRENT_MEETING_ID;
            if (!meetingId) {
                alert('Please analyze a meeting first before using the chat.');
                return;
            }

            // Append user bubble
            appendUserMessage(question);
            chatInput.value = '';
            chatSendBtn.disabled = true;

            // Append typing indicator bubble
            const typingBubble = appendTypingIndicator();
            scrollChatToBottom();

            try {
                const res = await fetch(`/api/chat/${meetingId}/`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRFToken': csrfToken || '',
                    },
                    body: JSON.stringify({ question }),
                });

                const data = await res.json();
                typingBubble.remove();

                if (!res.ok || !data.success) {
                    throw new Error(data.error || 'Failed to get answer.');
                }

                appendAssistantMessage(data.answer);
            } catch (err) {
                typingBubble.remove();
                appendAssistantMessage(`⚠️ Error: ${err.message}`);
            } finally {
                chatSendBtn.disabled = false;
                scrollChatToBottom();
            }
        });
    }

    function appendUserMessage(text) {
        const msg = document.createElement('div');
        msg.className = 'flex items-start justify-end gap-2.5';
        msg.innerHTML = `
            <div class="rounded-2xl rounded-tr-sm bg-brand-600 text-white p-3 text-xs leading-relaxed max-w-[85%] shadow-sm">
                ${escapeHtml(text)}
            </div>
        `;
        chatMessages.appendChild(msg);
        scrollChatToBottom();
    }

    function appendAssistantMessage(text) {
        const msg = document.createElement('div');
        msg.className = 'flex items-start gap-2.5';
        const formatted = window.marked ? marked.parse(text) : escapeHtml(text);
        msg.innerHTML = `
            <div class="h-7 w-7 rounded-lg bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold shrink-0">
                AI
            </div>
            <div class="rounded-2xl rounded-tl-sm bg-white p-3 text-xs text-slate-700 border border-slate-100 shadow-sm leading-relaxed max-w-[85%] markdown-body">
                ${formatted}
            </div>
        `;
        chatMessages.appendChild(msg);
        scrollChatToBottom();
    }

    function appendTypingIndicator() {
        const bubble = document.createElement('div');
        bubble.className = 'flex items-start gap-2.5 typing-indicator';
        bubble.innerHTML = `
            <div class="h-7 w-7 rounded-lg bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-bold shrink-0">
                AI
            </div>
            <div class="rounded-2xl rounded-tl-sm bg-white p-3 text-xs text-slate-500 border border-slate-100 shadow-sm flex items-center gap-1.5">
                <span class="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce"></span>
                <span class="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0.2s]"></span>
                <span class="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0.4s]"></span>
                <span class="text-[11px] ml-1">Searching transcript context...</span>
            </div>
        `;
        chatMessages.appendChild(bubble);
        return bubble;
    }

    function scrollChatToBottom() {
        if (chatMessages) {
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
});
