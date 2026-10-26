/* Shared pure helpers; also executable under Node for tests. */
(() => {
  function buildTree(headings) {
    const roots = [];
    const stack = [];
    for (const heading of headings) {
      const node = { ...heading, children: [] };
      while (stack.length && stack.at(-1).level >= node.level) stack.pop();
      (stack.at(-1)?.children ?? roots).push(node);
      stack.push(node);
    }
    return roots;
  }
  function normalizeText(text) {
    return text.replace(/\s+/g, " ").trim();
  }
  const api = { buildTree, normalizeText };
  if (typeof module !== "undefined") module.exports = api;
  else globalThis.ChatGPTOutline = api;
})();
