/* ==========================================
   FRAUD SHIELD - APPLICATION JAVASCRIPT
   ========================================== */

document.addEventListener("DOMContentLoaded", () => {

    // ======================================
    // 1. APPLICATION ELEMENTS
    // ======================================

    const loginPage = document.getElementById("loginPage");
    const signupPage = document.getElementById("signupPage");
    const app = document.getElementById("app");

    let scanHistory = JSON.parse(
        localStorage.getItem("fraudShieldHistory") || "[]"
    );

    let selectedLanguage = "en";
    let latestExplanation = "";
    let mediaRecorder = null;
    let audioChunks = [];

    // ======================================
    // 2. LOGIN AND SIGNUP NAVIGATION
    // ======================================

    window.showAuth = function(pageId) {
        loginPage.classList.add("hidden");
        signupPage.classList.add("hidden");

        document.getElementById(pageId).classList.remove("hidden");
    };

    function showApplication() {
        loginPage.classList.add("hidden");
        signupPage.classList.add("hidden");
        app.classList.remove("hidden");

        navigateTo("dashboard");
    }

    document.getElementById("loginForm").addEventListener(
        "submit", function(event) {
            event.preventDefault();

            const email = document.getElementById("loginEmail").value.trim();
            const password = document.getElementById("loginPassword").value;

            if (!email || !password) {
                alert("Please enter your login details.");
                return;
            }

            // Demo-only login. Real authentication will be connected later.
            sessionStorage.setItem("fraudShieldDemoLogin", "true");
            showApplication();
        }
    );

    document.getElementById("signupForm").addEventListener(
        "submit", function(event) {
            event.preventDefault();

            alert(
                "Your signup form is ready for backend integration. " +
                "Real account creation will be enabled after authentication setup."
            );
        }
    );

    document.getElementById("logoutBtn").addEventListener(
        "click", function() {
            sessionStorage.removeItem("fraudShieldDemoLogin");

            app.classList.add("hidden");
            loginPage.classList.remove("hidden");

            document.getElementById("loginForm").reset();
        }
    );

    // ======================================
    // 3. PAGE NAVIGATION
    // ======================================

    function navigateTo(pageId) {

        document.querySelectorAll(".page").forEach(page => {
            page.classList.remove("active");
        });

        document.querySelectorAll(".nav-item").forEach(button => {
            button.classList.remove("active");
        });

        const selectedPage = document.getElementById(pageId);

        if (!selectedPage) return;

        selectedPage.classList.add("active");

        const selectedButton = document.querySelector(
            `.nav-item[data-page="${pageId}"]`
        );

        if (selectedButton) {
            selectedButton.classList.add("active");
        }

        if (pageId === "history") {
            renderHistory();
        }
    }

    document.querySelectorAll(".nav-item").forEach(button => {
        button.addEventListener("click", () => {
            navigateTo(button.dataset.page);
        });
    });

    document.querySelectorAll("[data-go]").forEach(button => {
        button.addEventListener("click", () => {
            navigateTo(button.dataset.go);
        });
    });

    // ======================================
    // 4. FEATURE SEARCH
    // ======================================

    document.getElementById("featureSearch").addEventListener(
        "input", function() {

            const search = this.value.toLowerCase().trim();

            if (!search) return;

            const pages = [...document.querySelectorAll(".page")];

            const match = pages.find(page =>
                page.querySelector("h1")?.textContent
                    .toLowerCase().includes(search)
            );

            if (match) {
                navigateTo(match.id);
            }
        }
    );

    // ======================================
    // 5. HISTORY MANAGEMENT
    // ======================================

    function saveHistory(type, input, risk, details) {

        const record = {
            id: Date.now(),
            type,
            input: input.substring(0, 80),
            risk,
            details,
            date: new Date().toLocaleString("en-IN")
        };

        scanHistory.unshift(record);

        scanHistory = scanHistory.slice(0, 100);

        localStorage.setItem(
            "fraudShieldHistory",
            JSON.stringify(scanHistory)
        );

        renderHistory();
    }

    function renderHistory() {

        const historyList = document.getElementById("historyList");

        if (!scanHistory.length) {
            historyList.innerHTML = `
                <tr>
                    <td colspan="4">No scans yet.</td>
                </tr>
            `;
            return;
        }

        historyList.innerHTML = scanHistory.map(item => {

            const riskClass = item.risk === "High"
                ? "risk-high"
                : item.risk === "Medium"
                    ? "risk-medium"
                    : "risk-low";

            return `
                <tr>
                    <td>${escapeHTML(item.type)}</td>
                    <td>${escapeHTML(item.input)}</td>
                    <td>
                        <span class="${riskClass}">
                            ${escapeHTML(item.risk)}
                        </span>
                    </td>
                    <td>${escapeHTML(item.date)}</td>
                </tr>
            `;

        }).join("");
    }

    // ======================================
    // 6. SAFE TEXT DISPLAY
    // ======================================

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    // ======================================
    // 7. MESSAGE SCAM DETECTOR
    // ======================================

    const suspiciousWords = [
        "urgent",
        "immediately",
        "blocked",
        "suspended",
        "verify your kyc",
        "click here",
        "claim your prize",
        "lottery",
        "winner",
        "free money",
        "otp",
        "upi pin",
        "bank account blocked",
        "share your password",
        "send money",
        "limited time",
        "account will be closed",
        "update your kyc"
    ];

    function analyzeMessageText(message) {

        const text = message.toLowerCase();

        let findings = [];

        suspiciousWords.forEach(word => {
            if (text.includes(word)) {
                findings.push(
                    "Suspicious phrase detected: " + word
                );
            }
        });

        if (/https?:\/\/|www\./i.test(message)) {
            findings.push("Contains a web link. Verify the destination carefully.");
        }

        if (/\b\d{4,8}\b/.test(message) &&
            /otp|verification|code/i.test(text)) {
            findings.push("Possible verification-code request.");
        }

        if (/bank|account|upi|payment/i.test(text) &&
            /password|pin|otp/i.test(text)) {
            findings.push("Requests sensitive banking information.");
        }

        let risk = "Low";

        if (findings.length >= 4) {
            risk = "High";
        } else if (findings.length >= 2) {
            risk = "Medium";
        }

        return { risk, findings };
    }

    function displayRiskResult(container, result) {

        const color = result.risk === "High"
            ? "#B85B51"
            : result.risk === "Medium"
                ? "#A68A6D"
                : "#62866B";

        container.classList.remove("hidden");

        container.innerHTML = `
            <h3 style="color:${color}">
                ${escapeHTML(result.risk)} Risk
            </h3>
            <p>
                ${result.findings.length
                    ? result.findings.map(item =>
                        "• " + escapeHTML(item)
                    ).join("<br>")
                    : "No obvious warning indicators found in this basic check. This does not guarantee safety."
                }
            </p>
            <p><strong>Safety advice:</strong>
                Never share OTPs, PINs or banking passwords.
                Verify suspicious requests through official channels.
            </p>
        `;
    }

    const messageInput = document.getElementById("messageInput");

    messageInput.addEventListener("input", () => {
        document.getElementById("messageCount").textContent =
            messageInput.value.length;
    });

    document.getElementById("analyzeMessage").addEventListener(
        "click", () => {

            const message = messageInput.value.trim();

            if (!message) {
                alert("Please enter a message to analyze.");
                return;
            }

            const result = analyzeMessageText(message);

            displayRiskResult(
                document.getElementById("messageResult"),
                result
            );

            latestExplanation = result.findings.length
                ? result.findings.join(". ")
                : "No obvious suspicious indicators were detected by the basic rule-based check.";

            document.getElementById("explanationContent").textContent =
                latestExplanation;

            document.getElementById("riskScore").textContent =
                result.risk === "High" ? "85%" :
                result.risk === "Medium" ? "55%" : "15%";

            document.getElementById("riskLevel").textContent =
                result.risk + " Risk";

            document.getElementById("riskDetails").textContent =
                result.findings.join(". ") || "No obvious warning indicators.";

            saveHistory("Message", message, result.risk, latestExplanation);
        }
    );

    // ======================================
    // 8. URL SCANNER
    // ======================================

    document.getElementById("analyzeURL").addEventListener(
        "click", () => {

            const input = document.getElementById("urlInput").value.trim();
            const resultBox = document.getElementById("urlResult");

            if (!input) {
                alert("Please enter a URL.");
                return;
            }

            let risk = "Low";
            let findings = [];

            let parsedURL;

            try {
                parsedURL = new URL(input);
            } catch {
                parsedURL = null;
            }

            if (!parsedURL ||
                !["http:", "https:"].includes(parsedURL.protocol)) {

                risk = "High";
                findings.push("Invalid or unsupported web address.");

            } else {

                const hostname = parsedURL.hostname.toLowerCase();

                if (parsedURL.protocol !== "https:") {
                    findings.push("Website does not use HTTPS.");
                }

                if (parsedURL.username || parsedURL.password) {
                    findings.push("Address contains unusual login information.");
                }

                if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
                    findings.push("Website uses a direct IP address.");
                }

                if (hostname.includes("xn--")) {
                    findings.push("Internationalized domain may require extra verification.");
                }

                const suspiciousDomains = [
                    "fake-bank",
                    "bank-update",
                    "free-prize",
                    "login-verify",
                    "claim-reward",
                    "secure-kyc"
                ];

                if (suspiciousDomains.some(word =>
                    hostname.includes(word)
                )) {
                    findings.push("Suspicious domain wording detected.");
                }

                if (findings.length >= 3) {
                    risk = "High";
                } else if (findings.length >= 1) {
                    risk = "Medium";
                }
            }

            const result = { risk, findings };

            displayRiskResult(resultBox, result);

            document.getElementById("riskScore").textContent =
                risk === "High" ? "85%" :
                risk === "Medium" ? "55%" : "15%";

            document.getElementById("riskLevel").textContent =
                risk + " Risk";

            saveHistory("URL", input, risk, findings.join(". "));
        }
    );

    // ======================================
    // 9. UPI SAFETY CHECKER
    // ======================================

    document.getElementById("upiRequestBtn").addEventListener(
        "click", () => {

            const resultBox = document.getElementById("upiResult");

            resultBox.classList.remove("hidden");

            resultBox.innerHTML = `
                <h3>UPI Safety Checklist</h3>
                <p>✓ Never enter your UPI PIN to receive money.</p>
                <p>✓ Check the recipient name before paying.</p>
                <p>✓ Verify the payment amount.</p>
                <p>✓ Never approve an unexpected collect request.</p>
                <p>✓ Contact your bank through official channels if unsure.</p>
                <strong>Important:</strong> This checklist does not verify an actual UPI transaction.
            `;
        }
    );

    document.getElementById("qrCheckBtn").addEventListener(
        "click", () => {

            const file = document.getElementById("qrInput").files[0];

            if (!file) {
                alert("Please select a QR image.");
                return;
            }

            document.getElementById("upiResult").classList.remove("hidden");

            document.getElementById("upiResult").textContent =
                "QR image selected. QR decoding and destination verification will be connected in a later integration. Do not pay until you independently verify the recipient.";
        }
    );

    // ======================================
    // 10. VOICE RECORDING
    // ======================================

    document.getElementById("recordVoice").addEventListener(
        "click", async function() {

            if (!navigator.mediaDevices ||
                !navigator.mediaDevices.getUserMedia) {

                alert("Voice recording requires HTTPS and browser microphone support.");
                return;
            }

            if (mediaRecorder && mediaRecorder.state === "recording") {
                mediaRecorder.stop();
                this.textContent = "🎙 Record Voice";
                return;
            }

            try {

                const stream = await navigator.mediaDevices.getUserMedia({
                    audio: true
                });

                audioChunks = [];

                mediaRecorder = new MediaRecorder(stream);

                mediaRecorder.ondataavailable = event => {
                    if (event.data.size > 0) {
                        audioChunks.push(event.data);
                    }
                };

                mediaRecorder.onstop = () => {

                    const audioBlob = new Blob(audioChunks, {
                        type: mediaRecorder.mimeType || "audio/webm"
                    });

                    const audioURL = URL.createObjectURL(audioBlob);

                    const resultBox =
                        document.getElementById("voiceResult");

                    resultBox.classList.remove("hidden");

                    resultBox.innerHTML = `
                        <h3>Recording Completed</h3>
                        <p>Your audio has been recorded locally.</p>
                        <audio controls src="${audioURL}"></audio>
                        <p>AI voice scam analysis requires a backend audio-analysis service.</p>
                    `;

                    stream.getTracks().forEach(track => track.stop());
                };

                mediaRecorder.start();

                this.textContent = "⏹ Stop Recording";

            } catch (error) {
                alert("Microphone access was not available. Please check browser permissions.");
            }
        }
    );

    document.getElementById("audioInput").addEventListener(
        "change", function() {

            if (this.files.length) {
                const box = document.getElementById("voiceResult");

                box.classList.remove("hidden");
                box.textContent =
                    "Audio file selected: " + this.files[0].name +
                    ". Actual audio scam analysis will require backend integration.";
            }
        }
    );

    // ======================================
    // 11. SCAM EXPLAINER
    // ======================================

    document.getElementById("listenExplanation").addEventListener(
        "click", () => {

            if (!latestExplanation) {
                alert("Please analyze a message first.");
                return;
            }

            if (!("speechSynthesis" in window)) {
                alert("Speech output is not supported in this browser.");
                return;
            }

            window.speechSynthesis.cancel();

            const speech = new SpeechSynthesisUtterance(
                latestExplanation
            );

            speech.lang = selectedLanguage === "kn"
                ? "kn-IN"
                : selectedLanguage === "hi"
                    ? "hi-IN"
                    : selectedLanguage === "te"
                        ? "te-IN"
                        : "en-IN";

            window.speechSynthesis.speak(speech);
        }
    );

    // ======================================
    // 12. MULTILINGUAL SUPPORT
    // ======================================

    document.querySelectorAll(".language-card").forEach(button => {

        button.addEventListener("click", () => {

            document.querySelectorAll(".language-card").forEach(card => {
                card.classList.remove("selected");
            });

            button.classList.add("selected");

            selectedLanguage = button.dataset.lang;
        });
    });

    document.getElementById("saveLanguage").addEventListener(
        "click", () => {

            localStorage.setItem(
                "fraudShieldLanguage",
                selectedLanguage
            );

            document.getElementById("languageStatus").textContent =
                "Language preference saved successfully.";

        }
    );

    // ======================================
    // 13. DIGITAL EVIDENCE COLLECTOR
    // ======================================

    document.getElementById("evidenceInput").addEventListener(
        "change", function() {

            const list = document.getElementById("evidenceList");

            [...this.files].forEach(file => {

                const item = document.createElement("div");

                item.style.padding = "12px";
                item.style.borderBottom = "1px solid #E3D8C8";

                item.textContent =
                    "📄 " + file.name +
                    " (" + (file.size / 1024).toFixed(1) + " KB)";

                list.appendChild(item);
            });

            if (this.files.length) {
                alert(
                    "Files selected. They are currently available only in this browser session. Secure evidence storage will be added with backend integration."
                );
            }
        }
    );

    // ======================================
    // 14. RESTORE SAVED PREFERENCES
    // ======================================

    selectedLanguage =
        localStorage.getItem("fraudShieldLanguage") || "en";

    document.querySelectorAll(".language-card").forEach(button => {

        if (button.dataset.lang === selectedLanguage) {
            button.classList.add("selected");
        }
    });

    renderHistory();

    // ======================================
    // 15. INITIAL PAGE
    // ======================================

    if (sessionStorage.getItem("fraudShieldDemoLogin") === "true") {
        showApplication();
    } else {
        showAuth("loginPage");
    }

    console.log("Fraud Shield application initialized.");

});
