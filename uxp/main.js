// SCCTLM_Foto UXP host entrypoint (Apple Silicon arm64 native & Windows native).
// Bridges WebView postMessage calls to Photoshop UXP DOM + batchPlay (uxp/ps/dispatcher.js).
'use strict';

const { entrypoints, shell, storage } = require('uxp');
const { app } = require('photoshop');
const os = require('os');
const dispatcher = require('./ps/dispatcher.js');

const REPO = 'SCCTLM/SCCTLM_Foto';
const CCX_ASSET = 'SCCTLM-Foto-AppleSilicon.ccx';

async function loadStaticAssets() {
  const assets = { files: {}, dirs: {}, version: '0.5.0' };
  try {
    const pluginFolder = await storage.localFileSystem.getPluginFolder();
    const appFolder = await pluginFolder.getEntry('app');
    try {
      const vj = await appFolder.getEntry('version.json');
      const meta = JSON.parse(await vj.read());
      if (meta && meta.version) assets.version = String(meta.version);
    } catch (e) { /* keep default */ }

    try {
      const presetsFolder = await appFolder.getEntry('presets');
      const entries = await presetsFolder.getEntries();
      assets.dirs['presets'] = entries.map((e) => e.name);
      try {
        const colorsFolder = await presetsFolder.getEntry('colors');
        const manifestEntry = await colorsFolder.getEntry('manifest.json');
        assets.files['presets/colors/manifest.json'] = await manifestEntry.read();
      } catch (e) { /* optional */ }
    } catch (e) { /* optional */ }
  } catch (e) { /* best effort */ }
  return assets;
}

function hostInfo(version) {
  return {
    version,
    photoshop: (app && app.version) || '',
    os: `${os.platform()} ${os.arch()} ${os.release()}`,
    runtime: 'UXP',
    repo: REPO,
    ccxAsset: CCX_ASSET
  };
}

function attachWebView(webview) {
  let cachedAssets = null;

  async function reply(id, payload) {
    try {
      webview.postMessage({ id, ...payload });
    } catch (e) { /* webview detached */ }
  }

  webview.addEventListener('message', async (ev) => {
    const msg = ev && ev.message ? ev.message : ev && ev.data ? ev.data : null;
    if (!msg || typeof msg !== 'object') return;
    const { id, type } = msg;

    try {
      if (type === 'init') {
        if (!cachedAssets) cachedAssets = await loadStaticAssets();
        await reply(id, { ok: true, assets: cachedAssets, host: hostInfo(cachedAssets.version) });
        return;
      }
      if (type === 'openExternal') {
        if (typeof msg.url === 'string' && /^https:\/\//i.test(msg.url)) {
          await shell.openExternal(msg.url);
        }
        await reply(id, { ok: true });
        return;
      }
      if (type === 'run') {
        const result = await dispatcher.run(msg.kind, msg.name, msg.arg);
        await reply(id, { ok: true, result });
        return;
      }
      if (type === 'query') {
        const result = await dispatcher.query(msg.expr || '', msg.op || '', msg.args);
        await reply(id, { ok: true, result });
        return;
      }
      await reply(id, { ok: false, error: 'Unknown UXP message type: ' + String(type) });
    } catch (err) {
      await reply(id, {
        ok: false,
        result: 'SCCTLM_ERROR#0: ' + (err && err.message ? err.message : String(err))
      });
    }
  });
}

entrypoints.setup({
  panels: {
    'vn.scctlm.foto.panel': {
      show() {
        const webview = document.getElementById('foto-view');
        if (webview && !webview.__scctlmAttached) {
          webview.__scctlmAttached = true;
          attachWebView(webview);
        }
      }
    }
  }
});
