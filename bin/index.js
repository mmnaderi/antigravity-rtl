#!/usr/bin/env node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import picocolors from 'picocolors';

import {
    patchApp,
    restoreApp,
    getAppAsarPath,
    detectAppAsarPath,
    hasAppBackup
} from './patch-app.js';
import {
    patchIde,
    restoreIde,
    getIdeAppPath,
    detectIdeAppPath,
    resolveIdeAppDir,
    hasIdeBackup
} from './patch-ide.js';
import {
    patchFreebuff,
    restoreFreebuff,
    getFreebuffAsarPath,
    detectFreebuffAsarPath,
    resolveFreebuffAsarPath,
    hasFreebuffBackup
} from './patch-freebuff.js';
import {
    runWatcher,
    installWatcher,
    uninstallWatcher,
    isWatcherInstalled
} from './watcher.js';
import { EXTERNAL_TOOLS, detectExternal, runExternal } from './registry.js';
import { log, intro, outro, note, ask, confirm, select, multiselect } from './ui.js';

import { execFile } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const { dim, green, red, bold } = picocolors;

const pkgPath = path.join(__dirname, '..', 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

async function promptForStar() {
    const repoUrl = 'https://github.com/mmnaderi/antigravity-rtl';
    if (!process.stdout.isTTY) return log.message(dim(`Like it? Star it on GitHub: ${repoUrl}`));
    const openRepo = await ask(confirm({ message: 'Enjoying Antigravity RTL? Open GitHub to give it a ★?' }));
    if (openRepo) {
        const [openBin, openArgs] = process.platform === 'darwin' ? ['open', [repoUrl]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', repoUrl]] : ['xdg-open', [repoUrl]];
        execFile(openBin, openArgs);
    }
    if (openRepo) log.success('Thank you for the support!');
}

// "Antigravity RTL" rendered once with figlet's RubiFont.
const BANNER = [
    ' ▗▄▖ ▗▖  ▗▖▗▄▄▄▖▗▄▄▄▖ ▗▄▄▖▗▄▄▖  ▗▄▖ ▗▖  ▗▖▗▄▄▄▖▗▄▄▄▖▗▖  ▗▖    ▗▄▄▖▗▄▄▄▖▗▖   ',
    '▐▌ ▐▌▐▛▚▖▐▌  █    █  ▐▌   ▐▌ ▐▌▐▌ ▐▌▐▌  ▐▌  █    █   ▝▚▞▘     ▐▌ ▐▌ █  ▐▌   ',
    '▐▛▀▜▌▐▌ ▝▜▌  █    █  ▐▌▝▜▌▐▛▀▚▖▐▛▀▜▌▐▌  ▐▌  █    █    ▐▌      ▐▛▀▚▖ █  ▐▌   ',
    '▐▌ ▐▌▐▌  ▐▌  █  ▗▄█▄▖▝▚▄▞▘▐▌ ▐▌▐▌ ▐▌ ▝▚▞▘ ▗▄█▄▖  █    ▐▌      ▐▌ ▐▌ █  ▐▙▄▄▖'
];

function printBanner() {
    const hexColors = ['#3387FF', '#F25041', '#DFAC2A', '#91C45B'];
    const colors = hexColors.map(hex => {
        const bigint = parseInt(hex.replace('#', ''), 16);
        return {
            r: (bigint >> 16) & 255,
            g: (bigint >> 8) & 255,
            b: bigint & 255
        };
    });

    const applyGradient = (text) => {
        let result = '';
        const len = text.length;
        for (let i = 0; i < len; i++) {
            const char = text[i];
            if (char === ' ' || char === '\n') {
                result += char;
                continue;
            }
            const factor = len > 1 ? i / (len - 1) : 0;
            const segments = colors.length - 1;
            const segmentFloat = factor * segments;
            const segmentIdx = Math.min(Math.floor(segmentFloat), segments - 1);
            const segmentFactor = segmentFloat - segmentIdx;

            const cStart = colors[segmentIdx];
            const cEnd = colors[segmentIdx + 1];

            const r = Math.round(cStart.r + segmentFactor * (cEnd.r - cStart.r));
            const g = Math.round(cStart.g + segmentFactor * (cEnd.g - cStart.g));
            const b = Math.round(cStart.b + segmentFactor * (cEnd.b - cStart.b));

            result += `\x1b[38;2;${r};${g};${b}m${char}\x1b[0m`;
        }
        return result;
    };

    console.log('');
    for (const line of BANNER) {
        console.log(applyGradient(line));
    }
    console.log('');
    console.log(`\x1b[2m  RTL & UI Patcher for Antigravity, Antigravity IDE & Freebuff | v${pkg.version}\x1b[0m\n`);
}

printBanner();

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
    console.log(`Usage:
  npx antigravity-rtl [target] [options] [path]

Targets:
  antigravity        Patch or restore Antigravity (App & IDE)
  freebuff           Patch or restore Freebuff Desktop

Options:
  --ide              Patch or restore Antigravity IDE only (VS Code Edition)
  --app              Patch or restore Antigravity Standalone App only
  -r, --restore      Revert changes and restore original backup files (also removes the watcher)
  --install-watcher  Re-patch Antigravity automatically after updates (background service)
  --uninstall-watcher Remove the auto-repatch background service
  --no-watcher       Do not ask about the auto-repatch watcher after patching
  --watch            Run the auto-repatch watcher in this terminal
  --path <dir/file>  Specify custom path to app directory or app.asar
  --browser          Install the Remote Control browser extension folder
  -h, --help         Show this help message

Default Behavior:
  Running without a target auto-detects all installed supported apps:
  • If one app is found, it is patched directly.
  • If multiple apps are found, an interactive picker lets you choose.
  • Running with --restore filters to detected apps that have backups.

Examples:
  npx antigravity-rtl                  # Auto-detect and pick/patch installed apps
  npx antigravity-rtl freebuff         # Patch Freebuff Desktop
  npx antigravity-rtl freebuff -r      # Restore Freebuff Desktop
  npx antigravity-rtl --ide            # Patch only Antigravity IDE
  npx antigravity-rtl --app            # Patch only Antigravity Standalone App
  npx antigravity-rtl --restore        # Restore detected patched apps
  npx antigravity-rtl --browser        # Extension for Remote Control in Chrome/Arc
`);
    process.exit(0);
}

function installBrowserExtension() {
    const dest = path.join(os.homedir(), '.antigravity-rtl-extension');
    const extDir = path.join(__dirname, '..', 'extension');
    fs.mkdirSync(dest, { recursive: true });
    fs.copyFileSync(path.join(extDir, 'manifest.json'), path.join(dest, 'manifest.json'));
    fs.copyFileSync(path.join(__dirname, 'remote-client.js'), path.join(dest, 'content.js'));
    fs.copyFileSync(path.join(__dirname, 'Vazirmatn-Variable.woff2'), path.join(dest, 'Vazirmatn-Variable.woff2'));
    note([
        dest,
        '',
        'The remote UI is a cross-origin iframe, so the desktop patch cannot reach it.',
        'In Chrome or Arc: open the extensions page, turn on Developer Mode,',
        'then Load unpacked and choose the folder above. Reload the remote tab.',
        dim('Browser settings live in the extension, separate from ~/.antigravity-rtl.json.')
    ].join('\n'), 'Remote Control extension ready');
    const [openBin, openArgs] = process.platform === 'darwin' ? ['open', [dest]] : process.platform === 'win32' ? ['explorer', [dest]] : ['xdg-open', [dest]];
    execFile(openBin, openArgs, () => {});
}

if (args.includes('--browser')) {
    installBrowserExtension();
    process.exit(0);
}

if (args.includes('--watch')) {
    if (await runWatcher()) await new Promise(() => {});
    process.exit(0);
}

if (args.includes('--install-watcher')) {
    process.exit(installWatcher() ? 0 : 1);
}

if (args.includes('--uninstall-watcher')) {
    uninstallWatcher();
    process.exit(0);
}

const isRestore = args.includes('--restore') || args.includes('-r');
const forceIde = args.includes('--ide');
const forceApp = args.includes('--app');

const KNOWN_TARGETS = new Set(['antigravity', 'freebuff']);

let customPath = null;
const skipIdx = new Set();
const pathArgIdx = args.indexOf('--path');
if (pathArgIdx !== -1 && args[pathArgIdx + 1]) {
    customPath = args[pathArgIdx + 1];
    skipIdx.add(pathArgIdx);
    skipIdx.add(pathArgIdx + 1);
}
const positional = args.filter((a, i) => !skipIdx.has(i) && !a.startsWith('-'));
let targetArg = null;
if (positional.length > 0 && KNOWN_TARGETS.has(positional[0].toLowerCase())) {
    targetArg = positional[0].toLowerCase();
    if (!customPath && positional[1]) customPath = positional[1];
} else if (!customPath && positional.length > 0) {
    customPath = positional[0];
}

const TARGETS = [
    {
        id: 'app',
        group: 'antigravity',
        name: 'Antigravity (Standalone App)',
        short: 'Antigravity',
        detect: detectAppAsarPath,
        promptPath: getAppAsarPath,
        hasBackup: hasAppBackup,
        patch: patchApp,
        restore: restoreApp
    },
    {
        id: 'ide',
        group: 'antigravity',
        name: 'Antigravity IDE',
        short: 'Antigravity IDE',
        detect: detectIdeAppPath,
        promptPath: getIdeAppPath,
        hasBackup: hasIdeBackup,
        patch: patchIde,
        restore: restoreIde
    },
    {
        id: 'freebuff',
        group: 'freebuff',
        name: 'Freebuff Desktop',
        short: 'Freebuff',
        detect: detectFreebuffAsarPath,
        promptPath: getFreebuffAsarPath,
        hasBackup: hasFreebuffBackup,
        patch: patchFreebuff,
        restore: restoreFreebuff
    },
    ...EXTERNAL_TOOLS.map(tool => ({
        id: tool.id,
        group: 'external',
        name: tool.name,
        short: tool.short,
        hint: `${tool.pkg} by @${tool.author}`,
        detect: () => detectExternal(tool),
        hasBackup: () => true, // the tool itself knows; it reports if there is nothing to restore
        patch: () => runExternal(tool, 'patch'),
        restore: () => runExternal(tool, 'restore'),
        tool
    }))
];

async function main() {
    const verb = isRestore ? 'restore' : 'patch';
    intro(isRestore ? 'Restore' : 'Patch');
    const results = [];
    const run = async (t, p, o) => {
        // A running watcher would re-patch the Antigravity app we restore.
        if (isRestore && t.group === 'antigravity') uninstallWatcher({ silent: true });
        if (t.tool) log.step(`${t.name} ${dim(`· ${t.tool[isRestore ? 'restore' : 'patch'].join(' ')} · by @${t.tool.author}`)}`);
        const done = await (isRestore ? t.restore(p, o) : t.patch(p, o));
        results.push({ t, ok: done });
        return done;
    };
    const byId = id => TARGETS.find(x => x.id === id);

    if (targetArg === 'freebuff') {
        const t = byId('freebuff');
        let targetPath;
        if (customPath) {
            targetPath = resolveFreebuffAsarPath(customPath);
            if (!targetPath) {
                log.error(`Could not find Freebuff app.asar at "${customPath}". Aborting.`);
                process.exit(1);
            }
        } else {
            targetPath = await t.promptPath();
        }
        await run(t, targetPath);
    } else if (customPath) {
        const ideDir = resolveIdeAppDir(customPath);
        if (forceIde || ideDir) await run(byId('ide'), ideDir || customPath);
        else await run(byId('app'), customPath);
    } else if (forceApp && !forceIde) {
        await run(byId('app'), await getAppAsarPath());
    } else if (forceIde && !forceApp) {
        await run(byId('ide'), await getIdeAppPath());
    } else {
        const pool = targetArg ? TARGETS.filter(t => t.group === targetArg) : TARGETS;
        const detected = pool
            .map(t => {
                const foundPath = t.detect();
                return foundPath ? { target: t, path: foundPath, hasBackup: t.hasBackup(foundPath) } : null;
            })
            .filter(Boolean);

        if (detected.length === 0) {
            log.warn('Could not automatically locate any supported application.');
            const pickedId = await ask(select({
                message: `Which application would you like to ${verb}?`,
                options: pool.filter(t => !t.tool).map(t => ({ label: t.name, value: t.id }))
            }));
            const picked = byId(pickedId);
            await run(picked, await picked.promptPath());
        } else {
            // Other authors' tools run only when someone picks them in a terminal.
            let selected = detected.filter(d => (!isRestore || d.hasBackup) && (process.stdout.isTTY || !d.target.tool));
            if (selected.length === 0) {
                log.warn('No backup files found to restore for detected application(s).');
                outro('Nothing to restore.');
                return;
            }

            if (selected.length > 1 && process.stdout.isTTY) {
                const chosen = await ask(multiselect({
                    message: `Select application(s) to ${verb}:`,
                    options: selected.map((d, i) => ({ label: d.target.name, value: i, hint: d.target.hint })),
                    // Other authors' tools start unticked: running one is always the user's pick.
                    initialValues: selected.flatMap((d, i) => (d.target.tool ? [] : [i]))
                }));
                selected = [...chosen].sort((a, b) => a - b).map(i => selected[i]);
            }

            const multi = selected.length > 1;
            for (const item of selected) await run(item.target, item.path, { exitOnError: !multi });
        }
    }

    const okApps = results.filter(r => r.ok).map(r => r.t);
    if (results.length > 1) {
        note(results.map(r => `${r.ok ? green('✔') : red('✖')} ${r.t.name}`).join('\n'), 'Summary');
    }
    if (okApps.length === 0) return outro('Nothing changed.');
    if (isRestore) return outro('Done.');

    const patchedAntigravity = okApps.some(t => t.group === 'antigravity');
    if (patchedAntigravity) {
        await offerWatcher();
        await offerBrowser();
    }
    await promptForStar();
    outro(`Done! Restart ${okApps.map(t => t.short).join(', ')} to see RTL ✨`);
}

function showWatcherOn() {
    note([
        `${green('●')} ${bold('On')}  ${dim('·')} re-patches by itself after Antigravity updates`,
        dim('Change it on any run, or: npx antigravity-rtl --uninstall-watcher')
    ].join('\n'), 'Auto re-patch');
}

async function offerBrowser() {
    if (!process.stdout.isTTY) return;
    const want = await ask(confirm({
        message: 'Use Antigravity Remote Control in Chrome or Arc? Set up RTL there too?',
        active: 'Yes, set up the extension',
        inactive: 'No',
        initialValue: false
    }));
    if (want) installBrowserExtension();
    else log.message(dim('Set it up later with: npx antigravity-rtl --browser'));
}

// Asked on every patch, starting from the current state; nothing changes unless the answer does.
async function offerWatcher() {
    if (args.includes('--no-watcher')) return;
    const installed = isWatcherInstalled();
    if (!process.stdout.isTTY) return installed && showWatcherOn();
    const wantOn = await ask(select({
        message: 'Auto re-patch after Antigravity updates',
        options: [
            { value: true, label: 'On', hint: 'a small background service re-applies the patch' },
            { value: false, label: 'Off', hint: 'run this tool again after each update' }
        ],
        initialValue: installed
    }));
    if (wantOn === installed) return installed && showWatcherOn();
    if (!wantOn) {
        uninstallWatcher({ silent: true });
        return log.info('Auto re-patch is off.');
    }
    if (installWatcher({ silent: true })) showWatcherOn();
    else log.error('Could not install the watcher. Run it alone to see why: npx antigravity-rtl --install-watcher');
}

main().catch(e => {
    log.error(`An unexpected error occurred: ${e.message}`);
    process.exit(1);
});
