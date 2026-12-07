/**
 * Antigravity RTL shared direction engine.
 * Injected before the standalone app payload (patch-app.js) and the IDE client (patch-ide.js).
 */
window.__antigravityRtlCore = window.__antigravityRtlCore || (() => {
    const ZERO_WIDTH = /[\u200B-\u200F\uFEFF]/g;
    const STRONG_CHAR = /[A-Za-z\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
    const ARABIC_CHAR = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
    const BLOCKS = `
        .prose p, .prose li, .prose ul, .prose ol, .prose h1, .prose h2, .prose h3, .prose h4, .prose h5, .prose h6, .prose blockquote,
        .markdown-body p, .markdown-body li, .markdown-body ul, .markdown-body ol, .markdown-body h1, .markdown-body h2, .markdown-body h3, .markdown-body h4, .markdown-body h5, .markdown-body h6, .markdown-body blockquote,
        .leading-relaxed p, .leading-relaxed li, .leading-relaxed ul, .leading-relaxed ol, .leading-relaxed h1, .leading-relaxed h2, .leading-relaxed h3, .leading-relaxed h4, .leading-relaxed h5, .leading-relaxed h6, .leading-relaxed blockquote,
        .rendered-markdown p, .rendered-markdown li, .rendered-markdown ul, .rendered-markdown ol, .rendered-markdown h1, .rendered-markdown h2, .rendered-markdown h3, .rendered-markdown h4, .rendered-markdown h5, .rendered-markdown h6, .rendered-markdown blockquote,
        [data-markdown-root] p, [data-markdown-root] li, [data-markdown-root] ul, [data-markdown-root] ol, [data-markdown-root] h1, [data-markdown-root] h2, [data-markdown-root] h3, [data-markdown-root] h4, [data-markdown-root] h5, [data-markdown-root] h6, [data-markdown-root] blockquote,
        [data-testid="chat-message"] p, [data-testid="chat-message"] li, [data-testid="chat-message"] ul, [data-testid="chat-message"] ol, [data-testid="chat-message"] h1, [data-testid="chat-message"] h2, [data-testid="chat-message"] h3, [data-testid="chat-message"] h4, [data-testid="chat-message"] h5, [data-testid="chat-message"] h6, [data-testid="chat-message"] blockquote,
        [data-testid="user-input-step"] p, [data-testid="user-input-step"] li, [data-testid="user-input-step"] .whitespace-pre-wrap,
        [data-testid="conversation-view"] p, [data-testid="conversation-view"] li, [data-testid="conversation-view"] ul, [data-testid="conversation-view"] ol,
        [data-testid="conversation-view"] h1, [data-testid="conversation-view"] h2, [data-testid="conversation-view"] h3, [data-testid="conversation-view"] h4, [data-testid="conversation-view"] h5, [data-testid="conversation-view"] h6, [data-testid="conversation-view"] blockquote,
        [data-markdown-root] pre, .prose pre, .markdown-body pre, .leading-relaxed pre, .rendered-markdown pre, [data-testid="chat-message"] pre, [data-testid="conversation-view"] pre,
        div:has(> [role="radiogroup"]),
        label[for^="ask-opt-"]
    `;

    const INPUTS = '[contenteditable="true"] p, [contenteditable="true"], textarea[data-testid="ask-question-writein"]';
    const EXCLUDE = '.monaco-editor, .terminal, .xterm, .katex, .katex-display, mjx-container, math, .math, .math-inline, .math-block';
    const PREVIEW = '[data-testid="markdown-code-block-preview"]';

    // Direction from the first strong letter: cheap, so it can run on every DOM change.
    function isRtl(text) {
        const first = (text || '').replace(ZERO_WIDTH, '').match(STRONG_CHAR);
        return !!first && ARABIC_CHAR.test(first[0]);
    }

    function setDir(el, dir) {
        if (el.getAttribute('dir') !== dir) el.setAttribute('dir', dir);
    }

    // Sets dir on inputs and chat blocks from their first strong character.
    function updateDir(forceRTL, opts) {
        const inputs = (opts && opts.inputs) || INPUTS;
        const blocks = (opts && opts.blocks) || BLOCKS;
        const exclude = (opts && opts.exclude) || EXCLUDE;

        document.querySelectorAll(inputs).forEach(el => {
            if (exclude && el.closest(exclude)) return;
            const raw = (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') ? el.value : el.textContent;
            const text = (raw || '').replace(ZERO_WIDTH, '').trim();
            if (text.length > 0) {
                setDir(el, (forceRTL || isRtl(text)) ? 'rtl' : 'ltr');
            } else if (el.hasAttribute('dir')) {
                el.removeAttribute('dir');
            }
        });

        document.querySelectorAll(blocks).forEach(el => {
            if (exclude && el.closest(exclude)) return;

            if (el.tagName === 'PRE') {
                const langEl = el.querySelector ? el.querySelector('.font-sans, [class*="text-muted-foreground"], [data-language], code[class*="language-"]') : null;
                let lang = '';
                if (langEl) {
                    if (langEl.getAttribute && langEl.getAttribute('data-language')) {
                        lang = langEl.getAttribute('data-language');
                    } else if (langEl.className && typeof langEl.className === 'string' && langEl.className.includes('language-')) {
                        const m = langEl.className.match(/language-([a-z0-9_-]+)/i);
                        if (m) lang = m[1];
                    } else {
                        lang = (langEl.textContent || '').trim();
                    }
                }
                lang = (lang || '').toLowerCase();
                const isTextOrMd = !lang || ['markdown', 'md', 'text', 'txt', 'plaintext'].includes(lang);

                const contentEl = (el.querySelector ? el.querySelector('[data-testid="markdown-code-block-preview"] :is(p, li, h1, h2, h3, h4, h5, h6, blockquote), .code-block, code') : null) || el;
                const text = (contentEl.textContent || '').replace(ZERO_WIDTH, '').trim();
                if (isTextOrMd && isRtl(text)) {
                    setDir(el, 'rtl');
                } else if (el.getAttribute('dir') === 'rtl') {
                    el.removeAttribute('dir');
                }
                return;
            }

            // Rendered markdown previews live inside a pre but are prose, not code.
            if (el.tagName === 'CODE' || (el.closest('pre') && !el.closest(PREVIEW))) return;

            // Preserve table host container geometry (prevent margin-inline/bleed distortion)
            const isTableHost = (typeof el.className === 'string' && el.className.includes('md-table-host')) || (typeof el.closest === 'function' && el.closest('.md-table-host'));
            if (isTableHost) {
                if (el.hasAttribute('dir')) el.removeAttribute('dir');
                return;
            }

            let dir = 'auto';
            if (forceRTL) {
                dir = 'rtl';
            } else {
                const text = (el.textContent || '').replace(ZERO_WIDTH, '').trim();
                if (text) dir = isRtl(text) ? 'rtl' : 'ltr';
            }
            setDir(el, dir);
        });

        // Set direction specifically on table elements (both standalone and inside .md-table-host)
        document.querySelectorAll('.md-table-host table, .md-table-frame table, table').forEach(table => {
            if (exclude && table.closest(exclude)) return;
            let dir = 'auto';
            if (forceRTL) {
                dir = 'rtl';
            } else {
                const firstChar = (table.textContent || '').replace(ZERO_WIDTH, '').match(STRONG_CHAR);
                if (firstChar) dir = ARABIC_CHAR.test(firstChar[0]) ? 'rtl' : 'ltr';
            }
            setDir(table, dir);
        });
    }

    function watch(fn) {
        let timer = null;
        const schedule = () => {
            if (timer) return;
            timer = setTimeout(() => {
                timer = null;
                fn();
            }, 400);
        };
        document.body.addEventListener('input', schedule, { capture: true });
        document.body.addEventListener('focusin', schedule, { capture: true });
        new MutationObserver((mutations) => {
            const hasExternal = mutations.some(m => {
                if (m.type === 'characterData') {
                    const p = m.target && m.target.parentElement;
                    return !p || !p.closest('[id^="antigravity-rtl"]');
                }
                return [...m.addedNodes].some(node => !node.id || !node.id.startsWith('antigravity-rtl'));
            });
            if (hasExternal) schedule();
        }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    function onToggleShortcut(fn) {
        document.addEventListener('keydown', (e) => {
            if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyR') {
                e.preventDefault();
                fn();
            }
        });
    }

    return { updateDir, watch, onToggleShortcut, isRtl };
})();
