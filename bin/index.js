#!/usr/bin/env node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import picocolors from 'picocolors';
import prompts from 'prompts';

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

import { execFile } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const { cyan, bold, blue, green, yellow, red } = picocolors;

const pkgPath = path.join(__dirname, '..', 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

async function promptForStar() {
    const width = 60;
    const pad = (content, len) => content + ' '.repeat(Math.max(0, width - len));
    const yellowCol = '\x1b[38;2;255;190;11m';
    const goldCol = '\x1b[38;2;255;215;0m';
    const cyanCol = '\x1b[38;2;56;189;248m';
    const reset = '\x1b[0m';
    const boldText = '\x1b[1m';
    const dimText = '\x1b[2m';

    const lines = [
        pad(`  ${boldText}${goldCol}WAS ANTIGRAVITY RTL HELPFUL TO YOU?${reset}`, 37),
        pad('', 0),
        pad(`  ${dimText}If this tool made your workflow easier, consider giving${reset}`, 57),
        pad(`  ${dimText}a star on GitHub to support ongoing updates!${reset}`, 46),
        pad('', 0),
        pad(`  ${cyanCol}${boldText}GitHub:${reset} ${cyanCol}\x1b[4mhttps://github.com/mmnaderi/antigravity-rtl${reset}`, 53)
    ];

    console.log('\n  ' + yellowCol + '╭' + '─'.repeat(width) + '╮' + reset);
    for (const line of lines) {
        console.log('  ' + yellowCol + '│' + reset + line + yellowCol + '│' + reset);
    }
    console.log('  ' + yellowCol + '╰' + '─'.repeat(width) + '╯' + reset + '\n');

    if (process.stdout.isTTY) {
        try {
            const { openRepo } = await prompts({
                type: 'confirm',
                name: 'openRepo',
                message: 'Was Antigravity RTL helpful? Open GitHub to star the repo?',
                initial: true
            });
            if (openRepo) {
                const repoUrl = 'https://github.com/mmnaderi/antigravity-rtl';
                const [openBin, openArgs] = process.platform === 'darwin' ? ['open', [repoUrl]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', repoUrl]] : ['xdg-open', [repoUrl]];
                execFile(openBin, openArgs);
                console.log('\n  ' + green('✨ Thank you so much for your support! Enjoy RTL in Antigravity!\n'));
            }
        } catch (_) {}
    }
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
    console.log(green(`\nRemote Control extension ready:\n  ${dest}\n`));
    console.log('The remote UI is a cross-origin iframe, so the desktop patch cannot reach it.');
    console.log('In Chrome or Arc: open the extensions page, turn on Developer Mode,');
    console.log('then Load unpacked and choose the folder above. Reload the remote tab.');
    console.log(yellow('Browser settings are stored in the extension, separate from ~/.antigravity-rtl.json.\n'));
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
        detect: detectFreebuffAsarPath,
        promptPath: getFreebuffAsarPath,
        hasBackup: hasFreebuffBackup,
        patch: patchFreebuff,
        restore: restoreFreebuff
    }
];

async function main() {
    const verb = isRestore ? 'restore' : 'patch';
    // Remove the watcher first: a running one would re-patch what we restore.
    if (isRestore && targetArg !== 'freebuff') uninstallWatcher({ silent: true });
    const runTarget = (t, p, o) => (isRestore ? t.restore(p, o) : t.patch(p, o));
    let ok = false;
    let patchedAntigravity = false;

    if (targetArg === 'freebuff') {
        const t = TARGETS.find(x => x.id === 'freebuff');
        let targetPath;
        if (customPath) {
            targetPath = resolveFreebuffAsarPath(customPath);
            if (!targetPath) {
                console.error(red(`\n✖ Could not find Freebuff app.asar at "${customPath}". Aborting.\n`));
                process.exit(1);
            }
        } else {
            targetPath = await t.promptPath();
        }
        ok = await runTarget(t, targetPath);
    } else if (customPath) {
        const ideDir = resolveIdeAppDir(customPath);
        if (forceIde || ideDir) {
            ok = await (isRestore ? restoreIde : patchIde)(ideDir || customPath);
        } else {
            ok = await (isRestore ? restoreApp : patchApp)(customPath);
        }
        patchedAntigravity = ok;
    } else if (forceApp && !forceIde) {
        ok = await (isRestore ? restoreApp : patchApp)(await getAppAsarPath());
        patchedAntigravity = ok;
    } else if (forceIde && !forceApp) {
        ok = await (isRestore ? restoreIde : patchIde)(await getIdeAppPath());
        patchedAntigravity = ok;
    } else {
        const pool = targetArg ? TARGETS.filter(t => t.group === targetArg) : TARGETS;
        const detected = pool
            .map(t => {
                const foundPath = t.detect();
                return foundPath ? { target: t, path: foundPath, hasBackup: t.hasBackup(foundPath) } : null;
            })
            .filter(Boolean);

        if (detected.length === 0) {
            console.log(yellow('⚠ Could not automatically locate any supported application.'));
            const { pickedId } = await prompts({
                type: 'select',
                name: 'pickedId',
                message: `Which application would you like to ${verb}?`,
                choices: pool.map(t => ({ title: t.name, value: t.id })),
                initial: 0
            });
            if (!pickedId) process.exit(0);
            const picked = pool.find(t => t.id === pickedId);
            ok = await runTarget(picked, await picked.promptPath());
            if (ok && picked.group === 'antigravity') patchedAntigravity = true;
        } else {
            let selected = detected.filter(d => !isRestore || d.hasBackup);
            if (selected.length === 0) {
                console.log(yellow('⚠ No backup files found to restore for detected application(s).\n'));
                return;
            }

            if (selected.length > 1 && process.stdout.isTTY) {
                const { chosen } = await prompts({
                    type: 'multiselect',
                    name: 'chosen',
                    message: `Select application(s) to ${verb}:`,
                    choices: selected.map((d, i) => ({ title: d.target.name, value: i, selected: true })),
                    hint: 'Space to toggle, Enter to confirm',
                    min: 1
                });
                if (!chosen || chosen.length === 0) process.exit(0);
                selected = chosen.map(i => selected[i]);
            }

            const multi = selected.length > 1;
            if (multi && !isRestore) {
                console.log(bold(cyan(`ℹ Patching ${selected.length} applications...\n`)));
            }
            for (const [i, item] of selected.entries()) {
                if (isRestore) console.log(blue(`ℹ Found backup for ${item.target.name}. Restoring...`));
                else if (multi) console.log(bold(`${i ? '\n' : ''}--- ${i + 1}/${selected.length}: ${item.target.name} ---`));
                else console.log(blue(`ℹ Found ${item.target.name}. Patching...\n`));
                if (await runTarget(item.target, item.path, { exitOnError: !multi })) {
                    ok = true;
                    if (item.target.group === 'antigravity') patchedAntigravity = true;
                }
            }
            if (multi && ok && !isRestore) {
                console.log(bold(green('\n✨ Done! Please restart your application(s) to enjoy RTL.\n')));
            }
        }
    }

    if (ok && !isRestore) {
        if (patchedAntigravity) {
            console.log(cyan('\nRemote Control in the browser is separate. Set it up with: npx antigravity-rtl --browser\n'));
            await offerWatcher();
        }
        await promptForStar();
    }
}

// Asks once per patch; the watcher is never installed without a yes.
async function offerWatcher() {
    if (args.includes('--no-watcher') || !process.stdout.isTTY || isWatcherInstalled()) return;
    const { install } = await prompts({
        type: 'confirm',
        name: 'install',
        message: 'Re-apply the patch automatically after Antigravity updates? (installs a small background service)',
        initial: false
    });
    if (install) installWatcher();
    else console.log(cyan('You can turn it on later with: npx antigravity-rtl --install-watcher\n'));
}

main().catch(e => {
    console.error('\n✖ An unexpected error occurred:', e.message);
    process.exit(1);
});
