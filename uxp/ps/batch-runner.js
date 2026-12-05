// Clean-room UXP port of BA (Hàng loạt): applies current Làm da (DS) settings across every open RGB document.
'use strict';

const { getPs, requireDocument, runModal } = require('./ps-utils.js');
const { applySkinToActiveDocument } = require('./retouch-skin-ds.js');

async function runBA() {
  requireDocument();
  const { app } = getPs();
  const docs = Array.from(app.documents || []);
  if (!docs.length) return 'SCCTLM_NO_DOCUMENT';

  const original = app.activeDocument;
  await runModal('SCCTLM_Foto: Hàng loạt', async (executionContext) => {
    for (let i = 0; i < docs.length; i += 1) {
      if (executionContext.isCancelled) return;
      const doc = docs[i];
      executionContext.reportProgress({
        value: i / docs.length,
        commandName: `SCCTLM_Foto: Hàng loạt (${i + 1}/${docs.length})`
      });
      const mode = String(doc.mode || '').toLowerCase();
      const bits = Number(doc.bitsPerChannel || 8);
      if (!mode.includes('rgb') || (bits !== 8 && bits !== 16)) continue;
      app.activeDocument = doc;
      await applySkinToActiveDocument();
    }
    if (original && docs.includes(original)) {
      app.activeDocument = original;
    }
  }, { suspendHistory: false });

  return 'SCCTLM_OK';
}

module.exports = { runBA };
