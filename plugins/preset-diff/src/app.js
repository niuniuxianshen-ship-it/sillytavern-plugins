(function () {
  'use strict';
  const core = globalThis.PresetDiff;
  const embedded = new URLSearchParams(location.search).get('embedded') === '1' && window.parent !== window;
  if (embedded) document.body.classList.add('embedded');
  const $ = id => document.getElementById(id);
  const state = { left: null, right: null, report: null, filter: 'different', search: '', selected: null, view: 'fields', limit: 100, fieldLimit: 60, run: 0, load: { left: 0, right: 0 } };
  let toastTimer, searchTimer;
  let searchIndex = new Map();
  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3400);
  }
  function sizeLabel(bytes) { return bytes < 1024 ? bytes + ' B' : bytes < 1024 * 1024 ? (bytes / 1024).toFixed(1) + ' KB' : (bytes / 1024 / 1024).toFixed(1) + ' MB'; }
  function renderFiles() {
    for (const side of ['left', 'right']) {
      const resource = state[side];
      $('card-' + side).classList.toggle('loaded', !!resource);
      $('name-' + side).textContent = resource ? resource.name : side === 'left' ? '选择旧版文件' : '选择新版文件';
      $('kind-' + side).textContent = resource ? core.KINDS[resource.kind] : 'JSON 文件';
      $('hint-' + side).textContent = resource ? sizeLabel(resource.bytes) + ' / 点击重新选择' : '或拖放到这里';
      $('clear-' + side).hidden = !resource;
      const use = $('drop-' + side).querySelector('use');
      use.setAttribute('href', resource ? '#icon-file' : '#icon-upload');
    }
    $('swap').disabled = !state.left || !state.right;
  }
  async function loadFile(side, file) {
    if (!file) return;
    const ticket = ++state.load[side];
    state[side] = null;
    $('error-' + side).hidden = true;
    renderFiles();
    runComparison();
    try {
      if (!/\.json$/i.test(file.name)) throw new Error('请选择 .json 文件。暂不支持 PNG 或 ZIP。');
      if (file.size > core.MAX_BYTES) throw new Error('单个文件不能超过 8 MB。');
      const text = await file.text();
      if (ticket !== state.load[side]) return;
      state[side] = core.parseResource(text, file.name);
    } catch (error) {
      if (ticket !== state.load[side]) return;
      $('error-' + side).textContent = error.message;
      $('error-' + side).hidden = false;
    }
    if (ticket === state.load[side]) { renderFiles(); runComparison(); }
  }
  async function runComparison() {
    const ticket = ++state.run;
    $('global-error').hidden = true;
    $('results').hidden = true;
    $('busy').hidden = true;
    if (!state.left || !state.right) {
      state.report = null;
      $('empty-state').hidden = false;
      $('empty-title').textContent = state.left || state.right ? '再放入另一个版本' : '两个版本，一目了然';
      $('empty-description').textContent = state.left || state.right ? '两个文件就绪后，会自动开始对比。' : '新增、删除、修改，各有标记。\n也可以先用右上角的示例试一试。';
      return;
    }
    $('empty-state').hidden = true;
    $('busy').hidden = false;
    await new Promise(resolve => setTimeout(resolve, 20));
    if (ticket !== state.run) return;
    try {
      const report = core.compare(state.left, state.right, { ignoreWhitespace: $('ignore-whitespace').checked });
      state.report = report;
      state.selected = null;
      state.limit = 100;
      state.fieldLimit = 60;
      state.filter = report.counts.changed + report.counts.added + report.counts.removed ? 'different' : 'same';
      searchIndex = new Map();
      renderReport();
    } catch (error) {
      state.report = null;
      $('global-error').textContent = error.message;
      $('global-error').hidden = false;
    } finally {
      if (ticket === state.run) $('busy').hidden = true;
    }
  }
  function loadDemo(kind) {
    for (const side of ['left', 'right']) {
      state.load[side]++;
      const demo = globalThis.PresetDiffDemo[kind][side];
      state[side] = core.parseResource(JSON.stringify(demo.data, null, 2), demo.name);
      $('error-' + side).hidden = true;
    }
    $('search').value = '';
    state.search = '';
    renderFiles();
    runComparison();
    toast('已载入' + (kind === 'preset' ? '预设' : '世界书') + '示例');
  }
  function renderReport() {
    const report = state.report;
    $('results').hidden = false;
    $('result-kind').textContent = core.KINDS[report.kind];
    $('count-note').textContent = '共 ' + report.rows.length + ' 项';
    $('count-note').title = '命名条目、顶层设置字段和完整的启用顺序各计一项';
    for (const status of ['changed', 'added', 'removed', 'same']) $('count-' + status).textContent = report.counts[status];
    $('count-different').textContent = report.counts.changed + report.counts.added + report.counts.removed;
    $('notice-list').replaceChildren(...report.notices.map(message => make('li', '', message)));
    $('notices').hidden = !report.notices.length;
    $('notices').open = false;
    $('notices-summary').textContent = report.notices.length + ' 条匹配提示';
    renderList();
  }
  function filteredRows() {
    if (!state.report) return [];
    return state.report.rows.filter(row => {
      if (state.filter === 'different' ? row.status === 'same' : row.status !== state.filter) return false;
      if (!state.search) return true;
      if (!searchIndex.has(row.id)) searchIndex.set(row.id, [row.title, row.oldTitle, row.rawKey, row.group, JSON.stringify(row.before), JSON.stringify(row.after)].join('\n').toLocaleLowerCase());
      return searchIndex.get(row.id).includes(state.search);
    });
  }
  function renderList(keepScroll = false) {
    if (!state.report) return;
    for (const button of document.querySelectorAll('[data-filter]')) {
      const active = button.dataset.filter === state.filter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    const rows = filteredRows();
    if (!rows.some(row => row.id === state.selected)) { state.selected = rows[0]?.id || null; state.fieldLimit = 60; }
    const list = $('item-list'), scrollTop = keepScroll ? list.scrollTop : 0;
    const fragment = document.createDocumentFragment();
    for (const row of rows.slice(0, state.limit)) {
      const button = make('button', 'item' + (row.id === state.selected ? ' selected' : ''));
      button.type = 'button';
      button.setAttribute('aria-pressed', String(row.id === state.selected));
      const indicator = make('span', 'item-indicator ' + row.status, { added: '+', removed: '−', changed: '~', same: '=' }[row.status]);
      indicator.setAttribute('aria-label', core.STATUS[row.status]);
      const info = make('span', 'item-info');
      info.append(make('span', 'item-title', row.title), make('span', 'item-meta', row.group + (row.status === 'changed' ? ' / ' + row.changes.length + ' 处变化' : ' / ' + core.STATUS[row.status])));
      button.append(indicator, info);
      button.addEventListener('click', () => {
        state.selected = row.id;
        state.fieldLimit = 60;
        renderList(true);
      });
      fragment.append(button);
    }
    list.replaceChildren(fragment);
    list.scrollTop = scrollTop;
    $('visible-count').textContent = rows.length + ' 项';
    $('show-more').hidden = rows.length <= state.limit;
    $('show-more').textContent = '显示更多条目（还有 ' + Math.max(0, rows.length - state.limit) + ' 项）';
    $('no-items').hidden = !!rows.length;
    renderDetail();
  }
  function compactLines(lines) {
    const result = [];
    for (let i = 0; i < lines.length;) {
      if (lines[i].type !== 'same') { result.push(lines[i++]); continue; }
      let end = i;
      while (end < lines.length && lines[end].type === 'same') end++;
      if (end - i <= 10) result.push(...lines.slice(i, end));
      else {
        result.push(...lines.slice(i, i + 3));
        result.push({ collapsed: end - i - 6 });
        result.push(...lines.slice(end - 3, end));
      }
      i = end;
    }
    return result;
  }
  function diffBlock(before, after, compact) {
    const fragment = document.createDocumentFragment();
    const oldText = core.display(before), newText = core.display(after);
    const previewLimit = 120000;
    const overLimit = oldText.length > previewLimit || newText.length > previewLimit;
    const diff = core.diffLines(oldText.slice(0, previewLimit), newText.slice(0, previewLimit));
    const lines = compact ? compactLines(diff.lines) : diff.lines;
    const header = make('div', 'diff-head');
    header.append(make('span', '', '旧版'), make('span', '', '新版'));
    fragment.append(header);
    const table = make('div', 'diff-table');
    table.setAttribute('aria-label', '旧版与新版内容对照');
    for (const line of lines.slice(0, 600)) {
      const row = make('div', 'diff-row' + (line.collapsed || line.type === 'same' ? ' same' : ''));
      if (line.collapsed) {
        for (const side of ['before', 'after']) row.append(make('span', 'diff-cell same-note ' + side, '省略 ' + line.collapsed + ' 行相同内容'));
      } else {
        for (const side of ['before', 'after']) {
          const text = line[side], number = side === 'before' ? line.oldLine : line.newLine;
          const tone = text === undefined ? 'absent' : line.type === 'same' ? '' : side === 'before' ? 'removed' : 'added';
          const cell = make('div', 'diff-cell ' + side + ' ' + tone);
          const lineNumber = make('span', 'line-number', number === null ? '' : number);
          lineNumber.setAttribute('aria-hidden', 'true');
          cell.append(lineNumber, make('span', 'line-text', text ?? ''));
          row.append(cell);
        }
      }
      table.append(row);
    }
    fragment.append(table);
    if (overLimit || lines.length > 600) fragment.append(make('p', 'diff-note', '超长内容已限制预览，导出报告可查看完整差异。'));
    if (diff.simplified) fragment.append(make('p', 'diff-note', '变化范围较大，此处按整段标记。'));
    return fragment;
  }
  function renderDetail() {
    const row = state.report?.rows.find(item => item.id === state.selected);
    $('detail-placeholder').hidden = !!row;
    $('detail-content').hidden = !row;
    if (!row) return;
    $('detail-title').textContent = row.title;
    const info = [row.group];
    if (row.match) info.push((row.match.startsWith('未找到') || row.match.startsWith('完整') ? '' : '按') + row.match + (row.match.startsWith('未找到') || row.match.startsWith('完整') ? '' : '匹配'));
    if (row.oldTitle && row.oldTitle !== row.title) info.push('原名：' + row.oldTitle);
    if (row.rawKey) info.push(row.rawKey);
    $('detail-subtitle').textContent = info.join(' / ');
    $('detail-subtitle').title = [row.oldPath, row.newPath].filter(Boolean).join('\n');
    $('detail-status').textContent = core.STATUS[row.status];
    $('detail-status').className = 'status-badge ' + row.status;
    for (const button of document.querySelectorAll('[data-view]')) {
      const active = state.view === button.dataset.view;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    const body = $('detail-body');
    body.replaceChildren();
    if (state.view === 'full' || !row.changes.length) {
      if (!row.changes.length) body.append(make('p', 'same-note', state.report.options.ignoreWhitespace ? '按当前比较选项，该条目没有差异。' : '该条目没有差异。'));
      const card = make('div', 'field-card');
      card.append(diffBlock(row.before === undefined ? undefined : JSON.stringify(row.before, null, 2), row.after === undefined ? undefined : JSON.stringify(row.after, null, 2), false));
      body.append(card);
      return;
    }
    const changes = [...row.changes].sort((a, b) => Number(b.path.includes('content')) - Number(a.path.includes('content')));
    for (const change of changes.slice(0, state.fieldLimit)) {
      const card = make('section', 'field-card');
      const header = make('div', 'field-header');
      const fieldKey = [...change.path].reverse().find(key => typeof key === 'string');
      const pathLabel = fieldKey !== undefined ? core.label(fieldKey) : change.path.length ? '数组项 ' + (Number(change.path[change.path.length - 1]) + 1) : row.status === 'added' ? '新增条目' : row.status === 'removed' ? '删除条目' : '内容';
      header.append(make('strong', '', pathLabel));
      if (change.path.length) header.append(make('span', 'field-path', change.pointer));
      card.append(header, diffBlock(change.before, change.after, true));
      body.append(card);
    }
    if (changes.length > state.fieldLimit) {
      const more = make('button', 'show-more', '显示更多字段（还有 ' + (changes.length - state.fieldLimit) + ' 处）');
      more.addEventListener('click', () => { state.fieldLimit += 60; renderDetail(); });
      body.append(more);
    }
  }
  function exportReport() {
    if (!state.report) return;
    const report = core.toMarkdown(state.report);
    const date = new Date();
    const localDate = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
    const filename = '更新对照-' + localDate + '.md';
    if (embedded) {
      if (report.length > 32 * 1024 * 1024) { toast('报告超过 32 MB，请减少单次比较的条目数量'); return; }
      window.parent.postMessage({ type: 'preset-diff-export', filename, content: report }, location.origin);
      toast('已生成包含全部差异的 Markdown 报告');
      return;
    }
    const blob = new Blob(['\uFEFF', report], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = make('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    toast('已生成包含全部差异的 Markdown 报告');
  }
  for (const side of ['left', 'right']) {
    const input = $('input-' + side), card = $('card-' + side);
    let dragDepth = 0;
    $('drop-' + side).addEventListener('click', () => input.click());
    input.addEventListener('change', () => { const file = input.files[0]; input.value = ''; loadFile(side, file); });
    $('clear-' + side).addEventListener('click', () => {
      state.load[side]++;
      state[side] = null;
      $('error-' + side).hidden = true;
      renderFiles(); runComparison();
    });
    card.addEventListener('dragenter', event => { event.preventDefault(); dragDepth++; card.classList.add('dragging'); });
    card.addEventListener('dragover', event => event.preventDefault());
    card.addEventListener('dragleave', () => { dragDepth--; if (dragDepth <= 0) { dragDepth = 0; card.classList.remove('dragging'); } });
    card.addEventListener('drop', event => {
      event.preventDefault(); event.stopPropagation();
      dragDepth = 0; card.classList.remove('dragging');
      if (event.dataTransfer.files.length !== 1) { toast('每个位置一次放入一个 JSON 文件'); return; }
      loadFile(side, event.dataTransfer.files[0]);
    });
  }
  document.addEventListener('dragover', event => event.preventDefault());
  document.addEventListener('drop', event => event.preventDefault());
  $('swap').addEventListener('click', () => {
    state.load.left++; state.load.right++;
    [state.left, state.right] = [state.right, state.left];
    renderFiles(); runComparison();
  });
  $('demo-preset').addEventListener('click', () => loadDemo('preset'));
  $('demo-lorebook').addEventListener('click', () => loadDemo('lorebook'));
  $('ignore-whitespace').addEventListener('change', runComparison);
  $('search').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.search = $('search').value.trim().toLocaleLowerCase(); state.limit = 100; renderList(); }, 130);
  });
  for (const button of document.querySelectorAll('[data-filter]')) button.addEventListener('click', () => { state.filter = button.dataset.filter; state.limit = 100; renderList(); });
  for (const button of document.querySelectorAll('[data-view]')) button.addEventListener('click', () => { state.view = button.dataset.view; renderDetail(); });
  $('show-more').addEventListener('click', () => { state.limit += 100; renderList(true); });
  $('export').addEventListener('click', exportReport);
  $('about-button').addEventListener('click', () => $('about-dialog').showModal());
  $('about-close').addEventListener('click', () => $('about-dialog').close());
  $('about-dialog').addEventListener('click', event => { if (event.target === $('about-dialog') && (event.clientX < event.target.getBoundingClientRect().left || event.clientX > event.target.getBoundingClientRect().right || event.clientY < event.target.getBoundingClientRect().top || event.clientY > event.target.getBoundingClientRect().bottom)) $('about-dialog').close(); });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && embedded && !$('about-dialog').open) {
      event.preventDefault();
      window.parent.postMessage({ type: 'preset-diff-close' }, location.origin);
    }
  });
  renderFiles();
})();
