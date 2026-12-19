let lastFocusedElement = null;
let previousPromptText = "";

// --- 1. FLOATING ACTION PILL (OPTIMIZE + UNDO) ---
function createFloatingControls() {
  if (document.getElementById("ai-optimizer-controls")) return;

  const container = document.createElement("div");
  container.id = "ai-optimizer-controls";
  Object.assign(container.style, {
    position: "fixed",
    bottom: "24px",
    right: "24px",
    zIndex: "999998",
    display: "none",
    alignItems: "center",
    gap: "8px",
    backgroundColor: "#0f172a",
    padding: "6px 10px",
    borderRadius: "999px",
    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.25)",
    border: "1px solid #334155",
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  });

  // Optimize Button
  const optBtn = document.createElement("button");
  optBtn.id = "ai-opt-btn";
  optBtn.innerHTML = "✨ Optimize";
  Object.assign(optBtn.style, {
    backgroundColor: "#2563eb",
    color: "#ffffff",
    border: "none",
    padding: "6px 14px",
    borderRadius: "999px",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "background 0.2s",
  });
  optBtn.onmouseover = () => (optBtn.style.backgroundColor = "#1d4ed8");
  optBtn.onmouseout = () => (optBtn.style.backgroundColor = "#2563eb");

  // Undo Button
  const undoBtn = document.createElement("button");
  undoBtn.id = "ai-undo-btn";
  undoBtn.innerHTML = "↩️ Undo";
  Object.assign(undoBtn.style, {
    backgroundColor: "#334155",
    color: "#e2e8f0",
    border: "none",
    padding: "6px 12px",
    borderRadius: "999px",
    fontSize: "13px",
    fontWeight: "500",
    cursor: "pointer",
    display: "none", // Optimize hone ke baad hi dikhega
  });
  undoBtn.onmouseover = () => (undoBtn.style.backgroundColor = "#475569");
  undoBtn.onmouseout = () => (undoBtn.style.backgroundColor = "#334155");

  // Click Events
  optBtn.addEventListener("mousedown", (e) => {
    e.preventDefault(); // Focus hatne se rokein
    triggerOptimization();
  });

  undoBtn.addEventListener("mousedown", (e) => {
    e.preventDefault();
    undoOptimization();
  });

  container.appendChild(optBtn);
  container.appendChild(undoBtn);
  document.body.appendChild(container);
}

// --- 2. TOAST NOTIFICATION ---
function showToast(message, type = "info") {
  const existingToast = document.getElementById("ai-middleware-toast");
  if (existingToast) existingToast.remove();

  const toast = document.createElement("div");
  toast.id = "ai-middleware-toast";
  Object.assign(toast.style, {
    position: "fixed",
    bottom: "76px", // Floating buttons ke thik upar
    right: "24px",
    zIndex: "999999",
    padding: "10px 16px",
    borderRadius: "8px",
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontSize: "13px",
    fontWeight: "500",
    color: "#ffffff",
    boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
    backgroundColor:
      type === "loading"
        ? "#1e293b"
        : type === "success"
          ? "#10b981"
          : "#ef4444",
  });

  const icon = type === "loading" ? "⏳" : type === "success" ? "✅" : "❌";
  toast.innerText = `${icon} ${message}`;
  document.body.appendChild(toast);

  if (type !== "loading") {
    setTimeout(() => toast.remove(), 3000);
  }
}

// --- 3. API CALL VIA BACKGROUND WORKER ---
function fetchOptimizedPrompt(rawText) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(
      { action: "OPTIMIZE_PROMPT", prompt: rawText },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error("Extension Error:", chrome.runtime.lastError);
          showToast("Extension error. Try reloading the page.", "error");
          resolve(null);
          return;
        }

        if (response && response.success) {
          resolve(response.optimizedPrompt);
        } else {
          console.error("Middleware Error:", response?.error);
          showToast(response?.error || "Failed to optimize prompt.", "error");
          resolve(null);
        }
      },
    );
  });
}

// --- 4. CORE OPTIMIZE & UNDO LOGIC ---
function setElementText(element, text) {
  const isTextArea =
    element.tagName === "TEXTAREA" || element.tagName === "INPUT";
  if (isTextArea) {
    element.value = text;
  } else {
    element.innerText = text;
  }
  element.dispatchEvent(new Event("input", { bubbles: true }));
}

function getElementText(element) {
  const isTextArea =
    element.tagName === "TEXTAREA" || element.tagName === "INPUT";
  return isTextArea ? element.value : element.innerText;
}

async function triggerOptimization() {
  const target = lastFocusedElement || document.activeElement;
  if (!target) return;

  const isValidInput =
    target.tagName === "TEXTAREA" ||
    target.tagName === "INPUT" ||
    target.isContentEditable;
  if (!isValidInput) return;

  const currentText = getElementText(target).trim();
  if (!currentText) {
    showToast("Please enter a prompt to optimize.", "error");
    return;
  }

  // Undo ke liye purana text save karein
  previousPromptText = currentText;
  showToast("Prompt is being optimized...", "loading");

  const optimized = await fetchOptimizedPrompt(currentText);
  if (optimized) {
    setElementText(target, optimized);
    showToast("Prompt optimized successfully.", "success");
    // Undo button dikhayein
    const undoBtn = document.getElementById("ai-undo-btn");
    if (undoBtn) undoBtn.style.display = "inline-block";
  }
}

function undoOptimization() {
  const target = lastFocusedElement || document.activeElement;
  if (!target || !previousPromptText) return;

  setElementText(target, previousPromptText);
  showToast("The prompt has been reverted.", "success");

  const undoBtn = document.getElementById("ai-undo-btn");
  if (undoBtn) undoBtn.style.display = "none";
}

// --- 5. EVENT LISTENERS ---
createFloatingControls();

// Jab user kisi text box par click kare, floating pill dikhayein
document.addEventListener("focusin", (event) => {
  const el = event.target;
  if (
    el.tagName === "TEXTAREA" ||
    el.tagName === "INPUT" ||
    el.isContentEditable
  ) {
    lastFocusedElement = el;
    const controls = document.getElementById("ai-optimizer-controls");
    if (controls) controls.style.display = "flex";
  }
});

// Keyboard shortcut (Ctrl + Shift + Space) bhi kaam karta rahega
document.addEventListener("keydown", (event) => {
  if (event.ctrlKey && event.shiftKey && event.code === "Space") {
    event.preventDefault();
    triggerOptimization();
  }
});

function sendPromptToOptimize(rawPrompt) {
  chrome.runtime.sendMessage(
    { action: "OPTIMIZE_PROMPT", prompt: rawPrompt },
    (response) => {
      if (response && response.success) {
        console.log("Optimized prompt:", response.optimizedPrompt);
        // Replace the text in the AI website's input box here
      } else {
        console.error("Optimization failed:", response?.error);
      }
    },
  );
}
