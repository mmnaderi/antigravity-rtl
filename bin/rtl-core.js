/**
 * Antigravity RTL shared direction engine.
 * Injected before the standalone app payload (patch-app.js) and the IDE client (patch-ide.js).
 */
window.__antigravityRtlCore = window.__antigravityRtlCore || (() => {
    const ZERO_WIDTH = /[​-‏﻿]/g;
    const STRONG_CHAR = /[A-Za-z؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
    const ARABIC_CHAR = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
    const BLOCKS = `
        .prose p, .prose li, .prose ul, .prose ol, .prose h1, .prose h2, .prose h3, .prose h4, .prose h5, .prose h6, .prose blockquote,
        .markdown-body p, .markdown-body li, .markdown-body ul, .markdown-body ol, .markdown-body h1, .markdown-body h2, .markdown-body h3, .markdown-body h4, .markdown-body h5, .markdown-body h6, .markdown-body blockquote,
        [data-testid="chat-message"] p, [data-testid="chat-message"] li, [data-testid="chat-message"] ul, [data-testid="chat-message"] ol, [data-testid="chat-message"] h1, [data-testid="chat-message"] h2, [data-testid="chat-message"] h3, [data-testid="chat-message"] h4, [data-testid="chat-message"] h5, [data-testid="chat-message"] h6,
        [data-testid="user-input-step"] p, [data-testid="user-input-step"] li, [data-testid="user-input-step"] .whitespace-pre-wrap,
        [data-testid="conversation-view"] p, [data-testid="conversation-view"] li, [data-testid="conversation-view"] ul, [data-testid="conversation-view"] ol,
        [data-testid="conversation-view"] h1, [data-testid="conversation-view"] h2, [data-testid="conversation-view"] h3, [data-testid="conversation-view"] h4, [data-testid="conversation-view"] h5, [data-testid="conversation-view"] h6,
        div:has(> [role="radiogroup"]),
        label[for^="ask-opt-"]
    `;

    const INPUTS = '[contenteditable="true"] p, [contenteditable="true"], textarea[data-testid="ask-question-writein"]';
    const EXCLUDE = '.monaco-editor, .terminal';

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
                setDir(el, /^[^a-zA-Z]*[֑-߿יִ-﷽ﹰ-ﻼ]/.test(text) ? 'rtl' : 'ltr');
            } else if (el.hasAttribute('dir')) {
                el.removeAttribute('dir');
            }
        });

        document.querySelectorAll(blocks).forEach(el => {
            if (el.tagName === 'PRE' || el.tagName === 'CODE' || el.closest('pre') || (exclude && el.closest(exclude))) return;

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
                const firstChar = (el.textContent || '').replace(ZERO_WIDTH, '').match(STRONG_CHAR);
                if (firstChar) dir = ARABIC_CHAR.test(firstChar[0]) ? 'rtl' : 'ltr';
            }
            setDir(el, dir);
        });

        // Set direction specifically on table elements (both standalone and inside .md-table-host)
        document.querySelectorAll('.md-table-host table, .md-table-frame table, table').forEach(table => {
            if (table.closest('.monaco-editor') || table.closest('.terminal')) return;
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

    // Runs fn at most once per 400ms after DOM changes, typing or focus.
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

    // Alt+R (⌥R on macOS). Cmd/Ctrl are excluded so ⌥⌘R (VS Code's regex toggle) and AltGr keep working.
    function onToggleShortcut(fn) {
        document.addEventListener('keydown', (e) => {
            if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyR') {
                e.preventDefault();
                fn();
            }
        });
    }

    return { updateDir, watch, onToggleShortcut };
})();
