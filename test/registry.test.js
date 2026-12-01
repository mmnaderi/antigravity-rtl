import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { EXTERNAL_TOOLS, detectExternal, externalCommand } from '../bin/registry.js';

test('every external tool has what the hub needs', () => {
    for (const t of EXTERNAL_TOOLS) {
        assert.ok(t.id && t.name && t.short && t.pkg && t.author, t.id);
        assert.ok(t.patch.length && t.restore.length, t.id);
        assert.ok(t.command || t.paths, t.id);
    }
    assert.equal(new Set(EXTERNAL_TOOLS.map(t => t.id)).size, EXTERNAL_TOOLS.length);
});

test('detectExternal returns the first existing path for this platform', () => {
    const tool = { paths: { [process.platform]: ['/nope', '/yes', '/also'] } };
    assert.equal(detectExternal(tool, p => p !== '/nope'), '/yes');
    assert.equal(detectExternal(tool, () => false), null);
    assert.equal(detectExternal({ paths: {} }, () => true), null);
});

test('externalCommand runs the latest package with the action args', () => {
    const qoder = EXTERNAL_TOOLS.find(t => t.id === 'qoder');
    const [cmd, args] = externalCommand(qoder, 'restore');
    assert.match(cmd, /^npx/);
    assert.deepEqual(args, ['-y', 'qoder-rtl@latest', 'restore']);
    const pi = EXTERNAL_TOOLS.find(t => t.id === 'pi');
    assert.deepEqual(externalCommand(pi, 'patch'), ['pi', ['install', 'npm:pi-rtl']]);
});

test('paths.all and command detection', () => {
    assert.equal(detectExternal({ paths: { all: ['/home/.dsh'] } }, p => p === '/home/.dsh'), '/home/.dsh');
    const dir = process.env.PATH.split(path.delimiter)[0];
    assert.ok(detectExternal({ command: 'zz' }, p => p.startsWith(path.join(dir, 'zz'))));
    assert.equal(detectExternal({ command: 'zz' }, () => false), null);
});
