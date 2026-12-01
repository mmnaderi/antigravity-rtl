import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { log, spin, ask, text, permissionHint } from './ui.js';
import * as asar from '@electron/asar';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ENTRY_FILE = 'electron/main.cjs';
const HOOK_REQUIRE = "require('./antigravity-rtl-freebuff.cjs');";
const INJECTED_FILES = [
    'antigravity-rtl-freebuff.cjs',
    'antigravity-rtl-freebuff-client.js',
    'Vazirmatn-Variable.woff2'
];

function readMain(asarFile) {
    asar.uncache(asarFile);
    return asar.extractFile(asarFile, ENTRY_FILE).toString('utf8');
}

function stripHook(code) {
    if (!code.includes(HOOK_REQUIRE)) return code;
    return code.replace(HOOK_REQUIRE + '\n', '').replace(HOOK_REQUIRE, '');
}

function getFreebuffCandidatePaths() {
    const candidates = [];
    const platform = os.platform();

    if (platform === 'darwin') {
        candidates.push('/Applications/Freebuff.app/Contents/Resources/app.asar');
        candidates.push(path.join(os.homedir(), 'Applications', 'Freebuff.app', 'Contents', 'Resources', 'app.asar'));
    } else if (platform === 'win32') {
        if (process.env.LOCALAPPDATA) {
            candidates.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'Freebuff', 'resources', 'app.asar'));
            candidates.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'freebuff', 'resources', 'app.asar'));
            candidates.push(path.join(process.env.LOCALAPPDATA, 'Freebuff', 'resources', 'app.asar'));
        }
        if (process.env.PROGRAMFILES) {
            candidates.push(path.join(process.env.PROGRAMFILES, 'Freebuff', 'resources', 'app.asar'));
        }
        if (process.env['PROGRAMFILES(X86)']) {
            candidates.push(path.join(process.env['PROGRAMFILES(X86)'], 'Freebuff', 'resources', 'app.asar'));
        }
    } else {
        candidates.push('/opt/Freebuff/resources/app.asar');
        candidates.push('/opt/freebuff/resources/app.asar');
        candidates.push('/usr/share/freebuff/resources/app.asar');
        candidates.push(path.join(os.homedir(), '.local', 'share', 'freebuff', 'resources', 'app.asar'));
    }
    return candidates;
}

export function resolveFreebuffAsarPath(inputPath) {
    if (!inputPath || !fs.existsSync(inputPath)) return null;
    if (fs.statSync(inputPath).isFile()) return inputPath;

    const macAsar = path.join(inputPath, 'Contents', 'Resources', 'app.asar');
    if (fs.existsSync(macAsar)) return macAsar;

    const stdAsar = path.join(inputPath, 'resources', 'app.asar');
    if (fs.existsSync(stdAsar)) return stdAsar;

    return null;
}

export function detectFreebuffAsarPath() {
    return getFreebuffCandidatePaths().find(c => fs.existsSync(c)) || null;
}

export function hasFreebuffBackup(asarPath) {
    return asarPath ? fs.existsSync(asarPath + '.bak') : false;
}

export async function getFreebuffAsarPath() {
    const detected = detectFreebuffAsarPath();
    if (detected) {
        log.info(`Found Freebuff at\n${detected}`);
        return detected;
    }

    log.warn('Could not find Freebuff at default location.');
    const customPath = await ask(text({ message: 'Please enter the path to Freebuff.app or its app.asar:' }));

    const resolved = resolveFreebuffAsarPath(customPath);
    if (!resolved) {
        log.error('Invalid Freebuff path. Aborting.');
        process.exit(1);
    }
    return resolved;
}

export async function restoreFreebuff(asarPath, { exitOnError = true } = {}) {
    const backupPath = asarPath + '.bak';
    if (!fs.existsSync(backupPath)) {
        log.error('No backup found for Freebuff to restore.');
        if (exitOnError) process.exit(1);
        return false;
    }
    const spinner = spin('Restoring original Freebuff app.asar...');
    try {
        if (readMain(backupPath).includes(HOOK_REQUIRE)) {
            spinner.fail('The backup is itself patched, so restoring would not remove RTL. Run the patcher once to rebuild a clean backup, or reinstall Freebuff.\n');
            if (exitOnError) process.exit(1);
            return false;
        }
        fs.copyFileSync(backupPath, asarPath);
        asar.uncache(asarPath);
        fs.unlinkSync(backupPath);
        spinner.succeed('Successfully restored original Freebuff!\n');
        return true;
    } catch (e) {
        spinner.fail('Failed to restore Freebuff.');
        log.error(e.message);
        if (exitOnError) process.exit(1);
        return false;
    }
}

export async function patchFreebuff(asarPath, { exitOnError = true } = {}) {
    const backupPath = asarPath + '.bak';
    const extractDir = path.join(path.dirname(asarPath), 'freebuff-extracted-rtl-temp');
    const spinner = spin('Checking permissions and backing up Freebuff...');
    let failLabel = 'Permission Denied.';
    try {
        fs.accessSync(path.dirname(asarPath), fs.constants.W_OK);

        failLabel = 'Failed to read app.asar.';
        const currentMain = readMain(asarPath);
        const backupMain = fs.existsSync(backupPath) ? readMain(backupPath) : null;
        let cleanMain;
        let repairBackup = false;

        if (!currentMain.includes(HOOK_REQUIRE)) {
            failLabel = 'Permission Denied.';
            fs.copyFileSync(asarPath, backupPath);
            asar.uncache(backupPath);
            cleanMain = currentMain;
        } else {
            const backupIsClean = backupMain !== null && !backupMain.includes(HOOK_REQUIRE);
            cleanMain = stripHook(currentMain);
            repairBackup = !backupIsClean;
            spinner.text = 'Updating existing Freebuff RTL patch to latest version...';
        }

        failLabel = 'Failed to extract ASAR.';
        spinner.text = 'Extracting Freebuff app.asar (this may take a few seconds)...';
        fs.rmSync(extractDir, { recursive: true, force: true });
        asar.extractAll(asarPath, extractDir);

        const electronDir = path.join(extractDir, 'electron');
        const mainPath = path.join(electronDir, 'main.cjs');

        if (repairBackup) {
            failLabel = 'Failed to rebuild clean backup.';
            spinner.text = 'Rebuilding clean backup...';
            fs.writeFileSync(mainPath, cleanMain, 'utf8');
            for (const f of INJECTED_FILES) {
                fs.rmSync(path.join(electronDir, f), { force: true });
            }
            await asar.createPackage(extractDir, backupPath);
            asar.uncache(backupPath);
        }

        failLabel = 'Injection failed.';
        spinner.text = 'Injecting RTL features into Freebuff...';
        fs.copyFileSync(path.join(__dirname, 'freebuff-main.cjs'), path.join(electronDir, 'antigravity-rtl-freebuff.cjs'));
        fs.writeFileSync(
            path.join(electronDir, 'antigravity-rtl-freebuff-client.js'),
            fs.readFileSync(path.join(__dirname, 'rtl-core.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, 'freebuff-client.js'), 'utf8'),
            'utf8'
        );
        fs.copyFileSync(path.join(__dirname, 'Vazirmatn-Variable.woff2'), path.join(electronDir, 'Vazirmatn-Variable.woff2'));
        fs.writeFileSync(mainPath, HOOK_REQUIRE + '\n' + cleanMain, 'utf8');

        failLabel = 'Failed to repack ASAR.';
        spinner.text = 'Repacking Freebuff app.asar (almost done)...';
        await asar.createPackage(extractDir, asarPath);
        asar.uncache(asarPath);
        spinner.succeed('Successfully patched Freebuff!');
        return true;
    } catch (e) {
        spinner.fail(failLabel);
        if (failLabel === 'Permission Denied.') {
            log.error(e.message);
            log.warn(permissionHint(e));
        } else {
            log.error((/electron\/main\.cjs/.test(e.message)
                ? 'electron/main.cjs not found in ASAR. Unsupported Freebuff version.'
                : e.message));
        }
        if (exitOnError) process.exit(1);
        return false;
    } finally {
        fs.rmSync(extractDir, { recursive: true, force: true });
    }
}
