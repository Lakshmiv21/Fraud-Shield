/* ==========================================
   FRAUD SHIELD
   Browser-based functional prototype
   Coffee, Cream & Green Edition
   ========================================== */

"use strict";

/* ---------- STORAGE ---------- */

const HISTORY_KEY = "fraudShieldHistory";
const SESSION_KEY = "fraudShieldSession";
const LANGUAGE_KEY = "fraudShieldLanguage";

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

function saveHistory(history) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function getElement(id) {
  return document.getElementById(id);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

/* ---------- NAVIGATION ---------- */

const pageNames = {
  dashboard: "Dashboard",
  messageScanner: "Message Scanner",
  urlScanner: "URL Scanner",
  upiChecker: "UPI Checker",
  voiceDetector: "Voice Detector",
  riskEngine: "Risk Engine",
  scamExplainer: "Scam Explainer",
  languagePage: "Multilingual Support",
  evidenceVault: "Evidence Vault",
  historyPage: "Scan History"
};

function showPage(pageId) {
  const authPages = ["loginPage", "signupPage"];

  if (authPages.includes(pageId)) {
    document.querySelectorAll(".auth-page").forEach(page => {
      page.classList.add("hidden");
    });

    getElement(pageId)?.classList.remove("hidden");
    getElement("appPage")?.classList.add("hidden");
    return;
  }

  document.querySelectorAll(".auth-page").forEach(page => {
    page.classList.add("hidden");
  });

  getElement("appPage")?.classList.remove("hidden");

  document.querySelectorAll(".content-page").forEach(page => {
    page.classList.add("hidden");
  });

  getElement(pageId)?.classList.remove("hidden");

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageId
    );
  });

  if (getElement("pageHeading")) {
    getElement("pageHeading").textContent =
      pageNames[pageId] || "Fraud Shield";
  }

  if (pageId === "historyPage") renderHistory();
  if (pageId === "evidenceVault") renderEvidence();
  if (pageId === "dashboard") updateDashboard();
}

function navigate(pageId) {
  showPage(pageId);
}

window.showPage = showPage;
window.navigate = navigate;

document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => {
    navigate(button.dataset.page);
  });
});

/* ---------- LOGIN AND SIGNUP ---------- */

function showMessage(id, message, success = false) {
  const element = getElement(id);
  if (!element) return;

  element.textContent = message;
  element.style.color = success ? "#536F45" : "#B84C42";
}

function startSession(name, email) {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ name, email })
  );

  getElement("userAvatar").textContent =
    (name || "U").charAt(0).toUpperCase();

  showPage("dashboard");
  updateDashboard();
}

getElement("loginForm").addEventListener("submit", event => {
  event.preventDefault();

  const email = getElement("loginEmail").value.trim();
  const password = getElement("loginPassword").value;

  if (!email || !password) {
    showMessage("loginMessage", "Please enter your email and password.");
    return;
  }

  // Demonstration login only. No secure account server is connected.
  const savedUser = JSON.parse(
    localStorage.getItem("fraudShieldDemoUser") || "null"
  );

  if (savedUser && savedUser.email === email) {
    startSession(savedUser.name, email);
  } else {
    startSession(email.split("@")[0], email);
  }
});

getElement("signupForm").addEventListener("submit", event => {
  event.preventDefault();

  const name = getElement("signupName").value.trim();
  const email = getElement("signupEmail").value.trim();
  const password = getElement("signupPassword").value;

  if (name.length < 2) {
    showMessage("signupMessage", "Please enter your full name.");
    return;
  }

  if (password.length < 6) {
    showMessage("signupMessage", "Password must contain at least 6 characters.");
    return;
  }

  // Store demo profile only, never store the password.
  localStorage.setItem(
    "fraudShieldDemoUser",
    JSON.stringify({ name, email })
  );

  showMessage("signupMessage", "Account created for this demo. You can now log in.", true);

  getElement("signupForm").reset();
});

getElement("logoutBtn").addEventListener("click", () => {
  sessionStorage.removeItem(SESSION_KEY);
  showPage("loginPage");
});

/* ---------- RISK ANALYSIS ENGINE ---------- */

const riskRules = [
  { pattern: /\botp\b/i, points: 18, reason: "The message mentions an OTP." },
  { pattern: /\bpin\b/i, points: 18, reason: "The message requests or mentions a PIN." },
  { pattern: /password|login credentials/i, points: 15, reason: "The message mentions sensitive login credentials." },
  { pattern: /account.{0,25}(blocked|suspended|closed|locked)/i, points: 15, reason: "It claims an account is blocked or suspended." },
  { pattern: /urgent|immediately|act now|within \d+ minutes/i, points: 12, reason: "It uses urgency or pressure." },
  { pattern: /click here|verify now|update immediately/i, points: 12, reason: "It encourages immediate action through a link." },
  { pattern: /prize|lottery|won a reward|free gift/i, points: 14, reason: "It promises a prize or reward." },
  { pattern: /send money|transfer money|pay now/i, points: 15, reason: "It requests a money transfer." },
  { pattern: /kyc.{0,30}(update|expire|verify)|update.{0,20}kyc/i, points: 13, reason: "It uses a KYC update warning." },
  { pattern: /remote access|screen sharing|install this app/i, points: 18, reason: "It suggests remote access or installing an app." },
  { pattern: /bank.{0,20}(details|account|password)/i, points: 12, reason: "It refers to sensitive banking information." },
  { pattern: /collect request|approve.{0,20}payment/i, points: 16, reason: "It may be asking you to approve a payment request." }
];

function analyzeText(text) {
  const content = String(text || "").trim();

  if (!content) {
    return {
      score: 0,
      level: "Not assessed",
      reasons: ["No content was provided."]
    };
  }

  let score = 5;
  const reasons = [];

  riskRules.forEach(rule => {
    if (rule.pattern.test(content)) {
      score += rule.points;
      reasons.push(rule.reason);
    }
  });

  const links = content.match(/https?:\/\/[^\s]+|www\.[^\s]+/gi) || [];

  if (links.length > 0) {
    score += 8;
    reasons.push("The message contains a website link. Check its destination carefully.");
  }

  if (/@/.test(content) && /bank|support|security|account/i.test(content)) {
    score += 5;
    reasons.push("The message uses an email-like contact or account reference.");
  }

  score = Math.min(score, 100);

  let level = "Low";

  if (score >= 60) {
    level = "High";
  } else if (score >= 30) {
    level = "Medium";
  }

  if (reasons.length === 0) {
    reasons.push("No listed warning patterns were detected. This does not prove the message is safe.");
  }

  return { score, level, reasons };
}

function resultHTML(title, result, extra = "") {
  const riskClass =
    result.level === "High" ? "risk-high" :
    result.level === "Medium" ? "risk-medium" :
    "risk-safe";

  return `
    <div class="${riskClass}">
      <h2>${escapeHTML(title)}</h2>
      <div class="result-score">${result.score}/100</div>
      <h3>${escapeHTML(result.level)} Risk</h3>
      <p>Risk score is an indicator based on the visible content, not a guarantee of fraud.</p>
      <h3>Findings</h3>
      <ul>
        ${result.reasons.map(reason => `<li>${escapeHTML(reason)}</li>`).join("")}
      </ul>
      ${extra}
      <p><strong>Safety advice:</strong> Do not share OTPs, PINs or passwords. Verify requests using the official organisation's contact details.</p>
    </div>
  `;
}

function saveScan(type, subject, result) {
  const history = getHistory();

  history.unshift({
    id: Date.now(),
    type,
    subject: String(subject).slice(0, 180),
    score: result.score,
    level: result.level,
    date: new Date().toLocaleString()
  });

  saveHistory(history.slice(0, 100));
  updateDashboard();
}

/* ---------- 4. MESSAGE SCANNER ---------- */

getElement("messageFile").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  getElement("messageFileName").textContent = file.name;

  if (file.size > 2 * 1024 * 1024) {
    showMessage("messageFileName", "File is too large. Maximum size is 2 MB.");
    event.target.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    getElement("messageInput").value = reader.result;
    getElement("messageFileName").textContent =
      "Message loaded successfully: " + file.name;
  };

  reader.onerror = () => {
    showMessage("messageFileName", "Could not read this file.");
  };

  reader.readAsText(file);
});

getElement("analyzeMessageBtn").addEventListener("click", () => {
  const text = getElement("messageInput").value.trim();

  if (!text) {
    alert("Please paste a message or upload a text file first.");
    return;
  }

  const result = analyzeText(text);

  getElement("messageResult").innerHTML =
    resultHTML("Message Analysis Result", result);

  getElement("messageResult").classList.remove("hidden");

  saveScan("Message", text, result);
});

/* ---------- 5. URL SCANNER ---------- */

function analyzeURL(rawURL) {
  const value = rawURL.trim();

  if (!value) {
    return { error: "Please enter a website URL." };
  }

  let url;

  try {
    url = new URL(
      /^https?:\/\//i.test(value) ? value : "https://" + value
    );
  } catch {
    return { error: "This does not look like a valid website URL." };
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    return { error: "Only HTTP and HTTPS website addresses are supported." };
  }

  const host = url.hostname.toLowerCase();
  let score = 5;
  const reasons = [];

  if (url.protocol === "http:") {
    score += 15;
    reasons.push("This website uses HTTP instead of encrypted HTTPS.");
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    score += 25;
    reasons.push("The address uses an IP address instead of a normal domain name.");
  }

  if (host.includes("xn--")) {
    score += 25;
    reasons.push("The domain uses encoded international characters.");
  }

  if (host.startsWith("www.") && host.split(".").length > 4) {
    score += 8;
    reasons.push("The domain has an unusually long subdomain structure.");
  }

  if (/@/.test(value)) {
    score += 25;
    reasons.push("The URL contains an @ symbol, which can make its destination confusing.");
  }

  if (/(login|verify|secure|banking|account|wallet|reward|claim|free)/i.test(url.pathname + " " + host)) {
    score += 12;
    reasons.push("The address contains terms often used in deceptive links.");
  }

  if (/\.(zip|mov)$/i.test(host)) {
    score += 10;
    reasons.push("The domain uses an extension that deserves extra checking.");
  }

  if (host.split("-").length >= 4) {
    score += 10;
    reasons.push("The domain contains several hyphens.");
  }

  if (/bit\.ly|tinyurl\.com|t\.co|cutt\.ly|is\.gd/i.test(host)) {
    score += 20;
    reasons.push("This is a shortened link, so its final destination is not obvious.");
  }

  score = Math.min(score, 100);

  let level = "Low";
  if (score >= 60) level = "High";
  else if (score >= 30) level = "Medium";

  if (reasons.length === 0) {
    reasons.push("No listed suspicious URL patterns were detected. The website has not been verified against a live threat database.");
  }

  return { score, level, reasons, host };
}

getElement("analyzeUrlBtn").addEventListener("click", () => {
  const value = getElement("urlInput").value;
  const result = analyzeURL(value);

  if (result.error) {
    alert(result.error);
    return;
  }

  getElement("urlResult").innerHTML = resultHTML(
    "Website Inspection Result",
    result,
    `<p><strong>Domain inspected:</strong> ${escapeHTML(result.host)}</p>
     <p>This is a local pattern check. It does not contact a live website reputation service.</p>`
  );

  getElement("urlResult").classList.remove("hidden");
  saveScan("URL", value, result);
});

/* Optional OCR for uploaded URL screenshots */

let tesseractLoading = null;

function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (tesseractLoading) return tesseractLoading;

  tesseractLoading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    script.onload = () => {
      if (window.Tesseract) resolve(window.Tesseract);
      else reject(new Error("OCR library did not load."));
    };
    script.onerror = () => reject(new Error("Could not load the OCR library. Check your internet connection."));
    document.head.appendChild(script);
  });

  return tesseractLoading;
}

getElement("urlImage").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("Please select an image.");
    return;
  }

  getElement("urlFileName").textContent =
    "Reading image for website addresses...";

  try {
    const tesseract = await loadTesseract();
    const output = await tesseract.recognize(file, "eng");
    const text = output.data.text || "";

    const found = text.match(
      /(?:https?:\/\/|www\.)[^\s<>"']+/i
    );

    if (found) {
      getElement("urlInput").value =
        found[0].replace(/[),.;]+$/, "");

      getElement("urlFileName").textContent =
        "URL extracted. Click Check Website to inspect it.";
    } else {
      getElement("urlFileName").textContent =
        "No clear URL found. Please enter the website address manually.";
    }
  } catch (error) {
    getElement("urlFileName").textContent = error.message;
  }
});

/* ---------- 6. UPI CHECKER ---------- */

getElement("analyzeUpiBtn").addEventListener("click", () => {
  const upi = getElement("upiInput").value.trim();
  const request = getElement("upiRequest").value.trim();

  if (!upi && !request) {
    alert("Please enter a UPI ID or payment request.");
    return;
  }

  let score = 5;
  const reasons = [];

  if (upi) {
    const validFormat =
      /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/.test(upi);

    if (!validFormat) {
      score += 30;
      reasons.push("The UPI ID does not match the expected basic format.");
    } else {
      reasons.push("The UPI ID matches a basic text format.");
    }
  }

  const requestResult = analyzeText(request);

  if (request) {
    score += Math.round(requestResult.score * 0.7);
    reasons.push(...requestResult.reasons);
  }

  score = Math.min(score, 100);

  const level =
    score >= 60 ? "High" :
    score >= 30 ? "Medium" : "Low";

  const result = { score, level, reasons };

  getElement("upiResult").innerHTML = resultHTML(
    "UPI Safety Review",
    result,
    `<p><strong>Important:</strong> A correctly formatted UPI ID is not proof that its owner is genuine. This tool cannot verify the account holder or check a live bank transaction.</p>`
  );

  getElement("upiResult").classList.remove("hidden");
  saveScan("UPI", upi || request, result);
});

/* ---------- 7. VOICE DETECTOR ---------- */

let mediaRecorder = null;
let recordedChunks = [];
let audioStream = null;
let speechRecognition = null;
let recordingActive = false;

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

getElement("recordBtn").addEventListener("click", async () => {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    alert("Audio recording is not supported by this browser. Try a recent Chrome browser over HTTPS.");
    return;
  }

  try {
    audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordedChunks = [];

    mediaRecorder = new MediaRecorder(audioStream);

    mediaRecorder.ondataavailable = event => {
      if (event.data.size > 0) recordedChunks.push(event.data);
    };

    mediaRecorder.onstop = () => {
      const audioBlob = new Blob(recordedChunks, {
        type: mediaRecorder.mimeType || "audio/webm"
      });

      const audioURL = URL.createObjectURL(audioBlob);
      const preview = getElement("audioPreview");

      preview.src = audioURL;
      preview.classList.remove("hidden");

      getElement("audioFileName").textContent =
        "Recorded audio is ready for playback.";

      audioStream?.getTracks().forEach(track => track.stop());
      audioStream = null;
    };

    mediaRecorder.start();
    recordingActive = true;

    getElement("recordBtn").disabled = true;
    getElement("stopRecordBtn").disabled = false;
    getElement("recordStatus").textContent = "Recording...";

    // Optional browser speech recognition.
    if (SpeechRecognition) {
      speechRecognition = new SpeechRecognition();
      speechRecognition.continuous = true;
      speechRecognition.interimResults = true;
      speechRecognition.lang = "en-IN";

      speechRecognition.onresult = event => {
        let transcript = "";

        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript + " ";
        }

        getElement("voiceTranscript").value = transcript.trim();
      };

      speechRecognition.onerror = () => {
        getElement("recordStatus").textContent =
          "Recording audio. Speech transcription may not be available.";
      };

      try {
        speechRecognition.start();
      } catch {
        // Recording can continue without speech recognition.
      }
    } else {
      getElement("recordStatus").textContent =
        "Recording audio. Browser speech transcription is unavailable.";
    }

  } catch (error) {
    alert("Microphone access failed: " + error.message);
  }
});

getElement("stopRecordBtn").addEventListener("click", () => {
  if (mediaRecorder && recordingActive) {
    mediaRecorder.stop();
    recordingActive = false;

    if (speechRecognition) {
      try {
        speechRecognition.stop();
      } catch {}
      speechRecognition = null;
    }

    getElement("recordBtn").disabled = false;
    getElement("stopRecordBtn").disabled = true;
    getElement("recordStatus").textContent = "Recording complete.";
  }
});

getElement("audioFile").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("audio/")) {
    alert("Please select an audio file.");
    return;
  }

  const preview = getElement("audioPreview");
  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");

  getElement("audioFileName").textContent = file.name;
  getElement("recordStatus").textContent =
    "Audio uploaded. Listen and enter its transcript for content analysis.";
});

getElement("analyzeVoiceBtn").addEventListener("click", () => {
  const transcript = getElement("voiceTranscript").value.trim();

  if (!transcript) {
    alert("Please record speech using supported browser transcription, or enter the spoken words here.");
    return;
  }

  const result = analyzeText(transcript);

  getElement("voiceResult").innerHTML = resultHTML(
    "Voice Content Analysis",
    result,
    `<p>Assessment is based on the speech transcript. It does not verify the speaker's identity or determine whether the voice is AI-generated.</p>`
  );

  getElement("voiceResult").classList.remove("hidden");
  saveScan("Voice", transcript, result);
});

/* ---------- 8. RISK ENGINE ---------- */

getElement("calculateRiskBtn").addEventListener("click", () => {
  const text = getElement("riskInput").value.trim();

  if (!text) {
    alert("Please enter content for risk assessment.");
    return;
  }

  const result = analyzeText(text);

  getElement("riskResult").innerHTML = resultHTML(
    "Fraud Risk Assessment",
    result,
    `<p>The score is calculated from visible warning patterns in the submitted content.</p>`
  );

  getElement("riskResult").classList.remove("hidden");
  saveScan("Risk Assessment", text, result);
});

/* ---------- 9. SCAM EXPLAINER ---------- */

const scamExplanations = {
  upi: {
    title: "UPI Payment Scam",
    description: "Fraudsters may send misleading payment requests or pretend that you must approve a request to receive money.",
    signs: [
      "Someone asks you to enter your UPI PIN to receive money.",
      "A stranger sends an unexpected collect request.",
      "Someone pressures you to scan a QR code without explaining why."
    ],
    advice: "Never enter your UPI PIN to receive money. Review every payment request before approving it."
  },

  phishing: {
    title: "Phishing Message",
    description: "A phishing message tries to trick you into visiting a fake website or sharing private information.",
    signs: [
      "Unexpected account warnings.",
      "Links that do not match the official website.",
      "Requests for passwords, OTPs or banking details."
    ],
    advice: "Open the official website yourself instead of following an unexpected link."
  },

  job: {
    title: "Fake Job Offer",
    description: "A fake job offer may use an attractive salary or false recruitment claims to request money or personal details.",
    signs: [
      "Payment requested for an interview or job confirmation.",
      "No verifiable company details.",
      "Unrealistic salary promises."
    ],
    advice: "Verify the employer through its official website and never pay an unknown person for a job offer."
  },

  otp: {
    title: "OTP Fraud",
    description: "A fraudster may try to convince you to reveal a one-time password to gain access to an account or approve an action.",
    signs: [
      "An unexpected OTP arrives.",
      "Someone calls asking you to read out the OTP.",
      "A caller claims they need your OTP to cancel a transaction."
    ],
    advice: "Never share an OTP with another person, even if they claim to represent a bank or service."
  },

  investment: {
    title: "Investment Scam",
    description: "Investment scams may promise unusually high returns while hiding the actual risks or business details.",
    signs: [
      "Guaranteed or unrealistic returns.",
      "Pressure to invest immediately.",
      "Unverified investment platforms."
    ],
    advice: "Research the company and verify its regulatory status before making financial decisions."
  },

  impersonation: {
    title: "Impersonation Scam",
    description: "A fraudster pretends to be a trusted person, company or authority to influence someone into sharing information or money.",
    signs: [
      "Unexpected requests for urgent money.",
      "A caller refuses independent verification.",
      "A person claims to be an official but uses unusual contact details."
    ],
    advice: "Contact the person or organisation through a known, independently verified number."
  }
};

getElement("explainBtn").addEventListener("click", () => {
  const topic = getElement("explainTopic").value;
  const item = scamExplanations[topic];

  getElement("explainResult").innerHTML = `
    <h2>${escapeHTML(item.title)}</h2>
    <p>${escapeHTML(item.description)}</p>
    <h3>Warning signs</h3>
    <ul>${item.signs.map(sign => `<li>${escapeHTML(sign)}</li>`).join("")}</ul>
    <h3>How to stay safe</h3>
    <p>${escapeHTML(item.advice)}</p>
  `;

  getElement("explainResult").classList.remove("hidden");
});

/* ---------- 10. MULTILINGUAL SUPPORT ---------- */

const translations = {
  en: {
    dashboard: "Dashboard",
    messageScanner: "Message Scanner",
    urlScanner: "URL Scanner",
    upiChecker: "UPI Checker",
    voiceDetector: "Voice Detector",
    riskEngine: "Risk Engine",
    scamExplainer: "Scam Explainer",
    languagePage: "Multilingual Support",
    evidenceVault: "Evidence Vault",
    historyPage: "Scan History",
    welcome: "Stay one step ahead of fraud.",
    start: "Start a Security Scan →",
    messageTitle: "AI Message Scam Detector",
    urlTitle: "Smart URL & Website Scanner",
    upiTitle: "UPI Payment Safety Checker",
    voiceTitle: "Voice Scam Analyzer",
    riskTitle: "AI Fraud Risk Scoring Engine",
    explainerTitle: "Scam Explainer",
    languageTitle: "Multilingual Support",
    evidenceTitle: "Digital Evidence Vault",
    historyTitle: "Automatic Scan History",
    analyzeMessage: "Analyze Message →",
    checkWebsite: "Check Website →",
    checkPayment: "Check Payment Safety →",
    analyzeVoice: "Analyze Voice Content →",
    calculateRisk: "Calculate Risk Score",
    explainScam: "Explain This Scam",
    saveEvidence: "Save Evidence",
    logout: "↪ Logout"
  },

  hi: {
    dashboard: "डैशबोर्ड",
    messageScanner: "संदेश स्कैनर",
    urlScanner: "यूआरएल स्कैनर",
    upiChecker: "यूपीआई जांच",
    voiceDetector: "आवाज़ जांच",
    riskEngine: "जोखिम विश्लेषण",
    scamExplainer: "धोखाधड़ी की जानकारी",
    languagePage: "बहुभाषी सहायता",
    evidenceVault: "डिजिटल सबूत",
    historyPage: "स्कैन इतिहास",
    welcome: "धोखाधड़ी से एक कदम आगे रहें।",
    start: "सुरक्षा स्कैन शुरू करें →",
    messageTitle: "संदेश धोखाधड़ी जांच",
    urlTitle: "वेबसाइट लिंक जांच",
    upiTitle: "यूपीआई भुगतान सुरक्षा जांच",
    voiceTitle: "आवाज़ धोखाधड़ी विश्लेषण",
    riskTitle: "धोखाधड़ी जोखिम विश्लेषण",
    explainerTitle: "धोखाधड़ी की जानकारी",
    languageTitle: "बहुभाषी सहायता",
    evidenceTitle: "डिजिटल सबूत",
    historyTitle: "स्कैन इतिहास",
    analyzeMessage: "संदेश जांचें →",
    checkWebsite: "वेबसाइट जांचें →",
    checkPayment: "भुगतान सुरक्षा जांचें →",
    analyzeVoice: "आवाज़ की सामग्री जांचें →",
    calculateRisk: "जोखिम स्कोर निकालें",
    explainScam: "समझाएं",
    saveEvidence: "सबूत सहेजें",
    logout: "↪ लॉग आउट"
  },

  kn: {
    dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    messageScanner: "ಸಂದೇಶ ಪರಿಶೀಲನೆ",
    urlScanner: "URL ಪರಿಶೀಲನೆ",
    upiChecker: "UPI ಪರಿಶೀಲನೆ",
    voiceDetector: "ಧ್ವನಿ ಪರಿಶೀಲನೆ",
    riskEngine: "ಅಪಾಯ ವಿಶ್ಲೇಷಣೆ",
    scamExplainer: "ವಂಚನೆ ವಿವರಣೆ",
    languagePage: "ಬಹುಭಾಷಾ ಬೆಂಬಲ",
    evidenceVault: "ಡಿಜಿಟಲ್ ಸಾಕ್ಷ್ಯ",
    historyPage: "ಸ್ಕ್ಯಾನ್ ಇತಿಹಾಸ",
    welcome: "ವಂಚನೆಗಿಂತ ಒಂದು ಹೆಜ್ಜೆ ಮುಂದೆ ಇರಿ.",
    start: "ಭದ್ರತಾ ಸ್ಕ್ಯಾನ್ ಪ್ರಾರಂಭಿಸಿ →",
    messageTitle: "ಸಂದೇಶ ವಂಚನೆ ಪತ್ತೆ",
    urlTitle: "ವೆಬ್‌ಸೈಟ್ URL ಪರಿಶೀಲನೆ",
    upiTitle: "UPI ಪಾವತಿ ಸುರಕ್ಷತಾ ಪರಿಶೀಲನೆ",
    voiceTitle: "ಧ್ವನಿ ವಂಚನೆ ವಿಶ್ಲೇಷಣೆ",
    riskTitle: "ವಂಚನೆ ಅಪಾಯ ಮೌಲ್ಯಮಾಪನ",
    explainerTitle: "ವಂಚನೆ ವಿವರಣೆ",
    languageTitle: "ಬಹುಭಾಷಾ ಬೆಂಬಲ",
    evidenceTitle: "ಡಿಜಿಟಲ್ ಸಾಕ್ಷ್ಯ ಸಂಗ್ರಹ",
    historyTitle: "ಸ್ಕ್ಯಾನ್ ಇತಿಹಾಸ",
    analyzeMessage: "ಸಂದೇಶ ವಿಶ್ಲೇಷಿಸಿ →",
    checkWebsite: "ವೆಬ್‌ಸೈಟ್ ಪರಿಶೀಲಿಸಿ →",
    checkPayment: "ಪಾವತಿ ಸುರಕ್ಷತೆ ಪರಿಶೀಲಿಸಿ →",
    analyzeVoice: "ಧ್ವನಿ ವಿಷಯ ವಿಶ್ಲೇಷಿಸಿ →",
    calculateRisk: "ಅಪಾಯ ಸ್ಕೋರ್ ಲೆಕ್ಕಿಸಿ",
    explainScam: "ವಂಚನೆ ವಿವರಿಸಿ",
    saveEvidence: "ಸಾಕ್ಷ್ಯ ಉಳಿಸಿ",
    logout: "↪ ನಿರ್ಗಮಿಸಿ"
  },

  ta: {
    dashboard: "டாஷ்போர்டு",
    messageScanner: "செய்தி சரிபார்ப்பு",
    urlScanner: "URL சரிபார்ப்பு",
    upiChecker: "UPI சரிபார்ப்பு",
    voiceDetector: "குரல் சரிபார்ப்பு",
    riskEngine: "ஆபத்து பகுப்பாய்வு",
    scamExplainer: "மோசடி விளக்கம்",
    languagePage: "பலமொழி ஆதரவு",
    evidenceVault: "டிஜிட்டல் ஆதாரம்",
    historyPage: "ஸ்கேன் வரலாறு",
    welcome: "மோசடிக்கு ஒரு படி முன்னால் இருங்கள்.",
    start: "பாதுகாப்பு ஸ்கேன் தொடங்குங்கள் →",
    messageTitle: "செய்தி மோசடி கண்டறிதல்",
    urlTitle: "இணையதள URL சரிபார்ப்பு",
    upiTitle: "UPI கட்டண பாதுகாப்பு",
    voiceTitle: "குரல் மோசடி பகுப்பாய்வு",
    riskTitle: "மோசடி ஆபத்து மதிப்பீடு",
    explainerTitle: "மோசடி விளக்கம்",
    languageTitle: "பலமொழி ஆதரவு",
    evidenceTitle: "டிஜிட்டல் ஆதார சேமிப்பு",
    historyTitle: "ஸ்கேன் வரலாறு",
    analyzeMessage: "செய்தியை பகுப்பாய்வு செய் →",
    checkWebsite: "இணையதளத்தை சரிபார் →",
    checkPayment: "கட்டண பாதுகாப்பை சரிபார் →",
    analyzeVoice: "குரல் உள்ளடக்கத்தை பகுப்பாய்வு செய் →",
    calculateRisk: "ஆபத்து மதிப்பெண் கணக்கிடு",
    explainScam: "விளக்கவும்",
    saveEvidence: "ஆதாரத்தை சேமி",
    logout: "↪ வெளியேறு"
  },

  te: {
    dashboard: "డ్యాష్‌బోర్డ్",
    messageScanner: "సందేశ తనిఖీ",
    urlScanner: "URL తనిఖీ",
    upiChecker: "UPI తనిఖీ",
    voiceDetector: "వాయిస్ తనిఖీ",
    riskEngine: "ప్రమాద విశ్లేషణ",
    scamExplainer: "మోసం వివరణ",
    languagePage: "బహుభాషా మద్దతు",
    evidenceVault: "డిజిటల్ ఆధారాలు",
    historyPage: "స్కాన్ చరిత్ర",
    welcome: "మోసానికి ఒక అడుగు ముందుండండి.",
    start: "భద్రతా స్కాన్ ప్రారంభించండి →",
    messageTitle: "సందేశ మోసం గుర్తింపు",
    urlTitle: "వెబ్‌సైట్ URL తనిఖీ",
    upiTitle: "UPI చెల్లింపు భద్రత",
    voiceTitle: "వాయిస్ మోసం విశ్లేషణ",
    riskTitle: "మోసం ప్రమాద అంచనా",
    explainerTitle: "మోసం వివరణ",
    languageTitle: "బహుభాషా మద్దతు",
    evidenceTitle: "డిజిటల్ ఆధారాల భద్రపరచడం",
    historyTitle: "స్కాన్ చరిత్ర",
    analyzeMessage: "సందేశాన్ని విశ్లేషించండి →",
    checkWebsite: "వెబ్‌సైట్ తనిఖీ చేయండి →",
    checkPayment: "చెల్లింపు భద్రత తనిఖీ →",
    analyzeVoice: "వాయిస్ కంటెంట్ విశ్లేషించండి →",
    calculateRisk: "ప్రమాద స్కోర్ లెక్కించండి",
    explainScam: "వివరించండి",
    saveEvidence: "ఆధారాన్ని సేవ్ చేయండి",
    logout: "↪ లాగ్ అవుట్"
  }
};

function applyLanguage(language) {
  const dictionary = translations[language] || translations.en;

  const navMap = {
    dashboard: "dashboard",
    messageScanner: "messageScanner",
    urlScanner: "urlScanner",
    upiChecker: "upiChecker",
    voiceDetector: "voiceDetector",
    riskEngine: "riskEngine",
    scamExplainer: "scamExplainer",
    languagePage: "languagePage",
    evidenceVault: "evidenceVault",
    historyPage: "historyPage"
  };

  document.querySelectorAll(".nav-btn").forEach(button => {
    const key = navMap[button.dataset.page];
    if (key && dictionary[key]) {
      const icons = {
        dashboard: "⌂ ",
        messageScanner: "✉ ",
        urlScanner: "🔗 ",
        upiChecker: "₹ ",
        voiceDetector: "🎙 ",
        riskEngine: "◈ ",
        scamExplainer: "✦ ",
        languagePage: "文 ",
        evidenceVault: "▣ ",
        historyPage: "◷ "
      };

      button.textContent = icons[key] + dictionary[key];
    }
  });

  const headingMap = {
    messageScanner: "messageTitle",
    urlScanner: "urlTitle",
    upiChecker: "upiTitle",
    voiceDetector: "voiceTitle",
    riskEngine: "riskTitle",
    scamExplainer: "explainerTitle",
    languagePage: "languageTitle",
    evidenceVault: "evidenceTitle",
    historyPage: "historyTitle"
  };

  Object.entries(headingMap).forEach(([page, key]) => {
    const heading = document.querySelector(`#${page} .page-intro h1`);
    if (heading && dictionary[key]) {
      heading.textContent = dictionary[key];
    }
  });

  const welcome = document.querySelector(".welcome-banner h1");
  if (welcome) welcome.textContent = dictionary.welcome;

  const startButton = document.querySelector(".welcome-banner .primary-btn");
  if (startButton) startButton.textContent = dictionary.start;

  const buttonMap = {
    analyzeMessageBtn: "analyzeMessage",
    analyzeUrlBtn: "checkWebsite",
    analyzeUpiBtn: "checkPayment",
    analyzeVoiceBtn: "analyzeVoice",
    calculateRiskBtn: "calculateRisk",
    explainBtn: "explainScam",
    saveEvidenceBtn: "saveEvidence",
    logoutBtn: "logout"
  };

  Object.entries(buttonMap).forEach(([id, key]) => {
    const button = getElement(id);
    if (button && dictionary[key]) {
      button.textContent = dictionary[key];
    }
  });

  getElement("languageStatus").textContent =
    language === "en" ? "English selected." :
    language === "hi" ? "हिन्दी चुनी गई।" :
    language === "kn" ? "ಕನ್ನಡ ಆಯ್ಕೆ ಮಾಡಲಾಗಿದೆ." :
    language === "ta" ? "தமிழ் தேர்ந்தெடுக்கப்பட்டது." :
    "తెలుగు ఎంచుకోబడింది.";

  localStorage.setItem(LANGUAGE_KEY, language);
}

getElement("languageSelect").addEventListener("change", event => {
  applyLanguage(event.target.value);
});

const savedLanguage = localStorage.getItem(LANGUAGE_KEY) || "en";
getElement("languageSelect").value = savedLanguage;
applyLanguage(savedLanguage);

/* ---------- 11. EVIDENCE VAULT ---------- */

// IndexedDB keeps uploaded files in this browser on this device.
const DB_NAME = "FraudShieldEvidence";
const STORE_NAME = "evidence";

function openEvidenceDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("This browser does not support local evidence storage."));
      return;
    }

    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveEvidenceRecord(record) {
  const db = await openEvidenceDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(record);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function getEvidenceRecords() {
  const db = await openEvidenceDB();

  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly")
      .objectStore(STORE_NAME).getAll();

    request.onsuccess = () => {
      db.close();
      resolve(request.result || []);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

async function deleteEvidenceRecord(id) {
  const db = await openEvidenceDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(id);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

getElement("saveEvidenceBtn").addEventListener("click", async () => {
  const file = getElement("evidenceFile").files[0];
  const description = getElement("evidenceDescription").value.trim();

  if (!file) {
    alert("Please select a file first.");
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    alert("Please select a file smaller than 10 MB.");
    return;
  }

  try {
    await saveEvidenceRecord({
      id: Date.now(),
      name: file.name,
      type: file.type,
      size: file.size,
      description,
      file,
      date: new Date().toLocaleString()
    });

    alert("Evidence saved in this browser.");
    getElement("evidenceFile").value = "";
    getElement("evidenceDescription").value = "";

    renderEvidence();
    updateDashboard();
  } catch (error) {
    alert("Could not save evidence: " + error.message);
  }
});

async function renderEvidence() {
  const container = getElement("evidenceList");

  try {
    const records = await getEvidenceRecords();

    if (!records.length) {
      container.innerHTML = "<p class='helper-text'>No evidence saved yet.</p>";
      return;
    }

    container.innerHTML = records.map(record => `
      <div class="evidence-item">
        <div>
          <h3>${escapeHTML(record.name)}</h3>
          <p>${escapeHTML(record.description || "No description")}</p>
          <p>${escapeHTML(record.date)} · ${(record.size / 1024).toFixed(1)} KB</p>
          <button class="text-btn evidence-download" data-id="${record.id}">Download file</button>
        </div>
        <button class="danger-btn evidence-delete" data-id="${record.id}">Delete</button>
      </div>
    `).join("");

    container.querySelectorAll(".evidence-delete").forEach(button => {
      button.addEventListener("click", async () => {
        if (confirm("Delete this evidence file from this browser?")) {
          await deleteEvidenceRecord(Number(button.dataset.id));
          renderEvidence();
          updateDashboard();
        }
      });
    });

    container.querySelectorAll(".evidence-download").forEach(button => {
      button.addEventListener("click", async () => {
        const item = records.find(record =>
          record.id === Number(button.dataset.id)
        );

        if (!item) return;

        const url = URL.createObjectURL(item.file);
        const link = document.createElement("a");
        link.href = url;
        link.download = item.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    });

  } catch (error) {
    container.textContent = error.message;
  }
}

/* ---------- 12. SCAN HISTORY ---------- */

function renderHistory() {
  const container = getElement("historyList");
  const history = getHistory();

  if (!history.length) {
    container.innerHTML =
      "<p class='helper-text'>No scans yet. Your completed scans will appear here.</p>";
    return;
  }

  container.innerHTML = history.map(item => `
    <div class="history-item">
      <div>
        <h3>${escapeHTML(item.type)} — ${escapeHTML(item.level)} Risk</h3>
        <p>${escapeHTML(item.subject)}</p>
        <p>${escapeHTML(item.date)}</p>
      </div>
      <strong>${item.score}/100</strong>
    </div>
  `).join("");
}

getElement("clearHistoryBtn").addEventListener("click", () => {
  if (confirm("Clear all scan history from this browser?")) {
    saveHistory([]);
    renderHistory();
    updateDashboard();
  }
});

/* ---------- DASHBOARD COUNTS ---------- */

async function updateDashboard() {
  const history = getHistory();

  getElement("totalScans").textContent = history.length;

  getElement("highRiskCount").textContent =
    history.filter(item => item.level === "High").length;

  try {
    const evidence = await getEvidenceRecords();
    getElement("evidenceCount").textContent = evidence.length;
  } catch {
    getElement("evidenceCount").textContent = "0";
  }
}

/* ---------- INITIAL PAGE ---------- */

(function initializeApp() {
  updateDashboard();

  const session = sessionStorage.getItem(SESSION_KEY);

  if (session) {
    try {
      const user = JSON.parse(session);
      getElement("userAvatar").textContent =
        (user.name || "U").charAt(0).toUpperCase();
      showPage("dashboard");
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
      showPage("loginPage");
    }
  } else {
    showPage("loginPage");
  }
})();
