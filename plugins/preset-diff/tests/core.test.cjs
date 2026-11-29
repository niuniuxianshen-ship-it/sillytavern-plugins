const { test } = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');
const parse = (data, name) => core.parseResource(JSON.stringify(data), name);
const compare = (a, b, options) => core.compare(parse(a, 'old.json'), parse(b, 'new.json'), options);

test('JSON key order is insignificant; unknown and prototype-like keys are preserved', () => {
  assert.equal(compare({ a: 1, nested: { b: 2, a: 1 } }, { nested: { a: 1, b: 2 }, a: 1 }).counts.changed, 0);
  const a = JSON.parse('{"safe":1,"__proto__":{"flag":"before"},"constructor":1}');
  const b = JSON.parse('{"safe":1,"__proto__":{"flag":"after"},"toString":2}');
  const result = compare(a, b);
  assert.equal(result.counts.changed, 1);
  assert.equal(result.rows.find(row => row.rawKey === 'toString').status, 'added');
  assert.equal(result.rows.find(row => row.rawKey === 'constructor').status, 'removed');
  assert.equal({}.flag, undefined);
});
test('reordering preset definitions does not create changes', () => {
  const one = { identifier: 'one', name: '一', content: '甲' };
  const two = { identifier: 'two', name: '二', content: '乙' };
  assert.deepEqual(compare({ prompts: [one, two] }, { prompts: [two, one] }).counts, { added: 0, removed: 0, changed: 0, same: 2 });
});
test('real prompt order, enable state, renamed prompts, and unknown extensions are compared', () => {
  const a = { prompts: [{ identifier: 'x', name: '旧名称', content: '不变' }], prompt_order: [{ character_id: 100001, order: [{ identifier: 'x', enabled: false }] }], extensions: { custom: 1 } };
  const b = { prompts: [{ identifier: 'x', name: '新名称', content: '不变' }], prompt_order: [{ character_id: 100001, order: [{ identifier: 'x', enabled: true }] }], extensions: { custom: 2 } };
  const result = compare(a, b);
  assert.equal(result.counts.changed, 3);
  assert.equal(result.rows.find(row => row.id === 'prompt-order').changes[0].pointer, '/0/order/0/enabled');
});
test('worldbook container keys are not identities; UID regeneration matches by unique title', () => {
  const a = { entries: { 0: { uid: 0, comment: '雾港', content: '海雾', order: 10 }, 1: { uid: 1, comment: '灯塔', content: '蓝灯', order: 20 } } };
  const b = { entries: { 8: { uid: 8, comment: '灯塔', content: '蓝灯', order: 20 }, 7: { uid: 7, comment: '雾港', content: '海雾', order: 10 } } };
  const result = compare(a, b);
  assert.equal(result.counts.added + result.counts.removed, 0);
  assert.equal(result.counts.changed, 2);
  assert.ok(result.rows.every(row => row.changes[0].pointer === '/uid' && row.match === '唯一标题'));
});
test('duplicate IDs and identical titles do not silently discard or mispair entries', () => {
  const a = { prompts: [{ identifier: 'dup', name: '同名', content: 'a' }, { identifier: 'dup', name: '同名', content: 'b' }] };
  const b = { prompts: [{ identifier: 'dup', name: '同名', content: 'c' }] };
  const result = compare(a, b);
  assert.deepEqual(result.counts, { added: 1, removed: 2, changed: 0, same: 0 });
  assert.equal(result.notices.length, 1);
});
test('regenerated preset identifiers can match by unique name', () => {
  const result = compare({ prompts: [{ identifier: 'a', name: '规则', content: 'old' }] }, { prompts: [{ identifier: 'b', name: '规则', content: 'new' }] });
  assert.equal(result.counts.changed, 1);
  assert.equal(result.rows[0].match, '唯一名称');
});
test('worldbook arrays and missing UID work, malformed keyword field is preserved', () => {
  const result = compare({ entries: [{ name: 'one', keys: ['a'], content: 'a' }, { name: 'two', key: 'unusual', content: 'b' }] }, { entries: [{ name: 'two', key: 'unusual', content: 'new' }, { name: 'one', keys: ['a'], content: 'a' }] });
  assert.equal(result.counts.changed, 1);
  assert.equal(result.counts.same, 1);
});
test('JSON pointer paths escape literal slash and tilde in keys', () => {
  const result = core.deepDiff({ 'a/b': { '~c': 1 } }, { 'a/b': { '~c': 2 } });
  assert.equal(result[0].pointer, '/a~1b/~0c');
});
test('whitespace option preserves meaningful indentation and blank lines', () => {
  assert.equal(core.equivalent('a \r\nb\t', 'a\nb', { ignoreWhitespace: true }), true);
  assert.equal(core.equivalent(' a\nb', 'a\nb', { ignoreWhitespace: true }), false);
  assert.equal(core.equivalent('a\n\nb', 'a\nb', { ignoreWhitespace: true }), false);
  assert.equal(core.equivalent('a ', 'a'), false);
});
test('missing, null, false, and empty string are distinct', () => {
  const result = compare({ a: null, b: false, c: '' }, { b: true, c: null, d: null });
  assert.deepEqual(result.counts, { added: 1, removed: 1, changed: 2, same: 0 });
});
test('UTF-8 BOM works; malformed and overly nested JSON are rejected', () => {
  assert.equal(core.parseResource('\uFEFF{"temperature":1,"top_p":0.9}').kind, 'preset');
  assert.throws(() => core.parseResource('{'), /无法解析/);
  assert.throws(() => core.parseResource('null'), /顶层/);
  assert.throws(() => core.parseResource('['.repeat(82) + '0' + ']'.repeat(82)), /嵌套/);
  assert.throws(() => parse({ prompts: [false] }), /prompts/);
  assert.throws(() => parse({ entries: { 0: 'bad' } }), /entries/);
});
test('preset and worldbook mismatch is rejected; generic fallback preserves fields', () => {
  assert.throws(() => compare({ prompts: [] }, { entries: {} }), /类型不同/);
  const result = compare({}, { prompts: [{ identifier: 'a', content: 'a' }] });
  assert.equal(result.kind, 'json');
  assert.equal(result.counts.added, 1);
  assert.equal(result.notices.length, 1);
});
test('generic arrays compare by index without losing the root', () => {
  const result = compare([1, 2, 3], [1, 4]);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].changes.length, 2);
});
test('line diff reconstructs original and new text, including empty and trailing lines', () => {
  for (const [before, after] of [['a\nb\nc', 'a\nx\ny\nc'], ['', 'one'], ['a\n', 'a'], ['a\na\nb', 'a\nb\na'], ['甲\r\n乙', '甲\n丙']]) {
    const { lines } = core.diffLines(before, after);
    assert.equal(lines.filter(line => line.before !== undefined).map(line => line.before).join('\n'), before);
    assert.equal(lines.filter(line => line.after !== undefined).map(line => line.after).join('\n'), after);
  }
});
test('large diff uses bounded fallback with full reconstruction', () => {
  const before = Array.from({ length: 500 }, (_, i) => 'old-' + i).join('\n');
  const after = Array.from({ length: 500 }, (_, i) => 'new-' + i).join('\n');
  const result = core.diffLines(before, after);
  assert.equal(result.simplified, true);
  assert.equal(result.lines.map(line => line.before).filter(value => value !== undefined).join('\n'), before);
  assert.equal(result.lines.map(line => line.after).filter(value => value !== undefined).join('\n'), after);
});
test('Markdown report contains all changes and uses fences longer than user text', () => {
  const result = compare({ secret: 'old\n```\ntext' }, { secret: 'new\n````\ntext', added: false });
  const report = core.toMarkdown(result);
  assert.ok(report.includes('新增 1 / 删除 0 / 修改 1 / 未变 0'));
  assert.ok(report.includes('`````\nnew\n````\ntext\n`````'));
  assert.ok(report.includes('old\n```\ntext'));
});
