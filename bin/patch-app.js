import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { log, spin, ask, text, permissionHint } from './ui.js';
import * as asar from '@electron/asar';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PATCH_START = '/* ANTIGRAVITY RTL PATCH */';
const PATCH_END = '/* END ANTIGRAVITY RTL PATCH */';
const BOOT_ENTRY = 'dist/antigravity-rtl-boot.js';
const BOOT_MARKER = '/* ANTIGRAVITY RTL BOOTLOADER */';
const DEFAULT_ANCHOR = 'void win.loadURL(url);';
const ANCHOR_PATTERNS = [
    /void\s+loadHubWindowUrl\s*\([^;\n]+\);?/,
    /await\s+win\.loadURL\s*\(\s*url\s*\);?/,
    /void\s+win\.loadURL\s*\(\s*url\s*\);?/
];
const PATCH_BLOCK = /\/\* ANTIGRAVITY RTL PATCH \*\/[\s\S]*?\/\* END ANTIGRAVITY RTL PATCH \*\//;
const LEGACY_PATCH_ERROR = 'This Antigravity install was patched by an older version of antigravity-rtl and no clean backup exists. Reinstall Antigravity, then run this command again.';

export function findAnchor(code) {
    for (const pattern of ANCHOR_PATTERNS) {
        const match = code.match(pattern);
        if (match) return match[0];
    }
    return null;
}

function readAsarFile(asarFile, innerPath) {
    asar.uncache(asarFile);
    return asar.extractFile(asarFile, innerPath).toString('utf8');
}

function readUtils(asarFile) {
    return readAsarFile(asarFile, 'dist/utils.js');
}

function readPackageJson(asarFile) {
    try {
        return JSON.parse(readAsarFile(asarFile, 'package.json'));
    } catch (_) {
        return null;
    }
}

function extractBootOriginalMain(bootCode) {
    const match = bootCode.match(/\/\* ORIGINAL_MAIN:(.+?) \*\//);
    return match ? match[1] : null;
}

export function buildBootWrapper(origMain) {
    const core = fs.readFileSync(path.join(__dirname, 'rtl-core.js'), 'utf8');
    const rawPayload = fs.readFileSync(path.join(__dirname, 'payload.js'), 'utf8')
        .replace('__RTL_CORE__', () => JSON.stringify(core));

    const startMarker = 'const __rtlWebContents = typeof getHubWebContents === \'function\' ? getHubWebContents(win) : win.webContents;';
    const startIdx = rawPayload.indexOf(startMarker);
    const endIdx = rawPayload.lastIndexOf('__LOAD_URL_CALL__');
    if (startIdx === -1 || endIdx === -1) {
        throw new Error('Failed to build RTL bootloader from payload.js.');
    }
    // Trim the outer `if (!win.__antigravityRtlHooked) { ... }` closing brace
    let innerBody = rawPayload.slice(startIdx + startMarker.length, endIdx).trim();
    if (innerBody.endsWith('}')) {
        innerBody = innerBody.slice(0, -1).trimEnd();
    }

    const relOrig = path.posix.relative('dist', origMain.replace(/\\/g, '/').replace(/^\.\//, ''));
    const requireTarget = relOrig.startsWith('.') ? relOrig : `./${relOrig}`;

    return [
        BOOT_MARKER,
        `/* ORIGINAL_MAIN:${origMain} */`,
        "'use strict';",
        '(() => {',
        '    try {',
        "        const { app } = require('electron');",
        '        function attachRtlToWebContents(__rtlWebContents) {',
        '            if (!__rtlWebContents || __rtlWebContents.__antigravityRtlHooked) return;',
        "            if (typeof __rtlWebContents.getType === 'function' && __rtlWebContents.getType() === 'webview') return;",
        '            __rtlWebContents.__antigravityRtlHooked = true;',
        innerBody,
        '        }',
        "        if (app && typeof app.on === 'function') {",
        "            app.on('web-contents-created', (_event, contents) => {",
        '                attachRtlToWebContents(contents);',
        '            });',
        '        }',
        '    } catch (_) {}',
        '})();',
        `require(${JSON.stringify(requireTarget)});`,
        ''
    ].join('\n');
}

export function isAppPatched(asarFile) {
    if (!asarFile || !fs.existsSync(asarFile)) return false;
    try {
        const pkg = readPackageJson(asarFile);
        if (pkg && pkg.main === BOOT_ENTRY) return true;
    } catch (_) {}
    try {
        return readUtils(asarFile).includes(PATCH_START);
    } catch (_) {
        return false;
    }
}

export function stripPatch(code) {
    const match = code.match(PATCH_BLOCK);
    if (!match) return null;
    const anchor = findAnchor(match[0]) || DEFAULT_ANCHOR;
    return code.replace(PATCH_BLOCK, () => anchor);
}

function getAppCandidatePaths() {
    const candidates = [];
    const platform = os.platform();

    if (platform === 'darwin') {
        candidates.push('/Applications/Antigravity.app/Contents/Resources/app.asar');
        candidates.push(path.join(os.homedir(), 'Applications', 'Antigravity.app', 'Contents', 'Resources', 'app.asar'));
    } else if (platform === 'win32') {
        if (process.env.LOCALAPPDATA) {
            candidates.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'Antigravity', 'resources', 'app.asar'));
            candidates.push(path.join(process.env.LOCALAPPDATA, 'Antigravity', 'resources', 'app.asar'));
        }
        if (process.env.PROGRAMFILES) {
            candidates.push(path.join(process.env.PROGRAMFILES, 'Antigravity', 'resources', 'app.asar'));
        }
        if (process.env['PROGRAMFILES(X86)']) {
            candidates.push(path.join(process.env['PROGRAMFILES(X86)'], 'Antigravity', 'resources', 'app.asar'));
        }
    } else {
        candidates.push('/opt/Antigravity/resources/app.asar');
        candidates.push('/opt/antigravity/resources/app.asar');
        candidates.push('/usr/share/antigravity/resources/app.asar');
        candidates.push(path.join(os.homedir(), '.local', 'share', 'antigravity', 'resources', 'app.asar'));
    }
    return candidates;
}

export function detectAppAsarPath() {
    return getAppCandidatePaths().find(c => fs.existsSync(c)) || null;
}

export function hasAppBackup(asarPath) {
    return asarPath ? fs.existsSync(asarPath + '.bak') : false;
}

export async function getAppAsarPath() {
    const detected = detectAppAsarPath();
    if (detected) {
        log.info(`Found Antigravity at\n${detected}`);
        return detected;
    }

    log.warn(`Could not find Antigravity (App) at default location.`);
    const customPath = await ask(text({ message: 'Please enter the full path to app.asar:' }));

    if (!customPath || !fs.existsSync(customPath)) {
        log.error('Invalid path. Aborting.');
        process.exit(1);
    }
    return customPath;
}

export async function restoreApp(asarPath, { exitOnError = true } = {}) {
    const backupPath = asarPath + '.bak';
    if (!fs.existsSync(backupPath)) {
        log.error('No backup found for Antigravity (App) to restore.');
        if (exitOnError) process.exit(1);
        return false;
    }
    const spinner = spin('Restoring original Antigravity app.asar...');
    try {
        if (isAppPatched(backupPath)) {
            spinner.fail('The backup is itself patched, so restoring would not remove RTL. Run the patcher once to rebuild a clean backup, or reinstall Antigravity.\n');
            if (exitOnError) process.exit(1);
            return false;
        }
        fs.copyFileSync(backupPath, asarPath);
        asar.uncache(asarPath);
        fs.unlinkSync(backupPath);
        spinner.succeed('Successfully restored original Antigravity!\n');
        return true;
    } catch (e) {
        spinner.fail('Failed to restore Antigravity.');
        log.error(e.message);
        if (exitOnError) process.exit(1);
        return false;
    }
}

export async function patchApp(asarPath, { exitOnError = true } = {}) {
    const backupPath = asarPath + '.bak';
    const extractDir = path.join(path.dirname(asarPath), 'app-extracted-rtl-temp');
    const spinner = spin('Checking permissions and backing up Antigravity App...');
    let failLabel = 'Permission Denied.';
    try {
        fs.accessSync(path.dirname(asarPath), fs.constants.W_OK);

        failLabel = 'Failed to read app.asar.';
        const currentPkg = readPackageJson(asarPath);
        const hasBootPkg = Boolean(currentPkg && typeof currentPkg.main === 'string' && currentPkg.main.length > 0);
        const backupIsClean = fs.existsSync(backupPath) && !isAppPatched(backupPath);
        const currentlyPatched = isAppPatched(asarPath);

        let cleanUtils = null;
        let origMain = null;
        let repairBackup = false;

        if (hasBootPkg) {
            if (currentPkg.main === BOOT_ENTRY) {
                const currentBoot = readAsarFile(asarPath, BOOT_ENTRY);
                origMain = extractBootOriginalMain(currentBoot) || (backupIsClean ? readPackageJson(backupPath)?.main : null);
                if (!origMain) throw new Error(LEGACY_PATCH_ERROR);
            } else {
                origMain = currentPkg.main;
            }
        }

        let currentUtils = null;
        try {
            currentUtils = readUtils(asarPath);
        } catch (_) {}

        if (!currentlyPatched) {
            failLabel = 'Permission Denied.';
            fs.copyFileSync(asarPath, backupPath);
            asar.uncache(backupPath);
            cleanUtils = currentUtils;
        } else {
            if (currentUtils !== null && currentUtils.includes(PATCH_START)) {
                const backupUtils = backupIsClean ? (() => { try { return readUtils(backupPath); } catch (_) { return null; } })() : null;
                cleanUtils = stripPatch(currentUtils) ?? backupUtils;
                if (cleanUtils === null) throw new Error(LEGACY_PATCH_ERROR);
            } else {
                cleanUtils = currentUtils;
            }
            repairBackup = !backupIsClean;
            spinner.text = 'Updating existing RTL patch to latest version...';
        }

        failLabel = 'Failed to extract ASAR.';
        spinner.text = 'Extracting app.asar (this may take a few seconds)...';
        fs.rmSync(extractDir, { recursive: true, force: true });
        asar.extractAll(asarPath, extractDir);

        const utilsPath = path.join(extractDir, 'dist', 'utils.js');
        const fontDest = path.join(extractDir, 'dist', 'Vazirmatn-Variable.woff2');
        const bootDest = path.join(extractDir, BOOT_ENTRY);
        const pkgPath = path.join(extractDir, 'package.json');

        if (repairBackup) {
            failLabel = 'Failed to rebuild clean backup.';
            spinner.text = 'Rebuilding clean backup...';
            if (cleanUtils !== null && fs.existsSync(utilsPath)) {
                fs.writeFileSync(utilsPath, cleanUtils);
            }
            if (hasBootPkg) {
                const cleanPkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
                cleanPkg.main = origMain;
                fs.writeFileSync(pkgPath, JSON.stringify(cleanPkg, null, 2) + '\n');
            }
            fs.rmSync(bootDest, { force: true });
            fs.rmSync(fontDest, { force: true });
            await asar.createPackage(extractDir, backupPath);
            asar.uncache(backupPath);
        }

        failLabel = 'Injection failed.';
        spinner.text = 'Injecting RTL features...';

        if (hasBootPkg) {
            if (cleanUtils !== null && currentUtils !== null && currentUtils.includes(PATCH_START) && fs.existsSync(utilsPath)) {
                fs.writeFileSync(utilsPath, cleanUtils);
            }
            fs.mkdirSync(path.dirname(bootDest), { recursive: true });
            fs.writeFileSync(bootDest, buildBootWrapper(origMain));
            const nextPkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
            nextPkg.main = BOOT_ENTRY;
            fs.writeFileSync(pkgPath, JSON.stringify(nextPkg, null, 2) + '\n');
        } else {
            let utilsCode = cleanUtils;
            const anchor = findAnchor(utilsCode);
            if (!anchor) {
                throw new Error('Injection anchor not found. The app version might be unsupported.');
            }

            const core = fs.readFileSync(path.join(__dirname, 'rtl-core.js'), 'utf8');
            const payload = fs.readFileSync(path.join(__dirname, 'payload.js'), 'utf8')
                .replace('__RTL_CORE__', () => JSON.stringify(core))
                .replace('__LOAD_URL_CALL__', () => anchor);
            utilsCode = utilsCode.replace(anchor, () => `${payload.trimEnd()}\n${PATCH_END}`);
            // Force-enable DevTools in packaged app
            utilsCode = utilsCode.replace(
                /devTools:\s*(?:!electron_1?\.app\.isPackaged|\(0,\s*debugConsole_1\.isDebugConsoleEnabled\)\(\))/g,
                'devTools: true'
            );
            fs.writeFileSync(utilsPath, utilsCode);
        }

        fs.mkdirSync(path.dirname(fontDest), { recursive: true });
        fs.copyFileSync(path.join(__dirname, 'Vazirmatn-Variable.woff2'), fontDest);

        failLabel = 'Failed to repack ASAR.';
        spinner.text = 'Repacking app.asar (almost done)...';
        await asar.createPackage(extractDir, asarPath);
        asar.uncache(asarPath);
        fs.rmSync(extractDir, { recursive: true, force: true });
        spinner.succeed('Successfully patched Antigravity!');
        return true;
    } catch (e) {
        spinner.fail(failLabel);
        if (failLabel === 'Permission Denied.') {
            log.error(e.message);
            log.warn(permissionHint(e));
        } else {
            log.error((/dist\/utils\.js/.test(e.message)
                ? 'dist/utils.js not found in ASAR. Unsupported Antigravity version.'
                : e.message));
            fs.rmSync(extractDir, { recursive: true, force: true });
        }
        if (exitOnError) process.exit(1);
        return false;
    }
}
