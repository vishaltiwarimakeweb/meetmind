(function () {
  var currentScript = document.currentScript;
  var widgetKey = currentScript.getAttribute("data-widget-key");
  if (!widgetKey) {
    console.error("MeetMind widget: missing data-widget-key attribute on the script tag.");
    return;
  }

  var apiBase = new URL(currentScript.src).origin;

  var sessionId = localStorage.getItem("meetmind_widget_session");
  if (!sessionId) {
    sessionId = "widget-" + Date.now() + "-" + Math.random().toString(36).slice(2);
    localStorage.setItem("meetmind_widget_session", sessionId);
  }

  var bubble = document.createElement("button");
  bubble.textContent = "💬";
  bubble.setAttribute("aria-label", "Open chat");
  bubble.style.cssText =
    "position:fixed;bottom:24px;right:24px;width:56px;height:56px;border-radius:50%;" +
    "background:#18181b;color:#fff;border:none;font-size:22px;cursor:pointer;" +
    "box-shadow:0 4px 14px rgba(0,0,0,.25);z-index:2147483000;";

  var panel = document.createElement("div");
  panel.style.cssText =
    "position:fixed;bottom:90px;right:24px;width:320px;max-width:calc(100vw - 32px);height:420px;" +
    "background:#fff;border-radius:16px;box-shadow:0 10px 34px rgba(0,0,0,.25);display:none;" +
    "flex-direction:column;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;" +
    "z-index:2147483000;";

  var header = document.createElement("div");
  header.textContent = "Chat with us";
  header.style.cssText =
    "padding:12px 16px;font-size:14px;font-weight:600;border-bottom:1px solid #e4e4e7;color:#18181b;";

  var messagesEl = document.createElement("div");
  messagesEl.style.cssText = "flex:1;overflow-y:auto;padding:12px;font-size:14px;";

  var inputRow = document.createElement("div");
  inputRow.style.cssText = "display:flex;gap:8px;padding:10px;border-top:1px solid #e4e4e7;";

  var input = document.createElement("input");
  input.placeholder = "Ask a question…";
  input.style.cssText =
    "flex:1;padding:8px 10px;border:1px solid #d4d4d8;border-radius:8px;font-size:14px;outline:none;color:#18181b;";

  var sendBtn = document.createElement("button");
  sendBtn.textContent = "Send";
  sendBtn.style.cssText =
    "padding:8px 14px;border:none;border-radius:8px;background:#18181b;color:#fff;cursor:pointer;font-size:14px;";

  inputRow.appendChild(input);
  inputRow.appendChild(sendBtn);
  panel.appendChild(header);
  panel.appendChild(messagesEl);
  panel.appendChild(inputRow);

  function addMessage(text, who) {
    var el = document.createElement("div");
    el.textContent = text;
    el.style.cssText =
      "max-width:85%;margin:6px 0;padding:8px 12px;border-radius:10px;line-height:1.4;" +
      (who === "user"
        ? "margin-left:auto;background:#18181b;color:#fff;"
        : "background:#f4f4f5;color:#18181b;");
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function setLoading(isLoading) {
    sendBtn.disabled = isLoading;
    input.disabled = isLoading;
    sendBtn.textContent = isLoading ? "…" : "Send";
  }

  function send() {
    var message = input.value.trim();
    if (!message) return;
    input.value = "";
    addMessage(message, "user");
    setLoading(true);

    fetch(apiBase + "/api/widget/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ widgetKey: widgetKey, sessionId: sessionId, message: message }),
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (result) {
        addMessage(
          result.ok ? result.data.reply : result.data.error || "Something went wrong.",
          "assistant"
        );
      })
      .catch(function () {
        addMessage("Something went wrong. Please try again.", "assistant");
      })
      .finally(function () {
        setLoading(false);
      });
  }

  sendBtn.addEventListener("click", send);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter") send();
  });
  bubble.addEventListener("click", function () {
    panel.style.display = panel.style.display === "none" ? "flex" : "none";
  });

  document.body.appendChild(panel);
  document.body.appendChild(bubble);
})();
