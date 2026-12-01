import * as p from '@clack/prompts';

export { log, intro, outro, note, text, confirm, select, multiselect } from '@clack/prompts';

// Keeps the ora-style API the patchers already use (text, succeed, fail).
export function spin(message) {
    // No animation outside a terminal (watcher logs, pipes): just the outcome.
    if (!process.stdout.isTTY) {
        return { set text(_) {}, succeed(m) { p.log.success(m.trim()); }, fail(m) { p.log.error(m.trim()); } };
    }
    const s = p.spinner();
    s.start(message);
    return {
        set text(m) { s.message(m); },
        succeed(m) { s.stop(m.trim()); },
        fail(m) { s.error(m.trim()); }
    };
}

// Awaits a clack prompt; Ctrl+C or Esc exits cleanly.
export async function ask(prompt) {
    const value = await prompt;
    if (p.isCancel(value)) {
        p.cancel('Cancelled.');
        process.exit(0);
    }
    return value;
}

// EPERM on macOS means the terminal lacks App Management; sudo alone does not fix it.
export function permissionHint(e) {
    if (process.platform === 'win32') return 'Run your terminal (PowerShell/CMD) as Administrator and try again.';
    if (process.platform === 'darwin' && e?.code === 'EPERM') {
        return 'macOS blocked your terminal. Turn it on in System Settings > Privacy & Security > App Management, then reopen the terminal and try again.';
    }
    return 'Run this command with sudo and try again.';
}
