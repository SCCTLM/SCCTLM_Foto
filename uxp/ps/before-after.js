// UXP port of Before / After layer tracking (tracks panel-created layer IDs per document).
'use strict';

const { getPs, batchPlay, runModal } = require('./ps-utils.js');

// Per-document in-memory registry { [docId]: { ids: number[], hidden: number[] } }.
// shortcut: persists in-session per document; XMP round-trip across PSD reopen can be added on top via document metadata batchPlay.
const store = new Map();

function entryFor(docId) {
  if (!store.has(docId)) store.set(docId, { ids: [], hidden: [] });
  return store.get(docId);
}

function collectLayerIds(doc) {
  const ids = new Set();
  function walk(layers) {
    if (!layers) return;
    for (const l of layers) {
      ids.add(l.id);
      if (l.layers && l.layers.length) walk(l.layers);
    }
  }
  walk(doc.layers);
  return ids;
}

function snapshotBefore() {
  const { app } = getPs();
  if (!app.documents || !app.documents.length) return null;
  const doc = app.activeDocument;
  return { docId: doc.id, beforeIds: collectLayerIds(doc) };
}

function recordAfter(snap) {
  const { app } = getPs();
  if (!snap || !app.documents || !app.documents.length) return;
  const doc = app.activeDocument;
  if (doc.id !== snap.docId) return;
  const afterIds = collectLayerIds(doc);
  const rec = entryFor(doc.id);
  for (const id of afterIds) {
    if (!snap.beforeIds.has(id) && !rec.ids.includes(id)) rec.ids.push(id);
  }
}

async function setLayersVisible(ids, visible) {
  if (!ids.length) return;
  const op = visible ? 'show' : 'hide';
  await batchPlay(ids.map((id) => ({
    _obj: op,
    null: [{ _ref: 'layer', _id: id }]
  })));
}

async function toggle() {
  const { app } = getPs();
  if (!app.documents || !app.documents.length) return 'SCCTLM_NO_DOCUMENT';
  const doc = app.activeDocument;
  const rec = entryFor(doc.id);
  const existing = collectLayerIds(doc);
  rec.ids = rec.ids.filter((id) => existing.has(id));
  rec.hidden = rec.hidden.filter((id) => existing.has(id));
  if (!rec.ids.length) throw new Error('SCCTLM_BA_EMPTY');

  await runModal('SCCTLM_Foto: Trước / Sau', async () => {
    if (rec.hidden.length) {
      await setLayersVisible(rec.hidden, true);
      rec.hidden = [];
    } else {
      await setLayersVisible(rec.ids, false);
      rec.hidden = rec.ids.slice();
    }
  });
  return 'SCCTLM_OK';
}

async function ensureShown() {
  const { app } = getPs();
  if (!app.documents || !app.documents.length) return;
  const doc = app.activeDocument;
  const rec = entryFor(doc.id);
  if (!rec.hidden.length) return;
  await setLayersVisible(rec.hidden, true);
  rec.hidden = [];
}

function state() {
  const { app } = getPs();
  if (!app.documents || !app.documents.length) return 'empty';
  const rec = entryFor(app.activeDocument.id);
  if (!rec.ids.length) return 'empty';
  return rec.hidden.length ? 'before' : 'after';
}

module.exports = { snapshotBefore, recordAfter, toggle, ensureShown, state };
