chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "OPTIMIZE_PROMPT") {
    handleOptimize(request.prompt).then(sendResponse);
    return true; // Keeps message channel open for async response
  }
});

async function handleOptimize(prompt) {
  const { userApiKey } = await chrome.storage.local.get(["userApiKey"]);

  if (!userApiKey) {
    return {
      success: false,
      error: "API key missing. Set it in extension options.",
    };
  }

  try {
    const response = await fetch(
      "https://prompt-enhancer.up.railway.app/optimize-prompt",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${userApiKey}`,
        },
        body: JSON.stringify({ prompt }),
      },
    );

    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }

    const data = await response.json();
    return { success: true, optimizedPrompt: data.optimized_prompt };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
