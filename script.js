
// Guess per second for systems
const SPEED_SINGLE_4090 = 164000000000;
const SPEED_CLUSTER_4090 = 1300000000000;
let currentCalculatedMetrics = null;

// Common Passwords List
const DIRECTORY_BLACKLIST = new Set([
    "123456", "password", "Password", "123456789", "12345678", "12345",
    "qwerty", "1234567", "google", "dolphins", "letmein1", "admin",
    "admin123", "welcome", "welcome123", "abc123"
]);

// Toggle Theme
themeToggleBtn.addEventListener("click", () => {
    const currentTheme = document.documentElement.getAttribute("data-theme");
    if (currentTheme === "dark") {
        document.documentElement.setAttribute("data-theme", "light");
        updateThemeToggleUI(false);
    } else {
        document.documentElement.setAttribute("data-theme", "dark");
        updateThemeToggleUI(true);
    }
});

function updateThemeToggleUI(isDark) {
    const iconSpan = themeToggleBtn.querySelector(".theme-icon");
    const textSpan = themeToggleBtn.querySelector(".theme-text");

    if (isDark) {
        iconSpan.innerText = "☀️";
        textSpan.innerText = "Light Mode";
    } else {
        iconSpan.innerText = "🌙";
        textSpan.innerText = "Dark Mode";
    }
}

// Switch View
function switchView(viewId, element) {
    document.querySelectorAll('.view-section').forEach(view => view.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');
    element.classList.add('active');
}

const passwordInput = document.getElementById("passwordInput");
const togglePasswordBtn = document.getElementById("togglePasswordBtn");

// Password Toggle Button
togglePasswordBtn.addEventListener("click", () => {
    if (passwordInput.type === "password") {
        passwordInput.type = "text";
        togglePasswordBtn.textContent = "Hide";
    } else {
        passwordInput.type = "password";
        togglePasswordBtn.textContent = "Show";
    }
});

// Calculate Entropy
function calculateEntropy(password) {
    if (!password) return 0;

    let pool = 0;
    if (/[a-z]/.test(password)) pool += 26;
    if (/[A-Z]/.test(password)) pool += 26;
    if (/[0-9]/.test(password)) pool += 10;
    if (/[^A-Za-z0-9]/.test(password)) pool += 32;

    if (pool === 0) return 0;

    return password.length * Math.log2(pool);
}

// Format Time Display
function formatTimeDisplay(seconds) {
    if (seconds === 0) return "Instant";
    if (seconds < 60) return `${seconds.toFixed(2)}s`;

    const minutes = seconds / 60;
    if (minutes < 60) return `${Math.ceil(minutes)}m`;

    const hours = minutes / 60;
    if (hours < 24) return `${Math.ceil(hours)}h`;

    const days = hours / 24;
    if (days < 365) return `${Math.ceil(days)}d`;

    const years = days / 365;
    if (years < 1000000) return `${Math.ceil(years)} years`;

    return "Centuries (Quantum Safe)";
}

// Dictionary Check
function runDictionaryCheck(password) {
    const lower = password.toLowerCase();

    if (DIRECTORY_BLACKLIST.has(lower)) {
        return {
            isCommon: true,
            reason: "Matches top global database leaks."
        };
    }

    if (
        lower.length >= 4 &&
        (
            "1234567890qwertyuiopasdfghjklzxcvbnm".includes(lower) ||
            "mnbvcxzlkjhgfdsapoiuytrewq0987654321".includes(lower)
        )
    ) {
        return {
            isCommon: true,
            reason: "Sequential keyboard layout matched."
        };
    }

    return { isCommon: false, reason: "" };
}

// Data Breach API Call
async function checkBreachAPI(password) {
    if (!password) return { breached: false, count: 0 };

    try {
        const encoder = new TextEncoder();
        const data = encoder.encode(password);

        const hashBuffer = await crypto.subtle.digest("SHA-1", data);

        const hashHex = Array.from(new Uint8Array(hashBuffer))
            .map(b => b.toString(16).padStart(2, "0"))
            .join("")
            .toUpperCase();

        const prefix = hashHex.substring(0, 5);
        const suffix = hashHex.substring(5);

        const response = await fetch(
            `https://api.pwnedpasswords.com/range/${prefix}`
        );

        if (!response.ok) throw new Error("Network error.");

        const text = await response.text();
        const lines = text.split("\n");

        for (const line of lines) {
            const [targetSuffix, count] = line.trim().split(":");

            if (targetSuffix === suffix) {
                return {
                    breached: true,
                    count: parseInt(count, 10)
                };
            }
        }

        return { breached: false, count: 0 };

    } catch (error) {
        console.error(error);
        return { breached: false, count: 0, error: true };
    }
}

// Password Input Event
passwordInput.addEventListener("input", async () => {
    const password = passwordInput.value;

    // Checklist
    if (!password) {
        document.getElementById("strengthBar").style.width = "0%";
        document.getElementById("strengthLabel").innerText = "Awaiting Input";
        document.getElementById("strengthLabel").style.color = "var(--text-secondary)";
        document.getElementById("entropyVal").innerText = "0.00 Bits";
        document.getElementById("crackTimeVal").innerText = "0.00 seconds";
        document.getElementById("breachAlert").style.display = "none";

        document.getElementById("analysisMatrixBody").innerHTML = `
            <tr>
                <td colspan="3" style="color: var(--text-secondary); text-align: center; padding: 2rem 0;">
                    Awaiting data input payload execution...
                </td>
            </tr>`;

        const checks = [
            "checkLength",
            "checkUpper",
            "checkLower",
            "checkNumber",
            "checkSpecial"
        ];

        checks.forEach(c => {
            const el = document.getElementById(c);
            el.className = "failed";
            el.innerText = el.innerText.replace("✔", "✖");
        });

        document.getElementById("suggestionsContainer").innerHTML =
            "<li>Enter a password to see suggestions.</li>";

        document.getElementById("exportBtn").disabled = true;
        return;
    }

    const passesLength = password.length >= 8;
    const passesUpper = /[A-Z]/.test(password);
    const passesLower = /[a-z]/.test(password);
    const passesNumber = /[0-9]/.test(password);
    const passesSpecial = /[^A-Za-z0-9]/.test(password);

    // Suggestions
    updateChecklistItem("checkLength", passesLength, "At least 8 characters");
    updateChecklistItem("checkUpper", passesUpper, "Uppercase letter");
    updateChecklistItem("checkLower", passesLower, "Lowercase letter");
    updateChecklistItem("checkNumber", passesNumber, "Number");
    updateChecklistItem("checkSpecial", passesSpecial, "Special character");

    // Strength Meter
    const suggestions = [];

    if (!passesUpper) suggestions.push("Add uppercase letters.");
    if (!passesSpecial) suggestions.push("Add special characters.");
    if (password.length < 12) suggestions.push("Increase length to 12+ characters.");

    const entropy = calculateEntropy(password);
    const dictionaryStatus = runDictionaryCheck(password);
    const totalCombinations = Math.pow(2, entropy);

    if (dictionaryStatus.isCommon) {
        suggestions.push("Avoid common words.");
    }

    const suggestionsContainer = document.getElementById("suggestionsContainer");

    if (suggestions.length === 0) {
        suggestionsContainer.innerHTML =
            "<li style='color: var(--risk-strong);'>✔ Password configurations match standards.</li>";
    } else {
        suggestionsContainer.innerHTML =
            suggestions.map(s => `<li>❌ ${s}</li>`).join("");
    }

    // Crack Time
    const timeSingleSeconds = totalCombinations / SPEED_SINGLE_4090;
    const timeClusterSeconds = totalCombinations / SPEED_CLUSTER_4090;

    const breachStatus = await checkBreachAPI(password);

    let riskTier = "Strong";
    let colorVar = "var(--risk-strong)";
    let percentWidth = "100%";

    if (entropy < 40 || breachStatus.breached || dictionaryStatus.isCommon) {
        riskTier = "Weak";
        colorVar = "var(--risk-weak)";
        percentWidth = "25%";
    } else if (entropy < 70) {
        riskTier = "Medium";
        colorVar = "var(--risk-medium)";
        percentWidth = "60%";
    }

    document.getElementById("strengthBar").style.width = percentWidth;
    document.getElementById("strengthBar").style.backgroundColor = colorVar;
    document.getElementById("strengthLabel").innerText = riskTier + " Password";
    document.getElementById("strengthLabel").style.color = colorVar;

    document.getElementById("entropyVal").innerText =
        `${entropy.toFixed(2)} Bits`;

    document.getElementById("crackTimeVal").innerText =
        formatTimeDisplay(timeClusterSeconds);

    // Breach Alert
    const breachAlert = document.getElementById("breachAlert");

    if (breachStatus.breached) {
        breachAlert.innerHTML =
            `🚨 Data Breach Detected! This password appeared <strong>${breachStatus.count.toLocaleString()}</strong> times in public compromises.`;

        breachAlert.style.display = "block";
    } else {
        breachAlert.style.display = "none";
    }

    const hasPatternIssue =
        password.length < 8 || !passesNumber || !passesSpecial;

    const matrix = [
        {
            check: "Data Breach Check",
            result: breachStatus.breached
                ? `Found in ${breachStatus.count.toLocaleString()} breaches`
                : "Clean signature",
            status: breachStatus.breached
                ? "Secure Profile Alert"
                : "Secure",
            class: breachStatus.breached
                ? "pill-critical"
                : "pill-secure"
        },
        {
            check: "Dictionary Attack",
            result: dictionaryStatus.isCommon
                ? "Matched common list"
                : "Passed lookup",
            status: dictionaryStatus.isCommon ? "Fail" : "Pass",
            class: dictionaryStatus.isCommon
                ? "pill-critical"
                : "pill-secure"
        },
        {
            check: "Common Patterns",
            result: hasPatternIssue
                ? "High structural visibility"
                : "Low pattern risk",
            status: hasPatternIssue ? "High Risk" : "Secure",
            class: hasPatternIssue
                ? "pill-critical"
                : "pill-secure"
        },
        {
            check: "Password Complexity",
            result: `Calculated pool variations across ${password.length} items`,
            status: riskTier === "Strong"
                ? "Excellent"
                : riskTier === "Medium"
                    ? "Fair"
                    : "Poor",
            class: riskTier === "Strong"
                ? "pill-secure"
                : riskTier === "Medium"
                    ? "pill-warning"
                    : "pill-critical"
        }
    ];

    let matrixHTML = "";

    matrix.forEach(row => {
        matrixHTML += `
            <tr>
                <td style="font-weight: 600;">${row.check}</td>
                <td style="color: var(--text-secondary);">${row.result}</td>
                <td>
                    <span class="status-pill ${row.class}">
                        ${row.status}
                    </span>
                </td>
            </tr>`;
    });

    document.getElementById("analysisMatrixBody").innerHTML = matrixHTML;

    currentCalculatedMetrics = {
        riskTier,
        entropy,
        isBreached: breachStatus.breached,
        breachCount: breachStatus.count,
        isCommon: dictionaryStatus.isCommon,
        dictionaryReason: dictionaryStatus.reason,
        crackTimeSingle: formatTimeDisplay(timeSingleSeconds),
        crackTimeCluster: formatTimeDisplay(timeClusterSeconds),
        matrixRows: matrix
    };

    document.getElementById("exportBtn").disabled = false;
});

// Updates Checklist Item
function updateChecklistItem(id, passed, text) {
    const el = document.getElementById(id);

    if (passed) {
        el.className = "passed";
        el.innerText = `✔ ${text}`;
    } else {
        el.className = "failed";
        el.innerText = `✖ ${text}`;
    }
}

// Converts raw numbers into readable words
function formatSpeedToWords(speed) {
    if (speed === 1) return "~1 guess";

    if (speed >= 1e12) {
        return `~${(speed / 1e12).toFixed(1).replace('.0', '')} Trillion guesses`;
    }

    if (speed >= 1e9) {
        return `~${(speed / 1e9).toFixed(1).replace('.0', '')} Billion guesses`;
    }

    return `~${speed.toLocaleString()} guesses`;
}

function updateHardwareSpecsUI() {
    const singleElement = document.getElementById("specSpeedSingle");
    const clusterElement = document.getElementById("specSpeedCluster");

    if (singleElement) {
        singleElement.innerText = formatSpeedToWords(SPEED_SINGLE_4090);
    }

    if (clusterElement) {
        clusterElement.innerText = formatSpeedToWords(SPEED_CLUSTER_4090);
    }
}

updateHardwareSpecsUI();

// Export Report
document.getElementById("exportBtn").addEventListener("click", () => {
    if (!currentCalculatedMetrics) return;

    const ts = new Date().toISOString()
        .replace("T", " ")
        .substring(0, 19);

    let matrixTextReport = "";

    currentCalculatedMetrics.matrixRows.forEach(row => {
        matrixTextReport +=
            `Check: ${row.check}\nResult: ${row.result}\nStatus: ${row.status}\n\n`;
    });

    const report = `===========================================================
Password Strength Evaluator - Access Auditor Security Assessment Report
Generated: ${ts} UTC
===========================================================

[Security Classification Assessment]
-----------------------------------------------------------
Risk Profile Tier           : ${currentCalculatedMetrics.riskTier.toUpperCase()}
Calculated Shannon Entropy  : ${currentCalculatedMetrics.entropy.toFixed(2)} Bits
Breach Status Indicator     : ${currentCalculatedMetrics.isBreached ? `COMPROMISED (${currentCalculatedMetrics.breachCount} leaks observed)` : "CLEAN"}
Structural Integrity Check  : ${currentCalculatedMetrics.isCommon ? "FAILED" : "PASSED"}

[Industrial Threat Vector Evaluation]
-----------------------------------------------------------
Target Hardware Cluster Configuration Array:
1x NVIDIA RTX 4090 Desktop Rig (~164B H/s)  : Time to Crack: ${currentCalculatedMetrics.crackTimeSingle}
8x RTX 4090 Enterprise Cluster (~1.3T H/s) : Time to Crack: ${currentCalculatedMetrics.crackTimeCluster}

[Security Analysis Logs]
-----------------------------------------------------------
${matrixTextReport}
===========================================================
End of Assessment Report | Confidential Security Framework Data
===========================================================`;

    const blob = new Blob([report], {
        type: "text/plain;charset=utf-8"
    });

    const downloader = document.createElement("a");
    downloader.href = URL.createObjectURL(blob);
    downloader.download = `Access_Auditor_Report_${Date.now()}.txt`;
    downloader.click();

    URL.revokeObjectURL(downloader.href);
});

// Chatbot
(function () {
    if (!window.chatbase || window.chatbase("getState") !== "initialized") {
        window.chatbase = (...arguments) => {
            if (!window.chatbase.q) {
                window.chatbase.q = [];
            }
            window.chatbase.q.push(arguments);
        };

        window.chatbase = new Proxy(window.chatbase, {
            get(target, prop) {
                if (prop === "q") {
                    return target.q;
                }
                return (...args) => target(prop, ...args);
            }
        });
    }

    const onLoad = function () {
        const script = document.createElement("script");
        script.src = "https://www.chatbase.co/embed.min.js";
        script.id = "gn0-0QSkxL9G97UvKbVhN";
        script.domain = "www.chatbase.co";
        document.body.appendChild(script);
    };

    if (document.readyState === "complete") {
        onLoad();
    } else {
        window.addEventListener("load", onLoad);
    }
})();
