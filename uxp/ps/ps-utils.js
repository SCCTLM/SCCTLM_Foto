// Shared Photoshop UXP utilities: modal execution, single-step history, RGB guard, batchPlay, plugin file tokens.
'use strict';

function getPs() {
  return require('photoshop');
}

function getStorage() {
  return require('uxp').storage.localFileSystem;
}

function hexToRgb(hex) {
  const clean = String(hex || '').replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return { red: 255, green: 255, blue: 255 };
  return {
    red: parseInt(clean.slice(0, 2), 16),
    green: parseInt(clean.slice(2, 4), 16),
    blue: parseInt(clean.slice(4, 6), 16)
  };
}

async function batchPlay(descriptors, opts) {
  const { action } = getPs();
  return action.batchPlay(descriptors, Object.assign({ synchronousExecution: false }, opts || {}));
}

function requireDocument() {
  const { app } = getPs();
  if (!app.documents || !app.documents.length) {
    const err = new Error('SCCTLM_NO_DOCUMENT');
    err.code = 'SCCTLM_NO_DOCUMENT';
    throw err;
  }
  return app.activeDocument;
}

function requireRgbDocument() {
  const doc = requireDocument();
  const mode = String(doc.mode || '').toLowerCase();
  const bits = Number(doc.bitsPerChannel || 8);
  if (!mode.includes('rgb') || (bits !== 8 && bits !== 16)) {
    throw new Error('This tool requires RGB 8-bit or 16-bit');
  }
  return doc;
}

async function runModal(commandName, fn, opts) {
  const { core, app } = getPs();
  const suspend = !(opts && opts.suspendHistory === false);
  return core.executeAsModal(async (executionContext) => {
    const doc = app.documents && app.documents.length ? app.activeDocument : null;
    if (!suspend || !doc) {
      return await fn(executionContext, doc);
    }
    const hostControl = executionContext.hostControl;
    const suspensionID = await hostControl.suspendHistory({
      documentID: doc.id,
      name: commandName || 'SCCTLM_Foto'
    });
    let commit = false;
    try {
      const result = await fn(executionContext, doc);
      commit = true;
      return result;
    } finally {
      await hostControl.resumeHistory(suspensionID, commit);
    }
  }, { commandName: commandName || 'SCCTLM_Foto' });
}

async function getAppEntry(relPath) {
  const fs = getStorage();
  const pluginFolder = await fs.getPluginFolder();
  const parts = ['app'].concat(String(relPath || '').replace(/\\/g, '/').split('/').filter(Boolean));
  let cur = pluginFolder;
  for (const seg of parts) {
    cur = await cur.getEntry(seg);
  }
  return cur;
}

async function readAppText(relPath) {
  const entry = await getAppEntry(relPath);
  return await entry.read();
}

async function createAppToken(relPath) {
  const fs = getStorage();
  const entry = await getAppEntry(relPath);
  return fs.createSessionToken(entry);
}

// Stamp visible merged copy onto a new top layer (non-destructive).
async function stampVisible(layerName) {
  await batchPlay([
    { _obj: 'make', _target: [{ _ref: 'layer' }] },
    { _obj: 'mergeVisible', duplicate: true }
  ]);
  if (layerName) {
    await batchPlay([
      { _obj: 'set', _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }], to: { _obj: 'layer', name: layerName } }
    ]);
  }
}

module.exports = {
  getPs,
  getStorage,
  hexToRgb,
  batchPlay,
  requireDocument,
  requireRgbDocument,
  runModal,
  getAppEntry,
  readAppText,
  createAppToken,
  stampVisible
};
