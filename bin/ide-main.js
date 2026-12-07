/**
 * Antigravity RTL Main-Process Injection Hook for Antigravity IDE
 * Prepend-imported at the top of resources/app/out/main.js
 */
import { app, webContents, webFrameMain } from 'electron';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_FILE = path.join(os.homedir(), '.antigravity-rtl.json');
const LOG_FILE = path.join(os.tmpdir(), 'antigravity-rtl.log');

function log(...args) {
    try {
        const line = `[${new Date().toISOString()}] ` + args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ') + '\n';
        fs.appendFileSync(LOG_FILE, line);
    } catch (e) {}
}

let cachedFontBase64 = null;
function getFontBase64() {
    if (cachedFontBase64 === null) {
        const fontPath = path.join(__dirname, 'Vazirmatn-Variable.woff2');
        cachedFontBase64 = fs.existsSync(fontPath) ? fs.readFileSync(fontPath).toString('base64') : '';
    }
    return cachedFontBase64;
}

const SUBFRAME_LOCAL_RE = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|$)/i;
const SAFE_STRING_RE = /^[\p{L}\p{N} ._-]{0,64}$/u;

function isSubframeUrl(url) {
    if (typeof url !== 'string' || !url || url.startsWith('devtools://')) return false;
    if (SUBFRAME_LOCAL_RE.test(url)) return true;
    if (url.startsWith('vscode-webview://')) {
        return !/\/index\.html(\?|#|$)/i.test(url);
    }
    return false;
}

function sanitizeConfig(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const k of ['faFont', 'enFont', 'codeFont', 'lh', 'fs']) {
        if (typeof raw[k] === 'string' && SAFE_STRING_RE.test(raw[k])) out[k] = raw[k];
    }
    for (const k of ['isRTL', 'forceRTL']) {
        if (typeof raw[k] === 'boolean') out[k] = raw[k];
    }
    return out;
}

function readConfig() {
    let rtlConfig = {
        faFont: '',
        enFont: '',
        codeFont: '',
        lh: '1.6',
        fs: '16',
        isRTL: true,
        forceRTL: false
    };
    if (fs.existsSync(CONFIG_FILE)) {
        try {
            const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
            // Any page in the window can write this file via the console; these values reach CSS.
            rtlConfig = { ...rtlConfig, ...sanitizeConfig(parsed) };
        } catch (e) {}
    }
    return rtlConfig;
}

function buildClientCode(rtlConfig) {
    const clientPath = path.join(__dirname, 'antigravity-rtl-client.js');
    if (!fs.existsSync(clientPath)) return null;
    const fontBase64 = getFontBase64();
    return fs.readFileSync(clientPath, 'utf8')
        .replaceAll('__FONT_BASE64__', fontBase64)
        .replaceAll('__RTL_CONFIG__', () => JSON.stringify(rtlConfig));
}

async function injectIntoTarget(target, sourceEvent, urlLabel) {
    try {
        if (!target || target.isDestroyed?.() || typeof target.executeJavaScript !== 'function') return;
        const clientCode = buildClientCode(readConfig());
        if (!clientCode) return;
        await target.executeJavaScript(clientCode);
        log(`[${sourceEvent}] Successfully injected antigravity-rtl-client.js`, urlLabel || '');
    } catch (err) {
        log(`[${sourceEvent}] Injection error:`, err.message);
    }
}

function injectSubframes(wc, sourceEvent) {
    const mainFrame = wc?.mainFrame;
    const frames = mainFrame?.framesInSubtree || [];
    for (const frame of frames) {
        if (!frame || frame === mainFrame) continue;
        const url = frame.url || '';
        if (isSubframeUrl(url)) {
            void injectIntoTarget(frame, sourceEvent, url);
        }
    }
}

function broadcastConfig(config, senderWc) {
    const safe = sanitizeConfig(config);
    const expr = `window.__antigravityRtlApplyConfig?.(${JSON.stringify(safe)})`;
    for (const wc of webContents?.getAllWebContents?.() || []) {
        if (!wc || wc.isDestroyed?.()) continue;
        const mainUrl = wc.getURL?.() || '';
        if (mainUrl.startsWith('devtools://')) continue;
        if (wc !== senderWc && (mainUrl.includes('workbench') || mainUrl.includes('jetski') || mainUrl.endsWith('.html') || isSubframeUrl(mainUrl))) {
            wc.executeJavaScript(expr).catch(() => {});
        }
        const mainFrame = wc.mainFrame;
        for (const frame of mainFrame?.framesInSubtree || []) {
            if (frame && frame !== mainFrame && isSubframeUrl(frame.url || '')) {
                frame.executeJavaScript?.(expr).catch(() => {});
            }
        }
    }
}

function attachConsoleListener(wc) {
    wc.on('console-message', (_e, ...args) => {
        let msg = '';
        if (args.length === 1 && typeof args[0] === 'object' && args[0] !== null) {
            msg = args[0].message;
        } else {
            msg = args[1];
        }
        if (typeof msg === 'string' && msg.startsWith('SAVE_RTL_CONFIG|')) {
            try {
                const newConfig = sanitizeConfig(JSON.parse(msg.substring(16)));
                let merged = newConfig;
                if (fs.existsSync(CONFIG_FILE)) {
                    try {
                        const existing = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
                        merged = { ...existing, ...newConfig };
                    } catch (_) {}
                }
                fs.writeFileSync(CONFIG_FILE, JSON.stringify(merged, null, 2), 'utf8');
                log('Config saved:', JSON.stringify(merged));
                broadcastConfig(merged, wc);
            } catch (err) {
                log('Failed to save config:', err.message);
            }
        }
    });
}

app.on('browser-window-created', (_event, win) => {
    // 1. Listen for console messages to save settings
    attachConsoleListener(win.webContents);

    const injectScript = async (sourceEvent) => {
        const url = win.webContents.getURL() || '';
        log(`[${sourceEvent}] URL:`, url);

        // Filter for workbench and relevant windows
        if (url.startsWith('devtools://') || (!url.includes('workbench') && !url.includes('jetski') && !url.endsWith('.html') && url !== '')) {
            return;
        }

        await injectIntoTarget(win.webContents, sourceEvent, url);
    };

    // 2. Inject RTL script on dom-ready (main window + subframes)
    win.webContents.on('dom-ready', () => {
        void injectScript('dom-ready');
        injectSubframes(win.webContents, 'dom-ready-subframe');
    });

    win.webContents.on('did-frame-finish-load', (_e, isMainFrame, frameProcessId, frameRoutingId) => {
        if (isMainFrame) return;
        const frame = webFrameMain?.fromId?.(frameProcessId, frameRoutingId);
        if (frame) {
            const url = frame.url || '';
            if (isSubframeUrl(url)) void injectIntoTarget(frame, 'did-frame-finish-load', url);
        } else {
            injectSubframes(win.webContents, 'did-frame-finish-load');
        }
    });
});

app.on('web-contents-created', (_event, contents) => {
    if (contents?.getType?.() !== 'webview') return;
    attachConsoleListener(contents);

    contents.on('dom-ready', () => {
        const url = contents.getURL?.() || '';
        if (isSubframeUrl(url)) void injectIntoTarget(contents, 'webview-dom-ready', url);
        injectSubframes(contents, 'webview-dom-ready-subframe');
    });

    contents.on('did-frame-finish-load', (_e, isMainFrame, frameProcessId, frameRoutingId) => {
        if (isMainFrame) return;
        const frame = webFrameMain?.fromId?.(frameProcessId, frameRoutingId);
        if (frame) {
            const url = frame.url || '';
            if (isSubframeUrl(url)) void injectIntoTarget(frame, 'webview-frame-load', url);
        } else {
            injectSubframes(contents, 'webview-frame-load');
        }
    });
});
