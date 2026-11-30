'use strict';

/**
 * Antigravity RTL Main-Process Injection Hook for Freebuff Desktop.
 * Prepended to electron/main.cjs inside Freebuff's app.asar.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');

const AGENT_KEY = 'freebuff';
const SAVE_PREFIX = 'SAVE_FREEBUFF_RTL_CONFIG|';
const STRING_KEYS = ['faFont', 'enFont', 'codeFont', 'lh', 'fs'];
const BOOL_KEYS = ['isRTL', 'forceRTL'];
const SAFE_STRING = /^[\p{L}\p{N} ._-]{0,64}$/u;
const DEFAULTS = {
    faFont: '',
    enFont: '',
    codeFont: '',
    lh: '1.6',
    fs: '15',
    isRTL: true,
    forceRTL: false
};
const HOSTED_URL_PATTERNS = [
    'https://freebuff.com/*',
    'https://*.freebuff.com/*',
    'https://*.freebuffweb.site/*'
];

function getConfigPath() {
    return path.join(os.homedir(), '.antigravity-rtl.json');
}

// Only Freebuff's main Hosted Workspace origins; skips local 127.0.0.1 login/splash and external pages.
function isFreebuffWorkspaceUrl(rawUrl) {
    if (typeof rawUrl !== 'string' || !rawUrl) return false;
    try {
        const u = new URL(rawUrl);
        if (u.protocol !== 'https:' || u.username || u.password) return false;
        const h = u.hostname.toLowerCase();
        return h === 'freebuff.com' || h.endsWith('.freebuff.com') || h.endsWith('.freebuffweb.site');
    } catch (_) {
        return false;
    }
}

function sanitizeConfig(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const k of STRING_KEYS) {
        if (typeof raw[k] === 'string' && SAFE_STRING.test(raw[k])) out[k] = raw[k];
    }
    for (const k of BOOL_KEYS) {
        if (typeof raw[k] === 'boolean') out[k] = raw[k];
    }
    return out;
}

function readRootConfig(configPath) {
    if (!fs.existsSync(configPath)) return {};
    try {
        const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
        return {};
    }
}

function readFreebuffConfig(configPath = getConfigPath()) {
    const root = readRootConfig(configPath);
    const agentCfg = root.agents && typeof root.agents === 'object' ? root.agents[AGENT_KEY] : null;
    return { ...DEFAULTS, ...sanitizeConfig(agentCfg) };
}

function saveFreebuffConfig(patch, configPath = getConfigPath()) {
    const cleanPatch = sanitizeConfig(patch);
    const root = readRootConfig(configPath);
    const agents = (root.agents && typeof root.agents === 'object' && !Array.isArray(root.agents)) ? { ...root.agents } : {};
    const prev = sanitizeConfig(agents[AGENT_KEY]);
    agents[AGENT_KEY] = { ...DEFAULTS, ...prev, ...cleanPatch };
    const next = { ...root, agents };
    const tmpPath = `${configPath}.tmp.${process.pid}.${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
    fs.renameSync(tmpPath, configPath);
    return agents[AGENT_KEY];
}

// Allows embedded data:font/woff2 when the hosted origin sends a strict CSP font-src.
function relaxFontSrcCsp(responseHeaders) {
    if (!responseHeaders || typeof responseHeaders !== 'object') return responseHeaders;
    let changed = false;
    const updated = { ...responseHeaders };
    for (const key of Object.keys(updated)) {
        if (key.toLowerCase() !== 'content-security-policy') continue;
        const values = Array.isArray(updated[key]) ? updated[key] : [updated[key]];
        const nextValues = values.map((policy) => {
            if (typeof policy !== 'string') return policy;
            if (/\bfont-src\b/i.test(policy)) {
                if (/\bfont-src\b[^;]*\bdata:/i.test(policy)) return policy;
                changed = true;
                return policy.replace(/(\bfont-src\b)/i, '$1 data:');
            }
            const defaultMatch = policy.match(/\bdefault-src\s+([^;]+)/i);
            if (defaultMatch && !/\bdata:/i.test(defaultMatch[1])) {
                changed = true;
                return `${policy.replace(/;\s*$/, '')}; font-src ${defaultMatch[1].trim()} data:`;
            }
            return policy;
        });
        updated[key] = Array.isArray(updated[key]) ? nextValues : nextValues[0];
    }
    return changed ? updated : responseHeaders;
}

let cachedFontBase64 = null;
function getFontBase64() {
    if (cachedFontBase64 === null) {
        const fontPath = path.join(__dirname, 'Vazirmatn-Variable.woff2');
        cachedFontBase64 = fs.existsSync(fontPath) ? fs.readFileSync(fontPath).toString('base64') : '';
    }
    return cachedFontBase64;
}

function attachFreebuffRtl(app) {
    const patchedSessions = new WeakSet();

    app.on('browser-window-created', (_event, win) => {
        const wc = win.webContents;
        if (!wc) return;

        try {
            const sess = wc.session;
            if (sess && sess.webRequest && !patchedSessions.has(sess)) {
                patchedSessions.add(sess);
                sess.webRequest.onHeadersReceived({ urls: HOSTED_URL_PATTERNS }, (details, callback) => {
                    try {
                        callback({ responseHeaders: relaxFontSrcCsp(details.responseHeaders) });
                    } catch (_) {
                        callback({ responseHeaders: details.responseHeaders });
                    }
                });
            }
        } catch (_) {}

        wc.on('console-message', (_e, ...args) => {
            const msg = (args.length === 1 && typeof args[0] === 'object' && args[0] !== null) ? args[0].message : args[1];
            if (typeof msg !== 'string' || !msg.startsWith(SAVE_PREFIX)) return;
            if (!isFreebuffWorkspaceUrl(wc.getURL())) return;
            try {
                saveFreebuffConfig(JSON.parse(msg.slice(SAVE_PREFIX.length)));
            } catch (_) {}
        });

        wc.on('dom-ready', () => {
            if (!isFreebuffWorkspaceUrl(wc.getURL())) return;
            try {
                const clientPath = path.join(__dirname, 'antigravity-rtl-freebuff-client.js');
                if (!fs.existsSync(clientPath)) return;
                const rtlConfig = readFreebuffConfig();
                const clientCode = fs.readFileSync(clientPath, 'utf8')
                    .replaceAll('__FONT_BASE64__', getFontBase64())
                    .replaceAll('__RTL_CONFIG__', () => JSON.stringify(rtlConfig));
                wc.executeJavaScript(clientCode).catch(() => {});
            } catch (_) {}
        });
    });
}

try {
    const electron = require('electron');
    if (electron && electron.app && typeof electron.app.on === 'function') {
        attachFreebuffRtl(electron.app);
    }
} catch (_) {}

module.exports = {
    isFreebuffWorkspaceUrl,
    sanitizeConfig,
    readFreebuffConfig,
    saveFreebuffConfig,
    relaxFontSrcCsp,
    attachFreebuffRtl
};
