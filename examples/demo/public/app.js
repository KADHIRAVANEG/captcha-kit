import { mountCaptcha } from "/widget.js";

const form = document.querySelector("#message-form");
const send = document.querySelector("#send");
const result = document.querySelector("#result");
const picker = document.querySelector("#challenge-type");
let submitting = false;
let ready = false;
function updateButton() { send.disabled = submitting || !ready; }

const widget = mountCaptcha(document.querySelector("#captcha"), {
  loadChallenge: async (type, signal) => {
    picker.value = type;
    const response = await fetch("/api/challenges", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }), signal,
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.message);
    return body;
  },
  onStateChange: value => { ready = value; updateButton(); },
});
picker.addEventListener("change", () => {
  result.textContent = "";
  void widget.refresh(picker.value);
});
form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submitting) return;
  const submission = widget.getSubmission();
  if (!submission) {
    result.textContent = "Get a new challenge before sending.";
    return;
  }
  submitting = true;
  picker.disabled = true;
  updateButton();
  result.textContent = "Checking your answer…";
  // Snapshot the token and clear it immediately; double submissions cannot reuse it.
  widget.invalidate("Checking your answer…");
  try {
    const response = await fetch("/api/messages", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...submission, message: document.querySelector("#message").value }),
    });
    const body = await response.json();
    result.textContent = body.message;
    if (response.ok) document.querySelector("#message").value = "";
    widget.invalidate(response.ok ? "Verification complete. Get a new challenge to send another message." : "Choose New challenge and try again.");
  } catch {
    result.textContent = "Could not send the message. Get a new challenge and try again.";
    widget.invalidate();
  } finally {
    submitting = false;
    picker.disabled = false;
    updateButton();
  }
});
