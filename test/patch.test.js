import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import vm from 'vm';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import * as asar from '@electron/asar';
import { patchApp, restoreApp, findAnchor, stripPatch } from '../bin/patch-app.js';
import { patchIde, restoreIde } from '../bin/patch-ide.js';
import { patchFreebuff, restoreFreebuff, resolveFreebuffAsarPath } from '../bin/patch-freebuff.js';

const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin');
const HOOK_IMPORT = "import './antigravity-rtl-main.js';";
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'antigravity-rtl-test-'));
const readUtils = (file) => {
    asar.uncache(file);
    return asar.extractFile(file, 'dist/utils.js').toString('utf8');
};

test('standalone app: re-patch, lost backup and restore give back the original', async () => {
    const root = tmp();
    const src = path.join(root, 'src');
    fs.mkdirSync(path.join(src, 'dist'), { recursive: true });
    const original = 'module.exports = (win, url) => {\n    void win.loadURL(url);\n};\n';
    fs.writeFileSync(path.join(src, 'dist', 'utils.js'), original);
    const asarPath = path.join(root, 'app.asar');
    await asar.createPackage(src, asarPath);

    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    assert.equal(readUtils(asarPath).split('/* ANTIGRAVITY RTL PATCH */').length - 1, 1);

    fs.unlinkSync(asarPath + '.bak');
    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    assert.equal(readUtils(asarPath + '.bak'), original);

    assert.equal(await restoreApp(asarPath, { exitOnError: false }), true);
    assert.equal(readUtils(asarPath), original);
});

test('standalone app: supports Antigravity 2.x loadHubWindowUrl anchor, re-patch and restore', async () => {
    const root = tmp();
    const src = path.join(root, 'src');
    fs.mkdirSync(path.join(src, 'dist'), { recursive: true });
    const original = 'module.exports = (win, url, skipBootstrapMint) => {\n    void loadHubWindowUrl(win, url, { skipBootstrapMint });\n    return win;\n};\n';
    fs.writeFileSync(path.join(src, 'dist', 'utils.js'), original);
    const asarPath = path.join(root, 'app.asar');
    await asar.createPackage(src, asarPath);

    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    const patched = readUtils(asarPath);
    assert.ok(patched.includes('/* ANTIGRAVITY RTL PATCH */'));
    assert.ok(patched.includes('void loadHubWindowUrl(win, url, { skipBootstrapMint });'));
    assert.equal(findAnchor(original), 'void loadHubWindowUrl(win, url, { skipBootstrapMint });');
    assert.equal(stripPatch(patched), original);

    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    assert.equal(readUtils(asarPath).split('/* ANTIGRAVITY RTL PATCH */').length - 1, 1);

    fs.unlinkSync(asarPath + '.bak');
    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    assert.equal(readUtils(asarPath + '.bak'), original);

    assert.equal(await restoreApp(asarPath, { exitOnError: false }), true);
    assert.equal(readUtils(asarPath), original);
});

test('standalone app: payload uses getHubWebContents for BaseWindow and enables devTools', async () => {
    const root = tmp();
    const src = path.join(root, 'src');
    fs.mkdirSync(path.join(src, 'dist'), { recursive: true });
    const original = [
        'const webPreferences = { devTools: (0, debugConsole_1.isDebugConsoleEnabled)() };',
        'function loadHubWindowUrl() {}',
        'module.exports = (win, url, getHubWebContents, skipBootstrapMint) => {',
        '    void loadHubWindowUrl(win, url, { skipBootstrapMint });',
        '    return webPreferences;',
        '};',
        ''
    ].join('\n');
    fs.writeFileSync(path.join(src, 'dist', 'utils.js'), original);
    const asarPath = path.join(root, 'app.asar');
    await asar.createPackage(src, asarPath);

    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    const patched = readUtils(asarPath);
    assert.ok(patched.includes('devTools: true'));

    process.env.HOME = process.env.USERPROFILE = root;
    const configPath = path.join(root, '.antigravity-rtl.json');
    const handlers = {};
    let pageScript;
    const hubContents = {
        on: (event, fn) => { handlers[event] = fn; },
        getURL: () => 'https://127.0.0.1:4000/',
        executeJavaScript: (code) => { pageScript = code; return Promise.resolve(); }
    };
    const baseWin = {};
    const mod = { exports: {} };
    new Function('module', 'require', '__dirname', 'debugConsole_1', patched)(
        mod, createRequire(import.meta.url), BIN, { isDebugConsoleEnabled: () => false }
    );
    const prefs = mod.exports(baseWin, 'https://127.0.0.1:4000/', () => hubContents, false);
    assert.equal(prefs.devTools, true);

    handlers['dom-ready']();
    assert.doesNotThrow(() => new vm.Script(pageScript), 'page script must be valid JavaScript');
    assert.ok(pageScript.includes('window.__antigravityRtlCore'));

    handlers['console-message']({}, 0, 'SAVE_RTL_CONFIG|{"fs":"17"}');
    const saved = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(saved.fs, '17');

    assert.equal(await restoreApp(asarPath, { exitOnError: false }), true);
    assert.equal(readUtils(asarPath), original);
});

test('standalone app: payload runs, and unsafe config values never reach the page', async () => {
    const root = tmp();
    const src = path.join(root, 'src');
    fs.mkdirSync(path.join(src, 'dist'), { recursive: true });
    fs.writeFileSync(path.join(src, 'dist', 'utils.js'), 'module.exports = (win, url) => {\n    void win.loadURL(url);\n};\n');
    const asarPath = path.join(root, 'app.asar');
    await asar.createPackage(src, asarPath);
    await patchApp(asarPath, { exitOnError: false });

    process.env.HOME = process.env.USERPROFILE = root;
    const configPath = path.join(root, '.antigravity-rtl.json');
    fs.writeFileSync(configPath, JSON.stringify({ faFont: '"><img src=x onerror=alert(1)>', enFont: 'Vazirmatn' }));

    const handlers = {};
    let pageScript;
    const win = {
        loadURL() {},
        webContents: {
            on: (event, fn) => { handlers[event] = fn; },
            getURL: () => 'http://127.0.0.1:4000/',
            executeJavaScript: (code) => { pageScript = code; return Promise.resolve(); }
        }
    };
    const mod = { exports: {} };
    new Function('module', 'require', '__dirname', readUtils(asarPath))(mod, createRequire(import.meta.url), BIN);
    mod.exports(win, 'http://127.0.0.1:4000/');

    handlers['dom-ready']();
    assert.doesNotThrow(() => new vm.Script(pageScript), 'page script must be valid JavaScript');
    assert.ok(pageScript.includes('window.__antigravityRtlCore'));
    assert.ok(pageScript.includes('"enFont":"Vazirmatn"'));
    assert.ok(!pageScript.includes('onerror=alert'));

    handlers['console-message']({}, 0, 'SAVE_RTL_CONFIG|{"fs":"18"}');
    const saved = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(saved.fs, '18');
    assert.equal(saved.enFont, 'Vazirmatn');
});

test('standalone app: entrypoint wrapper patches without dist/utils.js anchors, hooks web-contents-created, and restores', async () => {
    const root = tmp();
    const src = path.join(root, 'src');
    fs.mkdirSync(path.join(src, 'dist'), { recursive: true });
    const origPkg = JSON.stringify({ name: 'antigravity', main: 'dist/main.js' }, null, 2) + '\n';
    const origMain = 'globalThis.__ORIG_MAIN_RAN__ = true;\n';
    fs.writeFileSync(path.join(src, 'package.json'), origPkg);
    fs.writeFileSync(path.join(src, 'dist', 'main.js'), origMain);
    fs.writeFileSync(path.join(src, 'dist', 'utils.js'), '// totally refactored utils with no anchors\n');
    const asarPath = path.join(root, 'app.asar');
    await asar.createPackage(src, asarPath);

    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    asar.uncache(asarPath);
    const patchedPkg = JSON.parse(asar.extractFile(asarPath, 'package.json').toString('utf8'));
    assert.equal(patchedPkg.main, 'dist/antigravity-rtl-boot.js');
    const bootCode = asar.extractFile(asarPath, 'dist/antigravity-rtl-boot.js').toString('utf8');
    assert.doesNotThrow(() => new vm.Script(bootCode), 'boot wrapper must be valid JavaScript');
    assert.ok(bootCode.includes('web-contents-created'));

    // Execute boot wrapper with mocked electron app & main.js
    const runDir = path.join(root, 'run', 'dist');
    fs.mkdirSync(runDir, { recursive: true });
    fs.writeFileSync(path.join(runDir, 'main.js'), origMain);
    fs.writeFileSync(path.join(runDir, 'antigravity-rtl-boot.js'), bootCode);
    fs.copyFileSync(path.join(BIN, 'Vazirmatn-Variable.woff2'), path.join(runDir, 'Vazirmatn-Variable.woff2'));

    process.env.HOME = process.env.USERPROFILE = root;
    let createdHandler = null;
    const mockElectron = {
        app: {
            on: (ev, fn) => { if (ev === 'web-contents-created') createdHandler = fn; }
        }
    };
    const origRequire = createRequire(import.meta.url);
    const customRequire = (id) => (
        id === 'electron'
            ? mockElectron
            : origRequire(id.startsWith('.') ? path.resolve(runDir, id) : id)
    );
    globalThis.__ORIG_MAIN_RAN__ = false;
    new Function('require', '__dirname', '__filename', bootCode)(
        customRequire, runDir, path.join(runDir, 'antigravity-rtl-boot.js')
    );
    assert.equal(globalThis.__ORIG_MAIN_RAN__, true);
    assert.equal(typeof createdHandler, 'function');

    // Webview should be ignored
    let webviewHooked = false;
    createdHandler({}, { getType: () => 'webview', on: () => { webviewHooked = true; } });
    assert.equal(webviewHooked, false);

    // Hub webContents should inject RTL script and handle SAVE_RTL_CONFIG
    const hubHandlers = {};
    let pageScript = null;
    const hubContents = {
        getType: () => 'window',
        on: (ev, fn) => { hubHandlers[ev] = fn; },
        getURL: () => 'https://127.0.0.1:4321/',
        executeJavaScript: (code) => { pageScript = code; return Promise.resolve(); }
    };
    createdHandler({}, hubContents);
    hubHandlers['dom-ready']();
    assert.doesNotThrow(() => new vm.Script(pageScript), 'injected page script must be valid JS');
    assert.ok(pageScript.includes('window.__antigravityRtlCore'));
    hubHandlers['console-message']({}, 0, 'SAVE_RTL_CONFIG|{"fs":"19"}');
    const saved = JSON.parse(fs.readFileSync(path.join(root, '.antigravity-rtl.json'), 'utf8'));
    assert.equal(saved.fs, '19');

    // Re-patch, lost-backup repair, and restore
    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    fs.unlinkSync(asarPath + '.bak');
    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    assert.equal(await restoreApp(asarPath, { exitOnError: false }), true);
    asar.uncache(asarPath);
    assert.equal(asar.extractFile(asarPath, 'package.json').toString('utf8'), origPkg);
});

test('IDE: a patched main.js is never backed up, so restore removes the hook', async () => {
    const appDir = tmp();
    const wbDir = path.join(appDir, 'out', 'vs', 'code', 'electron-browser', 'workbench');
    fs.mkdirSync(wbDir, { recursive: true });
    const mainJs = path.join(appDir, 'out', 'main.js');
    fs.writeFileSync(mainJs, HOOK_IMPORT + "\nconsole.log('main');\n");
    fs.writeFileSync(path.join(wbDir, 'workbench.html'), `<meta content="font-src 'self';">`);

    assert.equal(await patchIde(appDir, { exitOnError: false }), true);
    assert.ok(!fs.existsSync(mainJs + '.rtl-bak'));

    const client = fs.readFileSync(path.join(appDir, 'out', 'antigravity-rtl-client.js'), 'utf8');
    assert.ok(client.startsWith(fs.readFileSync(path.join(BIN, 'rtl-core.js'), 'utf8')));
    assert.doesNotThrow(() => new vm.Script(client.replaceAll('__FONT_BASE64__', '').replaceAll('__RTL_CONFIG__', '{}')));

    assert.equal(await restoreIde(appDir, { exitOnError: false }), true);
    assert.equal(fs.readFileSync(mainJs, 'utf8'), "console.log('main');\n");
});

test('IDE: an update refreshes a stale backup', async () => {
    const appDir = tmp();
    const wbDir = path.join(appDir, 'out', 'vs', 'code', 'electron-browser', 'workbench');
    fs.mkdirSync(wbDir, { recursive: true });
    const mainJs = path.join(appDir, 'out', 'main.js');
    const html = path.join(wbDir, 'workbench.html');
    fs.writeFileSync(mainJs, "console.log('v2');\n");
    fs.writeFileSync(mainJs + '.rtl-bak', "console.log('v1');\n");
    fs.writeFileSync(html, `<meta content="font-src 'self' v2;">`);
    fs.writeFileSync(html + '.rtl-bak', `<meta content="font-src 'self' v1;">`);

    assert.equal(await patchIde(appDir, { exitOnError: false }), true);
    assert.equal(await restoreIde(appDir, { exitOnError: false }), true);
    assert.equal(fs.readFileSync(mainJs, 'utf8'), "console.log('v2');\n");
    assert.equal(fs.readFileSync(html, 'utf8'), `<meta content="font-src 'self' v2;">`);
});

const readFreebuffMain = (file) => {
    asar.uncache(file);
    return asar.extractFile(file, 'electron/main.cjs').toString('utf8');
};

test('freebuff: re-patch, lost backup and restore give back the original', async () => {
    const root = tmp();
    const src = path.join(root, 'src');
    fs.mkdirSync(path.join(src, 'electron'), { recursive: true });
    const original = "'use strict';\nconsole.log('freebuff');\n";
    fs.writeFileSync(path.join(src, 'electron', 'main.cjs'), original);
    const asarPath = path.join(root, 'app.asar');
    await asar.createPackage(src, asarPath);

    assert.equal(await patchFreebuff(asarPath, { exitOnError: false }), true);
    assert.equal(await patchFreebuff(asarPath, { exitOnError: false }), true);
    const patched = readFreebuffMain(asarPath);
    assert.equal(patched.split("require('./antigravity-rtl-freebuff.cjs');").length - 1, 1);

    const clientCode = asar.extractFile(asarPath, 'electron/antigravity-rtl-freebuff-client.js').toString('utf8');
    assert.doesNotThrow(() => new vm.Script(clientCode.replaceAll('__FONT_BASE64__', '').replaceAll('__RTL_CONFIG__', '{}')));

    fs.unlinkSync(asarPath + '.bak');
    assert.equal(await patchFreebuff(asarPath, { exitOnError: false }), true);
    assert.equal(readFreebuffMain(asarPath + '.bak'), original);

    assert.equal(await restoreFreebuff(asarPath, { exitOnError: false }), true);
    assert.equal(readFreebuffMain(asarPath), original);
    assert.ok(!asar.listPackage(asarPath).includes('/electron/antigravity-rtl-freebuff.cjs'));
});

test('freebuff: origin filter, CSP relaxation, and isolated per-agent config', () => {
    const require = createRequire(import.meta.url);
    const hook = require('../bin/freebuff-main.cjs');

    assert.equal(hook.isFreebuffWorkspaceUrl('https://freebuff.com/'), true);
    assert.equal(hook.isFreebuffWorkspaceUrl('https://staging-auth.freebuff.com/chat'), true);
    assert.equal(hook.isFreebuffWorkspaceUrl('https://staging-2-auth.freebuffweb.site/'), true);
    assert.equal(hook.isFreebuffWorkspaceUrl('http://127.0.0.1:8787/'), false);
    assert.equal(hook.isFreebuffWorkspaceUrl('https://freebuff.com.evil.com/'), false);
    assert.equal(hook.isFreebuffWorkspaceUrl('http://freebuff.com/'), false);

    const csp1 = hook.relaxFontSrcCsp({ 'Content-Security-Policy': ["default-src 'self'; font-src 'self' https:"] });
    assert.ok(csp1['Content-Security-Policy'][0].includes("font-src data: 'self'"));
    const csp2 = hook.relaxFontSrcCsp({ 'content-security-policy': ["default-src 'self'"] });
    assert.ok(csp2['content-security-policy'][0].includes("font-src 'self' data:"));

    const root = tmp();
    const cfgPath = path.join(root, '.antigravity-rtl.json');
    fs.writeFileSync(cfgPath, JSON.stringify({
        faFont: 'Vazir',
        fs: '16',
        agents: { other: { isRTL: false } }
    }));

    hook.saveFreebuffConfig({ faFont: '"><img src=x onerror=alert(1)>', enFont: 'Inter', fs: '18', forceRTL: true }, cfgPath);
    const disk = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    assert.equal(disk.faFont, 'Vazir');
    assert.equal(disk.fs, '16');
    assert.equal(disk.agents.other.isRTL, false);
    assert.equal(disk.agents.freebuff.enFont, 'Inter');
    assert.equal(disk.agents.freebuff.fs, '18');
    assert.equal(disk.agents.freebuff.forceRTL, true);
    assert.equal(disk.agents.freebuff.faFont, '');

    // End-to-end hook behavior on hosted vs local login window
    const prevHome = process.env.HOME;
    const prevUserProfile = process.env.USERPROFILE;
    process.env.HOME = process.env.USERPROFILE = root;
    try {
        const fakeDir = path.join(root, 'electron');
        fs.mkdirSync(fakeDir, { recursive: true });
        fs.copyFileSync(path.join(BIN, 'freebuff-main.cjs'), path.join(fakeDir, 'antigravity-rtl-freebuff.cjs'));
        fs.writeFileSync(
            path.join(fakeDir, 'antigravity-rtl-freebuff-client.js'),
            fs.readFileSync(path.join(BIN, 'rtl-core.js'), 'utf8') + '\n' + fs.readFileSync(path.join(BIN, 'freebuff-client.js'), 'utf8')
        );
        const isolatedHook = require(path.join(fakeDir, 'antigravity-rtl-freebuff.cjs'));

        let onWindowCreated;
        const fakeApp = { on: (ev, fn) => { if (ev === 'browser-window-created') onWindowCreated = fn; } };
        isolatedHook.attachFreebuffRtl(fakeApp);

        const makeWin = (url) => {
            const handlers = {};
            let injected = null;
            const win = {
                webContents: {
                    session: { webRequest: { onHeadersReceived() {} } },
                    on: (ev, fn) => { handlers[ev] = fn; },
                    getURL: () => url,
                    executeJavaScript: (code) => { injected = code; return Promise.resolve(); }
                }
            };
            onWindowCreated({}, win);
            return { handlers, getInjected: () => injected };
        };

        const localWin = makeWin('http://127.0.0.1:8787/');
        localWin.handlers['dom-ready']();
        assert.equal(localWin.getInjected(), null, 'local login/splash window must not be injected');
        localWin.handlers['console-message']({}, 0, 'SAVE_FREEBUFF_RTL_CONFIG|{"fs":"22"}');
        assert.equal(isolatedHook.readFreebuffConfig(cfgPath).fs, '18', 'local window cannot write freebuff config');

        const hostedWin = makeWin('https://staging-2-auth.freebuffweb.site/');
        hostedWin.handlers['dom-ready']();
        const script = hostedWin.getInjected();
        assert.ok(script && script.includes('window.__antigravityRtlCore'));
        assert.doesNotThrow(() => new vm.Script(script));
        assert.ok(script.includes('"enFont":"Inter"'));
        hostedWin.handlers['console-message']({}, 0, 'SAVE_FREEBUFF_RTL_CONFIG|{"fs":"20"}');
        assert.equal(isolatedHook.readFreebuffConfig(cfgPath).fs, '20');
    } finally {
        process.env.HOME = prevHome;
        process.env.USERPROFILE = prevUserProfile;
    }
});

test('CLI: freebuff subcommand patches and restores a custom .app bundle', async () => {
    const root = tmp();
    const appBundle = path.join(root, 'Freebuff.app');
    const resDir = path.join(appBundle, 'Contents', 'Resources');
    const src = path.join(root, 'src');
    fs.mkdirSync(resDir, { recursive: true });
    fs.mkdirSync(path.join(src, 'electron'), { recursive: true });
    const original = "'use strict';\nmodule.exports = {};\n";
    fs.writeFileSync(path.join(src, 'electron', 'main.cjs'), original);
    const asarPath = path.join(resDir, 'app.asar');
    await asar.createPackage(src, asarPath);

    assert.equal(resolveFreebuffAsarPath(appBundle), asarPath);

    execFileSync(process.execPath, [path.join(BIN, 'index.js'), 'freebuff', '--path', appBundle], { stdio: 'pipe' });
    assert.ok(readFreebuffMain(asarPath).includes("require('./antigravity-rtl-freebuff.cjs');"));

    execFileSync(process.execPath, [path.join(BIN, 'index.js'), 'freebuff', '-r', '--path', appBundle], { stdio: 'pipe' });
    assert.equal(readFreebuffMain(asarPath), original);
});

test('standalone app: async invokeWindowLoadUrl anchor patches, avoids duplicate hooks, and restores', async () => {
    const root = tmp();
    const src = path.join(root, 'src');
    fs.mkdirSync(path.join(src, 'dist'), { recursive: true });
    const original = 'module.exports = async function invokeWindowLoadUrl(win, url) {\n    try {\n        await win.loadURL(url);\n    } catch (err) {\n        return err;\n    }\n};\n';
    fs.writeFileSync(path.join(src, 'dist', 'utils.js'), original);
    const asarPath = path.join(root, 'app.asar');
    await asar.createPackage(src, asarPath);

    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    const patched = readUtils(asarPath);
    assert.equal(patched.split('/* ANTIGRAVITY RTL PATCH */').length - 1, 1);
    assert.ok(patched.includes('await win.loadURL(url);'));

    let listenerCount = 0;
    const win = {
        loadURL: async () => {},
        webContents: {
            on: () => { listenerCount++; },
            getURL: () => 'http://127.0.0.1:4000/',
            executeJavaScript: () => Promise.resolve()
        }
    };
    const mod = { exports: {} };
    new Function('module', 'require', '__dirname', patched)(mod, createRequire(import.meta.url), BIN);
    await mod.exports(win, 'http://127.0.0.1:4000/');
    await mod.exports(win, 'http://127.0.0.1:4000/');
    assert.equal(listenerCount, 2);

    fs.unlinkSync(asarPath + '.bak');
    assert.equal(await patchApp(asarPath, { exitOnError: false }), true);
    assert.equal(readUtils(asarPath + '.bak'), original);

    assert.equal(await restoreApp(asarPath, { exitOnError: false }), true);
    assert.equal(readUtils(asarPath), original);
});
