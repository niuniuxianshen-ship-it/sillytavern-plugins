(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PresetDiff = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const MAX_BYTES = 8 * 1024 * 1024;
  const KINDS = { preset: '酒馆预设', lorebook: '世界书', json: '普通 JSON' };
  const STATUS = { added: '新增', removed: '删除', changed: '修改', same: '未变' };
  const LABELS = {
    content: '正文', name: '名称', comment: '标题', identifier: '条目标识', uid: 'UID',
    key: '触发关键词', keysecondary: '辅助关键词', keys: '触发关键词', secondary_keys: '辅助关键词',
    enabled: '启用状态', disable: '停用状态', constant: '常驻', selective: '选择性触发',
    selectiveLogic: '关键词逻辑', order: '顺序', position: '插入位置', depth: '深度',
    probability: '触发概率', useProbability: '使用概率', role: '角色', system_prompt: '系统提示词',
    injection_position: '注入位置', injection_depth: '注入深度', injection_order: '注入顺序',
    temperature: '温度', temp: '温度', temp_openai: '温度', top_p: 'Top P', top_k: 'Top K',
    top_p_openai: 'Top P', top_k_openai: 'Top K', min_p: 'Min P', max_tokens: '回复上限',
    openai_max_tokens: '回复上限', openai_max_context: '上下文上限', max_context: '上下文上限',
    frequency_penalty: '频率惩罚', presence_penalty: '存在惩罚', freq_pen_openai: '频率惩罚',
    pres_pen_openai: '存在惩罚', extensions: '扩展设置', description: '说明', scan_depth: '扫描深度',
    token_budget: 'Token 预算', recursive_scanning: '递归扫描', character_id: '聊天类型',
    prompts: '提示词', prompt_order: '启用顺序', rep_pen: '重复惩罚', seed: '随机种子'
  };
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const pointer = path => path.length ? '/' + path.map(key => String(key).replace(/~/g, '~0').replace(/\//g, '~1')).join('/') : '';
  const label = key => own(LABELS, key) ? LABELS[key] : String(key);
  const get = (object, key) => own(object, key) ? object[key] : undefined;
  function validateShape(value) {
    const stack = [[value, 0]];
    let count = 0;
    while (stack.length) {
      const [node, depth] = stack.pop();
      if (++count > 180000) throw new Error('文件包含过多字段，请拆分后再比较。');
      if (depth > 80) throw new Error('JSON 嵌套超过 80 层，暂不支持。');
      if (node && typeof node === 'object') for (const child of Object.values(node)) stack.push([child, depth + 1]);
    }
  }
  function detectKind(data) {
    if (isObject(data) && own(data, 'entries') && (isObject(data.entries) || Array.isArray(data.entries))) return 'lorebook';
    if (isObject(data) && (Array.isArray(data.prompts) || Array.isArray(data.prompt_order))) return 'preset';
    const known = ['temperature', 'temp', 'temp_openai', 'top_p', 'top_p_openai', 'top_k', 'rep_pen', 'openai_max_tokens', 'sampler_order', 'input_sequence', 'story_string'];
    if (isObject(data) && known.filter(key => own(data, key)).length >= 2) return 'preset';
    return 'json';
  }
  function parseResource(text, name = '未命名.json') {
    if (typeof text !== 'string') throw new Error('文件内容不是文本。');
    if (new TextEncoder().encode(text).length > MAX_BYTES) throw new Error('单个文件不能超过 8 MB。');
    let data;
    try { data = JSON.parse(text.replace(/^\uFEFF/, '')); }
    catch (error) { throw new Error('无法解析 JSON。请确认选择的是导出的 JSON 文件。' + (error.message.match(/(?:position \d+|line \d+ column \d+)/)?.[0] ? ' ' + error.message.match(/(?:position \d+|line \d+ column \d+)/)[0] : '')); }
    if (!isObject(data) && !Array.isArray(data)) throw new Error('JSON 顶层需要是对象或数组。');
    validateShape(data);
    const kind = detectKind(data);
    if (kind === 'preset' && own(data, 'prompts') && (!Array.isArray(data.prompts) || !data.prompts.every(isObject))) throw new Error('预设的 prompts 应为条目对象数组。');
    if (kind === 'preset' && own(data, 'prompt_order') && (!Array.isArray(data.prompt_order) || !data.prompt_order.every(isObject))) throw new Error('预设的 prompt_order 应为顺序对象数组。');
    if (kind === 'lorebook' && !Object.values(data.entries).every(isObject)) throw new Error('世界书的 entries 中包含无效条目。');
    return { data, name, kind, bytes: new TextEncoder().encode(text).length };
  }
  function normalizeString(value, options) {
    return options.ignoreWhitespace ? value.replace(/\r\n?/g, '\n').split('\n').map(line => line.replace(/[ \t]+$/g, '')).join('\n') : value;
  }
  function equivalent(a, b, options = {}) {
    if (a === b) return true;
    if (typeof a !== typeof b || a === null || b === null) return false;
    if (typeof a === 'string') return normalizeString(a, options) === normalizeString(b, options);
    if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, index) => equivalent(value, b[index], options));
    if (isObject(a) && isObject(b)) {
      const keys = Object.keys(a);
      return keys.length === Object.keys(b).length && keys.every(key => own(b, key) && equivalent(a[key], b[key], options));
    }
    return false;
  }
  function deepDiff(a, b, options = {}, path = [], changes = []) {
    if (equivalent(a, b, options)) return changes;
    if (isObject(a) && isObject(b)) {
      const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
      for (const key of keys) deepDiff(get(a, key), get(b, key), options, path.concat(key), changes);
    } else if (Array.isArray(a) && Array.isArray(b)) {
      for (let i = 0; i < Math.max(a.length, b.length); i++) deepDiff(a[i], b[i], options, path.concat(i), changes);
    } else {
      changes.push({ path, pointer: pointer(path), before: a, after: b, status: a === undefined ? 'added' : b === undefined ? 'removed' : 'changed' });
    }
    return changes;
  }
  const printableId = value => (typeof value === 'string' || typeof value === 'number') && String(value).trim() !== '' ? String(value) : null;
  function records(data, kind) {
    const source = kind === 'preset' ? data.prompts || [] : data.entries;
    return Object.entries(source).map(([slot, value], index) => ({
      slot, index, data: value,
      stableId: printableId(kind === 'preset' ? value.identifier : value.uid ?? value.id),
      title: String((kind === 'preset' ? value.name : value.comment || value.name) || '').trim(),
      key: kind === 'lorebook' && Array.isArray(value.key || value.keys) ? (value.key || value.keys).filter(v => typeof v === 'string').join('\u001f') || null : null
    }));
  }
  function pairRecords(left, right, kind, notices) {
    const pairs = [], usedLeft = new Set(), usedRight = new Set();
    const leftCounts = new Map(), rightCounts = new Map();
    for (const rec of left) if (rec.stableId !== null) leftCounts.set(rec.stableId, (leftCounts.get(rec.stableId) || 0) + 1);
    for (const rec of right) if (rec.stableId !== null) rightCounts.set(rec.stableId, (rightCounts.get(rec.stableId) || 0) + 1);
    const ambiguous = new Set([...leftCounts, ...rightCounts].filter(([, count]) => count > 1).map(([id]) => id));
    if (ambiguous.size) notices.push('存在重复的条目标识。仅在标题或关键词能唯一对应时配对，其余条目分别保留。');
    const passes = kind === 'preset' ? [['stableId', '条目标识'], ['title', '唯一名称']] : [['title', '唯一标题'], ['stableId', 'UID'], ['key', '唯一关键词']];
    for (const [field, reason] of passes) {
      const mapLeft = new Map(), mapRight = new Map();
      for (const item of left) if (!usedLeft.has(item.index) && item[field] !== null && item[field] !== '' && !(field === 'stableId' && ambiguous.has(item[field]))) {
        const group = mapLeft.get(item[field]) || []; group.push(item); mapLeft.set(item[field], group);
      }
      for (const item of right) if (!usedRight.has(item.index) && item[field] !== null && item[field] !== '' && !(field === 'stableId' && ambiguous.has(item[field]))) {
        const group = mapRight.get(item[field]) || []; group.push(item); mapRight.set(item[field], group);
      }
      for (const [key, group] of mapLeft) {
        const match = mapRight.get(key);
        if (group.length !== 1 || !match || match.length !== 1) continue;
        const a = group[0], b = match[0];
        usedLeft.add(a.index); usedRight.add(b.index); pairs.push({ left: a, right: b, reason });
      }
    }
    for (const rec of left) if (!usedLeft.has(rec.index)) pairs.push({ left: rec, right: null, reason: '未找到可唯一匹配的条目' });
    for (const rec of right) if (!usedRight.has(rec.index)) pairs.push({ left: null, right: rec, reason: '未找到可唯一匹配的条目' });
    return pairs.sort((a, b) => (a.right?.index ?? left.length + a.left.index) - (b.right?.index ?? left.length + b.left.index));
  }
  function itemTitle(rec, kind) {
    if (rec.title) return rec.title;
    if (kind === 'lorebook' && rec.key) return rec.key.replace(/\u001f/g, '、');
    return (kind === 'preset' ? '提示词 ' : '世界书条目 ') + (rec.stableId ?? rec.slot);
  }
  function makeRow(id, group, title, before, after, options, extra = {}) {
    const changes = deepDiff(before, after, options);
    return { id, group, title, before, after, changes, status: before === undefined ? 'added' : after === undefined ? 'removed' : changes.length ? 'changed' : 'same', ...extra };
  }
  function compare(left, right, options = {}) {
    if (!left || !right) throw new Error('请放入新旧两个文件。');
    if ((left.kind === 'preset' && right.kind === 'lorebook') || (left.kind === 'lorebook' && right.kind === 'preset')) throw new Error('这两个文件的类型不同。请比较两个预设，或两个世界书。');
    const kind = left.kind === right.kind ? left.kind : 'json';
    const notices = [], rows = [];
    if (kind === 'json' && left.kind !== right.kind) notices.push('两个文件的结构识别不同，本次按普通 JSON 对比全部字段。');
    if (kind !== 'json') {
      const a = records(left.data, kind), b = records(right.data, kind);
      const pairs = pairRecords(a, b, kind, notices);
      pairs.forEach((pair, index) => rows.push(makeRow('entry-' + index, kind === 'preset' ? '提示词' : '世界书条目', itemTitle(pair.right || pair.left, kind), pair.left?.data, pair.right?.data, options, {
        match: pair.reason, oldTitle: pair.left ? itemTitle(pair.left, kind) : '',
        oldPath: pair.left ? pointer([kind === 'preset' ? 'prompts' : 'entries', pair.left.slot]) : '',
        newPath: pair.right ? pointer([kind === 'preset' ? 'prompts' : 'entries', pair.right.slot]) : ''
      })));
      if (kind === 'preset' && (own(left.data, 'prompt_order') || own(right.data, 'prompt_order'))) {
        rows.push(makeRow('prompt-order', '启用顺序', '提示词启用与排列', left.data.prompt_order, right.data.prompt_order, options, { oldPath: '/prompt_order', newPath: '/prompt_order', match: '完整比较所有聊天类型的顺序和启用状态' }));
      }
    }
    const excluded = kind === 'preset' ? new Set(['prompts', 'prompt_order']) : kind === 'lorebook' ? new Set(['entries']) : new Set();
    if (Array.isArray(left.data) || Array.isArray(right.data)) {
      rows.push(makeRow('root', 'JSON 内容', '完整数组', left.data, right.data, options, { oldPath: '/', newPath: '/' }));
    } else {
      const keys = [...new Set([...Object.keys(left.data), ...Object.keys(right.data)])].filter(key => !excluded.has(key)).sort();
      keys.forEach((key, index) => rows.push(makeRow('setting-' + index, kind === 'preset' ? '其他设置' : kind === 'lorebook' ? '世界书设置' : 'JSON 字段', label(key), get(left.data, key), get(right.data, key), options, { oldPath: pointer([key]), newPath: pointer([key]), rawKey: key })));
    }
    rows.sort((a, b) => ({ changed: 0, added: 1, removed: 2, same: 3 }[a.status] - { changed: 0, added: 1, removed: 2, same: 3 }[b.status]));
    const counts = { added: 0, removed: 0, changed: 0, same: 0 };
    rows.forEach(row => counts[row.status]++);
    return { kind, left: { name: left.name, bytes: left.bytes }, right: { name: right.name, bytes: right.bytes }, options: { ignoreWhitespace: !!options.ignoreWhitespace }, counts, notices, rows };
  }
  function display(value) {
    return value === undefined ? '（不存在）' : typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  }
  function diffLines(before, after, maxCells = 160000) {
    const a = String(before).split('\n'), b = String(after).split('\n');
    let start = 0, end = 0;
    while (start < a.length && start < b.length && a[start] === b[start]) start++;
    while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
    const aa = a.slice(start, a.length - end), bb = b.slice(start, b.length - end);
    const ops = a.slice(0, start).map(text => ({ type: 'same', text }));
    let simplified = false;
    if (aa.length * bb.length > maxCells) {
      simplified = true;
      aa.forEach(text => ops.push({ type: 'removed', text }));
      bb.forEach(text => ops.push({ type: 'added', text }));
    } else {
      const width = bb.length + 1;
      const matrix = new Uint32Array((aa.length + 1) * width);
      for (let i = aa.length - 1; i >= 0; i--) for (let j = bb.length - 1; j >= 0; j--) matrix[i * width + j] = aa[i] === bb[j] ? matrix[(i + 1) * width + j + 1] + 1 : Math.max(matrix[(i + 1) * width + j], matrix[i * width + j + 1]);
      let i = 0, j = 0;
      while (i < aa.length || j < bb.length) {
        if (i < aa.length && j < bb.length && aa[i] === bb[j]) { ops.push({ type: 'same', text: aa[i] }); i++; j++; }
        else if (i < aa.length && (j === bb.length || matrix[(i + 1) * width + j] >= matrix[i * width + j + 1])) ops.push({ type: 'removed', text: aa[i++] });
        else ops.push({ type: 'added', text: bb[j++] });
      }
    }
    if (end) a.slice(a.length - end).forEach(text => ops.push({ type: 'same', text }));
    const lines = [];
    let oldLine = 1, newLine = 1;
    for (let i = 0; i < ops.length;) {
      if (ops[i].type === 'same') { lines.push({ before: ops[i].text, after: ops[i].text, oldLine: oldLine++, newLine: newLine++, type: 'same' }); i++; continue; }
      const removed = [], added = [];
      while (i < ops.length && ops[i].type !== 'same') { (ops[i].type === 'removed' ? removed : added).push(ops[i].text); i++; }
      for (let j = 0; j < Math.max(removed.length, added.length); j++) lines.push({ before: removed[j], after: added[j], oldLine: j < removed.length ? oldLine++ : null, newLine: j < added.length ? newLine++ : null, type: 'changed' });
    }
    return { lines, simplified };
  }
  function fenced(value) {
    const content = display(value);
    const longest = (content.match(/`+/g) || []).reduce((max, run) => Math.max(max, run.length), 2);
    const fence = '`'.repeat(longest + 1);
    return fence + '\n' + content + '\n' + fence;
  }
  function markdownText(value) { return String(value).replace(/[\\`*_{}\[\]<>#|]/g, '\\$&').replace(/[\r\n]+/g, ' '); }
  function toMarkdown(report) {
    const { counts } = report;
    const chunks = ['# 资源更新对比报告', '', `旧版：${markdownText(report.left.name)}`, `新版：${markdownText(report.right.name)}`, `类型：${KINDS[report.kind]}`, '', `新增 ${counts.added} / 删除 ${counts.removed} / 修改 ${counts.changed} / 未变 ${counts.same}`, '', '计数单位：命名条目、顶层设置字段和启用顺序组。', report.kind === 'preset' ? '匹配方式：优先唯一 identifier，其次唯一名称。启用顺序单独比较。' : report.kind === 'lorebook' ? '匹配方式：优先唯一标题，其次唯一 UID，最后唯一关键词。配对是启发式结果，请核对条目。' : '匹配方式：按 JSON 字段路径；数组按索引。', report.options.ignoreWhitespace ? '已忽略字符串的换行格式和行尾空格。缩进、正文空格及空行仍参与比较。' : '按原始 JSON 值严格比较；对象键的排列不影响结果。'];
    if (report.notices.length) chunks.push('', ...report.notices.map(notice => '> ' + markdownText(notice)));
    const changed = report.rows.filter(row => row.status !== 'same');
    if (!changed.length) chunks.push('', '没有发现差异。');
    for (const row of changed) {
      chunks.push('', `## ${STATUS[row.status]}：${markdownText(row.title)}`, '', `分类：${row.group}`);
      if (row.match) chunks.push('匹配：' + row.match);
      if (row.oldPath) chunks.push('旧版路径：' + markdownText(row.oldPath));
      if (row.newPath) chunks.push('新版路径：' + markdownText(row.newPath));
      for (const change of row.changes) {
        chunks.push('', `### ${markdownText(change.path.length ? change.pointer : '完整条目')}`, '', '旧版', '', fenced(change.before), '', '新版', '', fenced(change.after));
      }
    }
    return chunks.join('\n') + '\n';
  }
  return { MAX_BYTES, KINDS, STATUS, label, pointer, parseResource, detectKind, equivalent, deepDiff, compare, display, diffLines, toMarkdown };
});
