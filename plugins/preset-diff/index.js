/* Independent SillyTavern UI extension. No chat or generation hooks. */
const extensionPage = new URL('./dist/index.html?embedded=1', import.meta.url).href;
let dialog = null;
let frame = null;
let oldOverflow = '';
let opener = null;

function closeComparison() {
    if (dialog?.open) dialog.close();
}

function openComparison(event) {
    if (dialog?.open) return;
    opener = event?.currentTarget || document.activeElement;
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'preset-diff-dialog';
        dialog.setAttribute('aria-labelledby', 'preset-diff-dialog-title');
        const bar = document.createElement('div');
        bar.className = 'preset-diff-dialog-bar';
        const title = document.createElement('h2');
        title.id = 'preset-diff-dialog-title';
        title.textContent = '更新对照';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'preset-diff-close';
        close.textContent = '关闭';
        close.setAttribute('aria-label', '关闭更新对照');
        close.addEventListener('click', closeComparison);
        bar.append(title, close);
        dialog.append(bar);
        dialog.addEventListener('close', () => {
            frame?.remove();
            frame = null;
            document.body.style.overflow = oldOverflow;
            opener?.focus?.();
        });
        dialog.addEventListener('click', e => {
            if (e.target !== dialog) return;
            const rect = dialog.getBoundingClientRect();
            if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) closeComparison();
        });
        document.body.append(dialog);
    }
    frame = document.createElement('iframe');
    frame.src = extensionPage;
    frame.title = '预设与世界书版本对比';
    frame.className = 'preset-diff-frame';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-downloads');
    dialog.append(frame);
    oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
}

function makeEntry(id, menu) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = id;
    button.className = menu ? 'list-group-item flex-container flexGap5 preset-diff-menu-entry' : 'menu_button preset-diff-settings-entry';
    const icon = document.createElement('i');
    icon.className = 'fa-solid fa-code-compare';
    icon.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = '更新对照';
    button.append(icon, text);
    button.addEventListener('click', openComparison);
    return button;
}

function mount() {
    const menu = document.getElementById('extensionsMenu');
    if (menu && !document.getElementById('preset-diff-menu-entry')) menu.append(makeEntry('preset-diff-menu-entry', true));
    const settings = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (settings && !document.getElementById('preset-diff-settings-entry')) settings.append(makeEntry('preset-diff-settings-entry', false));
}

window.addEventListener('message', event => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== location.origin) return;
    const message = event.data;
    if (message?.type === 'preset-diff-close') { closeComparison(); return; }
    if (!message || message.type !== 'preset-diff-export' || typeof message.content !== 'string' || message.content.length > 32 * 1024 * 1024) return;
    const filename = String(message.filename || '更新对照.md').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 120);
    const url = URL.createObjectURL(new Blob(['\uFEFF', message.content], { type: 'text/markdown;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
});

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
else mount();
const context = globalThis.SillyTavern?.getContext?.();
if (typeof context?.eventSource?.once === 'function' && context.event_types?.APP_READY) context.eventSource.once(context.event_types.APP_READY, mount);
