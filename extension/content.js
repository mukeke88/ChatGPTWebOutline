(() => {
  "use strict";
  if (document.getElementById("chatgpt-reading-outline")) return;
  const { buildTree, normalizeText } = globalThis.ChatGPTOutline;
  const { findAnswers, findPromptTexts, extract, bounds, diagnostics } = globalThis.ChatGPTOutlineExtractor;
  const host = document.createElement("div");
  host.id = "chatgpt-reading-outline";
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = `
    :host { font: 13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif; color: #262a30; }
    * { box-sizing: border-box; }
    button,select { font: inherit; }
    button { cursor: pointer; color: inherit; }
    button:focus-visible,select:focus-visible { outline: 2px solid #16816c; outline-offset: 2px; }
    [hidden] { display: none !important; }
    .launcher { position: fixed; right: 18px; top: 38%; display: flex; align-items: center; border: 1px solid #dce1e0; border-radius: 13px; background: #fff; padding: 11px 13px; box-shadow: 0 4px 18px #00000012; }
    .launcher svg { width: 19px; height: 19px; }
    .panel { --panel-bg: #fff; position: fixed; right: 18px; top: 88px; width: 310px; max-width: calc(100vw - 28px); max-height: calc(100dvh - 112px); display: flex; flex-direction: column; background: var(--panel-bg); border: 1px solid #dce1e0; border-radius: 16px; box-shadow: 0 12px 50px #00000018; overflow: hidden; }
    header { display: flex; align-items: center; padding: 17px 16px 10px; gap: 8px; }
    .brand { width: 28px; height: 28px; background: #e9f5f0; color: #18745f; border-radius: 8px; display: grid; place-items: center; }
    h2 { font-size: 14px; margin: 0; flex: 1; font-weight: 650; }
    .icon { border: 0; background: transparent; border-radius: 6px; padding: 5px 7px; min-width: 30px; }
    .icon:where(:enabled):hover,.tool:hover { background: #f0f3f2; }
    .icon:disabled { cursor: default; opacity: .4; }
    .icon svg { width: 15px; height: 15px; vertical-align: middle; }
    .pin[aria-pressed="true"] { color: #14755f; background: #e9f5f0; }
    .pin svg { transform: rotate(35deg); }
    .pin[aria-pressed="true"] svg { transform: rotate(0deg); }
    .selector { padding: 0 16px 12px; }
    select { width: 100%; background: #f6f8f7; color: inherit; border: 1px solid #e7ebe9; border-radius: 8px; padding: 8px; }
    @supports (appearance: base-select) {
      select,select::picker(select) { appearance: base-select; }
      selectedcontent,.auto-current { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .auto-current { display: none; }
      select:has(option[value="auto"]:checked) .auto-current:not(:empty) { display: block; }
      select:has(option[value="auto"]:checked) button:has(.auto-current:not(:empty)) selectedcontent { display: none; }
      select::picker(select) { width: anchor-size(width); max-height: min(40dvh, 280px); margin-top: 4px; background: #fff; color: inherit; border: 1px solid #dce1e0; border-radius: 8px; box-shadow: 0 8px 24px #00000020; }
      option { padding: 6px 8px; overflow-wrap: anywhere; }
      option:hover,option:focus-visible { background: #eaf5f0; }
    }
    .prompt-tooltip { display: none; position: fixed; inset: 0 auto auto 0; margin: 0; width: max-content; max-width: min(460px, calc(100vw - 16px)); max-height: min(65dvh, calc(100dvh - 16px)); padding: 8px 10px; overflow: auto; overscroll-behavior: contain; overflow-wrap: anywhere; white-space: pre-wrap; background: #fff; color: #262a30; border: 1px solid #dce1e0; border-radius: 7px; box-shadow: 0 4px 18px #00000020; font: 11px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif; }
    .prompt-tooltip:popover-open { display: block; }
    .toolbar { display: flex; align-items: center; justify-content: space-between; gap: 4px; padding: 8px 13px; border-top: 1px solid #edf0ef; border-bottom: 1px solid #edf0ef; }
    .count { color: #7b8381; font-size: 11px; padding-left: 3px; }
    .tool { border: 0; background: transparent; border-radius: 5px; padding: 3px 5px; font-size: 11px; }
    nav {
      --section-hue: 160;
      --title-ink: 43% 24%;
      --title-bg: 63% 94%;
      --subtitle-ink: 22% 32%;
      --subtitle-bg: 29% 96%;
      --selected-ink: 56% 25%;
      --selected-bg: 59% 89%;
      --section-accent: 57% 39%;
      --branch-line: #e1e7e5;
      --nested-ink: #51565e;
      overflow-y: auto; padding: 12px 10px 18px; overscroll-behavior: contain; scrollbar-width: thin;
    }
    ul { list-style: none; padding: 0; margin: 0; }
    ul ul { margin-left: 13px; padding-left: 8px; border-left: 1px solid var(--branch-line); }
    .row { display: flex; align-items: start; margin: 2px 0; border-radius: 7px; background: var(--row-bg, transparent); }
    :where(.chapters) .row { color: var(--nested-ink); }
    .chapters > li { margin-bottom: 7px; }
    :where(.chapters > li) > .row {
      --row-bg: hsl(var(--section-hue) var(--title-bg));
      color: hsl(var(--section-hue) var(--title-ink));
      font-weight: 700;
    }
    :where(.chapters > li > ul > li) > .row {
      --row-bg: hsl(var(--section-hue) var(--subtitle-bg));
      color: hsl(var(--section-hue) var(--subtitle-ink));
    }
    .row:where(:has(.link:hover)) { background: color-mix(in srgb, var(--row-bg, var(--panel-bg)) 92%, currentColor); }
    .row.active {
      background: hsl(var(--section-hue) var(--selected-bg));
      color: hsl(var(--section-hue) var(--selected-ink));
      box-shadow: inset 3px 0 hsl(var(--section-hue) var(--section-accent));
    }
    .toggle { flex: 0 0 22px; border: 0; background: transparent; padding: 7px 0; font-size: 11px; }
    .spacer { flex: 0 0 22px; }
    .link { flex: 1; text-align: left; border: 0; background: transparent; padding: 7px 8px 7px 0; overflow-wrap: anywhere; line-height: 1.5; }
    .empty { color: #7b8381; padding: 22px 12px; text-align: center; line-height: 1.9; }
    footer { padding: 10px 16px; font-size: 10px; color: #828b87; border-top: 1px solid #edf0ef; display: flex; gap: 6px; align-items: center; }
    .dot { width: 5px; height: 5px; background: #2c9c7b; border-radius: 50%; }
    .status { flex: 1; }
    .diagnostic-output { padding: 0 12px 12px; }
    .diagnostic-output p { margin: 0 0 6px; font-size: 11px; }
    .diagnostic-output textarea { width: 100%; height: 140px; resize: vertical; font: 11px/1.5 monospace; background: transparent; color: inherit; border: 1px solid #8b9690; border-radius: 6px; }
    @media (prefers-color-scheme: dark) {
      :host { color: #e0e5e2; } .panel { --panel-bg: #212624; border-color: #3b433f; } .launcher { background: #212624; border-color: #3b433f; }
      select { background: #292f2c; border-color: #3b433f; } .toolbar,footer { border-color: #343c37; }
      select::picker(select),.prompt-tooltip { background: #212624; color: #e0e5e2; border-color: #3b433f; }
      option:hover,option:focus-visible { background: #233e33; }
      .brand,.pin[aria-pressed="true"] { background: #233e33; color: #82d4b1; }
      .icon:where(:enabled):hover,.tool:hover { background: #303933; }
      nav {
        --title-ink: 62% 85%;
        --title-bg: 26% 23%;
        --subtitle-ink: 25% 78%;
        --subtitle-bg: 15% 20%;
        --selected-ink: 67% 91%;
        --selected-bg: 32% 30%;
        --section-accent: 66% 70%;
        --branch-line: #4d5752;
        --nested-ink: #c7ceca;
      }
    }
    @media (max-width: 600px) { .panel { top: 68px; right: 10px; max-height: calc(100dvh - 90px); } .launcher { right: 10px; } }
    @media (prefers-reduced-motion: no-preference) { .panel { animation: appear .16s ease-out; } @keyframes appear { from { opacity: 0; transform: translateX(8px); } } }
  `;
  shadow.append(style);
  // Only static, extension-owned markup is parsed. Conversation text uses textContent.
  const ui = document.createElement("div");
  ui.innerHTML = `
    <button class="launcher" title="展开阅读面板" aria-label="展开阅读面板" aria-expanded="false" aria-controls="outline-panel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 5h16M8 12h12M8 19h12M4 12h1M4 19h1"/></svg></button>
    <section class="panel" id="outline-panel" aria-label="阅读面板" hidden>
      <header>
        <span class="brand" aria-hidden="true">☷</span><h2>阅读</h2>
        <button class="icon pin" title="固定显示" aria-label="固定显示" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h8l-1 7 4 4v2H5v-2l4-4-1-7ZM12 16v6"/></svg></button>
        <button type="button" class="icon locate" title="定位到当前项" aria-label="定位到当前项" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg></button>
        <button class="icon close" title="收起阅读面板" aria-label="收起阅读面板">×</button>
      </header>
      <div class="selector">
        <select aria-label="按提问选择回答">
          <button type="button"><selectedcontent></selectedcontent><span class="auto-current"></span></button>
          <option value="auto">跟随阅读位置</option>
        </select>
        <div class="prompt-tooltip" popover="manual" aria-hidden="true"></div>
      </div>
      <div class="toolbar"><span class="count"></span><span><button class="tool expand">全部展开</button><button class="tool collapse">全部折叠</button></span></div>
      <nav aria-label="回答章节"></nav>
      <footer><span class="dot"></span><span class="status">随对话实时更新</span><button class="tool diagnostic" title="查看识别诊断，不含对话正文" aria-expanded="false">诊断</button></footer>
      <div class="diagnostic-output" hidden><p>以下仅含版本和页面标记数量，可复制反馈：</p><textarea readonly aria-label="识别诊断信息"></textarea></div>
    </section>`;
  shadow.append(ui);
  document.documentElement.append(host);

  const $ = (selector) => shadow.querySelector(selector);
  const panel = $(".panel");
  const launcher = $(".launcher");
  const pin = $(".pin");
  const locate = $(".locate");
  const select = $("select");
  const nativePromptTips = !CSS.supports("appearance", "base-select");
  const autoOption = select.options[0];
  const autoCurrent = nativePromptTips ? null : select.querySelector(".auto-current");
  const promptTooltip = $(".prompt-tooltip");
  const promptTexts = new WeakMap();
  const nav = $("nav");
  $(".diagnostic").addEventListener("click", () => {
    const output = $(".diagnostic-output");
    output.hidden = !output.hidden;
    $(".diagnostic").setAttribute("aria-expanded", String(!output.hidden));
    if (!output.hidden) {
      let version = "1.0.2";
      try { version = chrome.runtime.getManifest().version; } catch { /* Extension reloaded. */ }
      $("textarea").value = JSON.stringify({ version, ...diagnostics() }, null, 2);
      $("textarea").focus();
      $("textarea").select();
    }
  });
  const preferences = { open: true, pinned: false };
  let answers = [];
  let current = null;
  let headings = [];
  let tree = [];
  let activeId;
  let outlineMode = "empty";
  let signature = "";
  let route = location.href;
  let timer = null;
  let scrollFrame = null;
  let tooltipAnchor = null;
  let tooltipTimeout = null;
  let nextId = 0;
  const ids = new WeakMap();
  const manualExpansion = new Map();
  const parents = new Map();
  const sectionHues = [160, 215, 20, 275, 42, 330];
  const idFor = (element) => {
    if (!ids.has(element)) ids.set(element, String(++nextId));
    return ids.get(element);
  };
  function save() {
    try { chrome.storage.local.set({ readingOutline: preferences }).catch(() => {}); } catch { /* Reloaded extension. */ }
  }
  function updateVisibility() {
    panel.hidden = !preferences.open;
    launcher.hidden = preferences.open;
    launcher.setAttribute("aria-expanded", String(preferences.open));
    pin.setAttribute("aria-pressed", String(preferences.pinned));
    pin.title = preferences.pinned ? "取消固定" : "固定显示";
    if (!preferences.open) hidePromptTooltip();
  }
  function setOpen(open, { restoreFocus = true } = {}) {
    preferences.open = open;
    updateVisibility();
    save();
    if (open) { refresh(); $(".close").focus(); }
    else if (restoreFocus) launcher.focus({ preventScroll: true });
  }
  launcher.addEventListener("click", () => setOpen(true));
  $(".close").addEventListener("click", () => setOpen(false));
  pin.addEventListener("click", () => {
    preferences.pinned = !preferences.pinned;
    updateVisibility();
    save();
  });
  window.addEventListener("click", (event) => {
    if (preferences.open && !preferences.pinned && !event.composedPath().includes(panel)) {
      setOpen(false, { restoreFocus: false });
    }
  }, { capture: true });
  shadow.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    hidePromptTooltip();
    if (nativePromptTips || !select.matches(":open")) setOpen(false);
  });
  function currentPromptOption() {
    return select.value === "auto" ? select.options[answers.indexOf(current) + 1] : select.selectedOptions[0];
  }
  function hidePromptTooltip() {
    clearTimeout(tooltipTimeout);
    tooltipTimeout = null;
    tooltipAnchor = null;
    promptTooltip.hidePopover?.();
  }
  function scheduleTooltipHide() {
    clearTimeout(tooltipTimeout);
    tooltipTimeout = setTimeout(hidePromptTooltip, 280);
  }
  function showPromptTooltip(anchor) {
    const text = promptTexts.get(anchor === select ? currentPromptOption() : anchor);
    if (!text) { hidePromptTooltip(); return; }
    clearTimeout(tooltipTimeout);
    tooltipTimeout = null;
    const textChanged = promptTooltip.textContent !== text;
    if (textChanged) promptTooltip.textContent = text;
    promptTooltip.showPopover();
    if (textChanged || tooltipAnchor !== anchor) promptTooltip.scrollTop = 0;
    tooltipAnchor = anchor;
    const row = anchor.getBoundingClientRect();
    const { width, height } = promptTooltip.getBoundingClientRect();
    const fitsLeft = row.left - width >= 16;
    const left = fitsLeft ? row.left - width - 8 : Math.max(8, Math.min(row.left, innerWidth - width - 8));
    const top = fitsLeft ? row.top : row.bottom + height + 16 <= innerHeight ? row.bottom + 8 : row.top - height - 8;
    promptTooltip.style.left = `${left}px`;
    promptTooltip.style.top = `${Math.max(8, Math.min(top, innerHeight - height - 8))}px`;
  }
  if (!nativePromptTips) {
    select.addEventListener("pointerover", (event) => {
      if (event.pointerType === "touch") return;
      const option = event.target.closest("option");
      if (option) showPromptTooltip(option);
      else if (!select.matches(":open")) showPromptTooltip(select);
    });
    select.addEventListener("pointerout", scheduleTooltipHide);
    select.addEventListener("pointerdown", hidePromptTooltip);
    select.addEventListener("focusin", (event) => {
      if (event.target instanceof HTMLOptionElement && event.target.matches(":focus-visible")) showPromptTooltip(event.target);
    });
    select.addEventListener("focusout", scheduleTooltipHide);
    promptTooltip.addEventListener("pointerenter", () => {
      clearTimeout(tooltipTimeout);
      tooltipTimeout = null;
    });
    promptTooltip.addEventListener("pointerleave", scheduleTooltipHide);
  }
  select.addEventListener("change", () => {
    hidePromptTooltip();
    refresh();
  });
  $(".expand").addEventListener("click", () => setAllExpanded(true));
  $(".collapse").addEventListener("click", () => setAllExpanded(false));
  function setAllExpanded(expanded) {
    for (const parentId of parents.values()) manualExpansion.set(parentId, expanded);
    render();
  }
  locate.addEventListener("click", () => {
    updateActive();
    if (!activeId) return;
    const rowSelector = `.row[data-heading="${activeId}"]`;
    let row = nav.querySelector(rowSelector);
    if (!row) {
      for (let id = parents.get(activeId); id; id = parents.get(id)) {
        if (manualExpansion.get(id) === false) manualExpansion.delete(id);
      }
      render();
      row = nav.querySelector(rowSelector);
    }
    const { top, height } = row.getBoundingClientRect();
    nav.scrollTo({
      top: nav.scrollTop + top - nav.getBoundingClientRect().top - (nav.clientHeight - height) / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
    });
  });

  function chooseAnswer() {
    if (select.value !== "auto") {
      const chosen = answers.find((answer) => idFor(answer) === select.value);
      if (chosen) return chosen;
      select.value = "auto";
    }
    const readingLine = Math.min(180, innerHeight * 0.25);
    const visible = answers.filter((answer) => {
      const rect = bounds(answer);
      return rect.bottom > readingLine && rect.top < innerHeight;
    });
    return visible[0] ?? answers.at(-1) ?? null;
  }
  function refresh() {
    timer = null;
    if (location.href !== route) {
      route = location.href;
      select.value = "auto";
      manualExpansion.clear();
      signature = "";
    }
    const found = findAnswers();
    if (found.length !== answers.length || found.some((answer, i) => answer !== answers[i])) {
      const selected = select.value;
      answers = found;
      for (const option of [...select.options].slice(1)) option.remove();
      for (const answer of answers) select.add(new Option("", idFor(answer)));
      select.value = [...select.options].some((option) => option.value === selected) ? selected : "auto";
    }
    findPromptTexts(answers).forEach((text, index) => {
      const option = select.options[index + 1];
      const characters = [...normalizeText(text)];
      const preview = characters.length > 48 ? `${characters.slice(0, 48).join("")}…` : characters.join("");
      const label = `${index + 1}. ${preview || "提问文本不可用"}`;
      if (option.textContent !== label) option.textContent = label;
      promptTexts.set(option, text);
      if (nativePromptTips && option.title !== text) option.title = text;
    });
    current = chooseAnswer();
    const currentOption = select.options[answers.indexOf(current) + 1];
    const currentLabel = currentOption?.textContent ?? "";
    if (autoCurrent) {
      if (autoCurrent.textContent !== currentLabel) autoCurrent.textContent = currentLabel;
    } else {
      const label = currentLabel ? `跟随阅读位置 · ${currentLabel}` : "跟随阅读位置";
      if (autoOption.textContent !== label) autoOption.textContent = label;
    }
    if (nativePromptTips) select.title = promptTexts.get(currentPromptOption()) ?? "";
    if (tooltipAnchor === select && tooltipTimeout === null) showPromptTooltip(select);
    const extracted = extract(current, idFor);
    const next = extracted.headings;
    outlineMode = extracted.mode;
    const firstEntry = next[0];
    if (firstEntry) {
      const text = outlineMode === "paragraphs" ? firstEntry.text.slice("1. ".length) : firstEntry.text;
      if (/^ChatGPT said\s*:\s*ChatGPT$/.test(text)) firstEntry.text = "Intro";
    }
    $(".status").textContent = answers.length
      ? `已识别 ${answers.length} 条回答 · ${outlineMode === "paragraphs" ? "段落导航" : "实时更新"}`
      : "未找到回答 · 等待页面内容";
    const nextSignature = JSON.stringify([current && idFor(current), outlineMode, next.map(({ id, level, text }) => [id, level, text])]);
    headings = next;
    if (signature !== nextSignature) {
      signature = nextSignature;
      tree = buildTree(headings);
      parents.clear();
      const indexParents = (nodes, parentId) => {
        for (const node of nodes) {
          if (parentId) parents.set(node.id, parentId);
          indexParents(node.children, node.id);
        }
      };
      indexParents(tree);
      const activeIds = new Set(headings.map((heading) => heading.id));
      for (const id of manualExpansion.keys()) if (!activeIds.has(id)) manualExpansion.delete(id);
      updateActive(true);
    } else {
      updateActive();
    }
  }
  function render() {
    const openBranchIds = new Set();
    const includeBranch = (id) => {
      for (; id && !openBranchIds.has(id); id = parents.get(id)) openBranchIds.add(id);
    };
    includeBranch(activeId);
    for (const [id, expanded] of manualExpansion) if (expanded) includeBranch(id);
    const oldScroll = nav.scrollTop;
    const focused = shadow.activeElement;
    const focusId = focused?.dataset.id;
    const focusClass = focused?.className;
    nav.replaceChildren();
    $(".count").textContent = `${headings.length} 个${outlineMode === "paragraphs" ? "段落" : "章节"}`;
    if (!headings.length) {
      const empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = current ? "回答内容正在加载，生成后会自动显示导航。" : "尚未识别到回答。若页面已有内容，请重新加载扩展并刷新本页。";
      nav.append(empty);
    } else {
      const createList = (nodes, isRoot = false) => {
        const list = document.createElement("ul");
        const isChapterList = isRoot && outlineMode !== "paragraphs";
        if (isChapterList) list.className = "chapters";
        for (const [index, node] of nodes.entries()) {
          const item = document.createElement("li");
          if (isChapterList) item.style.setProperty("--section-hue", sectionHues[index % sectionHues.length]);
          const row = document.createElement("div");
          row.className = "row";
          row.dataset.heading = node.id;
          const selected = node.id === activeId;
          row.classList.toggle("active", selected);
          const expanded = manualExpansion.get(node.id) ?? openBranchIds.has(node.id);
          if (node.children.length) {
            const toggle = document.createElement("button");
            toggle.className = "toggle";
            toggle.dataset.id = node.id;
            toggle.textContent = expanded ? "▾" : "▸";
            toggle.setAttribute("aria-label", `${expanded ? "折叠" : "展开"}：${node.text}`);
            toggle.setAttribute("aria-expanded", String(expanded));
            toggle.addEventListener("click", () => {
              manualExpansion.set(node.id, !expanded);
              render();
            });
            row.append(toggle);
          } else {
            const spacer = document.createElement("span");
            spacer.className = "spacer";
            row.append(spacer);
          }
          const link = document.createElement("button");
          link.className = "link";
          link.dataset.id = node.id;
          link.textContent = node.text;
          link.title = node.text;
          if (selected) link.setAttribute("aria-current", "location");
          link.addEventListener("click", () => {
            if (!node.element.isConnected) { refresh(); return; }
            node.element.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
          });
          row.append(link);
          item.append(row);
          if (node.children.length && expanded) item.append(createList(node.children));
          list.append(item);
        }
        return list;
      };
      nav.append(createList(tree, true));
    }
    nav.scrollTop = oldScroll;
    if (focusId) [...nav.querySelectorAll("button")].find((button) => button.dataset.id === focusId && button.className === focusClass)?.focus({ preventScroll: true });
    locate.disabled = !activeId;
  }
  function updateActive(outlineChanged = false) {
    let active = headings[0];
    for (const heading of headings) {
      if (bounds(heading.element).top <= 160) active = heading;
      else break;
    }
    const nextActiveId = active?.id;
    if (activeId !== nextActiveId) {
      // Manual opens last until the reading position changes.
      for (const [id, expanded] of manualExpansion) {
        if (expanded) manualExpansion.delete(id);
      }
      activeId = nextActiveId;
    } else if (!outlineChanged) {
      return;
    }
    render();
  }
  function scheduleRefresh() {
    // Throttle instead of debounce so long streaming answers still update.
    if (timer === null) timer = setTimeout(refresh, 250);
  }
  new MutationObserver((mutations) => {
    if (mutations.some((mutation) => mutation.target !== host && !host.contains(mutation.target))) scheduleRefresh();
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden", "aria-hidden", "data-message-author-role", "data-turn", "data-message-role", "data-conversation-role", "data-chatgpt-search-unit-key", "data-markdown-text-style", "data-user-message-bubble", "class", "style"] });
  document.addEventListener("scroll", () => {
    if (scrollFrame !== null || !preferences.open) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = null;
      if (select.value === "auto") {
        const chosen = chooseAnswer();
        if (chosen !== current) { refresh(); return; }
      }
      updateActive();
    });
  }, { capture: true, passive: true });
  window.addEventListener("resize", scheduleRefresh);
  window.addEventListener("popstate", scheduleRefresh);
  async function init() {
    try {
      const stored = (await chrome.storage.local.get("readingOutline")).readingOutline;
      if (stored) {
        preferences.open = stored.open !== false;
        preferences.pinned = stored.pinned === true;
      }
    } catch { /* Defaults work when storage is unavailable. */ }
    updateVisibility();
    refresh();
  }
  init();
})();
