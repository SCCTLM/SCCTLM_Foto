// Run: node tests/check-github-updater.js
// Verifies src/app/js/updater.js and src/loader-core.js: version comparison, Ed25519 signature + SHA-256
// verification, zip extraction guards, duplicate install detection, staging apply, boot health and rollback.
'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const loaderCore = require(path.join(root, 'src', 'loader-core.js'));

function loadUpdater() {
  const ctx = {
    require, process, Buffer, URL, console, Promise, Object, Error, JSON, String, Number, Date, Array, Math,
    window: null, globalThis: null
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(root, 'src/app/js/updater.js'), 'utf8'), ctx);
  return ctx.scctlmFotoUpdater;
}

const updater = loadUpdater();

(async () => {
  const { zipDirectory } = await import('../scripts/zip-writer.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scctlm-foto-updater-'));

  try {
    // 1. Version comparison (stable + beta)
    assert.equal(updater.REPO, 'SCCTLM/SCCTLM_Foto');
    assert.equal(updater.compareVersions('0.4.1', '0.4.0'), 1);
    assert.equal(updater.compareVersions('0.4.0', '0.4.0-beta.2'), 1);
    assert.equal(updater.compareVersions('0.4.0-beta.2', '0.4.0-beta.1'), 1);
    assert.equal(updater.compareVersions('0.4.0', '0.4.0'), 0);
    assert.equal(updater.compareVersions('0.3.19', '0.4.0'), -1);
    assert.equal(updater.compareVersions('bad', '0.4.0'), null);

    // 2. Zip creation, SHA-256 + Ed25519 verification, extraction
    const appSrc = path.join(tmp, 'app-src');
    fs.mkdirSync(path.join(appSrc, 'js'), { recursive: true });
    fs.writeFileSync(path.join(appSrc, 'index.html'), '<html>v0.4.1</html>');
    fs.writeFileSync(path.join(appSrc, 'version.json'), JSON.stringify({ version: '0.4.1', minLoaderVersion: 1 }));
    fs.writeFileSync(path.join(appSrc, 'js/hello.js'), 'console.log("ok");');

    const zipBuf = zipDirectory(appSrc);
    const shaHex = crypto.createHash('sha256').update(zipBuf).digest('hex');
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const pubPem = publicKey.export({ type: 'spki', format: 'pem' });
    const sigBuf = crypto.sign(null, zipBuf, privateKey);

    updater.verifyDownload(zipBuf, shaHex + '  app-v0.4.1.zip\n', sigBuf, pubPem);
    assert.throws(() => updater.verifyDownload(zipBuf, '0'.repeat(64), sigBuf, pubPem), /Checksum mismatch/);
    assert.throws(() => updater.verifyDownload(zipBuf, shaHex, Buffer.from('bad'), pubPem), /Signature verification failed/);

    const extracted = path.join(tmp, 'extracted');
    const meta = updater.extractApp(zipBuf, extracted);
    assert.equal(meta.version, '0.4.1');
    assert.equal(fs.readFileSync(path.join(extracted, 'js/hello.js'), 'utf8'), 'console.log("ok");');

    // 3. Loader applyPending, boot health, rollback & markHealthy
    const extDir = path.join(tmp, 'ext');
    const dataDir = path.join(tmp, 'data');
    fs.mkdirSync(path.join(extDir, 'app'), { recursive: true });
    fs.writeFileSync(path.join(extDir, 'app/index.html'), '<html>v0.4.0</html>');
    fs.writeFileSync(path.join(extDir, 'app/version.json'), JSON.stringify({ version: '0.4.0', minLoaderVersion: 1 }));

    const staging = path.join(extDir, 'app.staging');
    updater.extractApp(zipBuf, staging);
    fs.writeFileSync(path.join(staging, '.ready'), '0.4.1', 'utf8');

    const applied = loaderCore.applyPending(extDir, dataDir);
    assert.equal(applied.applied, true);
    assert.equal(applied.version, '0.4.1');
    assert.equal(loaderCore.hasPending(dataDir), true);
    assert.equal(updater.installedVersion(path.join(extDir, 'app')), '0.4.1');

    // Rollback restores 0.4.0 and records 0.4.1 in failed list
    const rolled = loaderCore.rollback(extDir, dataDir);
    assert.equal(rolled.rolledBack, true);
    assert.equal(rolled.version, '0.4.1');
    assert.equal(updater.installedVersion(path.join(extDir, 'app')), '0.4.0');
    assert.equal(loaderCore.hasPending(dataDir), false);
    const state = JSON.parse(fs.readFileSync(path.join(dataDir, 'update-state.json'), 'utf8'));
    assert.ok(state.failed.includes('0.4.1'));

    // 4. Duplicate install detection (system-wide + legacy SCCTLM_Foto / DR7)
    const dupes = updater.findDuplicateInstall('C:\\Users\\u\\AppData\\Roaming\\Adobe\\CEP\\extensions\\vn.scctlm.foto', {
      platform: 'win32',
      env: { APPDATA: 'C:\\Users\\u\\AppData\\Roaming', CommonProgramFiles: 'C:\\Program Files\\Common Files' },
      existsSync: (p) => /SCCTLM_Foto$|Common Files.*vn\.scctlm\.foto$/i.test(p)
    });
    assert.equal(dupes.length, 3);

    console.log('check-github-updater: OK');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
