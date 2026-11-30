/**
 * Antigravity RTL Client-Side Script for Freebuff Desktop.
 * Appended after bin/rtl-core.js and injected into Freebuff's main workspace window.
 */
(function () {
    try {
        if (window.__freebuff_rtl_injected) return;
        window.__freebuff_rtl_injected = true;

        const fontBase64 = '__FONT_BASE64__';
        const rtlConfig = __RTL_CONFIG__;

        // shortcut: selectors come from Freebuff's bundled CSS + generic chat fallbacks; tune after inspecting live hosted DOM if any bubble misses.
        const BLOCKS = [
            '.prose > *',
            '.user-message-text',
            '.markdown-body > *',
            '.reasoning-text',
            '.suggested-prompt-main',
            '[data-testid*="message"] > *',
            '[data-testid*="message"] p',
            '[data-testid*="message"] li',
            'article p',
            'article li',
            'article h1',
            'article h2',
            'article h3',
            'article h4',
            'article blockquote'
        ].join(', ');
        const INPUTS = 'textarea, [contenteditable="true"], [contenteditable="true"] p, [role="textbox"]';
        const EXCLUDE = '.cm-editor, .xterm, .md-code, .diff, .monaco-editor, .terminal, .project-sidebar, .settings-sidebar, .tabbar, aside, nav, [role="navigation"], [role="tab"], #antigravity-rtl-settings-panel';
        const DEFAULT_LH = '1.6';
        const DEFAULT_FS = '15';

        const state = {
            isRTL: rtlConfig.isRTL !== false,
            forceRTL: Boolean(rtlConfig.forceRTL),
            faFont: rtlConfig.faFont || '',
            enFont: rtlConfig.enFont || '',
            codeFont: rtlConfig.codeFont || '',
            lh: rtlConfig.lh || DEFAULT_LH,
            fs: rtlConfig.fs || DEFAULT_FS
        };

        function getOrCreateStyle(id) {
            let tag = document.getElementById(id);
            if (!tag) {
                tag = document.createElement('style');
                tag.id = id;
                (document.head || document.documentElement).appendChild(tag);
            }
            return tag;
        }

        const widgetStyle = getOrCreateStyle('antigravity-rtl-widget-style');
        const rtlStyle = getOrCreateStyle('antigravity-rtl-style');
        const disabledStyle = getOrCreateStyle('antigravity-rtl-disabled-style');

        widgetStyle.textContent = `
            #antigravity-rtl-btn {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                width: auto;
                min-width: max-content;
                height: 26px;
                padding: 0 9px;
                border-radius: var(--radius-control, 7px);
                border: 1px solid var(--border, rgba(255, 255, 255, 0.16));
                background: var(--control-bg, var(--surface, rgba(24, 24, 27, 0.92)));
                color: var(--text, #f4f4f5);
                font: 600 11px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                cursor: pointer;
                user-select: none;
                -webkit-app-region: no-drag;
                white-space: nowrap;
                box-sizing: border-box;
                transition: background-color 0.15s ease, border-color 0.15s ease;
            }
            #antigravity-rtl-btn:hover {
                background: var(--control-bg-hover, var(--surface-2, #27272a));
                border-color: var(--control-border-hover, var(--border, rgba(255, 255, 255, 0.28)));
            }
            #antigravity-rtl-btn.rtl-floating {
                position: fixed;
                bottom: 14px;
                right: 14px;
                z-index: 2147483645;
                box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
            }
            #antigravity-rtl-dot {
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: #22c55e;
                flex-shrink: 0;
            }
            #antigravity-rtl-dot.is-off {
                background: var(--muted, #71717a);
            }
            #antigravity-rtl-settings-panel {
                position: fixed;
                z-index: 2147483646;
                width: 280px;
                padding: 13px;
                border-radius: 12px;
                background-color: var(--bg, #18181b) !important;
                background-image: linear-gradient(var(--surface-2, rgba(255, 255, 255, 0.05)), var(--surface-2, rgba(255, 255, 255, 0.05))) !important;
                color: var(--text, var(--foreground, #f4f4f5)) !important;
                border: 1px solid var(--border, rgba(255, 255, 255, 0.15)) !important;
                box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55) !important;
                font: 400 12px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                direction: ltr;
                text-align: left;
                box-sizing: border-box;
                user-select: none;
                display: none;
            }
            #antigravity-rtl-settings-panel * {
                box-sizing: border-box;
                direction: ltr;
            }
            #antigravity-rtl-settings-panel .rtl-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding-bottom: 9px;
                margin-bottom: 10px;
                border-bottom: 1px solid var(--border, rgba(255, 255, 255, 0.12));
            }
            #antigravity-rtl-settings-panel .rtl-title {
                font-weight: 600;
                font-size: 12.5px;
            }
            #antigravity-rtl-settings-panel .rtl-kbd {
                font-size: 10px;
                font-weight: 600;
                padding: 2px 5px;
                border-radius: 4px;
                color: var(--muted, #a1a1aa);
                background: var(--surface-2, rgba(255, 255, 255, 0.08));
                border: 1px solid var(--border, rgba(255, 255, 255, 0.14));
            }
            #antigravity-rtl-settings-panel .rtl-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                min-height: 28px;
                margin-bottom: 7px;
            }
            #antigravity-rtl-settings-panel .rtl-label {
                font-size: 12px;
                font-weight: 500;
                color: var(--text, #f4f4f5);
                white-space: nowrap;
            }
            #antigravity-rtl-settings-panel .rtl-sep {
                height: 1px;
                background: var(--border, rgba(255, 255, 255, 0.1));
                margin: 9px 0;
            }
            #antigravity-rtl-settings-panel .rtl-switch {
                position: relative;
                width: 38px;
                height: 21px;
                border-radius: 999px;
                border: none;
                padding: 0;
                cursor: pointer;
                background-color: rgba(128, 128, 128, 0.35) !important;
                transition: background-color 0.15s ease;
                flex-shrink: 0;
            }
            #antigravity-rtl-settings-panel .rtl-switch[aria-checked="true"] {
                background-color: var(--primary-action, #6da34d) !important;
            }
            #antigravity-rtl-settings-panel .rtl-knob {
                position: absolute;
                top: 2.5px;
                left: 2.5px;
                width: 16px;
                height: 16px;
                border-radius: 50%;
                background: #ffffff;
                transition: transform 0.15s ease;
            }
            #antigravity-rtl-settings-panel .rtl-switch[aria-checked="true"] .rtl-knob {
                transform: translateX(17px);
            }
            #antigravity-rtl-settings-panel .rtl-input {
                width: 132px;
                height: 25px;
                padding: 3px 7px;
                border-radius: 5px;
                border: 1px solid var(--border, rgba(255, 255, 255, 0.16));
                background: var(--surface-2, rgba(255, 255, 255, 0.06));
                color: var(--text, #f4f4f5);
                font-size: 11.5px;
                outline: none;
            }
            #antigravity-rtl-settings-panel .rtl-input:focus {
                border-color: var(--primary-action, #6da34d);
            }
            #antigravity-rtl-settings-panel .rtl-range-wrap {
                display: flex;
                align-items: center;
                gap: 6px;
            }
            #antigravity-rtl-settings-panel .rtl-range {
                width: 84px;
                accent-color: var(--primary-action, #6da34d);
                cursor: pointer;
            }
            #antigravity-rtl-settings-panel .rtl-val {
                min-width: 30px;
                text-align: right;
                font-size: 11px;
                color: var(--muted, #a1a1aa);
                font-variant-numeric: tabular-nums;
            }
            #antigravity-rtl-settings-panel .rtl-reset {
                background: transparent;
                border: none;
                color: var(--muted, #a1a1aa);
                cursor: pointer;
                padding: 2px 4px;
                font-size: 12px;
                line-height: 1;
                border-radius: 4px;
            }
            #antigravity-rtl-settings-panel .rtl-reset:hover {
                color: var(--text, #f4f4f5);
                background: var(--surface-2, rgba(255, 255, 255, 0.08));
            }
            #antigravity-rtl-settings-panel .rtl-disabled {
                opacity: 0.42;
                pointer-events: none;
            }
            #antigravity-rtl-settings-panel .rtl-star {
                display: flex;
                align-items: center;
                justify-content: space-between;
                width: 100%;
                height: 30px;
                padding: 0 9px;
                border-radius: 6px;
                border: 1px solid var(--border, rgba(255, 255, 255, 0.14));
                color: var(--text, #f4f4f5);
                text-decoration: none;
                font-size: 11.5px;
                font-weight: 500;
                transition: background-color 0.15s ease;
            }
            #antigravity-rtl-settings-panel .rtl-star:hover {
                background: var(--surface-2, rgba(255, 255, 255, 0.08));
            }
        `;

        let saveTimer = null;
        function saveConfig(immediate) {
            const flush = () => {
                saveTimer = null;
                try {
                    console.log('SAVE_FREEBUFF_RTL_CONFIG|' + JSON.stringify(state));
                } catch (_) {}
            };
            if (saveTimer) clearTimeout(saveTimer);
            if (immediate) flush();
            else saveTimer = setTimeout(flush, 250);
        }

        function updateDynamicCSS() {
            if (!state.isRTL) {
                rtlStyle.textContent = '';
                disabledStyle.textContent = `
                    ${BLOCKS}, ${INPUTS} {
                        direction: ltr !important;
                        text-align: left !important;
                        unicode-bidi: normal !important;
                    }
                `;
                return;
            }

            disabledStyle.textContent = '';

            let faFontRule = '';
            let faFontName = "'FreebuffPersianFont'";
            if (state.faFont) {
                faFontName = "'FreebuffUserPersianFont', 'FreebuffPersianFont'";
                const baseFa = state.faFont.replace(/[-\s]?Regular$/i, '');
                faFontRule = `
                    @font-face {
                        font-family: 'FreebuffUserPersianFont';
                        src: local('${state.faFont}'), local('${baseFa}');
                        font-weight: 400;
                        unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF;
                    }
                    @font-face {
                        font-family: 'FreebuffUserPersianFont';
                        src: local('${baseFa} Bold'), local('${baseFa}-Bold'), local('${baseFa}Bold');
                        font-weight: 700;
                        unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF;
                    }
                `;
            }

            const enFontStr = state.enFont
                ? `'${state.enFont}', "Google Sans Flex", "Google Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
                : '"Google Sans Flex", "Google Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
            const fontStack = `${faFontName}, ${enFontStr}, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"`;
            const codeFontRule = state.codeFont
                ? `font-family: '${state.codeFont}', "DM Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;`
                : '';

            const forceRtlRule = state.forceRTL ? `
                .prose > *:not(pre):not(code):not(.md-code),
                .prose table, .prose th, .prose td,
                .md-table-wrap, .md-table-wrap table, .md-table-wrap th, .md-table-wrap td,
                .user-message-text,
                .markdown-body > *:not(pre):not(code),
                .markdown-body table, .markdown-body th, .markdown-body td,
                .reasoning-text,
                [data-testid*="message"] > *:not(pre):not(code),
                [data-testid*="message"] table, [data-testid*="message"] th, [data-testid*="message"] td,
                article p, article li, article h1, article h2, article h3, article h4, article blockquote,
                article table, article th, article td {
                    direction: rtl !important;
                    text-align: right !important;
                    unicode-bidi: isolate !important;
                }
            ` : '';

            rtlStyle.textContent = `
                ${faFontRule}
                @font-face {
                    font-family: 'FreebuffPersianFont';
                    src: local('Vazirmatn'), local('Vazirmatn Variable'),
                         url('data:font/woff2;base64,${fontBase64}') format('woff2');
                    font-weight: 100 900;
                    unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF;
                }
                :root, body {
                    font-family: ${fontStack};
                }
                [dir="rtl"], [dir="rtl"] *:not(pre):not(code):not(.md-code):not(.md-code *):not(.cm-editor):not(.cm-editor *):not(.xterm):not(.xterm *):not(.diff):not(.diff *),
                .prose, .prose *:not(pre):not(code):not(.md-code):not(.md-code *),
                .user-message-text, .markdown-body, .reasoning-text,
                textarea, [contenteditable="true"], [role="textbox"] {
                    font-family: ${fontStack} !important;
                }
                .prose, .user-message-text, .markdown-body, textarea, [contenteditable="true"] {
                    font-size: ${state.fs}px !important;
                }
                .prose p, .prose li, .user-message-text, .markdown-body p, .reasoning-text,
                textarea, [contenteditable="true"], [contenteditable="true"] p {
                    line-height: ${state.lh} !important;
                }
                p, h1, h2, h3, h4, h5, h6, ul, ol, .user-message-text, .prose > *, .markdown-body > * {
                    unicode-bidi: plaintext;
                    text-align: start;
                }
                textarea, [contenteditable="true"], [role="textbox"] {
                    unicode-bidi: plaintext;
                    text-align: start;
                }
                /* Sidebar (sessions & projects) and tabs: Persian font + RTL bidi order, left-aligned */
                .project-sidebar, .project-sidebar *:not(pre):not(code),
                .settings-sidebar, .settings-sidebar *:not(pre):not(code),
                aside, aside *:not(pre):not(code),
                nav, nav *:not(pre):not(code),
                [role="navigation"], [role="navigation"] *:not(pre):not(code),
                .tabbar, .tabbar *:not(pre):not(code),
                .tabs, .tabs *:not(pre):not(code),
                .tab, .tab *:not(pre):not(code),
                .tab-title, .tab-current-prompt, .tab-workspace,
                .threadbar-title, .coordinator-thread-title, .project-option-text,
                [role="tab"], [role="tab"] *:not(pre):not(code) {
                    font-family: ${fontStack} !important;
                    unicode-bidi: plaintext !important;
                    text-align: left !important;
                }
                ${forceRtlRule}
                pre, code, pre *, code *,
                .md-code, .md-code *,
                .cm-editor, .cm-editor *,
                .xterm, .xterm *,
                .diff, .diff *,
                .monaco-editor, .monaco-editor *,
                .terminal, .terminal * {
                    direction: ltr !important;
                    text-align: left !important;
                    unicode-bidi: isolate !important;
                    ${codeFontRule}
                }
            `;
        }

        function updateDir() {
            if (!state.isRTL) {
                document.querySelectorAll(`${BLOCKS}, ${INPUTS}`).forEach(node => {
                    if (node.closest(EXCLUDE)) return;
                    if (node.getAttribute('dir') !== 'ltr') node.setAttribute('dir', 'ltr');
                });
                return;
            }
            window.__antigravityRtlCore.updateDir(state.forceRTL, {
                blocks: BLOCKS,
                inputs: INPUTS,
                exclude: EXCLUDE
            });
        }

        function el(tag, attrs, children) {
            const node = document.createElement(tag);
            if (attrs) {
                for (const [k, v] of Object.entries(attrs)) {
                    if (k === 'className') node.className = v;
                    else if (k === 'text') node.textContent = v;
                    else if (k.startsWith('aria-') || k.startsWith('data-') || k === 'role' || k === 'rel' || k === 'target') {
                        node.setAttribute(k, String(v));
                    } else {
                        node[k] = v;
                    }
                }
            }
            if (Array.isArray(children)) {
                for (const c of children) {
                    if (c) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
                }
            }
            return node;
        }

        let panelEl = null;
        let btnEl = null;
        let dotEl = null;
        let masterLabelEl = null;
        let masterBtnEl = null;
        let forceBtnEl = null;
        let forceRowEl = null;
        let settingsWrapEl = null;

        function syncUi() {
            if (dotEl) dotEl.classList.toggle('is-off', !state.isRTL);
            if (masterLabelEl) masterLabelEl.textContent = state.isRTL ? 'Enabled' : 'Disabled';
            if (masterBtnEl) masterBtnEl.setAttribute('aria-checked', String(state.isRTL));
            if (forceBtnEl) forceBtnEl.setAttribute('aria-checked', String(state.forceRTL));
            if (forceRowEl) forceRowEl.classList.toggle('rtl-disabled', !state.isRTL);
            if (settingsWrapEl) settingsWrapEl.classList.toggle('rtl-disabled', !state.isRTL);
        }

        function setRTLActive(next) {
            state.isRTL = Boolean(next);
            syncUi();
            updateDynamicCSS();
            updateDir();
            saveConfig(true);
        }

        function makeSwitch(checked, onClick) {
            const knob = el('span', { className: 'rtl-knob' });
            const sw = el('button', {
                type: 'button',
                role: 'switch',
                className: 'rtl-switch',
                'aria-checked': String(checked)
            }, [knob]);
            sw.addEventListener('click', onClick);
            return sw;
        }

        function makeTextRow(label, placeholder, key) {
            const input = el('input', {
                type: 'text',
                className: 'rtl-input',
                placeholder,
                value: state[key]
            });
            input.addEventListener('input', () => {
                state[key] = input.value.trim();
                updateDynamicCSS();
                saveConfig(false);
            });
            return el('div', { className: 'rtl-row' }, [
                el('span', { className: 'rtl-label', text: label }),
                input
            ]);
        }

        function makeRangeRow(label, key, min, max, step, def, suffix) {
            const valEl = el('span', { className: 'rtl-val', text: state[key] + suffix });
            const range = el('input', {
                type: 'range',
                className: 'rtl-range',
                min: String(min),
                max: String(max),
                step: String(step),
                value: state[key]
            });
            range.addEventListener('input', () => {
                state[key] = range.value;
                valEl.textContent = state[key] + suffix;
                updateDynamicCSS();
                saveConfig(false);
            });
            const resetBtn = el('button', {
                type: 'button',
                className: 'rtl-reset',
                title: `Reset to ${def}${suffix}`,
                text: '↺'
            });
            resetBtn.addEventListener('click', () => {
                state[key] = def;
                range.value = def;
                valEl.textContent = def + suffix;
                updateDynamicCSS();
                saveConfig(true);
            });
            return el('div', { className: 'rtl-row' }, [
                el('span', { className: 'rtl-label', text: label }),
                el('div', { className: 'rtl-range-wrap' }, [range, valEl, resetBtn])
            ]);
        }

        function ensurePanel() {
            if (panelEl && panelEl.isConnected) return panelEl;
            const isMac = /Mac/i.test(navigator.userAgent || navigator.platform);
            const closeBtn = el('button', { type: 'button', className: 'rtl-reset', title: 'Close', text: '✕' });
            closeBtn.addEventListener('click', () => { panelEl.style.display = 'none'; });

            const header = el('div', { className: 'rtl-head' }, [
                el('span', { className: 'rtl-title', text: 'Freebuff RTL' }),
                el('div', { className: 'rtl-range-wrap' }, [
                    el('span', { className: 'rtl-kbd', text: isMac ? '⌥R' : 'Alt+R' }),
                    closeBtn
                ])
            ]);

            masterLabelEl = el('span', { className: 'rtl-label', text: state.isRTL ? 'Enabled' : 'Disabled' });
            masterBtnEl = makeSwitch(state.isRTL, () => setRTLActive(!state.isRTL));
            const masterRow = el('div', { className: 'rtl-row' }, [masterLabelEl, masterBtnEl]);

            forceBtnEl = makeSwitch(state.forceRTL, () => {
                state.forceRTL = !state.forceRTL;
                syncUi();
                updateDynamicCSS();
                updateDir();
                saveConfig(true);
            });
            forceRowEl = el('div', { className: 'rtl-row', title: 'Force RTL even if a paragraph starts with English' }, [
                el('span', { className: 'rtl-label', text: 'Force RTL' }),
                forceBtnEl
            ]);

            settingsWrapEl = el('div', null, [
                makeTextRow('FA/AR Font', 'Default: Vazirmatn', 'faFont'),
                makeTextRow('EN Font', 'Default: Native', 'enFont'),
                makeTextRow('Code Font', 'Default: Native', 'codeFont'),
                makeRangeRow('Line Height', 'lh', 1.2, 2.5, 0.1, DEFAULT_LH, ''),
                makeRangeRow('Font Size', 'fs', 11, 22, 1, DEFAULT_FS, 'px')
            ]);

            const starLink = el('a', {
                className: 'rtl-star',
                href: 'https://github.com/mmnaderi/antigravity-rtl',
                target: '_blank',
                rel: 'noreferrer'
            }, [
                el('span', { text: 'Star Antigravity RTL' }),
                el('span', { text: '★' })
            ]);

            panelEl = el('div', { id: 'antigravity-rtl-settings-panel' }, [
                header,
                masterRow,
                forceRowEl,
                el('div', { className: 'rtl-sep' }),
                settingsWrapEl,
                el('div', { className: 'rtl-sep' }),
                starLink
            ]);
            document.body.appendChild(panelEl);
            syncUi();
            return panelEl;
        }

        function positionPanel() {
            const panel = ensurePanel();
            const rect = btnEl.getBoundingClientRect();
            panel.style.display = 'block';
            const pw = panel.offsetWidth || 280;
            const ph = panel.offsetHeight || 320;
            let left = rect.right - pw;
            if (left < 10) left = 10;
            if (left + pw > window.innerWidth - 10) left = window.innerWidth - pw - 10;
            let top = rect.bottom + 8;
            if (top + ph > window.innerHeight - 10) top = rect.top - ph - 8;
            if (top < 10) top = 10;
            panel.style.left = `${Math.round(left)}px`;
            panel.style.top = `${Math.round(top)}px`;
        }

        function placeButton() {
            if (!document.body || document.querySelector('.splash')) return;
            if (!btnEl) {
                const isMac = /Mac/i.test(navigator.userAgent || navigator.platform);
                dotEl = el('span', { id: 'antigravity-rtl-dot', className: state.isRTL ? '' : 'is-off' });
                btnEl = el('button', {
                    id: 'antigravity-rtl-btn',
                    type: 'button',
                    title: `Freebuff RTL (${isMac ? '⌥R' : 'Alt+R'})`
                }, [dotEl, el('span', { text: 'RTL' })]);
                btnEl.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const panel = ensurePanel();
                    if (panel.style.display === 'block') panel.style.display = 'none';
                    else positionPanel();
                });
            }

            const toolbar = document.querySelector('.panel-layout-controls, .chat-pane-toolbar');
            if (toolbar) {
                btnEl.classList.remove('rtl-floating');
                if (btnEl.parentElement !== toolbar) toolbar.prepend(btnEl);
            } else {
                btnEl.classList.add('rtl-floating');
                if (btnEl.parentElement !== document.body) document.body.appendChild(btnEl);
            }
        }

        document.addEventListener('click', (e) => {
            if (!panelEl || panelEl.style.display !== 'block') return;
            if (panelEl.contains(e.target) || (btnEl && btnEl.contains(e.target))) return;
            panelEl.style.display = 'none';
        });

        updateDynamicCSS();
        placeButton();
        updateDir();

        window.__antigravityRtlCore.watch(() => {
            placeButton();
            updateDir();
        });
        window.__antigravityRtlCore.onToggleShortcut(() => setRTLActive(!state.isRTL));
    } catch (_) {}
})();
