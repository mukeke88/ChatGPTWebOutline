const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildTree, normalizeText } = require('../extension/outline.js');

test('nests headings and returns to siblings and roots', () => {
  const tree = buildTree([1, 2, 3, 2, 1].map((level, id) => ({ id, level, text: String(id) })));
  assert.deepEqual(tree.map(node => node.id), [0, 4]);
  assert.deepEqual(tree[0].children.map(node => node.id), [1, 3]);
  assert.equal(tree[0].children[0].children[0].id, 2);
});
test('handles skipped levels, duplicate titles, and headings starting at h3', () => {
  const input = [3, 5, 4, 2, 6].map((level, id) => ({ id, level, text: 'same' }));
  const tree = buildTree(input);
  assert.deepEqual(tree.map(node => node.id), [0, 3]);
  assert.deepEqual(tree[0].children.map(node => node.id), [1, 2]);
  assert.equal(tree[1].children[0].id, 4);
  assert.equal(input[0].children, undefined);
});
test('supports empty responses and normalizes multilingual text', () => {
  assert.deepEqual(buildTree([]), []);
  assert.equal(normalizeText('  第一章\n  Hello\t world  '), '第一章 Hello world');
});
