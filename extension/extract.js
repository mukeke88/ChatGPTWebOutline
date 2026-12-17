(() => {
  const { normalizeText } = globalThis.ChatGPTOutline;
  const userMessageSelector = '[data-message-author-role="user"],[data-turn="user"],[data-message-role="user"],[data-conversation-role="user"],[data-user-message-bubble],[data-chatgpt-search-unit-key$=":user"]';
  const hiddenSelector = '[hidden],[aria-hidden="true"]';
  const excluded = `pre,code,button,nav,[contenteditable="true"],${hiddenSelector},${userMessageSelector}`;
  const numberedChapter = /^\d+(?:[.．](?!\d)|、)\s*\S/;
  const cardValue = /^(?:\d{3,5}|\d+(?:\.\d+)?\s*(?:[%％]|类|组)|JDK\s+\d+(?:\.\d+)*|200 OK)$/i;
  const answerSelectors = [
    '[data-message-author-role="assistant"]',
    '[data-turn="assistant"]',
    '[data-message-role="assistant"]',
    '[data-conversation-role="assistant"]',
    '[data-chatgpt-search-unit-key$=":assistant"]',
    '[data-markdown-text-style="assistant-message"]',
    '[data-testid="assistant-message"]',
    'main .agent-turn',
    'main .markdown',
    '[role="main"] .markdown',
    '[data-turn-key] .markdown',
    '[data-turn-key] [class*="MarkdownRoot"]'
  ];
  function visible(element) {
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden") return false;
    }
    // A display:contents message wrapper has no own client rect, but its text is visible.
    return true;
  }
  function readable(element) {
    return !element.closest(excluded) && visible(element);
  }
  function findAnswers() {
    const candidates = [...document.querySelectorAll(answerSelectors.join(','))].filter(readable)
      .filter(element => !element.matches('[data-conversation-role="assistant"]') || normalizeText(element.textContent))
      // New turn-key wrappers can contain BOTH the prompt and answer. Keep the answer body.
      .filter(element => !element.querySelector('[data-user-message-bubble],[data-chatgpt-search-unit-key$=":user"],[data-message-role="user"]'));
    // Prefer the outer message, otherwise a nested markdown block duplicates a reply.
    return candidates.filter(element => !candidates.some(parent => parent !== element && parent.contains(element)));
  }
  function findPromptTexts(answers) {
    const prompts = [...document.querySelectorAll(userMessageSelector)].filter(element =>
      !element.parentElement?.closest(userMessageSelector) && !element.closest(hiddenSelector) && visible(element));
    let nextPrompt = 0;
    let text = "";
    return answers.map(answer => {
      while (nextPrompt < prompts.length &&
        (answer.compareDocumentPosition(prompts[nextPrompt]) & Node.DOCUMENT_POSITION_PRECEDING)) {
        const prompt = prompts[nextPrompt++];
        const message = prompt.querySelector('[data-user-message-bubble],[data-markdown-text-style="user-message"]') ??
          prompt.querySelector(userMessageSelector) ?? prompt;
        text = (message.innerText ?? message.textContent).trim();
      }
      return text;
    });
  }
  function extract(answer, idFor) {
    if (!answer) return { headings: [], mode: "empty" };
    const make = (element, level, text = normalizeText(element.textContent)) => ({ id: idFor(element), element, level, text });
    const native = [];
    let chapterLevel;
    for (const element of answer.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]')) {
      if (!readable(element)) continue;
      const text = normalizeText(element.textContent);
      if (!text) continue;
      const level = Number(element.getAttribute('aria-level')) || Number(element.tagName[1]) || 2;
      // A value styled as a heading at the chapter level would split the current chapter.
      if (level === chapterLevel && cardValue.test(text)) continue;
      if (chapterLevel === undefined || level <= chapterLevel) {
        chapterLevel = numberedChapter.test(text) ? level : undefined;
      }
      native.push(make(element, level, text));
    }
    if (native.length) return { headings: native, mode: "headings" };

    // ChatGPT can render section labels as standalone bold paragraphs rather than h-tags.
    const labels = [...answer.querySelectorAll('p,li > strong,li > b')].filter(readable).filter(element => {
      const text = normalizeText(element.textContent);
      if (!text || text.length > 120) return false;
      if (element.matches('strong,b')) return true;
      const bold = element.querySelector('strong,b');
      return bold && normalizeText(bold.textContent) === text;
    }).map(element => make(element, element.closest('li') ? 3 : 2));
    if (labels.length) return { headings: labels, mode: "labels" };

    // No structural headings: provide honest excerpts, not invented chapter summaries.
    const blocks = [...answer.querySelectorAll('p,li')].filter(readable)
      .filter(element => !element.parentElement.closest('li') && !(element.matches('p') && element.closest('li')))
      .filter(element => normalizeText(element.textContent));
    let plainText = "";
    if (!blocks.length) {
      const walker = document.createTreeWalker(answer, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        if (readable(walker.currentNode.parentElement)) plainText += ` ${walker.currentNode.textContent}`;
      }
      plainText = normalizeText(plainText);
      if (plainText) blocks.push(answer);
    }
    return {
      headings: blocks.map((element, index) => {
        const text = element === answer && plainText ? plainText : normalizeText(element.textContent);
        return make(element, 2, `${index + 1}. ${text.slice(0, 72)}${text.length > 72 ? '…' : ''}`);
      }),
      mode: blocks.length ? "paragraphs" : "empty"
    };
  }
  function bounds(element) {
    const rect = element.getBoundingClientRect();
    if (rect.width || rect.height) return rect;
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getBoundingClientRect();
  }
  function diagnostics() {
    return {
      hostname: location.hostname,
      readyState: document.readyState,
      answers: findAnswers().length,
      selectors: Object.fromEntries(answerSelectors.map(selector => {
        const matches = [...document.querySelectorAll(selector)];
        return [selector, { matched: matches.length, readable: matches.filter(readable).length }];
      })),
      structure: Object.fromEntries(['[data-turn-key]', '[data-chatgpt-search-unit-key]', '[data-markdown-text-style]', '[data-conversation-transcript]', 'h1,h2,h3,h4,h5,h6', 'iframe'].map(selector => [selector, document.querySelectorAll(selector).length]))
    };
  }
  globalThis.ChatGPTOutlineExtractor = { findAnswers, findPromptTexts, extract, bounds, diagnostics };
})();
