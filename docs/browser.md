# Browser controls

The browser package is framework-independent and has no runtime dependency on server code. Mounting needs a DOM; importing the package during SSR is supported.

Include a host form with `id="protected-form"`, a submit button with `id="submit"`, a result element with `id="result"`, and a mount container with `id="captcha"`. The example assumes a bundler that resolves the package and CSS imports. For plain browser modules, serve the built JS and CSS as the [demo does](../examples/demo/public/index.html).

```js
import { mountCaptcha } from "@captcha-kit/browser";
import "@captcha-kit/browser/styles.css";

const form = document.querySelector("#protected-form");
const submitButton = document.querySelector("#submit");
const result = document.querySelector("#result");
let ready = false;
let submitting = false;
const updateButton = () => { submitButton.disabled = !ready || submitting; };

const widget = mountCaptcha(document.querySelector("#captcha"), {
  initialType: "text",
  loadChallenge: async (type, signal) => {
    const response = await fetch("/api/challenges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
      signal,
    });
    if (!response.ok) throw new Error("Could not load");
    return response.json();
  },
  onStateChange: value => { ready = value; updateButton(); },
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submitting) return;
  const submission = widget.getSubmission();
  if (!submission) {
    result.textContent = "Get a new challenge before submitting.";
    return;
  }

  submitting = true;
  widget.invalidate("Checking your answer…");
  updateButton();
  try {
    const response = await fetch("/api/protected-action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Include this form's application-specific fields alongside submission.
      body: JSON.stringify(submission),
    });
    const body = await response.json();
    result.textContent = body.message;
    widget.invalidate(response.ok
      ? "Verification complete. Get a new challenge to continue."
      : "Get a new challenge and try again.");
  } catch {
    result.textContent = "Could not submit. Get a new challenge and try again.";
    widget.invalidate();
  } finally {
    submitting = false;
    updateButton();
  }
});

// On framework/component unmount: widget.destroy();
```

`/api/protected-action` is your application's endpoint, not a built-in toolkit route. The [demo](../examples/demo/public/app.js) uses `/api/messages` and includes a `message` field.

The host form owns its submit button, error display, fetch handling, and protected action. Verification happens on the server. Use a live region such as `<p id="result" role="status"></p>` for the host's response message.

## Widget API

| Member | Behavior |
|---|---|
| `mountCaptcha(container, options)` | Appends controls and immediately starts loading; defaults to `text` |
| `options.loadChallenge(type, signal)` | Returns a generated payload from your server; honor the abort signal |
| `options.onStateChange(ready)` | Reports whether an unexpired payload is loaded; does not certify that the user's answer is correct |
| `widget.refresh(type?)` | Loads the specified type or repeats the current one; cancels a previous load and focuses the first answer control |
| `widget.getSubmission()` | Returns `{ token, type, answer }` or `null` if no usable payload is loaded; does not consume the token |
| `widget.invalidate(message?)` | Clears the current payload, cancels loading, disables answer controls, and announces the message |
| `widget.destroy()` | Cancels requests/timers, removes listeners and controls, and reports not ready |

Invalidate after submitting a token. Merely reading `getSubmission()` or refreshing the widget does not delete server-side state; unused tokens expire through the store. The initial automatic load does not move focus.

## Keyboard and screen reader behavior

- Text and math: labeled inputs.
- Slider and rotation: native range controls with arrow-key adjustment and spoken values. Slider answers use the piece's horizontal center, measured from the background's left edge.
- Image selection: checkboxes labeled by row and column.
- Odd one out: a native radio group.
- Grouping: one labeled native select per item; dragging is unnecessary.
- New challenge and text-based alternative: native buttons. After a user-requested refresh, focus moves to the first answer control.
- Loading, expiration, and errors: a polite live status region. Expired and submitted tokens cannot be obtained from `getSubmission()`.
- Focus indicators, minimum target sizes, forced-color selection outlines, and responsive layouts are provided in the stylesheet.

Visual challenges still require sight to solve. Row and column labels identify controls without revealing solutions. Every widget therefore offers **Use a text-based question**, which requests a math challenge. The server must allow that type. This alternative is readable by assistive technology but is weak bot protection and can still create cognitive barriers. Applications needing broader access should also provide a non-CAPTCHA route appropriate to their service; the toolkit does not claim universal accessibility or WCAG certification.

The demo keeps a message intact after errors. Refresh races are cancelled, superseded responses are ignored, and destroying a widget cancels pending loads and expiration timers.

Run `npm run test:browser` for keyboard, recovery, expiration, mobile overflow, and automated axe checks across all seven types. These checks do not replace manual screen-reader testing.
