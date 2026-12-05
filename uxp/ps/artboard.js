// UXP port of jsx/artboard-create.jsx: creates artboards, solid background layers, drop layers, and safe-area guides.
'use strict';

const { getPs, batchPlay, runModal } = require('./ps-utils.js');

const FILL = { white: { red: 255, green: 255, blue: 255 }, black: { red: 0, green: 0, blue: 0 } };
const FILL_NAME = { white: 'NỀN TRẮNG', black: 'NỀN ĐEN' };
const DROP_NAME = 'ĐẶT ẢNH / THIẾT KẾ TẠI ĐÂY';
const SAFE_MARGIN = 0.05;

async function makeArtboard(board) {
  await batchPlay([
    {
      _obj: 'make',
      _target: [{ _ref: 'artboardSection' }],
      artboardRect: {
        _obj: 'classFloatRect',
        top: board.y,
        left: board.x,
        bottom: board.y + board.h,
        right: board.x + board.w
      }
    },
    {
      _obj: 'set',
      _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }],
      to: { _obj: 'layer', name: board.name }
    }
  ]);
}

async function makeSolidFill(rgb, name) {
  await batchPlay([
    {
      _obj: 'make',
      _target: [{ _ref: 'contentLayer' }],
      using: {
        _obj: 'contentLayer',
        type: {
          _obj: 'solidColorLayer',
          color: { _obj: 'RGBColor', red: rgb.red, green: rgb.green, blue: rgb.blue }
        }
      }
    },
    {
      _obj: 'set',
      _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }],
      to: { _obj: 'layer', name }
    }
  ]);
}

async function addSafeGuides(board) {
  const dx = Math.round(board.w * SAFE_MARGIN);
  const dy = Math.round(board.h * SAFE_MARGIN);
  const guides = [
    { orientation: 'vertical', pos: board.x + dx },
    { orientation: 'vertical', pos: board.x + board.w - dx },
    { orientation: 'horizontal', pos: board.y + dy },
    { orientation: 'horizontal', pos: board.y + board.h - dy }
  ];
  await batchPlay(guides.map((g) => ({
    _obj: 'make',
    new: {
      _obj: 'good',
      position: { _unit: 'pixelsUnit', _value: g.pos },
      orientation: { _enum: 'orientation', _value: g.orientation }
    },
    _target: [{ _ref: 'good' }]
  })));
}

async function run(specJson) {
  const spec = typeof specJson === 'string' ? JSON.parse(specJson) : specJson;
  if (!spec || !Array.isArray(spec.boards) || !spec.boards.length) {
    throw new Error('Artboard spec không hợp lệ');
  }

  const { app } = getPs();
  await runModal('SCCTLM_Foto: Tạo Artboard', async () => {
    let offsetX = 0;
    if (spec.mode === 'new' || !app.documents.length) {
      const maxX = Math.max(...spec.boards.map((b) => b.x + b.w));
      const maxY = Math.max(...spec.boards.map((b) => b.y + b.h));
      await app.createDocument({
        name: spec.name || 'SCCTLM_Artboard',
        width: Math.max(100, Math.ceil(maxX)),
        height: Math.max(100, Math.ceil(maxY)),
        resolution: 72,
        mode: 'RGBColorMode',
        fill: 'transparent'
      });
    } else {
      offsetX = Math.ceil(app.activeDocument.width) + (spec.gap || 80);
    }

    for (const raw of spec.boards) {
      const board = { ...raw, x: raw.x + offsetX };
      await makeArtboard(board);
      if (FILL[spec.background]) {
        await makeSolidFill(FILL[spec.background], FILL_NAME[spec.background]);
      }
      if (board.scaffold) {
        await batchPlay([
          { _obj: 'make', _target: [{ _ref: 'layer' }] },
          { _obj: 'set', _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }], to: { _obj: 'layer', name: DROP_NAME } }
        ]);
      }
      if (spec.guides) {
        await addSafeGuides(board);
      }
    }
  }, { suspendHistory: spec.mode !== 'new' });

  return 'SCCTLM_OK';
}

module.exports = { run };
