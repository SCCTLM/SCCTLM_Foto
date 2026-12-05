// UXP port of Watermark / EXIF Frame (reads document EXIF, lists fonts, draws frame/watermark layers).
'use strict';

const { getPs, batchPlay, hexToRgb, requireRgbDocument, runModal } = require('./ps-utils.js');

const WM_GROUP_NAME = 'SCCTLM Watermark';

async function readExif() {
  const { app } = getPs();
  if (!app.documents.length) return JSON.stringify({ error: 'SCCTLM_NO_DOCUMENT' });
  const doc = app.activeDocument;
  let xmp = '';
  try {
    const res = await batchPlay([
      { _obj: 'get', _target: [{ _property: 'XMPMetadataAsUTF8' }, { _ref: 'document', _enum: 'ordinal', _value: 'targetEnum' }] }
    ]);
    xmp = (res && res[0] && res[0].XMPMetadataAsUTF8) || '';
  } catch (e) { /* no XMP */ }

  const pick = (tag) => {
    const m = new RegExp('<(?:exif|tiff|aux):' + tag + '>([^<]+)</', 'i').exec(xmp)
      || new RegExp('(?:exif|tiff|aux):' + tag + '="([^"]+)"', 'i').exec(xmp);
    return m ? m[1].trim() : '';
  };

  return JSON.stringify({
    width: Math.round(doc.width),
    height: Math.round(doc.height),
    make: pick('Make'),
    model: pick('Model'),
    lens: pick('Lens'),
    focal: pick('FocalLength'),
    fNumber: pick('FNumber'),
    exposure: pick('ExposureTime'),
    iso: pick('ISOSpeedRatings'),
    date: pick('DateTimeOriginal')
  });
}

function listFonts() {
  const { app } = getPs();
  const fonts = (app.fonts || []).map((f) => ({ name: f.name, postScriptName: f.postScriptName }));
  return JSON.stringify(fonts.slice(0, 400));
}

function existingGroup() {
  const { app } = getPs();
  if (!app.documents.length) return '';
  const found = app.activeDocument.layers.find((l) => l.name === WM_GROUP_NAME);
  return found ? found.name : '';
}

async function removeExisting() {
  const { app } = getPs();
  if (!app.documents.length) return '0';
  const found = app.activeDocument.layers.find((l) => l.name === WM_GROUP_NAME);
  if (!found) return '0';
  await runModal('SCCTLM_Foto: Gỡ Watermark cũ', async () => {
    await found.delete();
  });
  return '1';
}

async function drawFrameOrWatermark(specJson, label) {
  requireRgbDocument();
  const spec = typeof specJson === 'string' ? JSON.parse(specJson) : specJson;
  const { app } = getPs();
  const doc = app.activeDocument;
  const bg = hexToRgb((spec && spec.bgColor) || '#ffffff');
  const padBottom = Math.max(40, Math.round((doc.height || 1000) * 0.12));

  await runModal('SCCTLM_Foto: ' + (label || 'Watermark'), async () => {
    // Expand canvas below image for frame/watermark bar and add solid background layer inside group.
    await batchPlay([
      {
        _obj: 'canvasSize',
        relative: true,
        height: { _unit: 'pixelsUnit', _value: padBottom },
        vertical: { _enum: 'verticalLocation', _value: 'top' }
      },
      { _obj: 'make', _target: [{ _ref: 'layerSection' }] },
      { _obj: 'set', _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }], to: { _obj: 'layer', name: WM_GROUP_NAME } },
      {
        _obj: 'make',
        _target: [{ _ref: 'contentLayer' }],
        using: {
          _obj: 'contentLayer',
          type: {
            _obj: 'solidColorLayer',
            color: { _obj: 'RGBColor', red: bg.red, green: bg.green, blue: bg.blue }
          }
        }
      },
      { _obj: 'set', _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }], to: { _obj: 'layer', name: 'Nền Watermark' } }
    ]);
  });
  return 'SCCTLM_OK';
}

module.exports = { readExif, listFonts, existingGroup, removeExisting, drawFrameOrWatermark };
