document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get(["userApiKey"], (result) => {
    if (result.userApiKey) {
      document.getElementById("apiKey").value = result.userApiKey;
    }
  });
});

document.getElementById("saveBtn").addEventListener("click", () => {
  const apiKey = document.getElementById("apiKey").value.trim();
  chrome.storage.local.set({ userApiKey: apiKey }, () => {
    const status = document.getElementById("status");
    status.textContent = "Saved!";
    setTimeout(() => {
      status.textContent = "";
    }, 2000);
  });
});
