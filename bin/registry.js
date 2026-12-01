import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';

// RTL tools for other apps, each kept by its own author. The hub only finds the app
// and runs that tool's own command (mostly npx); it never patches these apps itself.
// shortcut: always @latest (owner's choice), so a tool update runs unreviewed; pin versions if that becomes a problem.
const home = os.homedir();
const localApp = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
const npx = (pkg, ...args) => ['npx', '-y', `${pkg}@latest`, ...args];

export const EXTERNAL_TOOLS = [
    {
        id: 'chatgpt',
        name: 'ChatGPT / Codex',
        short: 'ChatGPT',
        pkg: 'chatgpt-rtl',
        author: 'mmnaderi',
        paths: {
            darwin: ['/Applications/ChatGPT.app', '/Applications/Codex.app', path.join(home, 'Applications', 'ChatGPT.app')],
            win32: [path.join(localApp, 'Programs', 'ChatGPT'), path.join(localApp, 'Programs', 'Codex')],
            linux: ['/opt/ChatGPT', '/opt/Codex']
        },
        patch: npx('chatgpt-rtl'),
        restore: npx('chatgpt-rtl', '--restore')
    },
    {
        id: 'opencode',
        name: 'OpenCode',
        short: 'OpenCode',
        pkg: '@smhd/opencode-rtl',
        author: 'SMhdAsadi',
        paths: {
            darwin: ['/Applications/OpenCode.app', path.join(home, 'Applications', 'OpenCode.app')]
        },
        patch: npx('@smhd/opencode-rtl'),
        restore: npx('@smhd/opencode-rtl', '--restore')
    },
    {
        id: 'qoder',
        name: 'Qoder',
        short: 'Qoder',
        pkg: 'qoder-rtl',
        author: 'Pezhm4n',
        paths: {
            darwin: ['/Applications/Qoder.app', path.join(home, 'Applications', 'Qoder.app')],
            win32: [path.join(localApp, 'Programs', 'Qoder')]
        },
        patch: npx('qoder-rtl'),
        restore: npx('qoder-rtl', 'restore')
    },
    {
        id: 'deepseek',
        name: 'DeepSeek Harness',
        short: 'DeepSeek Harness',
        pkg: 'deepseek-rtl',
        author: 'ramin-mahmoodi',
        // Its home folder; the tool installs a plugin into the profile there.
        paths: { all: [process.env.DSH_HOME || path.join(home, '.dsh')] },
        patch: npx('deepseek-rtl'),
        restore: npx('deepseek-rtl', '--revert')
    },
    {
        id: 'pi',
        name: 'Pi (terminal agent)',
        short: 'Pi',
        pkg: 'pi-rtl',
        author: 'co-parsa',
        command: 'pi',
        // A Pi extension: Pi installs it from npm itself.
        patch: ['pi', 'install', 'npm:pi-rtl'],
        restore: ['pi', 'remove', 'npm:pi-rtl']
    }
];

export function onPath(cmd, exists = fs.existsSync) {
    const exts = process.platform === 'win32' ? (process.env.PATHEXT || '.EXE;.CMD;.BAT').split(';') : [''];
    for (const dir of (process.env.PATH || '').split(path.delimiter)) {
        for (const ext of exts) {
            const p = path.join(dir, cmd + ext);
            if (dir && exists(p)) return p;
        }
    }
    return null;
}

export function detectExternal(tool, exists = fs.existsSync) {
    if (tool.command) return onPath(tool.command, exists);
    const paths = tool.paths || {};
    return [...(paths[process.platform] || []), ...(paths.all || [])].find(p => exists(p)) || null;
}

export function externalCommand(tool, action) {
    const [cmd, ...args] = tool[action];
    return [process.platform === 'win32' && cmd === 'npx' ? 'npx.cmd' : cmd, args];
}

// The tool owns the terminal while it runs: its own prompts, output and errors.
export function runExternal(tool, action) {
    const [cmd, args] = externalCommand(tool, action);
    return new Promise(resolve => {
        const child = spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
        child.on('error', () => resolve(false));
        child.on('close', code => resolve(code === 0));
    });
}
