// ========== GLOBAL STATE ==========
let mediaRecorder = null;
let recordingChunks = [];
let recordedBlob = null;
let currentSubject = null;
let isSpeaking = false;
let currentAudio = null;
let interviewStartTime = null;

const HISTORY_KEY = "voxprep_interview_history";
const PROFILE_KEY = "voxprep_user_profile";
const THEME_KEY = "voxprep_theme";

// ========== DOM ELEMENTS ==========
const welcomeState = document.getElementById("welcomeState");
const interviewState = document.getElementById("interviewState");

// Navigation & Sidebar
const homeNavBtn = document.getElementById("homeNavBtn");
const subjectBtns = document.querySelectorAll(".subject-btn");
const topicCards = document.querySelectorAll(".topic-card");
const settingsNavBtn = document.getElementById("settingsNavBtn");
const mobileSettingsBtn = document.getElementById("mobileSettingsBtn");
const helpNavBtn = document.getElementById("helpNavBtn");
const profileCardBtn = document.getElementById("profileCardBtn");
const profileAvatar = document.getElementById("profileAvatar");
const profileName = document.getElementById("profileName");
const profileTagline = document.getElementById("profileTagline");

// Top bar controls
const themeToggleBtn = document.getElementById("themeToggleBtn");
const themeIcon = document.getElementById("themeIcon");
const notificationBtn = document.getElementById("notificationBtn");
const notifDot = document.getElementById("notifDot");
const notificationsPanel = document.getElementById("notificationsPanel");
const notificationsList = document.getElementById("notificationsList");
const closeNotifBtn = document.getElementById("closeNotifBtn");

// Dashboard elements
const heroStartBtn = document.getElementById("heroStartBtn");
const viewProgressBtn = document.getElementById("viewProgressBtn");
const exploreAllBtn = document.getElementById("exploreAllBtn");
const topicsSection = document.getElementById("topicsSection");
const statCompleted = document.getElementById("statCompleted");
const statAvgScore = document.getElementById("statAvgScore");
const statPracticeTime = document.getElementById("statPracticeTime");
const recentActivityList = document.getElementById("recentActivityList");
const viewAllActivityBtn = document.getElementById("viewAllActivityBtn");
const motivationTitle = document.getElementById("motivationTitle");
const motivationDesc = document.getElementById("motivationDesc");
const keepGoingBtn = document.getElementById("keepGoingBtn");

// Interview elements
const backHomeBtn = document.getElementById("backHomeBtn");
const subjectBadge = document.getElementById("subjectBadge");
const subjectIcon = document.getElementById("subjectIcon");
const questionNum = document.getElementById("questionNum");
const avatarRing = document.getElementById("avatarRing");
const speakingBubble = document.getElementById("speakingBubble");
const startInterviewBtn = document.getElementById("startInterviewBtn");
const recordBtn = document.getElementById("recordBtn");
const micIcon = document.getElementById("micIcon");
const stopIcon = document.getElementById("stopIcon");
const recordingStatus = document.getElementById("recordingStatus");
const submitBtn = document.getElementById("submitBtn");
const endInterviewBtn = document.getElementById("endInterviewBtn");
const feedbackSection = document.getElementById("feedbackSection");
const getFeedbackArea = document.getElementById("getFeedbackArea");
const getFeedbackBtn = document.getElementById("getFeedbackBtn");
const feedbackContent = document.getElementById("feedbackContent");
const feedbackSubject = document.getElementById("feedbackSubject");
const scoreCircle = document.getElementById("scoreCircle");
const scoreValue = document.getElementById("scoreValue");
const feedbackText = document.getElementById("feedbackText");
const improvementText = document.getElementById("improvementText");
const newInterviewBtn = document.getElementById("newInterviewBtn");

// Modals
const progressModal = document.getElementById("progressModal");
const progressModalBody = document.getElementById("progressModalBody");
const closeProgressBtn = document.getElementById("closeProgressBtn");
const closeProgressFooterBtn = document.getElementById("closeProgressFooterBtn");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

const settingsModal = document.getElementById("settingsModal");
const settingsNameInput = document.getElementById("settingsNameInput");
const settingsTaglineInput = document.getElementById("settingsTaglineInput");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const cancelSettingsBtn = document.getElementById("cancelSettingsBtn");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");

const helpModal = document.getElementById("helpModal");
const closeHelpBtn = document.getElementById("closeHelpBtn");
const closeHelpFooterBtn = document.getElementById("closeHelpFooterBtn");

// Subject Icons Map
const ALL_SUBJECTS = ["Self Introduction", "Generative AI", "Python", "English", "HTML", "CSS"];
const iconMap = {
    "Self Introduction": "fas fa-user text-purple-300",
    "Generative AI": "fas fa-microchip text-emerald-300",
    "Python": "fab fa-python text-yellow-400",
    "English": "fas fa-globe text-amber-300",
    "HTML": "fab fa-html5 text-orange-400",
    "CSS": "fab fa-css3-alt text-sky-400"
};

// ========== STORAGE & DASHBOARD HELPERS ==========

function getHistory() {
    try {
        return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
    } catch {
        return [];
    }
}

function saveSessionResult(data) {
    const history = getHistory();
    const durationSeconds = interviewStartTime
        ? Math.max(15, Math.round((Date.now() - interviewStartTime) / 1000))
        : 60;

    history.unshift({
        id: Date.now(),
        subject: data.subject || currentSubject || "Interview",
        score: Number(data.candidate_score) || 0,
        feedback: data.feedback || "",
        areas_of_improvement: data.areas_of_improvement || "",
        durationSeconds,
        timestamp: Date.now()
    });

    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 50)));
    interviewStartTime = null;
    renderDashboard();
}

function formatDuration(totalSeconds) {
    if (totalSeconds <= 0) return "0m";
    if (totalSeconds < 3600) {
        return `${Math.max(1, Math.round(totalSeconds / 60))}m`;
    }
    return `${(totalSeconds / 3600).toFixed(1)}h`;
}

function formatTimeAgo(timestamp) {
    const diffSec = Math.floor((Date.now() - timestamp) / 1000);
    if (diffSec < 60) return "Just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d ago`;
}

function renderDashboard() {
    const history = getHistory();
    const totalCount = history.length;

    statCompleted.textContent = String(totalCount);

    if (totalCount > 0) {
        const avgOutOf5 = history.reduce((sum, item) => sum + item.score, 0) / totalCount;
        const avgPct = Math.round((avgOutOf5 / 5) * 100);
        statAvgScore.textContent = `${avgPct}%`;

        const totalSec = history.reduce((sum, item) => sum + (item.durationSeconds || 0), 0);
        statPracticeTime.textContent = formatDuration(totalSec);

        motivationTitle.textContent = avgPct >= 75 ? "You're doing great!" : "Keep building momentum!";
        motivationDesc.textContent = `You have completed ${totalCount} mock interview${totalCount > 1 ? "s" : ""} with a ${avgPct}% average score. Keep practicing to stay sharp.`;
    } else {
        statAvgScore.textContent = "0%";
        statPracticeTime.textContent = "0m";
        motivationTitle.textContent = "Ready for your first interview!";
        motivationDesc.textContent = "Choose any topic above or click Keep Going to start a 5-question voice mock interview with Natalie.";
    }

    // Recent Activity
    recentActivityList.innerHTML = "";
    if (totalCount === 0) {
        recentActivityList.innerHTML = `
            <div class="p-4 rounded-xl bg-white/5 border border-indigo-400/15 text-slate-300 text-xs flex items-center justify-between">
                <span>No completed interviews yet. Pick a topic to begin!</span>
                <i class="fas fa-sparkles text-purple-300"></i>
            </div>
        `;
    } else {
        history.slice(0, 3).forEach((item) => {
            const row = document.createElement("button");
            row.className = "w-full flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-indigo-400/10 transition text-left";
            row.innerHTML = `
                <div class="flex items-center gap-2.5 min-w-0">
                    <span class="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                        <i class="fas fa-check text-[10px]"></i>
                    </span>
                    <span class="text-slate-200 text-xs sm:text-sm truncate">Completed: ${escapeHtml(item.subject)} (${item.score}/5)</span>
                </div>
                <span class="text-[11px] text-indigo-300/80 shrink-0">${formatTimeAgo(item.timestamp)}</span>
            `;
            row.addEventListener("click", openProgressModal);
            recentActivityList.appendChild(row);
        });
    }

    renderNotifications(history);
}

function renderNotifications(history) {
    notificationsList.innerHTML = "";
    if (history.length === 0) {
        notifDot.classList.remove("hidden");
        notificationsList.innerHTML = `
            <div class="p-2.5 rounded-xl bg-white/5 border border-indigo-400/15">
                <p class="font-medium text-white">Welcome to AI Interview!</p>
                <p class="text-[11px] text-indigo-200/80 mt-0.5">Select any topic to practice 5 adaptive voice questions.</p>
            </div>
        `;
        return;
    }

    notifDot.classList.remove("hidden");
    history.slice(0, 3).forEach((item) => {
        const div = document.createElement("div");
        div.className = "p-2.5 rounded-xl bg-white/5 border border-indigo-400/15";
        div.innerHTML = `
            <p class="font-medium text-white">${escapeHtml(item.subject)} Feedback Ready</p>
            <p class="text-[11px] text-indigo-200/80 mt-0.5">Score: ${item.score}/5 • ${formatTimeAgo(item.timestamp)}</p>
        `;
        notificationsList.appendChild(div);
    });
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}

function loadProfile() {
    try {
        const saved = JSON.parse(localStorage.getItem(PROFILE_KEY));
        if (saved) {
            applyProfile(saved.name || "Bhagathkumar", saved.tagline || "Ready to learn 🚀");
        }
    } catch {
        applyProfile("Bhagathkumar", "Ready to learn 🚀");
    }
}

function applyProfile(name, tagline) {
    const cleanName = name.trim() || "Bhagathkumar";
    const cleanTagline = tagline.trim() || "Ready to learn 🚀";
    profileName.textContent = cleanName;
    profileTagline.textContent = cleanTagline;
    profileAvatar.textContent = cleanName.charAt(0).toUpperCase();
}

function applyThemeIcon(isLight) {
    themeIcon.className = isLight ? "fas fa-sun text-sm text-amber-500" : "fas fa-moon text-sm";
    themeToggleBtn.title = isLight ? "Switch to Dark Mode" : "Switch to Light Mode";
}

function loadTheme() {
    const isLight = localStorage.getItem(THEME_KEY) === "light";
    document.body.classList.toggle("theme-light", isLight);
    applyThemeIcon(isLight);
}

function toggleTheme() {
    const isLight = document.body.classList.toggle("theme-light");
    localStorage.setItem(THEME_KEY, isLight ? "light" : "dark");
    applyThemeIcon(isLight);
}

function getNextRecommendedSubject() {
    const history = getHistory();
    const practiced = new Set(history.map((h) => h.subject));
    const unpracticed = ALL_SUBJECTS.find((s) => !practiced.has(s));
    if (unpracticed) return unpracticed;

    // Otherwise pick the topic from the oldest or lowest-scored entry
    const sorted = [...history].sort((a, b) => a.score - b.score);
    return sorted[0]?.subject || "Python";
}

// ========== MODAL FUNCTIONS ==========

function openProgressModal() {
    const history = getHistory();
    progressModalBody.innerHTML = "";

    if (history.length === 0) {
        progressModalBody.innerHTML = `
            <div class="text-center py-10 text-slate-300 text-sm">
                <i class="fas fa-chart-line text-3xl text-indigo-400/60 mb-3 block"></i>
                No interview sessions recorded yet. Complete an interview and click <strong>Get Feedback</strong> to track your progress here.
            </div>
        `;
    } else {
        history.forEach((item) => {
            const card = document.createElement("div");
            card.className = "p-4 rounded-2xl bg-white/5 border border-indigo-400/20 space-y-2";
            card.innerHTML = `
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                        <span class="px-3 py-1 rounded-full bg-violet-500/25 text-violet-200 text-xs font-semibold">${escapeHtml(item.subject)}</span>
                        <span class="text-xs text-indigo-300">${formatTimeAgo(item.timestamp)} • ${formatDuration(item.durationSeconds || 60)}</span>
                    </div>
                    <span class="font-space font-bold text-sm text-emerald-300">${item.score}/5</span>
                </div>
                <p class="text-xs text-slate-200 leading-relaxed"><strong class="text-white">Feedback:</strong> ${escapeHtml(item.feedback)}</p>
                <p class="text-xs text-slate-300 leading-relaxed"><strong class="text-cyan-300">Improve:</strong> ${escapeHtml(item.areas_of_improvement)}</p>
            `;
            progressModalBody.appendChild(card);
        });
    }

    progressModal.classList.remove("hidden");
}

function closeProgressModal() {
    progressModal.classList.add("hidden");
}

function openSettingsModal() {
    settingsNameInput.value = profileName.textContent;
    settingsTaglineInput.value = profileTagline.textContent;
    settingsModal.classList.remove("hidden");
}

function closeSettingsModal() {
    settingsModal.classList.add("hidden");
}

function saveSettings() {
    const name = settingsNameInput.value.trim() || "Bhagathkumar";
    const tagline = settingsTaglineInput.value.trim() || "Ready to learn 🚀";
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ name, tagline }));
    applyProfile(name, tagline);
    closeSettingsModal();
}

function openHelpModal() {
    helpModal.classList.remove("hidden");
}

function closeHelpModal() {
    helpModal.classList.add("hidden");
}

// ========== UI STATE FUNCTIONS ==========

function setActiveSidebarNav(subject) {
    homeNavBtn.classList.toggle("active", !subject);
    homeNavBtn.classList.toggle("text-slate-300", Boolean(subject));

    subjectBtns.forEach((btn) => {
        const isMatch = btn.dataset.subject === subject;
        btn.classList.toggle("active", isMatch);
        btn.classList.toggle("text-slate-300", !isMatch);
    });
}

function showInterviewPanel(subject) {
    currentSubject = subject;
    setActiveSidebarNav(subject);

    welcomeState.classList.add("hidden");
    interviewState.classList.remove("hidden");
    feedbackSection.classList.add("hidden");

    subjectBadge.textContent = subject;
    subjectIcon.className = (iconMap[subject] || "fas fa-microphone text-indigo-300") + " text-2xl";
    questionNum.textContent = "1";

    speakingBubble.classList.add("hidden");
    avatarRing.classList.remove("animate-pulse");
    startInterviewBtn.classList.remove("hidden");
    recordBtn.classList.add("hidden");
    recordBtn.disabled = true;
    submitBtn.classList.add("hidden");
    submitBtn.disabled = true;
    endInterviewBtn.disabled = true;
    recordingStatus.textContent = "Click Start Interview to begin";
}

function updateQuestionNumber(number) {
    questionNum.textContent = number;
}

function showSpeakingBubble() {
    speakingBubble.classList.remove("hidden");
    avatarRing.classList.add("animate-pulse");
}

function hideSpeakingBubble() {
    speakingBubble.classList.add("hidden");
    avatarRing.classList.remove("animate-pulse");
}

function enableRecording() {
    recordBtn.disabled = false;
    endInterviewBtn.disabled = false;
    recordingStatus.textContent = "Click microphone to record your answer";
}

function disableRecording() {
    recordBtn.disabled = true;
    submitBtn.disabled = true;
    submitBtn.classList.add("hidden");
}

function showFeedbackSection() {
    feedbackSection.classList.remove("hidden");
    getFeedbackArea.classList.remove("hidden");
    feedbackContent.classList.add("hidden");
    endInterviewBtn.disabled = true;
    disableRecording();
    recordingStatus.textContent = "Interview ended";
    hideSpeakingBubble();
}

function displayFeedback(data) {
    feedbackSubject.textContent = data.subject || currentSubject;
    const score = Number(data.candidate_score) || 0;
    scoreValue.textContent = score;

    const circumference = 251.2;
    const offset = circumference - (score / 5) * circumference;
    scoreCircle.style.strokeDashoffset = offset;

    feedbackText.textContent = data.feedback || "No feedback available";
    improvementText.textContent = data.areas_of_improvement || "No suggestions available";

    getFeedbackArea.classList.add("hidden");
    feedbackContent.classList.remove("hidden");

    saveSessionResult(data);
}

function resetToWelcome() {
    currentSubject = null;
    isSpeaking = false;
    interviewStartTime = null;

    if (mediaRecorder && mediaRecorder.state !== "inactive") {
        try {
            mediaRecorder.stop();
        } catch {}
    }
    mediaRecorder = null;
    recordingChunks = [];
    recordedBlob = null;

    if (currentAudio) {
        currentAudio.pause();
        currentAudio = null;
    }

    setActiveSidebarNav(null);

    welcomeState.classList.remove("hidden");
    interviewState.classList.add("hidden");

    recordBtn.classList.remove("bg-red-500", "text-white", "recording-active");
    recordBtn.classList.add("bg-white/10", "text-gray-200");
    micIcon.classList.remove("hidden");
    stopIcon.classList.add("hidden");
    submitBtn.classList.add("hidden");

    hideSpeakingBubble();

    scoreCircle.style.strokeDashoffset = 251.2;
    getFeedbackBtn.textContent = "Get Feedback";
    getFeedbackBtn.disabled = false;
}

// ========== AUDIO FUNCTIONS ==========

function handleAudioStream(response, onComplete) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let mediaSource = new MediaSource();
    let audioUrl = URL.createObjectURL(mediaSource);
    let sourceBuffer;
    let queue = [];
    let isSourceBufferReady = false;

    showSpeakingBubble();
    isSpeaking = true;
    recordBtn.disabled = true;
    recordingStatus.textContent = "Natalie is speaking...";

    if (currentAudio) {
        currentAudio.pause();
        currentAudio = null;
    }
    currentAudio = new Audio(audioUrl);
    currentAudio.play().catch(() => { });

    mediaSource.addEventListener("sourceopen", () => {
        sourceBuffer = mediaSource.addSourceBuffer("audio/mpeg");
        isSourceBufferReady = true;
        while (queue.length > 0 && !sourceBuffer.updating) {
            sourceBuffer.appendBuffer(queue.shift());
        }
        sourceBuffer.addEventListener("updateend", () => {
            if (queue.length > 0 && !sourceBuffer.updating) {
                sourceBuffer.appendBuffer(queue.shift());
            }
        });
    });

    function processChunk({ done, value }) {
        if (done) {
            if (mediaSource.readyState === "open") {
                try {
                    mediaSource.endOfStream();
                } catch {}
            }
            if (onComplete) onComplete();
            return;
        }
        const textChunk = decoder.decode(value, { stream: true });
        textChunk.split("\n").forEach((line) => {
            if (line.trim()) {
                try {
                    const binaryString = atob(line);
                    const bytes = new Uint8Array(binaryString.length);
                    for (let i = 0; i < binaryString.length; i++) {
                        bytes[i] = binaryString.charCodeAt(i);
                    }
                    if (isSourceBufferReady && !sourceBuffer.updating) {
                        sourceBuffer.appendBuffer(bytes);
                    } else {
                        queue.push(bytes);
                    }
                } catch (e) {
                    console.error("Base64 decode error:", e);
                }
            }
        });
        reader.read().then(processChunk);
    }

    reader.read().then(processChunk);

    currentAudio.onended = () => {
        isSpeaking = false;
        hideSpeakingBubble();
        enableRecording();
        URL.revokeObjectURL(audioUrl);
    };

    currentAudio.onerror = () => {
        isSpeaking = false;
        hideSpeakingBubble();
        enableRecording();
        URL.revokeObjectURL(audioUrl);
    };
}

// ========== RECORDING FUNCTIONS ==========

function startRecording() {
    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
        const options = { mimeType: "audio/webm;codecs=opus" };

        if (!MediaRecorder.isTypeSupported(options.mimeType)) {
            options.mimeType = "audio/webm";
        }

        mediaRecorder = new MediaRecorder(stream, options);
        recordingChunks = [];

        mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) {
                recordingChunks.push(e.data);
            }
        };

        mediaRecorder.onstop = () => {
            recordedBlob = new Blob(recordingChunks, { type: "audio/webm" });
            stream.getTracks().forEach((track) => track.stop());
        };

        mediaRecorder.start();

        recordBtn.classList.remove("bg-white/10", "text-gray-200");
        recordBtn.classList.add("bg-red-500", "text-white", "recording-active");
        micIcon.classList.add("hidden");
        stopIcon.classList.remove("hidden");
        recordingStatus.textContent = "Recording... click again to stop";
        submitBtn.classList.add("hidden");
        endInterviewBtn.disabled = true;
    }).catch(() => {
        recordingStatus.textContent = "Microphone access denied. Please allow mic access.";
    });
}

function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();

        recordBtn.classList.remove("bg-red-500", "text-white", "recording-active");
        recordBtn.classList.add("bg-white/10", "text-gray-200");
        micIcon.classList.remove("hidden");
        stopIcon.classList.add("hidden");
        recordingStatus.textContent = "Recording complete — ready to submit";
        submitBtn.classList.remove("hidden");
        submitBtn.disabled = false;
    }
}

// ========== API FUNCTIONS ==========

const isLocal =
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname === "localhost" ||
    window.location.protocol === "file:";
const API_BASE_URL = isLocal ? "http://127.0.0.1:5000" : "https://voxprep-q6iy.onrender.com";

const startInterviewApiUrl = `${API_BASE_URL}/start-interview`;
const submitAnswerApiUrl = `${API_BASE_URL}/submit-answer`;
const getFeedbackApiUrl = `${API_BASE_URL}/get-feedback`;

async function startInterview() {
    startInterviewBtn.classList.add("hidden");
    recordBtn.classList.remove("hidden");
    recordingStatus.textContent = "Connecting...";
    interviewStartTime = Date.now();

    try {
        const response = await fetch(startInterviewApiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ subject: currentSubject })
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const contentType = response.headers.get("content-type");

        if (contentType && contentType.includes("text/plain")) {
            handleAudioStream(response, () => {
                endInterviewBtn.disabled = false;
            });
        } else {
            const data = await response.json();
            console.log("Question:", data.question);
            enableRecording();
            endInterviewBtn.disabled = false;
        }
    } catch {
        recordingStatus.textContent = "Backend not connected";
        hideSpeakingBubble();
        recordBtn.classList.add("hidden");
        startInterviewBtn.classList.remove("hidden");
    }
}

async function submitAnswer() {
    if (!recordedBlob) return;

    disableRecording();
    recordingStatus.textContent = "Submitting...";

    const formData = new FormData();
    formData.append("audio", recordedBlob, "answer.webm");

    try {
        const response = await fetch(submitAnswerApiUrl, {
            method: "POST",
            body: formData
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const contentType = response.headers.get("content-type");
        const isComplete = response.headers.get("X-Interview-Complete") === "true";
        const questionNumber = response.headers.get("X-Question-Number");

        if (questionNumber) {
            updateQuestionNumber(questionNumber);
        }

        if (contentType && contentType.includes("text/plain")) {
            handleAudioStream(response, () => {
                recordedBlob = null;
                recordingChunks = [];

                if (isComplete) {
                    currentAudio.onended = () => {
                        isSpeaking = false;
                        hideSpeakingBubble();
                        showFeedbackSection();
                    };
                } else {
                    endInterviewBtn.disabled = false;
                }
            });
        } else {
            const data = await response.json();
            console.log("Response:", data);
            recordedBlob = null;
            recordingChunks = [];

            if (isComplete) {
                showFeedbackSection();
            } else {
                enableRecording();
                endInterviewBtn.disabled = false;
            }
        }
    } catch {
        recordingStatus.textContent = "Connection error";
        hideSpeakingBubble();
        enableRecording();
    }
}

async function endInterview() {
    if (!confirm("End interview and get feedback?")) return;

    disableRecording();
    endInterviewBtn.disabled = true;
    recordingStatus.textContent = "Ending interview...";

    await getFeedback();
}

async function getFeedback() {
    showFeedbackSection();
    getFeedbackBtn.textContent = "Generating...";
    getFeedbackBtn.disabled = true;

    try {
        const response = await fetch(getFeedbackApiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({})
        });

        const data = await response.json();

        if (data.success) {
            displayFeedback(data.feedback);
        } else {
            getFeedbackBtn.textContent = "Error - Retry";
            getFeedbackBtn.disabled = false;
        }
    } catch {
        getFeedbackBtn.textContent = "Error - Retry";
        getFeedbackBtn.disabled = false;
    }
}

// ========== EVENT LISTENERS ==========

homeNavBtn.addEventListener("click", resetToWelcome);
backHomeBtn.addEventListener("click", resetToWelcome);
newInterviewBtn.addEventListener("click", resetToWelcome);

subjectBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
        if (currentSubject === btn.dataset.subject && !interviewState.classList.contains("hidden")) return;
        resetToWelcome();
        showInterviewPanel(btn.dataset.subject);
    });
});

topicCards.forEach((card) => {
    card.addEventListener("click", () => {
        resetToWelcome();
        showInterviewPanel(card.dataset.subject);
    });
});

heroStartBtn.addEventListener("click", () => {
    const topic = getNextRecommendedSubject();
    resetToWelcome();
    showInterviewPanel(topic);
    startInterview();
});

keepGoingBtn.addEventListener("click", () => {
    const topic = getNextRecommendedSubject();
    resetToWelcome();
    showInterviewPanel(topic);
});

exploreAllBtn.addEventListener("click", () => {
    topicsSection.scrollIntoView({ behavior: "smooth", block: "center" });
});

viewProgressBtn.addEventListener("click", openProgressModal);
viewAllActivityBtn.addEventListener("click", openProgressModal);
closeProgressBtn.addEventListener("click", closeProgressModal);
closeProgressFooterBtn.addEventListener("click", closeProgressModal);
clearHistoryBtn.addEventListener("click", () => {
    if (confirm("Clear all saved interview history?")) {
        localStorage.removeItem(HISTORY_KEY);
        renderDashboard();
        openProgressModal();
    }
});

settingsNavBtn.addEventListener("click", openSettingsModal);
mobileSettingsBtn.addEventListener("click", openSettingsModal);
profileCardBtn.addEventListener("click", openSettingsModal);
closeSettingsBtn.addEventListener("click", closeSettingsModal);
cancelSettingsBtn.addEventListener("click", closeSettingsModal);
saveSettingsBtn.addEventListener("click", saveSettings);

helpNavBtn.addEventListener("click", openHelpModal);
closeHelpBtn.addEventListener("click", closeHelpModal);
closeHelpFooterBtn.addEventListener("click", closeHelpModal);

themeToggleBtn.addEventListener("click", toggleTheme);

notificationBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    notificationsPanel.classList.toggle("hidden");
    notifDot.classList.add("hidden");
});

closeNotifBtn.addEventListener("click", () => {
    notificationsPanel.classList.add("hidden");
});

document.addEventListener("click", (e) => {
    if (!notificationsPanel.contains(e.target) && !notificationBtn.contains(e.target)) {
        notificationsPanel.classList.add("hidden");
    }
});

// Close modals on backdrop click
[progressModal, settingsModal, helpModal].forEach((modal) => {
    modal.addEventListener("click", (e) => {
        if (e.target === modal) modal.classList.add("hidden");
    });
});

startInterviewBtn.addEventListener("click", startInterview);

recordBtn.addEventListener("click", () => {
    if (isSpeaking || recordBtn.disabled) return;

    if (!mediaRecorder || mediaRecorder.state === "inactive") {
        startRecording();
    } else {
        stopRecording();
    }
});

submitBtn.addEventListener("click", submitAnswer);
endInterviewBtn.addEventListener("click", endInterview);
getFeedbackBtn.addEventListener("click", getFeedback);

// ========== INIT ==========
loadTheme();
loadProfile();
renderDashboard();