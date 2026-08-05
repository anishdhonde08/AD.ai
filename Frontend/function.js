/**
 * Antigravity Groq Chatbot Frontend Logic
 */

document.addEventListener('DOMContentLoaded', () => {
    // --- Backend API Base URL ---
    const API_BASE_URL = 'http://127.0.0.1:8000';

    // --- DOM Elements ---
    const sidebar = document.getElementById('sidebar');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    const openSidebarBtn = document.getElementById('openSidebarBtn');
    const closeSidebarBtn = document.getElementById('closeSidebarBtn');

    const newChatBtn = document.getElementById('newChatBtn');
    const modelSelect = document.getElementById('modelSelect');
    const tempSlider = document.getElementById('tempSlider');
    const tempValue = document.getElementById('tempValue');
    const personaPresetSelect = document.getElementById('personaPresetSelect');
    const systemPromptInput = document.getElementById('systemPromptInput');
    const historyList = document.getElementById('historyList');
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');

    const statusCard = document.getElementById('statusCard');
    const statusDot = document.getElementById('statusDot');
    const statusTitle = document.getElementById('statusTitle');
    const statusSub = document.getElementById('statusSub');
    const refreshStatusBtn = document.getElementById('refreshStatusBtn');

    const currentChatTitle = document.getElementById('currentChatTitle');
    const activeModelTag = document.getElementById('activeModelTag');
    const activePersonaTag = document.getElementById('activePersonaTag');
    const exportChatBtn = document.getElementById('exportChatBtn');
    const clearCurrentChatBtn = document.getElementById('clearCurrentChatBtn');

    const messagesContainer = document.getElementById('messagesContainer');
    const welcomeScreen = document.getElementById('welcomeScreen');
    const chatList = document.getElementById('chatList');

    const userInput = document.getElementById('userInput');
    const sendBtn = document.getElementById('sendBtn');
    const stopBtn = document.getElementById('stopBtn');

    // --- State Variables ---
    let currentSessionId = generateUniqueId();
    let currentMessages = []; // [{role: 'user'|'assistant', content: '...'}]
    let isGenerating = false;
    let currentAbortController = null;

    const PERSONA_PRESETS = {
        default: "You are a helpful, intelligent, and fast AI assistant powered by Groq LPU engine. Provide clear, accurate, and structured answers.",
        coder: "You are a Senior Full-Stack Software Engineer and Code Architect. Provide high quality, idiomatic, clean code with brief, effective explanations.",
        writer: "You are a creative writer and editor. Craft engaging, persuasive, and well-structured written content tailored for impact.",
        concise: "You are a concise specialist. Give direct, precise answers without fluff or conversational filler.",
        custom: ""
    };

    // Configure Marked.js renderer for custom code blocks with Copy buttons
    configureMarked();

    // --- Initialization ---
    initApp();

    function initApp() {
        initTheme();
        checkUserAuthSession();
        checkBackendHealth();
        setupEventListeners();
        loadHistoryFromStorage();
        updatePersonaPrompt();
    }

    async function checkUserAuthSession() {
        const welcomeGreeting = document.getElementById('welcomeGreeting');
        const userAuthLabel = document.getElementById('userAuthLabel');
        const userAuthBtn = document.getElementById('userAuthBtn');

        if (window.supabaseApp) {
            const session = await window.supabaseApp.getSession();
            updateSessionUI(session);

            window.supabaseApp.onAuthStateChange((event, session) => {
                updateSessionUI(session);
            });
        }

        function updateSessionUI(session) {
            if (session && session.user) {
                const user = session.user;
                const fullName = user.user_metadata?.full_name || user.user_metadata?.name;
                const firstName = fullName ? fullName.split(' ')[0] : (user.email ? user.email.split('@')[0] : 'User');
                
                if (userAuthLabel) userAuthLabel.textContent = `Hi, ${firstName}`;
                if (userAuthBtn) userAuthBtn.title = `Logged in as ${user.email}`;
                if (welcomeGreeting) welcomeGreeting.textContent = `Hallo ${firstName}, ready to start?`;
            } else {
                if (userAuthLabel) userAuthLabel.textContent = 'Sign In';
                if (userAuthBtn) userAuthBtn.title = 'Sign In or Register';
                if (welcomeGreeting) welcomeGreeting.textContent = 'Hallo, ready to start?';
            }
        }
    }

    // --- Theme Control ---
    function initTheme() {
        const themeToggleBtn = document.getElementById('themeToggleBtn');
        const sidebarThemeToggleBtn = document.getElementById('sidebarThemeToggleBtn');
        
        const savedTheme = localStorage.getItem('ad_theme_preference') || 'dark';
        applyTheme(savedTheme);

        if (themeToggleBtn) {
            themeToggleBtn.addEventListener('click', toggleTheme);
        }
        if (sidebarThemeToggleBtn) {
            sidebarThemeToggleBtn.addEventListener('click', toggleTheme);
        }
    }

    function toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        applyTheme(newTheme);
    }

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('ad_theme_preference', theme);

        const isDark = theme === 'dark';
        const iconClass = isDark ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
        const themeLabel = isDark ? 'Dark Mode' : 'Light Mode';

        const themeToggleBtn = document.getElementById('themeToggleBtn');
        const sidebarThemeToggleBtn = document.getElementById('sidebarThemeToggleBtn');

        if (themeToggleBtn) {
            themeToggleBtn.innerHTML = `<i class="${iconClass}"></i> <span class="desktop-only">${themeLabel}</span>`;
        }
        if (sidebarThemeToggleBtn) {
            sidebarThemeToggleBtn.innerHTML = `<i class="${iconClass}"></i><span>${themeLabel}</span>`;
        }
    }

    // --- Marked Configuration ---
    function configureMarked() {
        if (typeof marked !== 'undefined') {
            const renderer = new marked.Renderer();
            renderer.code = function(code, language) {
                const validLang = language && hljs.getLanguage(language) ? language : '';
                const highlighted = validLang ? hljs.highlight(code, { language: validLang }).value : escapeHtml(code);
                const langLabel = validLang ? validLang : 'code';
                
                return `<pre><div class="code-header"><span><i class="fa-solid fa-code"></i> ${langLabel}</span><button class="copy-code-btn" onclick="copyCodeSnippet(this)"><i class="fa-regular fa-copy"></i> Copy</button></div><code class="hljs ${validLang}">${highlighted}</code></pre>`;
            };
            marked.use({ renderer });
        }
    }

    // Copy Code snippet helper global function
    window.copyCodeSnippet = function(button) {
        const pre = button.closest('pre');
        const codeElement = pre.querySelector('code');
        const codeText = codeElement ? codeElement.innerText : '';

        navigator.clipboard.writeText(codeText).then(() => {
            const originalHTML = button.innerHTML;
            button.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
            setTimeout(() => {
                button.innerHTML = originalHTML;
            }, 2000);
        }).catch(err => {
            console.error('Copy failed:', err);
        });
    };

    // Helper: HTML Escaping
    function escapeHtml(str) {
        return str.replace(/[&<>"']/g, function(m) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
        });
    }

    // Helper: Unique ID generator
    function generateUniqueId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    // --- Health Check ---
    async function checkBackendHealth() {
        statusDot.className = 'status-indicator';
        statusTitle.textContent = 'Checking...';

        try {
            const response = await fetch(`${API_BASE_URL}/api/health`, { method: 'GET' });
            if (!response.ok) throw new Error('HTTP error ' + response.status);
            
            const data = await response.json();
            if (data.api_key_configured) {
                statusDot.classList.add('online');
                statusTitle.textContent = 'Connected (Groq Active)';
                statusSub.textContent = 'API Ready • 127.0.0.1:8000';
                loadDynamicModels();
            } else {
                statusDot.classList.add('warning');
                statusTitle.textContent = 'Connected (Missing API Key)';
                statusSub.textContent = 'Set GROQ_API_KEY in .env';
            }
        } catch (err) {
            statusDot.classList.add('error');
            statusTitle.textContent = 'Backend Disconnected';
            statusSub.textContent = 'Run python system.py';
        }
    }

    // --- Event Listeners ---
    function setupEventListeners() {
        // Mobile Sidebar
        if (openSidebarBtn) openSidebarBtn.addEventListener('click', () => toggleSidebar(true));
        if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', () => toggleSidebar(false));
        if (sidebarOverlay) sidebarOverlay.addEventListener('click', () => toggleSidebar(false));

        // New Chat
        newChatBtn.addEventListener('click', startNewChat);
        clearCurrentChatBtn.addEventListener('click', clearCurrentChat);
        clearHistoryBtn.addEventListener('click', clearAllHistory);
        exportChatBtn.addEventListener('click', exportChatHistory);

        // Model & Settings Controls
        modelSelect.addEventListener('change', () => {
            const selectedText = modelSelect.options[modelSelect.selectedIndex].text;
            activeModelTag.innerHTML = `<i class="fa-solid fa-brain"></i> ${selectedText.split(' ')[0]}`;
        });

        tempSlider.addEventListener('input', (e) => {
            tempValue.textContent = e.target.value;
        });

        personaPresetSelect.addEventListener('change', updatePersonaPrompt);

        refreshStatusBtn.addEventListener('click', checkBackendHealth);

        // Prompt Cards
        document.querySelectorAll('.prompt-card').forEach(card => {
            card.addEventListener('click', () => {
                const prompt = card.getAttribute('data-prompt');
                if (prompt) {
                    userInput.value = prompt;
                    adjustTextareaHeight();
                    sendMessage();
                }
            });
        });

        // Input & Textarea
        userInput.addEventListener('input', adjustTextareaHeight);
        userInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });

        sendBtn.addEventListener('click', sendMessage);
        stopBtn.addEventListener('click', stopGeneration);

        // Settings Drawer Toggle
        const settingsToggleBtn = document.getElementById('settingsToggleBtn');
        const closeSettingsBtn = document.getElementById('closeSettingsBtn');
        const settingsDrawer = document.getElementById('settingsDrawer');

        if (settingsToggleBtn && settingsDrawer) {
            settingsToggleBtn.addEventListener('click', (e) => {
                e.preventDefault();
                settingsDrawer.classList.toggle('hidden');
            });
        }
        if (closeSettingsBtn && settingsDrawer) {
            closeSettingsBtn.addEventListener('click', () => {
                settingsDrawer.classList.add('hidden');
            });
        }

        const resetPersonaQuickBtn = document.getElementById('resetPersonaQuickBtn');
        if (resetPersonaQuickBtn) {
            resetPersonaQuickBtn.addEventListener('click', () => {
                if (settingsDrawer) settingsDrawer.classList.remove('hidden');
                personaPresetSelect.focus();
                toggleSidebar(true);
            });
        }
    }

    async function loadDynamicModels() {
        try {
            const response = await fetch(`${API_BASE_URL}/api/models`);
            if (!response.ok) return;
            const data = await response.json();
            if (data.models && Array.isArray(data.models) && data.models.length > 0) {
                const currentVal = modelSelect.value;
                modelSelect.innerHTML = '';
                data.models.forEach(m => {
                    const option = document.createElement('option');
                    option.value = m.id;
                    option.textContent = `${m.name} (${m.provider})`;
                    if (m.id === currentVal || (m.default && !currentVal)) {
                        option.selected = true;
                    }
                    modelSelect.appendChild(option);
                });
                const selectedText = modelSelect.options[modelSelect.selectedIndex]?.text || '';
                activeModelTag.innerHTML = `<i class="fa-solid fa-brain"></i> ${selectedText.split(' ')[0]}`;
            }
        } catch (e) {
            // Keep current static option fallback
        }
    }

    function toggleSidebar(open) {
        if (open) {
            sidebar.classList.add('open');
            sidebarOverlay.classList.add('active');
        } else {
            sidebar.classList.remove('open');
            sidebarOverlay.classList.remove('active');
        }
    }

    function adjustTextareaHeight() {
        userInput.style.height = 'auto';
        userInput.style.height = Math.min(userInput.scrollHeight, 160) + 'px';
    }

    function updatePersonaPrompt() {
        const selected = personaPresetSelect.value;
        if (selected !== 'custom') {
            systemPromptInput.value = PERSONA_PRESETS[selected];
            systemPromptInput.disabled = true;
        } else {
            systemPromptInput.disabled = false;
        }

        const presetLabel = personaPresetSelect.options[personaPresetSelect.selectedIndex].text;
        activePersonaTag.innerHTML = `<i class="fa-solid fa-masks-theater"></i> ${presetLabel.split(' ')[0]}`;
    }

    // --- Attachment State & Handlers ---
    let attachedFiles = [];
    let isRecordingVoice = false;
    let mediaRecorder = null;
    let audioChunks = [];
    let recordedAudioUrl = null;
    let speechRecognition = null;

    const fileInput = document.getElementById('fileInput');
    const attachFileBtn = document.getElementById('attachFileBtn');
    const voiceBtn = document.getElementById('voiceBtn');
    const attachmentPreviewContainer = document.getElementById('attachmentPreviewContainer');

    // Setup SpeechRecognition if supported by browser
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
        speechRecognition = new SpeechRecognition();
        speechRecognition.continuous = true;
        speechRecognition.interimResults = true;
        speechRecognition.lang = 'en-US';

        speechRecognition.onresult = (event) => {
            let transcript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                transcript += event.results[i][0].transcript;
            }
            if (transcript) {
                userInput.value = transcript;
                adjustTextareaHeight();
            }
        };

        speechRecognition.onerror = (event) => {
            console.warn('Speech recognition error:', event.error);
        };

        speechRecognition.onend = () => {
            if (isRecordingVoice) {
                try { speechRecognition.start(); } catch(e){}
            }
        };
    }

    if (attachFileBtn && fileInput) {
        attachFileBtn.addEventListener('click', () => {
            fileInput.click();
        });

        fileInput.addEventListener('change', (e) => {
            handleFileSelect(e.target.files);
        });
    }

    if (voiceBtn) {
        voiceBtn.addEventListener('click', toggleVoiceRecording);
    }

    async function toggleVoiceRecording() {
        if (!isRecordingVoice) {
            startVoiceRecording();
        } else {
            stopVoiceRecording();
        }
    }

    async function startVoiceRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunks.push(event.data);
                }
            };

            mediaRecorder.onstop = () => {
                const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                recordedAudioUrl = URL.createObjectURL(audioBlob);
                renderAttachmentChips();
            };

            mediaRecorder.start();
            if (speechRecognition) {
                try { speechRecognition.start(); } catch(e){}
            }

            isRecordingVoice = true;
            voiceBtn.classList.add('recording');
            voiceBtn.setAttribute('title', 'Listening & Recording... Click to stop');
            voiceBtn.innerHTML = '<i class="fa-solid fa-microphone-slash"></i>';
        } catch (err) {
            alert('Microphone access denied or not supported in this browser.');
            console.error('Mic access error:', err);
        }
    }

    function stopVoiceRecording() {
        if (!isRecordingVoice) return;
        isRecordingVoice = false;

        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
            mediaRecorder.stream.getTracks().forEach(track => track.stop());
        }

        if (speechRecognition) {
            try { speechRecognition.stop(); } catch(e){}
        }

        voiceBtn.classList.remove('recording');
        voiceBtn.setAttribute('title', 'Voice Input (Listen & Record)');
        voiceBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
    }

    function handleFileSelect(files) {
        if (!files || files.length === 0) return;

        Array.from(files).forEach(file => {
            const reader = new FileReader();
            const isText = file.type.startsWith('text/') || 
                           /\.(txt|md|json|csv|py|js|ts|html|css|xml|yml|yaml|sql)$/i.test(file.name);

            reader.onload = (e) => {
                const fileContent = isText ? e.target.result : `[Attached Document: ${file.name} (${Math.round(file.size / 1024)} KB)]`;
                attachedFiles.push({
                    name: file.name,
                    size: file.size,
                    type: file.type,
                    content: fileContent
                });
                renderAttachmentChips();
            };

            if (isText) {
                reader.readAsText(file);
            } else {
                reader.readAsText(file);
            }
        });
    }

    function renderAttachmentChips() {
        if (!attachmentPreviewContainer) return;
        attachmentPreviewContainer.innerHTML = '';

        if (attachedFiles.length === 0 && !recordedAudioUrl) {
            attachmentPreviewContainer.classList.add('hidden');
            return;
        }

        attachmentPreviewContainer.classList.remove('hidden');

        attachedFiles.forEach((fileObj, index) => {
            const chip = document.createElement('div');
            chip.className = 'attachment-chip';
            
            let iconClass = 'fa-regular fa-file';
            if (/\.(pdf)$/i.test(fileObj.name)) iconClass = 'fa-regular fa-file-pdf';
            else if (/\.(doc|docx)$/i.test(fileObj.name)) iconClass = 'fa-regular fa-file-word';
            else if (/\.(csv|json|xlsx)$/i.test(fileObj.name)) iconClass = 'fa-regular fa-file-excel';
            else if (/\.(py|js|html|css|json)$/i.test(fileObj.name)) iconClass = 'fa-regular fa-file-code';

            chip.innerHTML = `
                <i class="${iconClass} file-icon"></i>
                <span class="file-name" title="${escapeHtml(fileObj.name)}">${escapeHtml(fileObj.name)}</span>
                <button class="remove-file-btn" title="Remove file"><i class="fa-solid fa-xmark"></i></button>
            `;

            chip.querySelector('.remove-file-btn').addEventListener('click', () => {
                attachedFiles.splice(index, 1);
                renderAttachmentChips();
            });

            attachmentPreviewContainer.appendChild(chip);
        });

        if (recordedAudioUrl) {
            const audioChip = document.createElement('div');
            audioChip.className = 'attachment-chip audio-chip';
            audioChip.innerHTML = `
                <i class="fa-solid fa-microphone file-icon"></i>
                <span class="file-name">Voice Recording</span>
                <audio src="${recordedAudioUrl}" controls style="height:22px; max-width: 130px; border-radius: 4px; margin: 0 4px;"></audio>
                <button class="remove-file-btn" title="Remove recording"><i class="fa-solid fa-xmark"></i></button>
            `;

            audioChip.querySelector('.remove-file-btn').addEventListener('click', () => {
                recordedAudioUrl = null;
                renderAttachmentChips();
            });

            attachmentPreviewContainer.appendChild(audioChip);
        }
    }

    function clearAttachments() {
        attachedFiles = [];
        recordedAudioUrl = null;
        if (fileInput) fileInput.value = '';
        renderAttachmentChips();
    }

    // --- Chat Logic ---
    function startNewChat() {
        currentSessionId = generateUniqueId();
        currentMessages = [];
        chatList.innerHTML = '';
        clearAttachments();
        welcomeScreen.classList.remove('hidden');
        if (welcomeExtra) welcomeExtra.classList.remove('hidden');
        currentChatTitle.textContent = 'New Conversation';
        toggleSidebar(false);
    }

    function clearCurrentChat() {
        if (confirm('Are you sure you want to clear this conversation?')) {
            startNewChat();
        }
    }

    async function sendMessage() {
        if (isRecordingVoice) {
            stopVoiceRecording();
        }

        const rawText = userInput.value.trim();
        const currentAudioUrl = recordedAudioUrl;

        if ((!rawText && attachedFiles.length === 0 && !currentAudioUrl) || isGenerating) return;

        // Construct message prompt including attached files if any
        let fullPromptText = rawText;
        if (attachedFiles.length > 0) {
            const fileAttachmentsFormatted = attachedFiles.map(f => {
                return `📎 Attached File: ${f.name} (${Math.round(f.size / 1024)} KB)\n\`\`\`\n${f.content.substring(0, 8000)}\n\`\`\``;
            }).join('\n\n');

            if (rawText) {
                fullPromptText = `${rawText}\n\n--- Attached Files ---\n${fileAttachmentsFormatted}`;
            } else {
                fullPromptText = `Please analyze the following attached file(s):\n\n${fileAttachmentsFormatted}`;
            }
        }

        if (!fullPromptText && currentAudioUrl) {
            fullPromptText = "[Voice Recording]";
        }

        // Hide welcome screen elements
        welcomeScreen.classList.add('hidden');
        if (welcomeExtra) welcomeExtra.classList.add('hidden');

        // Add user message
        appendMessage('user', fullPromptText, currentAudioUrl);
        userInput.value = '';
        clearAttachments();
        adjustTextareaHeight();

        // Prepare request body
        const systemPrompt = systemPromptInput.value.trim() || PERSONA_PRESETS.default;
        const fullMessages = [
            { role: 'system', content: systemPrompt },
            ...currentMessages.map(m => ({ role: m.role, content: m.content }))
        ];

        const payload = {
            model: modelSelect.value,
            temperature: parseFloat(tempSlider.value),
            messages: fullMessages,
            stream: true
        };

        // Create Assistant message placeholder
        const assistantMessageRow = createMessageRow('assistant', '');
        const messageBubble = assistantMessageRow.querySelector('.message-bubble');
        const cursor = document.createElement('span');
        cursor.className = 'blinking-cursor';
        messageBubble.appendChild(cursor);

        chatList.appendChild(assistantMessageRow);
        scrollToBottom();

        // UI state for generation
        isGenerating = true;
        sendBtn.classList.add('hidden');
        stopBtn.classList.remove('hidden');
        currentAbortController = new AbortController();

        let accumulatedContent = '';

        try {
            const headers = { 'Content-Type': 'application/json' };
            if (window.supabaseApp) {
                const session = await window.supabaseApp.getSession();
                if (session && session.access_token) {
                    headers['Authorization'] = `Bearer ${session.access_token}`;
                }
            }

            const response = await fetch(`${API_BASE_URL}/api/chat`, {
                method: 'POST',
                headers: headers,
                body: JSON.stringify(payload),
                signal: currentAbortController.signal
            });

            if (!response.ok) {
                const errJson = await response.json().catch(() => ({}));
                throw new Error(errJson.detail || `Server responded with status ${response.status}`);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder('utf-8');

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunkText = decoder.decode(value, { stream: true });
                const lines = chunkText.split('\n');

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        const jsonStr = line.slice(6).trim();
                        if (jsonStr === '[DONE]') break;
                        try {
                            const parsed = JSON.parse(jsonStr);
                            if (parsed.content) {
                                accumulatedContent += parsed.content;
                                messageBubble.innerHTML = renderMarkdown(accumulatedContent);
                                messageBubble.appendChild(cursor);
                                scrollToBottom();
                            } else if (parsed.error) {
                                throw new Error(parsed.error);
                            }
                        } catch (e) {
                            // ignore minor parsing glitches
                        }
                    }
                }
            }

            // Remove cursor after stream finishes
            if (cursor.parentNode) cursor.remove();
            
            // Render final markdown and save message
            messageBubble.innerHTML = renderMarkdown(accumulatedContent);
            addMessageActions(assistantMessageRow);
            currentMessages.push({ role: 'assistant', content: accumulatedContent });

            saveCurrentSession();
        } catch (err) {
            if (err.name === 'AbortError') {
                if (cursor.parentNode) cursor.remove();
                messageBubble.innerHTML += ' <em>[Generation Stopped]</em>';
            } else {
                if (cursor.parentNode) cursor.remove();
                messageBubble.innerHTML = `<div style="color: var(--color-danger);"><i class="fa-solid fa-triangle-exclamation"></i> Error: ${escapeHtml(err.message)}</div>`;
            }
        } finally {
            isGenerating = false;
            sendBtn.classList.remove('hidden');
            stopBtn.classList.add('hidden');
            currentAbortController = null;
        }
    }

    function stopGeneration() {
        if (currentAbortController) {
            currentAbortController.abort();
        }
    }

    function appendMessage(role, content, audioUrl = null) {
        currentMessages.push({ role, content, audioUrl });
        const row = createMessageRow(role, content, audioUrl);
        chatList.appendChild(row);
        scrollToBottom();

        if (currentMessages.length === 1 && role === 'user') {
            const titleSnippet = content.length > 25 ? content.substring(0, 25) + '...' : content;
            currentChatTitle.textContent = titleSnippet;
        }
    }

    function createMessageRow(role, content, audioUrl = null) {
        const row = document.createElement('div');
        row.className = `message-row ${role}`;

        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.innerHTML = role === 'user' 
            ? '<i class="fa-solid fa-user"></i>' 
            : '<i class="fa-solid fa-bolt-lightning"></i>';

        const bubble = document.createElement('div');
        bubble.className = 'message-bubble';
        
        let audioHTML = '';
        if (audioUrl) {
            audioHTML = `
                <div class="user-audio-player">
                    <i class="fa-solid fa-microphone" style="color: var(--accent-blue);"></i>
                    <audio src="${audioUrl}" controls></audio>
                </div>
            `;
        }

        bubble.innerHTML = audioHTML + renderMarkdown(content);

        if (role === 'assistant') {
            row.appendChild(avatar);
            row.appendChild(bubble);
            if (content) {
                addMessageActions(row);
            }
        } else {
            row.appendChild(bubble);
        }
        return row;
    }

    function addMessageActions(row) {
        if (!row || row.querySelector('.message-actions')) return;
        const bubble = row.querySelector('.message-bubble');
        if (!bubble) return;

        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'message-actions';
        actionsDiv.innerHTML = `
            <button class="msg-action-btn copy-msg-btn" onclick="copyMessageText(this)" title="Copy response text">
                <i class="fa-regular fa-copy"></i> Copy
            </button>
            <button class="msg-action-btn read-msg-btn" onclick="toggleSpeakMessage(this)" title="Read response out loud">
                <i class="fa-solid fa-volume-high"></i> Read
            </button>
        `;
        bubble.appendChild(actionsDiv);
    }

    // --- Global Message Action Helpers ---
    window.copyMessageText = function(btn) {
        const row = btn.closest('.message-row');
        const bubble = row ? row.querySelector('.message-bubble') : null;
        if (!bubble) return;

        const clone = bubble.cloneNode(true);
        const actions = clone.querySelector('.message-actions');
        if (actions) actions.remove();
        clone.querySelectorAll('.code-header').forEach(el => el.remove());

        const textToCopy = clone.innerText.trim();

        navigator.clipboard.writeText(textToCopy).then(() => {
            const originalHTML = btn.innerHTML;
            btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
            setTimeout(() => {
                btn.innerHTML = originalHTML;
            }, 2000);
        }).catch(err => {
            console.error('Copy failed:', err);
        });
    };

    window.toggleSpeakMessage = function(btn) {
        if (!('speechSynthesis' in window)) {
            alert('Text-to-speech is not supported in this browser.');
            return;
        }

        if (btn.classList.contains('speaking')) {
            window.speechSynthesis.cancel();
            btn.classList.remove('speaking');
            btn.innerHTML = '<i class="fa-solid fa-volume-high"></i> Read';
            return;
        }

        window.speechSynthesis.cancel();
        document.querySelectorAll('.msg-action-btn.speaking').forEach(b => {
            b.classList.remove('speaking');
            b.innerHTML = '<i class="fa-solid fa-volume-high"></i> Read';
        });

        const row = btn.closest('.message-row');
        const bubble = row ? row.querySelector('.message-bubble') : null;
        if (!bubble) return;

        const clone = bubble.cloneNode(true);
        const actions = clone.querySelector('.message-actions');
        if (actions) actions.remove();
        clone.querySelectorAll('.code-header').forEach(el => el.remove());

        const textToRead = clone.innerText.trim();
        if (!textToRead) return;

        const utterance = new SpeechSynthesisUtterance(textToRead);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;

        btn.classList.add('speaking');
        btn.innerHTML = '<i class="fa-solid fa-square"></i> Stop';

        utterance.onend = () => {
            btn.classList.remove('speaking');
            btn.innerHTML = '<i class="fa-solid fa-volume-high"></i> Read';
        };

        utterance.onerror = () => {
            btn.classList.remove('speaking');
            btn.innerHTML = '<i class="fa-solid fa-volume-high"></i> Read';
        };

        window.speechSynthesis.speak(utterance);
    };

    function renderMarkdown(text) {
        if (!text) return '';
        if (typeof marked !== 'undefined') {
            return marked.parse(text);
        }
        return escapeHtml(text);
    }

    function scrollToBottom() {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    // --- Storage & History ---
    function saveCurrentSession() {
        if (currentMessages.length === 0) return;

        const sessions = getStoredSessions();
        const firstUserMsg = currentMessages.find(m => m.role === 'user');
        const title = firstUserMsg ? (firstUserMsg.content.substring(0, 30) + '...') : 'New Conversation';

        const existingIndex = sessions.findIndex(s => s.id === currentSessionId);
        const sessionData = {
            id: currentSessionId,
            title: title,
            timestamp: Date.now(),
            messages: currentMessages,
            model: modelSelect.value
        };

        if (existingIndex >= 0) {
            sessions[existingIndex] = sessionData;
        } else {
            sessions.unshift(sessionData);
        }

        localStorage.setItem('antigravity_groq_chats', JSON.stringify(sessions.slice(0, 20))); // Keep last 20 chats
        renderHistoryList();
    }

    function getStoredSessions() {
        try {
            return JSON.parse(localStorage.getItem('antigravity_groq_chats')) || [];
        } catch (e) {
            return [];
        }
    }

    function loadHistoryFromStorage() {
        renderHistoryList();
    }

    function renderHistoryList() {
        const sessions = getStoredSessions();
        historyList.innerHTML = '';

        if (sessions.length === 0) {
            historyList.innerHTML = '<li style="font-size: 0.75rem; color: var(--text-muted); padding: 0.4rem 0;">No past sessions</li>';
            return;
        }

        sessions.forEach(session => {
            const li = document.createElement('li');
            li.className = `history-item ${session.id === currentSessionId ? 'active' : ''}`;
            
            const titleSpan = document.createElement('span');
            titleSpan.className = 'history-title';
            titleSpan.textContent = session.title;

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'history-delete-btn';
            deleteBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
            deleteBtn.title = 'Delete chat';

            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteSession(session.id);
            });

            li.appendChild(titleSpan);
            li.appendChild(deleteBtn);

            li.addEventListener('click', () => loadSession(session.id));
            historyList.appendChild(li);
        });
    }

    function loadSession(sessionId) {
        const sessions = getStoredSessions();
        const target = sessions.find(s => s.id === sessionId);
        if (!target) return;

        currentSessionId = target.id;
        currentMessages = target.messages || [];
        chatList.innerHTML = '';
        welcomeScreen.classList.add('hidden');
        if (welcomeExtra) welcomeExtra.classList.add('hidden');
        currentChatTitle.textContent = target.title;

        if (target.model) {
            modelSelect.value = target.model;
            const selectedText = modelSelect.options[modelSelect.selectedIndex].text;
            activeModelTag.innerHTML = `<i class="fa-solid fa-brain"></i> ${selectedText.split(' ')[0]}`;
        }

        currentMessages.forEach(msg => {
            const row = createMessageRow(msg.role, msg.content);
            chatList.appendChild(row);
        });

        scrollToBottom();
        renderHistoryList();
        toggleSidebar(false);
    }

    function deleteSession(sessionId) {
        let sessions = getStoredSessions();
        sessions = sessions.filter(s => s.id !== sessionId);
        localStorage.setItem('antigravity_groq_chats', JSON.stringify(sessions));

        if (sessionId === currentSessionId) {
            startNewChat();
        } else {
            renderHistoryList();
        }
    }

    function clearAllHistory() {
        if (confirm('Clear all chat history?')) {
            localStorage.removeItem('antigravity_groq_chats');
            startNewChat();
            renderHistoryList();
        }
    }

    function exportChatHistory() {
        if (currentMessages.length === 0) {
            alert('No messages to export.');
            return;
        }

        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(currentMessages, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", `groq_chat_${Date.now()}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
    }
});
