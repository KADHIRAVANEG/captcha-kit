import type { ChallengePayload } from "@captcha-kit/core";

export type ChallengeType = "text" | "math" | "slider" | "rotate" | "image-select" | "odd-one-out" | "drag-drop";
export interface Submission { token: string; type: ChallengeType; answer: unknown }
export interface CaptchaOptions {
  /** Fetch from your own server. Honor signal to cancel superseded requests. */
  loadChallenge: (type: ChallengeType, signal: AbortSignal) => Promise<ChallengePayload>;
  initialType?: ChallengeType;
  onStateChange?: (ready: boolean) => void;
}
export interface CaptchaWidget {
  refresh(type?: ChallengeType): Promise<void>;
  getSubmission(): Submission | null;
  /** Call after server rejection or after consuming the current token. */
  invalidate(message?: string): void;
  destroy(): void;
}

let nextId = 0;
function element<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string): HTMLElementTagNameMap[K] {
  const result = document.createElement(tag);
  if (text !== undefined) result.textContent = text;
  return result;
}

/**
 * Mount native controls. Verification and the protected action belong on your
 * server. The math alternative must also be enabled server-side.
 * Import styles.css separately. Safe to import in SSR; mounting requires a DOM.
 */
export function mountCaptcha(container: HTMLElement, options: CaptchaOptions): CaptchaWidget {
  const id = "captcha-kit-" + ++nextId;
  const lifetime = new AbortController();
  let request: AbortController | undefined;
  let events = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;
  let destroyed = false;
  let currentType: ChallengeType = options.initialType ?? "text";
  let payload: ChallengePayload | null = null;
  let readAnswer: () => unknown = () => null;

  const root = element("fieldset");
  root.className = "ck-widget";
  root.append(element("legend", "Verification"));
  const controls = element("div");
  controls.className = "ck-controls";
  const status = element("p");
  status.id = id + "-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.setAttribute("aria-atomic", "true");
  const actions = element("div");
  actions.className = "ck-actions";
  const refreshButton = element("button", "New challenge");
  refreshButton.type = "button";
  const alternative = element("button", "Use a text-based question");
  alternative.type = "button";
  actions.append(refreshButton, alternative);
  root.append(controls, actions, status);
  container.append(root);

  function announce(message: string): void { status.textContent = message; }
  function ready(value: boolean): void { options.onStateChange?.(value); }
  function clear(): void {
    if (timer) clearTimeout(timer);
    events.abort();
    events = new AbortController();
    payload = null;
    ready(false);
  }
  function invalidate(message = "This challenge was used. Choose New challenge to try again."): void {
    if (destroyed) return;
    // Invalidate also cancels any outstanding refresh.
    generation++;
    request?.abort();
    clear();
    root.removeAttribute("aria-busy");
    controls.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select").forEach(control => control.disabled = true);
    announce(message);
  }
  function label(control: HTMLInputElement | HTMLSelectElement, text: string, suffix: string): void {
    control.id = id + "-" + suffix;
    control.setAttribute("aria-describedby", status.id);
    const caption = element("label", text);
    caption.htmlFor = control.id;
    controls.append(caption, control);
  }
  function image(src: unknown, alt: string): HTMLImageElement {
    if (typeof src !== "string" || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(src)) throw new Error("Invalid challenge image");
    const img = element("img");
    img.src = src;
    img.alt = alt;
    img.className = "ck-image";
    return img;
  }
  function number(data: Record<string, unknown>, key: string): number {
    const value = data[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 10000) throw new Error("Invalid challenge geometry");
    return value;
  }
  function range(title: string, max: number, initial: number): HTMLInputElement {
    const input = element("input");
    input.type = "range";
    input.min = "0";
    input.max = String(max);
    input.step = "1";
    input.value = String(initial);
    label(input, title, "range");
    const output = element("output");
    output.htmlFor = input.id;
    const update = () => {
      const units = currentType === "rotate" ? "degrees clockwise" : "pixels from the left";
      output.textContent = input.value + " " + units;
      input.setAttribute("aria-valuetext", output.textContent);
    };
    input.addEventListener("input", update, { signal: events.signal });
    update();
    controls.append(output, element("p", "Use the arrow keys to adjust, or drag the slider."));
    return input;
  }
  function render(type: ChallengeType, data: Record<string, unknown>): void {
    controls.replaceChildren();
    if (type === "text" || type === "math") {
      if (type === "text") controls.append(image(data.image, "Distorted characters to transcribe. A text-based question is available below."));
      else controls.append(element("p", String(data.question) + " = ?"));
      const input = element("input");
      input.type = "text";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.required = true;
      input.maxLength = type === "text" ? 64 : 16;
      if (type === "math") input.inputMode = "text"; // subtraction needs a minus key
      label(input, type === "text" ? "Characters in the image" : "Answer to the question", "answer");
      readAnswer = () => type === "text" ? input.value : (input.value.trim() === "" ? null : Number(input.value));
    } else if (type === "rotate") {
      controls.append(element("p", "Turn the arrow until it points straight up."));
      const img = image(data.image, "An arrow to rotate upright.");
      img.classList.add("ck-rotate");
      controls.append(img);
      const input = range("Rotation", 359, 0);
      input.addEventListener("input", () => { img.style.transform = "rotate(" + input.value + "deg)"; }, { signal: events.signal });
      readAnswer = () => ({ rotationDeg: Number(input.value) });
    } else if (type === "slider") {
      controls.append(element("p", "Align the piece with the opening."));
      const width = number(data, "width"), height = number(data, "height"), size = number(data, "pieceSize");
      const board = element("div");
      board.className = "ck-puzzle";
      board.style.aspectRatio = width + " / " + height;
      board.append(image(data.backgroundImage, "Puzzle background with an opening."));
      const piece = image(data.pieceImage, "Movable puzzle piece.");
      piece.className = "ck-piece";
      piece.style.width = (size / width * 100) + "%";
      piece.style.top = (number(data, "pieceStartY") / height * 100) + "%";
      board.append(piece);
      controls.append(board);
      const input = range("Piece position", width - size / 2, size / 2);
      input.min = String(size / 2);
      const position = () => { piece.style.left = ((Number(input.value) - size / 2) / width * 100) + "%"; };
      input.addEventListener("input", position, { signal: events.signal });
      position();
      readAnswer = () => ({ x: Number(input.value) }); // validator uses the piece center
    } else if (type === "image-select" || type === "odd-one-out") {
      controls.append(element("p", type === "image-select" ? String(data.prompt) : "Select the item that is different."));
      const count = number(data, "itemCount"), cols = number(data, "cols"), rows = number(data, "rows");
      const src = image(data.image, "").src;
      const grid = element("div");
      grid.className = "ck-grid";
      grid.style.gridTemplateColumns = "repeat(" + cols + ", minmax(0, 1fr))";
      const inputs: HTMLInputElement[] = [];
      for (let i = 0; i < count; i++) {
        const tile = element("label");
        tile.className = "ck-tile";
        const input = element("input");
        input.type = type === "image-select" ? "checkbox" : "radio";
        input.name = id + "-tiles";
        input.value = String(i);
        input.setAttribute("aria-label", "Row " + (Math.floor(i / cols) + 1) + ", column " + (i % cols + 1));
        const crop = element("span");
        crop.className = "ck-crop";
        crop.setAttribute("aria-hidden", "true");
        crop.style.backgroundImage = 'url("' + src + '")';
        crop.style.backgroundSize = (cols * 100) + "% " + (rows * 100) + "%";
        crop.style.backgroundPosition = (cols === 1 ? 0 : (i % cols) / (cols - 1) * 100) + "% " +
          (rows === 1 ? 0 : Math.floor(i / cols) / (rows - 1) * 100) + "%";
        tile.append(input, crop);
        grid.append(tile);
        inputs.push(input);
      }
      controls.append(grid);
      readAnswer = () => type === "image-select"
        ? { indices: inputs.flatMap((input, i) => input.checked ? [i] : []) }
        : { index: inputs.findIndex(input => input.checked) };
    } else if (type === "drag-drop") {
      controls.append(element("p", "Choose a category for every item. Dragging is not required."));
      const count = number(data, "itemCount"), size = number(data, "itemSize");
      const cols = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / cols);
      const src = image(data.itemsImage, "").src;
      const labels = data.zoneLabels;
      if (!Array.isArray(labels) || !labels.every(value => typeof value === "string")) throw new Error("Invalid zone labels");
      const list = element("div");
      list.className = "ck-placements";
      const selects: HTMLSelectElement[] = [];
      for (let i = 0; i < count; i++) {
        const row = element("div");
        const icon = element("span");
        icon.className = "ck-item";
        icon.setAttribute("aria-hidden", "true");
        icon.style.width = size + "px";
        icon.style.height = size + "px";
        icon.style.backgroundImage = 'url("' + src + '")';
        icon.style.backgroundSize = (cols * size) + "px " + (rows * size) + "px";
        icon.style.backgroundPosition = -(i % cols * size) + "px " + -(Math.floor(i / cols) * size) + "px";
        const select = element("select");
        select.id = id + "-item-" + i;
        select.required = true;
        const caption = element("label", "Item " + (i + 1));
        caption.htmlFor = select.id;
        const placeholder = element("option", "Choose category");
        placeholder.value = "";
        select.append(placeholder);
        labels.forEach((text, j) => {
          const option = element("option", text);
          option.value = String(j);
          select.append(option);
        });
        row.append(icon, caption, select);
        list.append(row);
        selects.push(select);
      }
      controls.append(list);
      readAnswer = () => ({ placements: Object.fromEntries(selects.map((select, i) => [i, select.value === "" ? -1 : Number(select.value)])) });
    } else throw new Error("Unsupported challenge type");
  }

  async function refresh(type = currentType, focus = true): Promise<void> {
    if (destroyed) return;
    const serial = ++generation;
    request?.abort();
    request = new AbortController();
    clear();
    currentType = type;
    controls.replaceChildren();
    root.setAttribute("aria-busy", "true");
    announce("Loading a new challenge…");
    try {
      const result = await options.loadChallenge(type, request.signal);
      if (destroyed || serial !== generation) return;
      if (result.type !== type || typeof result.token !== "string" || !Number.isFinite(result.expiresAt) || result.expiresAt <= Date.now()) {
        throw new Error("Invalid or expired challenge");
      }
      render(type, result.clientData);
      payload = result;
      root.removeAttribute("aria-busy");
      announce("Challenge ready. Complete it before submitting the form.");
      ready(true);
      timer = setTimeout(() => invalidate("This challenge expired. Choose New challenge to continue."), Math.min(result.expiresAt - Date.now(), 2147483647));
      if (focus) controls.querySelector<HTMLElement>("input, select")?.focus();
    } catch {
      if (destroyed || serial !== generation) return;
      root.removeAttribute("aria-busy");
      controls.replaceChildren();
      announce("Could not load a challenge. Choose New challenge to retry.");
    }
  }
  refreshButton.addEventListener("click", () => { void refresh(); }, { signal: lifetime.signal });
  alternative.addEventListener("click", () => { void refresh("math"); }, { signal: lifetime.signal });
  void refresh(currentType, false);

  return {
    refresh,
    getSubmission() {
      if (!payload || payload.expiresAt <= Date.now()) return null;
      return { token: payload.token, type: currentType, answer: readAnswer() };
    },
    invalidate,
    destroy() {
      destroyed = true;
      generation++;
      request?.abort();
      clear();
      lifetime.abort();
      events.abort();
      root.remove();
    },
  };
}
