/**
 * Antigravity RTL Client-Side Script for Antigravity IDE
 * Injected into workbench window
 */
(function() {
    try {
        if (window.__antigravity_rtl_injected) return;
        window.__antigravity_rtl_injected = true;


        const fontBase64 = '__FONT_BASE64__';
        const rtlConfig = __RTL_CONFIG__;

        // In-memory reactive state
        const state = {
            isRTL: rtlConfig.isRTL !== false,
            forceRTL: Boolean(rtlConfig.forceRTL),
            faFont: rtlConfig.faFont || '',
            enFont: rtlConfig.enFont || '',
            codeFont: rtlConfig.codeFont || '',
            lh: rtlConfig.lh || '1.6',
            fs: rtlConfig.fs || '16'
        };

        // Style elements
        let rtlStyle = document.getElementById('antigravity-rtl-style');
        if (!rtlStyle) {
            rtlStyle = document.createElement('style');
            rtlStyle.id = 'antigravity-rtl-style';
            document.head.appendChild(rtlStyle);
        }

        let disabledStyle = document.getElementById('antigravity-rtl-disabled-style');
        if (!disabledStyle) {
            disabledStyle = document.createElement('style');
            disabledStyle.id = 'antigravity-rtl-disabled-style';
            document.head.appendChild(disabledStyle);
        }

        function updateDynamicCSS() {
            if (!state.isRTL) {
                rtlStyle.textContent = '';
                // Strict LTR alignment when user explicitly disables RTL
                disabledStyle.textContent = `
                    [data-testid="conversation-view"] p,
                    [data-testid="conversation-view"] li,
                    [data-testid="conversation-view"] span,
                    .prose p, .prose li, .prose span,
                    .markdown-body p, .markdown-body li,
                    .rendered-markdown p, .rendered-markdown li,
                    [data-markdown-root] p, [data-markdown-root] li,
                    [data-testid="chat-message"] p,
                    .leading-relaxed, .leading-relaxed p,
                    [contenteditable="true"], [contenteditable="true"] p {
                        direction: ltr !important;
                        text-align: left !important;
                        unicode-bidi: normal !important;
                    }
                `;
                return;
            }

            disabledStyle.textContent = '';

            let faFontRule = '';
            let faFontName = "'PersianOnlyFont'";

            if (state.faFont) {
                faFontName = "'UserPersianFont', 'PersianOnlyFont'";
                const baseFaFont = state.faFont.replace(/[-\s]?Regular$/i, '');
                faFontRule = `
                    @font-face {
                        font-family: 'UserPersianFont';
                        src: local('${state.faFont}'), local('${baseFaFont}');
                        font-weight: 400;
                        unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF;
                    }
                    @font-face {
                        font-family: 'UserPersianFont';
                        src: local('${baseFaFont} Bold'), local('${baseFaFont}-Bold'), local('${baseFaFont}Bold');
                        font-weight: 700;
                        unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF;
                    }
                `;
            }

            const enFontStr = state.enFont ? `'${state.enFont}', ui-sans-serif, system-ui, sans-serif` : 'ui-sans-serif, system-ui, sans-serif';
            const fontStack = `${faFontName}, ${enFontStr}, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"`;
            const codeFontRule = state.codeFont ? `font-family: '${state.codeFont}', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace !important;` : '';

            const forceRtlStyle = state.forceRTL ? `
                .prose p, .prose li, .prose ul, .prose ol, .prose h1, .prose h2, .prose h3, .prose h4, .prose h5, .prose h6, .prose blockquote,
                .markdown-body p, .markdown-body li, .markdown-body ul, .markdown-body ol, .markdown-body h1, .markdown-body h2, .markdown-body h3, .markdown-body h4, .markdown-body h5, .markdown-body h6, .markdown-body blockquote,
                .leading-relaxed p, .leading-relaxed li, .leading-relaxed ul, .leading-relaxed ol, .leading-relaxed h1, .leading-relaxed h2, .leading-relaxed h3, .leading-relaxed h4, .leading-relaxed h5, .leading-relaxed h6, .leading-relaxed blockquote,
                .rendered-markdown p, .rendered-markdown li, .rendered-markdown ul, .rendered-markdown ol, .rendered-markdown h1, .rendered-markdown h2, .rendered-markdown h3, .rendered-markdown h4, .rendered-markdown h5, .rendered-markdown h6, .rendered-markdown blockquote,
                [data-markdown-root] p, [data-markdown-root] li, [data-markdown-root] ul, [data-markdown-root] ol, [data-markdown-root] h1, [data-markdown-root] h2, [data-markdown-root] h3, [data-markdown-root] h4, [data-markdown-root] h5, [data-markdown-root] h6, [data-markdown-root] blockquote,
                [data-testid="chat-message"] p, [data-testid="chat-message"] li, [data-testid="chat-message"] ul, [data-testid="chat-message"] ol, [data-testid="chat-message"] h1, [data-testid="chat-message"] h2, [data-testid="chat-message"] h3, [data-testid="chat-message"] h4, [data-testid="chat-message"] h5, [data-testid="chat-message"] h6, [data-testid="chat-message"] blockquote,
                [data-testid="user-input-step"] p, [data-testid="user-input-step"] li, [data-testid="user-input-step"] .whitespace-pre-wrap,
                [data-testid="conversation-view"] p, [data-testid="conversation-view"] li, [data-testid="conversation-view"] ul, [data-testid="conversation-view"] ol,
                [data-testid="conversation-view"] h1, [data-testid="conversation-view"] h2, [data-testid="conversation-view"] h3, [data-testid="conversation-view"] h4, [data-testid="conversation-view"] h5, [data-testid="conversation-view"] h6, [data-testid="conversation-view"] blockquote,
                div:has(> [role="radiogroup"]),
                label[for^="ask-opt-"] {
                    direction: rtl !important;
                    text-align: right !important;
                    unicode-bidi: isolate !important;
                }
            ` : '';

            rtlStyle.textContent = `
                ${faFontRule}
                @font-face {
                    font-family: 'PersianOnlyFont';
                    src: local('Vazirmatn'), local('Vazirmatn Variable'), local('Vazir'),
                         url('data:font/woff2;base64,${fontBase64}') format('woff2');
                    font-weight: 100 900;
                    unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF;
                }

                :root {
                    --vscode-chat-font-family: ${fontStack} !important;
                }
                :root, :host, html, body {
                    font-family: ${fontStack} !important;
                }

                /* Apply Vazirmatn font to conversation and text elements */
                [dir="rtl"],
                [dir="rtl"] *:not(.codicon):not([class*="codicon-"]):not(.google-symbols):not(pre):not(code):not(.monaco-editor):not(.monaco-editor *):not(.katex):not(.katex *):not(mjx-container):not(mjx-container *):not(math):not(math *),
                [data-testid="conversation-view"] p,
                [data-testid="conversation-view"] li,
                [data-testid="conversation-view"] span:not(.katex):not(.katex *):not(.katex-display):not(.katex-display *):not(mjx-container *):not(math *),
                [data-testid="conversation-view"] h1,
                [data-testid="conversation-view"] h2,
                [data-testid="conversation-view"] h3,
                [data-testid="conversation-view"] h4,
                [data-testid="conversation-view"] [contenteditable="true"],
                .leading-relaxed,
                .leading-relaxed p,
                .leading-relaxed li,
                .leading-relaxed span:not(.katex):not(.katex *):not(.katex-display):not(.katex-display *):not(mjx-container *):not(math *),
                .rendered-markdown,
                .rendered-markdown p,
                .rendered-markdown li,
                .rendered-markdown span:not(.katex):not(.katex *):not(.katex-display):not(.katex-display *):not(mjx-container *):not(math *),
                .prose,
                .prose p,
                .prose li,
                .markdown-body,
                .markdown-body p,
                .markdown-body li,
                [data-testid="chat-message"],
                [data-testid="chat-message"] p,
                [data-testid="user-input-step"],
                [data-testid="user-input-step"] *:not(pre):not(code):not(.katex):not(.katex *):not(.katex-display):not(.katex-display *):not(mjx-container):not(mjx-container *):not(math):not(math *),
                [contenteditable="true"],
                [contenteditable="true"] p,
                [contenteditable="true"] span,
                [data-lexical-text="true"],
                label[for^="ask-opt-"],
                textarea[data-testid="ask-question-writein"] {
                    font-family: ${fontStack} !important;
                }

                .prose, [data-testid="chat-message"], .markdown-body, .leading-relaxed, [contenteditable="true"], [contenteditable="true"] p, [data-testid="conversation-view"] {
                    font-size: ${state.fs}px !important;
                }

                p, li, blockquote, h1, h2, h3, h4, h5, h6, ul, ol {
                    unicode-bidi: plaintext;
                    text-align: start;
                }
                p[dir="rtl"], li[dir="rtl"], blockquote[dir="rtl"],
                h1[dir="rtl"], h2[dir="rtl"], h3[dir="rtl"], h4[dir="rtl"], h5[dir="rtl"], h6[dir="rtl"],
                ul[dir="rtl"], ol[dir="rtl"] {
                    direction: rtl;
                    text-align: right;
                    unicode-bidi: isolate;
                }
                p[dir="ltr"], li[dir="ltr"], blockquote[dir="ltr"],
                h1[dir="ltr"], h2[dir="ltr"], h3[dir="ltr"], h4[dir="ltr"], h5[dir="ltr"], h6[dir="ltr"],
                ul[dir="ltr"], ol[dir="ltr"] {
                    direction: ltr;
                    text-align: left;
                    unicode-bidi: isolate;
                }
                .prose > *, [data-testid="chat-message"] > *, .markdown-body > * {
                    unicode-bidi: plaintext;
                    text-align: start;
                }
                label[for^="ask-opt-"] {
                    unicode-bidi: plaintext;
                    text-align: start;
                }
                label[for^="ask-opt-"][dir="rtl"] {
                    direction: rtl;
                    text-align: right;
                }
                textarea[data-testid="ask-question-writein"] {
                    unicode-bidi: plaintext;
                    text-align: start;
                }

                ${forceRtlStyle}

                /* RTL List Padding Fix */
                ul:not(#_)[dir="rtl"], ol:not(#_)[dir="rtl"],
                [dir="rtl"] ul:not(#_), [dir="rtl"] ol:not(#_) {
                    padding-left: 0 !important;
                    padding-right: 1.25rem !important;
                }

                /* Nested RTL List Padding Fix */
                [dir="rtl"] ul:not(#_) ul:not(#_), [dir="rtl"] ul:not(#_) ol:not(#_),
                [dir="rtl"] ol:not(#_) ul:not(#_), [dir="rtl"] ol:not(#_) ol:not(#_),
                ul:not(#_)[dir="rtl"] ul:not(#_), ul:not(#_)[dir="rtl"] ol:not(#_),
                ol:not(#_)[dir="rtl"] ul:not(#_), ol:not(#_)[dir="rtl"] ol:not(#_) {
                    padding-left: 0 !important;
                    padding-right: 2.5rem !important;
                }

                /* Antigravity Table RTL Centering & Bleed Fix */
                .md-table-host {
                    direction: ltr !important;
                    text-align: start !important;
                }
                .md-table-bleed .md-table-host[data-width-mode='column'],
                .md-table-bleed .md-table-host[data-width-mode='column']:dir(rtl) {
                    margin-inline-start: 50% !important;
                    margin-left: 50% !important;
                    margin-right: 0 !important;
                    transform: translateX(min(-50%, calc(50cqw - var(--md-table-end-reserve, 0px) - 100%))) !important;
                }
                .md-table-bleed .md-table-host[data-width-mode='full'],
                .md-table-bleed .md-table-host[data-width-mode='full']:dir(rtl) {
                    margin-inline-start: calc((100% - 100cqw) / 2 + var(--md-table-bleed-inset, 0px) + var(--md-table-bleed-skew, 0px)) !important;
                    margin-left: calc((100% - 100cqw) / 2 + var(--md-table-bleed-inset, 0px) + var(--md-table-bleed-skew, 0px)) !important;
                    margin-right: 0 !important;
                }
                table[dir="rtl"],
                .md-table-host table[dir="rtl"] {
                    direction: rtl !important;
                    text-align: right !important;
                    unicode-bidi: isolate !important;
                }
                table[dir="rtl"] th,
                table[dir="rtl"] td,
                .md-table-host table[dir="rtl"] th,
                .md-table-host table[dir="rtl"] td {
                    text-align: right !important;
                }
                table[dir="ltr"] th,
                table[dir="ltr"] td,
                .md-table-host table[dir="ltr"] th,
                .md-table-host table[dir="ltr"] td {
                    text-align: left !important;
                }

                /* Thinking Blocks (Keep LTR) */
                .cursor-edit.text-secondary-foreground,
                .cursor-edit.text-secondary-foreground * {
                    direction: ltr !important;
                    text-align: left !important;
                    unicode-bidi: isolate !important;
                }

                /* AI Response & Chat Line Height */
                .leading-relaxed,
                .prose p, .prose li, .markdown-body p, [data-testid="chat-message"] p,
                [data-testid="chat-message"] .leading-relaxed, [data-testid="user-input-step"],
                [data-testid="user-input-step"] div, [data-lexical-text="true"],
                [contenteditable="true"], [contenteditable="true"] p,
                label[for^="ask-opt-"], [data-testid="conversation-view"] p {
                    line-height: ${state.lh} !important;
                }

                [contenteditable="true"], [contenteditable="true"] p {
                    unicode-bidi: plaintext !important;
                    text-align: start !important;
                }

                /* File chips, mentions, and decorator pills in composer must remain strictly LTR */
                [contenteditable="true"] [contenteditable="false"],
                [contenteditable="true"] [data-lexical-decorator="true"] {
                    direction: ltr !important;
                    text-align: left !important;
                    unicode-bidi: isolate !important;
                    display: inline-flex !important;
                }

                /* Protect icon fonts from override */
                .codicon, [class*="codicon-"] {
                    font-family: codicon !important;
                }
                .google-symbols {
                    font-family: "Google Symbols" !important;
                }

                /* Strict Protection & Custom Font for Monaco Code Editor, Diff Editor, and Terminal */
                pre:not([dir="rtl"]), code:not([dir="rtl"]),
                pre:not([dir="rtl"]) *, code:not([dir="rtl"]) * {
                    direction: ltr !important;
                    text-align: left !important;
                    unicode-bidi: isolate !important;
                    ${codeFontRule}
                }

                .monaco-editor, .monaco-editor *,
                .monaco-diff-editor, .monaco-diff-editor *,
                .part.terminal, .part.terminal *,
                .terminal-wrapper, .terminal-wrapper *,
                .xterm, .xterm * {
                    direction: ltr !important;
                    text-align: left !important;
                    unicode-bidi: normal !important;
                    ${codeFontRule}
                }

                pre[dir="rtl"] .code-block,
                pre[dir="rtl"] .code-block *,
                pre[dir="rtl"] .code-line,
                pre[dir="rtl"] .code-line *,
                pre[dir="rtl"] .line-content,
                pre[dir="rtl"] .line-content *,
                pre[dir="rtl"] code,
                pre[dir="rtl"] code *,
                code[dir="rtl"],
                code[dir="rtl"] * {
                    direction: rtl !important;
                    text-align: right !important;
                    unicode-bidi: isolate !important;
                    ${codeFontRule}
                }

                /* Math & Formula LTR Fix */
                .katex, .katex *, .katex-display, .katex-display *, .katex-html, .katex-html *,
                mjx-container, mjx-container *, math, math *, .math, .math *,
                .math-inline, .math-block, span[class*="katex"], div[class*="katex"] {
                    direction: ltr !important;
                    unicode-bidi: isolate !important;
                }
                .katex, .math-inline, math {
                    text-align: left !important;
                }
                .katex:not(.katex-display *) {
                    display: inline-block !important;
                    max-width: 100% !important;
                    overflow-x: auto !important;
                    overflow-y: hidden !important;
                    vertical-align: middle !important;
                }
                .katex-display, .math-block, mjx-container[display="true"] {
                    display: block !important;
                    text-align: center !important;
                    direction: ltr !important;
                    unicode-bidi: isolate !important;
                    max-width: 100% !important;
                    overflow-x: auto !important;
                    overflow-y: hidden !important;
                    box-sizing: border-box !important;
                    padding: 4px 0 !important;
                }
                .katex-display > .katex {
                    display: inline-block !important;
                    text-align: initial !important;
                    max-width: none !important;
                }
                .katex-display::-webkit-scrollbar,
                .katex::-webkit-scrollbar,
                .math-block::-webkit-scrollbar,
                mjx-container::-webkit-scrollbar {
                    height: 6px !important;
                }
                .katex-display::-webkit-scrollbar-thumb,
                .katex::-webkit-scrollbar-thumb,
                .math-block::-webkit-scrollbar-thumb,
                mjx-container::-webkit-scrollbar-thumb {
                    background: rgba(255, 255, 255, 0.25) !important;
                    border-radius: 3px !important;
                }
                .katex-display::-webkit-scrollbar-thumb:hover,
                .katex::-webkit-scrollbar-thumb:hover,
                .math-block::-webkit-scrollbar-thumb:hover,
                mjx-container::-webkit-scrollbar-thumb:hover {
                    background: rgba(255, 255, 255, 0.45) !important;
                }
                .katex-display::-webkit-scrollbar-track,
                .katex::-webkit-scrollbar-track,
                .math-block::-webkit-scrollbar-track,
                mjx-container::-webkit-scrollbar-track {
                    background: transparent !important;
                }
            `;
        }

        function saveConfig() {
            try {
                const payload = JSON.stringify(state);
                console.log("SAVE_RTL_CONFIG|" + payload);
            } catch (e) {
                console.error('[Antigravity RTL] Save config error:', e);
            }
        }

        // Input & DOM Direction Logic
        function updateDir() {
            if (!state.isRTL) {
                const excluded = '.monaco-editor, .terminal, .xterm, .katex, .katex-display, mjx-container, math';
                document.querySelectorAll('pre[dir="rtl"]').forEach(el => {
                    if (!el.closest(excluded)) el.removeAttribute('dir');
                });
                document.querySelectorAll('[dir="rtl"]').forEach(el => {
                    if (el.closest(excluded)) return;
                    if (el.classList && el.classList.contains('md-table-host')) {
                        el.removeAttribute('dir');
                        return;
                    }
                    el.setAttribute('dir', 'ltr');
                });
                document.querySelectorAll(`
                    .prose > *, [data-testid="chat-message"] > *, .markdown-body > *,
                    .leading-relaxed > *, .rendered-markdown > *, [data-markdown-root] > *,
                    [data-testid="conversation-view"] p, [data-testid="conversation-view"] li,
                    [contenteditable="true"], [contenteditable="true"] p, table
                `).forEach(el => {
                    if (el.closest(excluded)) return;
                    if (el.getAttribute('dir') !== 'ltr') el.setAttribute('dir', 'ltr');
                });
                document.querySelectorAll('.md-table-host').forEach(el => {
                    if (el.hasAttribute('dir')) el.removeAttribute('dir');
                });
                return;
            }
            window.__antigravityRtlCore.updateDir(state.forceRTL);
        }

        function el(tag, styles, children, attrs) {
            const element = document.createElement(tag);
            if (styles) element.style.cssText = styles;
            if (attrs) Object.assign(element, attrs);
            if (children) {
                if (typeof children === 'string') {
                    element.textContent = children;
                } else if (Array.isArray(children)) {
                    for (const child of children) {
                        if (child) element.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
                    }
                } else {
                    element.appendChild(children);
                }
            }
            return element;
        }

        // Settings Panel Creation (Pure DOM - immune to Trusted Types & CSP)
        function ensureSettingsPanel() {
            let panel = document.getElementById('antigravity-rtl-settings-panel');
            if (panel) return panel;

            panel = el('div', `
                display: none;
                position: fixed;
                z-index: 100000;
                bottom: 28px;
                right: 12px;
                width: 290px;
                background: var(--vscode-editorWidget-background, #1e293b);
                color: var(--vscode-editorWidget-foreground, #f3f4f6);
                border: 1px solid var(--vscode-widget-border, #334155);
                border-radius: 12px;
                box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65);
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-size: 12px;
                padding: 14px;
                direction: ltr;
                box-sizing: border-box;
                user-select: none;
            `, null, { id: 'antigravity-rtl-settings-panel' });

            // 1. Header
            const headerTitle = el('div', null, [
                el('span', 'font-weight:600;font-size:13px;display:block;', 'Antigravity RTL'),
                el('span', 'font-size:10px;color:var(--vscode-descriptionForeground,#94a3b8);', 'Settings & Font Control')
            ]);
            const closeBtn = el('button', 'background:none;border:none;color:inherit;cursor:pointer;font-size:16px;line-height:1;opacity:0.7;padding:4px;', '✕', { id: 'rtl-panel-close-btn', type: 'button', title: 'Close' });
            const header = el('div', 'display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid var(--vscode-widget-border, rgba(255,255,255,0.15));', [headerTitle, closeBtn]);
            panel.appendChild(header);

            // 2. Master Toggle
            const toggleLabel = el('span', 'font-weight:500;font-size:12px;', state.isRTL ? 'Enabled' : 'Disabled', { id: 'rtl-panel-toggle-label' });
            const masterKnob = el('span', `display:block;width:16px;height:16px;border-radius:50%;background:#ffffff;position:absolute;top:3px;left:${state.isRTL ? '21px' : '3px'};transition:left 0.2s;`, null, { id: 'rtl-panel-master-knob' });
            const masterBtn = el('button', `cursor:pointer;width:40px;height:22px;border-radius:11px;border:none;background:${state.isRTL ? 'var(--vscode-button-background, #3b82f6)' : '#64748b'};position:relative;padding:0;outline:none;transition:background 0.2s;`, [masterKnob], { id: 'rtl-panel-master-btn', type: 'button' });
            const masterRow = el('div', 'display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;', [toggleLabel, masterBtn]);
            panel.appendChild(masterRow);

            // 3. Panel Body
            const panelBody = el('div', `display:flex;flex-direction:column;gap:9px;opacity:${state.isRTL ? '1' : '0.4'};pointer-events:${state.isRTL ? 'auto' : 'none'};transition:opacity 0.2s;`, null, { id: 'rtl-panel-body' });

            // Force RTL Toggle
            const forceLabel = el('span', 'font-size:11px;color:var(--vscode-descriptionForeground,#94a3b8);', 'Force RTL', { title: 'Force conversation text to RTL direction' });
            const forceKnob = el('span', `display:block;width:12px;height:12px;border-radius:50%;background:#ffffff;position:absolute;top:3px;left:${state.forceRTL ? '19px' : '3px'};transition:left 0.2s;`, null, { id: 'rtl-panel-force-knob' });
            const forceBtn = el('button', `cursor:pointer;width:34px;height:18px;border-radius:9px;border:none;background:${state.forceRTL ? 'var(--vscode-button-background, #3b82f6)' : '#64748b'};position:relative;padding:0;outline:none;transition:background 0.2s;`, [forceKnob], { id: 'rtl-panel-force-btn', type: 'button' });
            panelBody.appendChild(el('div', 'display:flex;align-items:center;justify-content:space-between;', [forceLabel, forceBtn]));

            panelBody.appendChild(el('div', 'height:1px;background:var(--vscode-widget-border,rgba(255,255,255,0.1));margin:2px 0;'));

            const inputStyle = 'width:140px;padding:4px 8px;font-size:11px;border-radius:5px;border:1px solid var(--vscode-input-border,#334155);background:var(--vscode-input-background,#0f172a);color:var(--vscode-input-foreground,#f3f4f6);outline:none;box-sizing:border-box;';

            // FA Font
            const faInput = el('input', inputStyle, null, { id: 'rtl-panel-fa-font', type: 'text', placeholder: 'Default: Vazirmatn', value: state.faFont });
            panelBody.appendChild(el('div', 'display:flex;align-items:center;justify-content:space-between;gap:8px;', [
                el('span', 'font-size:11px;white-space:nowrap;', 'FA Font', { title: 'Persian/Arabic Font' }),
                faInput
            ]));

            // EN Font
            const enInput = el('input', inputStyle, null, { id: 'rtl-panel-en-font', type: 'text', placeholder: 'Default: System', value: state.enFont });
            panelBody.appendChild(el('div', 'display:flex;align-items:center;justify-content:space-between;gap:8px;', [
                el('span', 'font-size:11px;white-space:nowrap;', 'EN Font', { title: 'English UI Font' }),
                enInput
            ]));

            // Code Font
            const codeInput = el('input', inputStyle, null, { id: 'rtl-panel-code-font', type: 'text', placeholder: 'Monaco, Consolas', value: state.codeFont });
            panelBody.appendChild(el('div', 'display:flex;align-items:center;justify-content:space-between;gap:8px;', [
                el('span', 'font-size:11px;white-space:nowrap;', 'Code Font', { title: 'Monaco Editor & Terminal Font' }),
                codeInput
            ]));

            // Line Height
            const lhInput = el('input', 'width:85px;cursor:pointer;', null, { id: 'rtl-panel-lh', type: 'range', min: '1.2', max: '2.5', step: '0.1', value: state.lh });
            const lhReset = el('button', 'background:none;border:none;color:inherit;opacity:0.6;cursor:pointer;padding:0;font-size:10px;', '↺', { id: 'rtl-panel-lh-reset', type: 'button', title: 'Reset to 1.6' });
            panelBody.appendChild(el('div', 'display:flex;align-items:center;justify-content:space-between;', [
                el('span', 'font-size:11px;', 'Line Height'),
                el('div', 'display:flex;align-items:center;gap:6px;', [lhInput, lhReset])
            ]));

            // Font Size
            const fsInput = el('input', 'width:85px;cursor:pointer;', null, { id: 'rtl-panel-fs', type: 'range', min: '11', max: '22', step: '1', value: state.fs });
            const fsReset = el('button', 'background:none;border:none;color:inherit;opacity:0.6;cursor:pointer;padding:0;font-size:10px;', '↺', { id: 'rtl-panel-fs-reset', type: 'button', title: 'Reset to 16px' });
            panelBody.appendChild(el('div', 'display:flex;align-items:center;justify-content:space-between;', [
                el('span', 'font-size:11px;', 'Font Size'),
                el('div', 'display:flex;align-items:center;gap:6px;', [fsInput, fsReset])
            ]));

            panel.appendChild(panelBody);

            // 4. Footer
            const footerLink = el('a', 'font-size:10px;color:var(--vscode-textLink-foreground,#38bdf8);text-decoration:none;opacity:0.8;', '★ Star Antigravity RTL on GitHub', { href: 'https://github.com/mmnaderi/antigravity-rtl', target: '_blank' });
            const footer = el('div', 'margin-top:10px;padding-top:8px;border-top:1px solid var(--vscode-widget-border,rgba(255,255,255,0.1));text-align:center;', [footerLink]);
            panel.appendChild(footer);

            document.body.appendChild(panel);

            // Bind events
            closeBtn.addEventListener('click', () => { panel.style.display = 'none'; });
            masterBtn.addEventListener('click', () => { setRTLActive(!state.isRTL); });
            forceBtn.addEventListener('click', () => {
                state.forceRTL = !state.forceRTL;
                saveConfig();
                updateUI();
            });

            faInput.addEventListener('input', (e) => {
                state.faFont = e.target.value.trim();
                saveConfig();
                updateDynamicCSS();
            });
            enInput.addEventListener('input', (e) => {
                state.enFont = e.target.value.trim();
                saveConfig();
                updateDynamicCSS();
            });
            codeInput.addEventListener('input', (e) => {
                state.codeFont = e.target.value.trim();
                saveConfig();
                updateDynamicCSS();
            });
            lhInput.addEventListener('input', (e) => {
                state.lh = e.target.value;
                saveConfig();
                updateDynamicCSS();
            });
            lhReset.addEventListener('click', () => {
                state.lh = '1.6';
                lhInput.value = '1.6';
                saveConfig();
                updateDynamicCSS();
            });
            fsInput.addEventListener('input', (e) => {
                state.fs = e.target.value;
                saveConfig();
                updateDynamicCSS();
            });
            fsReset.addEventListener('click', () => {
                state.fs = '16';
                fsInput.value = '16';
                saveConfig();
                updateDynamicCSS();
            });

            return panel;
        }

        function toggleSettingsPanel() {
            const panel = ensureSettingsPanel();
            if (panel.style.display === 'block') {
                panel.style.display = 'none';
            } else {
                updateUI();
                panel.style.display = 'block';
            }
        }

        function updateUI() {
            updateDynamicCSS();
            updateDir();

            // Update Status Bar Item
            const statusLink = document.getElementById('antigravity-rtl-statusbar-btn');
            if (statusLink) {
                statusLink.textContent = state.isRTL ? '⇄ RTL: On' : '⇄ RTL: Off';
                statusLink.style.color = state.isRTL ? '#38bdf8' : 'inherit';
            }

            // Update Panel State
            const toggleLabel = document.getElementById('rtl-panel-toggle-label');
            if (toggleLabel) toggleLabel.textContent = state.isRTL ? 'Enabled' : 'Disabled';

            const masterBtn = document.getElementById('rtl-panel-master-btn');
            const masterKnob = document.getElementById('rtl-panel-master-knob');
            if (masterBtn && masterKnob) {
                masterBtn.style.background = state.isRTL ? 'var(--vscode-button-background, #3b82f6)' : '#64748b';
                masterKnob.style.left = state.isRTL ? '21px' : '3px';
            }

            const panelBody = document.getElementById('rtl-panel-body');
            if (panelBody) {
                panelBody.style.opacity = state.isRTL ? '1' : '0.4';
                panelBody.style.pointerEvents = state.isRTL ? 'auto' : 'none';
            }

            const forceBtn = document.getElementById('rtl-panel-force-btn');
            const forceKnob = document.getElementById('rtl-panel-force-knob');
            if (forceBtn && forceKnob) {
                forceBtn.style.background = state.forceRTL ? 'var(--vscode-button-background, #3b82f6)' : '#64748b';
                forceKnob.style.left = state.forceRTL ? '19px' : '3px';
            }
        }

        function setRTLActive(active) {
            state.isRTL = active;
            saveConfig();
            updateUI();
        }

        window.__antigravityRtlApplyConfig = (cfg) => {
            if (!cfg || typeof cfg !== 'object') return;
            if (typeof cfg.isRTL === 'boolean') state.isRTL = cfg.isRTL;
            if (typeof cfg.forceRTL === 'boolean') state.forceRTL = cfg.forceRTL;
            for (const [k, id] of [['faFont', 'rtl-panel-fa-font'], ['enFont', 'rtl-panel-en-font'], ['codeFont', 'rtl-panel-code-font'], ['lh', 'rtl-panel-lh'], ['fs', 'rtl-panel-fs']]) {
                if (typeof cfg[k] === 'string') {
                    state[k] = cfg[k];
                    const input = document.getElementById(id);
                    if (input && input.value !== cfg[k]) input.value = cfg[k];
                }
            }
            updateUI();
        };

        function getStatusBarTarget() {
            return document.querySelector('.part.statusbar .right-items') || 
                   document.querySelector('.part.statusbar .items-container.right-items') ||
                   document.querySelector('[id="workbench.parts.statusbar"] .right-items') ||
                   document.querySelector('.part.statusbar') ||
                   document.querySelector('[id="workbench.parts.statusbar"]');
        }

        // Insert VS Code Status Bar Item (Right side)
        function tryInsertStatusBarItem() {
            const statusBar = getStatusBarTarget();
            if (!statusBar) return;

            let statusItem = document.getElementById('antigravity-rtl-statusbar-btn');
            if (!statusItem) {
                statusItem = document.createElement('a');
                statusItem.id = 'antigravity-rtl-statusbar-btn';
                statusItem.className = 'statusbar-item right';
                statusItem.href = '#';
                statusItem.style.cssText = `
                    cursor: pointer !important;
                    padding: 0 8px !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    font-size: 11px !important;
                    height: 100% !important;
                    line-height: 22px !important;
                    user-select: none !important;
                    text-decoration: none !important;
                    white-space: nowrap !important;
                    color: ${state.isRTL ? '#38bdf8' : 'inherit'} !important;
                    opacity: 0.95;
                    box-sizing: border-box !important;
                `;
                statusItem.title = 'Antigravity RTL (Click to open settings, Alt+R to toggle)';
                statusItem.textContent = state.isRTL ? '⇄ RTL: On' : '⇄ RTL: Off';

                statusItem.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    toggleSettingsPanel();
                });

                statusItem.addEventListener('mouseenter', () => {
                    statusItem.style.backgroundColor = 'var(--vscode-statusBarItem-hoverBackground, rgba(255,255,255,0.12))';
                });
                statusItem.addEventListener('mouseleave', () => {
                    statusItem.style.backgroundColor = 'transparent';
                });
            }
            if (statusBar.firstChild !== statusItem) statusBar.prepend(statusItem);
        }

        // Outside click & Escape to close settings panel
        document.addEventListener('click', (e) => {
            const panel = document.getElementById('antigravity-rtl-settings-panel');
            const statusItem = document.getElementById('antigravity-rtl-statusbar-btn');
            if (panel && panel.style.display === 'block') {
                if (panel.contains(e.target)) return;
                if (statusItem && (statusItem === e.target || statusItem.contains(e.target))) return;
                panel.style.display = 'none';
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const panel = document.getElementById('antigravity-rtl-settings-panel');
                if (panel && panel.style.display === 'block') {
                    panel.style.display = 'none';
                }
            }
        });

        window.__antigravityRtlCore.onToggleShortcut(() => setRTLActive(!state.isRTL));
        window.__antigravityRtlCore.watch(() => {
            updateDir();
            tryInsertStatusBarItem();
        });

        // Initial run
        updateUI();
        tryInsertStatusBarItem();

    } catch (e) {
        console.error('[Antigravity RTL Client Error]', e);
    }
})();
