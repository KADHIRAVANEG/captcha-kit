# @captcha-kit/browser

Framework-independent controls for all seven implemented CAPTCHA types.

Part of [captcha-kit](https://github.com/KADHIRAVANEG/captcha-kit), version 0.2.0 (unreleased). Node.js 22.12+, 24.x, and 26.x.

```js
import { mountCaptcha } from "@captcha-kit/browser";
import "@captcha-kit/browser/styles.css";
const container = document.querySelector("#captcha");
const widget = mountCaptcha(container, {
  loadChallenge: async (type, signal) => {
    const res = await fetch("/api/challenges", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }), signal,
    });
    if (!res.ok) throw new Error("Could not load");
    return res.json();
  },
});
// Send widget.getSubmission() with protected form data to your server.
// Call widget.invalidate() after submitting and widget.destroy() on unmount.
```

Provide a `<div id="captcha"></div>` inside your host form. The CSS import assumes a bundler; plain-browser apps must serve the built JS and CSS themselves.

Mounting starts the initial load. `getSubmission()` returns the token/type/answer or null when unavailable; it does not verify or consume a token. The server must validate before performing the protected action. Call `invalidate()` after submitting, `refresh(type?)` to request another challenge, and `destroy()` on unmount.

The text-based alternative requests a math challenge, which must be enabled by the server. Visual challenges still require sight. Manual screen-reader testing remains necessary. See the [complete browser guide](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/browser.md) for a form integration, lifecycle reference, and accessibility limitations.

Browser controls offer keyboard interaction and a text-based arithmetic alternative. Simple challenges can be solved programmatically; use additional abuse controls.

See the [integration documentation](https://github.com/KADHIRAVANEG/captcha-kit/tree/main/docs), [security policy](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/SECURITY.md), and [upgrade notes](https://github.com/KADHIRAVANEG/captcha-kit/blob/main/docs/releases.md).

MIT. See [LICENSE](./LICENSE).
