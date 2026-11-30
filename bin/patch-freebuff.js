import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import picocolors from 'picocolors';
import ora from 'ora';
import prompts from 'prompts';
import * as asar from '@electron/asar';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const { blue, green, red, yellow } = picocolors;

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
        console.log(blue('ℹ Found Freebuff installation at:'));
        console.log(`  ${detected}\n`);
        return detected;
    }

    console.log(yellow('⚠ Could not find Freebuff at default location.'));
    const response = await prompts({
        type: 'text',
        name: 'customPath',
        message: 'Please enter the path to Freebuff.app or its app.asar:'
    });

    const resolved = resolveFreebuffAsarPath(response.customPath);
    if (!resolved) {
        console.error(red('\n✖ Invalid Freebuff path. Aborting.\n'));
        process.exit(1);
    }
    return resolved;
}

export async function restoreFreebuff(asarPath, { exitOnError = true } = {}) {
    const backupPath = asarPath + '.bak';
    if (!fs.existsSync(backupPath)) {
        console.error(red('✖ No backup found for Freebuff to restore.\n'));
        if (exitOnError) process.exit(1);
        return false;
    }
    const spinner = ora('Restoring original Freebuff app.asar...').start();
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
        console.error(red(e.message));
        if (exitOnError) process.exit(1);
        return false;
    }
}

export async function patchFreebuff(asarPath, { exitOnError = true } = {}) {
    const backupPath = asarPath + '.bak';
    const extractDir = path.join(path.dirname(asarPath), 'freebuff-extracted-rtl-temp');
    const spinner = ora('Checking permissions and backing up Freebuff...').start();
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
        console.log(green('\n✨ RTL Features have been enabled for Freebuff Desktop.'));
        console.log(green('✨ Please restart Freebuff to see the changes.\n'));
        return true;
    } catch (e) {
        spinner.fail(failLabel);
        if (failLabel === 'Permission Denied.') {
            console.error(red('\nSystem Error: ' + e.message));
            if (os.platform() === 'win32') {
                console.error(yellow('\nPlease run your terminal (PowerShell/CMD) as Administrator and try again.\n'));
            } else if (os.platform() === 'darwin') {
                console.error(yellow('\nPlease ensure you run this command with sudo.'));
                console.error(yellow('If you are using sudo, macOS requires your terminal to have "App Management" permission.'));
                console.error(yellow('Go to: System Settings > Privacy & Security > App Management'));
                console.error(yellow('And enable the toggle for your terminal, then try again.\n'));
            } else {
                console.error(yellow('\nPlease run this command with sudo.\n'));
            }
        } else {
            console.error(red(/electron\/main\.cjs/.test(e.message)
                ? 'electron/main.cjs not found in ASAR. Unsupported Freebuff version.'
                : e.message));
        }
        if (exitOnError) process.exit(1);
        return false;
    } finally {
        fs.rmSync(extractDir, { recursive: true, force: true });
    }
}
