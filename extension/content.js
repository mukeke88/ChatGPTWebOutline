(() => {
  "use strict";
  if (document.getElementById("chatgpt-reading-outline")) return;
  const { buildTree, normalizeText } = globalThis.ChatGPTOutline;
  const { findAnswers, extract, bounds, diagnostics } = globalThis.ChatGPTOutlineExtractor;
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
    .launcher { position: fixed; right: 18px; top: 38%; display: flex; align-items: center; gap: 7px; border: 1px solid #dce1e0; border-radius: 13px; background: #fff; padding: 11px 13px; box-shadow: 0 4px 18px #00000012; }
    .launcher svg { width: 19px; height: 19px; }
    .panel { position: fixed; right: 18px; top: 88px; width: 310px; max-width: calc(100vw - 28px); max-height: calc(100dvh - 112px); display: flex; flex-direction: column; background: #fff; border: 1px solid #dce1e0; border-radius: 16px; box-shadow: 0 12px 50px #00000018; overflow: hidden; }
    header { display: flex; align-items: center; padding: 17px 16px 10px; gap: 8px; }
    .brand { width: 28px; height: 28px; background: #e9f5f0; color: #18745f; border-radius: 8px; display: grid; place-items: center; }
    h2 { font-size: 14px; margin: 0; flex: 1; font-weight: 650; }
    .icon { border: 0; background: transparent; border-radius: 6px; padding: 5px 7px; min-width: 30px; }
    .icon:hover,.tool:hover { background: #f0f3f2; }
    .icon[aria-pressed="true"] { color: #14755f; background: #e9f5f0; }
    .pin svg { width: 15px; height: 15px; vertical-align: middle; transform: rotate(35deg); }
    .pin[aria-pressed="true"] svg { transform: rotate(0deg); }
    .selector { padding: 0 16px 12px; }
    select { width: 100%; background: #f6f8f7; color: inherit; border: 1px solid #e7ebe9; border-radius: 8px; padding: 8px; }
    .toolbar { display: flex; align-items: center; justify-content: space-between; gap: 4px; padding: 8px 13px; border-top: 1px solid #edf0ef; border-bottom: 1px solid #edf0ef; }
    .count { color: #7b8381; font-size: 11px; padding-left: 3px; }
    .tool { border: 0; background: transparent; border-radius: 5px; padding: 3px 5px; font-size: 11px; }
    nav { overflow-y: auto; padding: 12px 10px 18px; overscroll-behavior: contain; scrollbar-width: thin; }
    ul { list-style: none; padding: 0; margin: 0; }
    ul ul { margin-left: 13px; padding-left: 8px; border-left: 1px solid #e6ebe8; }
    .row { display: flex; align-items: start; margin: 2px 0; border-radius: 7px; }
    .row:has(.link:hover) { background: #f5f7f6; }
    .row.active { background: #eaf5f0; color: #13715b; }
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
      :host { color: #e0e5e2; } .panel,.launcher { background: #212624; border-color: #3b433f; }
      select { background: #292f2c; border-color: #3b433f; } .toolbar,footer { border-color: #343c37; }
      .brand,.icon[aria-pressed="true"],.row.active { background: #233e33; color: #82d4b1; }
      .icon:hover,.tool:hover,.row:has(.link:hover) { background: #303933; } ul ul { border-color: #3b433f; }
    }
    @media (max-width: 600px) { .panel { top: 68px; right: 10px; max-height: calc(100dvh - 90px); } .launcher { right: 10px; } }
    @media (prefers-reduced-motion: no-preference) { .panel { animation: appear .16s ease-out; } @keyframes appear { from { opacity: 0; transform: translateX(8px); } } }
  `;
  shadow.append(style);
  // Only static, extension-owned markup is parsed. Conversation text uses textContent.
  const ui = document.createElement("div");
  ui.innerHTML = `
    <button class="launcher" title="显示阅读大纲" aria-expanded="false" aria-controls="outline-panel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 5h16M8 12h12M8 19h12M4 12h1M4 19h1"/></svg>大纲</button>
    <section class="panel" id="outline-panel" aria-label="ChatGPT 阅读大纲" hidden>
      <header><span class="brand" aria-hidden="true">☷</span><h2>阅读大纲</h2><button class="icon pin" title="固定显示" aria-label="固定显示" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h8l-1 7 4 4v2H5v-2l4-4-1-7ZM12 16v6"/></svg></button><button class="icon close" title="隐藏大纲" aria-label="隐藏大纲">×</button></header>
      <div class="selector"><select aria-label="选择回答"><option value="auto">跟随阅读位置</option></select></div>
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
  const select = $("select");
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
  let preferences = { open: true, pinned: false };
  let answers = [];
  let current = null;
  let headings = [];
  let outlineMode = "empty";
  let signature = "";
  let route = location.href;
  let timer = null;
  let scrollFrame = null;
  let nextId = 0;
  const ids = new WeakMap();
  const collapsed = new Set();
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
    $(".pin").setAttribute("aria-pressed", String(preferences.pinned));
    $(".pin").title = preferences.pinned ? "取消固定（点击外部自动收起）" : "固定显示";
  }
  function setOpen(open) {
    preferences.open = open;
    updateVisibility();
    save();
    if (open) { refresh(); $(".close").focus(); }
    else launcher.focus({ preventScroll: true });
  }
  launcher.addEventListener("click", () => setOpen(true));
  $(".close").addEventListener("click", () => setOpen(false));
  $(".pin").addEventListener("click", () => {
    preferences.pinned = !preferences.pinned;
    updateVisibility();
    save();
  });
  document.addEventListener("pointerdown", (event) => {
    if (preferences.open && !preferences.pinned && !event.composedPath().includes(host)) {
      preferences.open = false;
      updateVisibility();
      save();
    }
  });
  shadow.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
  select.addEventListener("change", () => refresh());
  $(".expand").addEventListener("click", () => { collapsed.clear(); render(); });
  $(".collapse").addEventListener("click", () => {
    for (const heading of headings) collapsed.add(heading.id);
    render();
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
      collapsed.clear();
      signature = "";
    }
    const found = findAnswers();
    if (found.length !== answers.length || found.some((answer, i) => answer !== answers[i])) {
      const selected = select.value;
      answers = found;
      select.replaceChildren(new Option("跟随阅读位置", "auto"));
      answers.forEach((answer, index) => {
        const preview = normalizeText(answer.textContent).slice(0, 24);
        select.add(new Option(`回答 ${index + 1} · ${preview || "正在生成…"}`, idFor(answer)));
      });
      select.value = [...select.options].some((option) => option.value === selected) ? selected : "auto";
    }
    current = chooseAnswer();
    const extracted = extract(current, idFor);
    const next = extracted.headings;
    outlineMode = extracted.mode;
    $(".status").textContent = answers.length
      ? `已识别 ${answers.length} 条回答 · ${outlineMode === "paragraphs" ? "段落导航" : "实时更新"}`
      : "未找到回答 · 等待页面内容";
    const nextSignature = JSON.stringify([current && idFor(current), outlineMode, next.map(({ id, level, text }) => [id, level, text])]);
    headings = next;
    if (signature !== nextSignature) {
      signature = nextSignature;
      const activeIds = new Set(headings.map((heading) => heading.id));
      for (const id of collapsed) if (!activeIds.has(id)) collapsed.delete(id);
      render();
    }
    updateActive();
  }
  function render() {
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
      const createList = (nodes) => {
        const list = document.createElement("ul");
        for (const node of nodes) {
          const item = document.createElement("li");
          const row = document.createElement("div");
          row.className = "row";
          row.dataset.heading = node.id;
          if (node.children.length) {
            const toggle = document.createElement("button");
            toggle.className = "toggle";
            toggle.dataset.id = node.id;
            toggle.textContent = collapsed.has(node.id) ? "▸" : "▾";
            toggle.setAttribute("aria-label", `${collapsed.has(node.id) ? "展开" : "折叠"}：${node.text}`);
            toggle.setAttribute("aria-expanded", String(!collapsed.has(node.id)));
            toggle.addEventListener("click", () => {
              if (collapsed.has(node.id)) collapsed.delete(node.id); else collapsed.add(node.id);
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
          link.addEventListener("click", () => {
            if (!node.element.isConnected) { refresh(); return; }
            node.element.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
          });
          row.append(link);
          item.append(row);
          if (node.children.length && !collapsed.has(node.id)) item.append(createList(node.children));
          list.append(item);
        }
        return list;
      };
      nav.append(createList(buildTree(headings)));
    }
    nav.scrollTop = oldScroll;
    if (focusId) [...nav.querySelectorAll("button")].find((button) => button.dataset.id === focusId && button.className === focusClass)?.focus({ preventScroll: true });
    updateActive();
  }
  function updateActive() {
    let active = headings[0];
    for (const heading of headings) {
      if (bounds(heading.element).top <= 160) active = heading;
      else break;
    }
    for (const row of nav.querySelectorAll(".row")) {
      const selected = row.dataset.heading === active?.id;
      row.classList.toggle("active", selected);
      const link = row.querySelector(".link");
      if (selected) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  function scheduleRefresh() {
    // Throttle instead of debounce so long streaming answers still update.
    if (timer === null) timer = setTimeout(refresh, 250);
  }
  new MutationObserver((mutations) => {
    if (mutations.some((mutation) => mutation.target !== host && !host.contains(mutation.target))) scheduleRefresh();
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden", "aria-hidden", "data-message-author-role", "data-turn", "data-message-role", "data-conversation-role", "data-chatgpt-search-unit-key", "data-markdown-text-style", "class", "style"] });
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
      if (stored) preferences = { open: stored.open !== false, pinned: stored.pinned === true };
    } catch { /* Defaults work when storage is unavailable. */ }
    updateVisibility();
    refresh();
  }
  init();
})();
