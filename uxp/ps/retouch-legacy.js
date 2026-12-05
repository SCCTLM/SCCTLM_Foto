// Clean-room UXP port of RE (Tẩy lông), TC (Màu da), and SH (Làm nét) via non-destructive batchPlay layers.
'use strict';

const { batchPlay, requireRgbDocument, runModal, stampVisible } = require('./ps-utils.js');

async function addHiddenMaskAndBrush() {
  await batchPlay([
    {
      _obj: 'make',
      new: { _class: 'channel' },
      at: { _ref: 'channel', _enum: 'channel', _value: 'mask' },
      using: { _enum: 'userMaskEnabled', _value: 'hideAll' }
    },
    { _obj: 'select', _target: [{ _ref: 'paintbrushTool' }] },
    {
      _obj: 'set',
      _target: [{ _ref: 'color', _property: 'foregroundColor' }],
      to: { _obj: 'RGBColor', red: 255, green: 255, blue: 255 }
    }
  ]);
}

// RE: Tẩy lông / dọn tóc con (Dust & Scratches on stamped layer + black mask for targeted brushing).
async function runRE() {
  requireRgbDocument();
  await runModal('SCCTLM_Foto: Tẩy lông', async () => {
    await stampVisible('Tẩy lông');
    await batchPlay([
      {
        _obj: 'dustAndScratches',
        radius: 5,
        threshold: 10
      }
    ]);
    await addHiddenMaskAndBrush();
  });
  return 'SCCTLM_OK';
}

// TC: Màu da (non-destructive Selective Color adjustment balancing portrait reds/yellows).
async function runTC() {
  requireRgbDocument();
  await runModal('SCCTLM_Foto: Màu da', async () => {
    await batchPlay([
      {
        _obj: 'make',
        _target: [{ _ref: 'adjustmentLayer' }],
        using: {
          _obj: 'adjustmentLayer',
          name: 'Màu da',
          opacity: { _unit: 'percentUnit', _value: 55 },
          type: {
            _obj: 'selectiveColor',
            presetKind: { _enum: 'presetKindType', _value: 'presetKindCustom' },
            method: { _enum: 'correctionMethod', _value: 'relative' },
            colorCorrection: [
              {
                _obj: 'colorCorrection',
                colors: { _enum: 'colors', _value: 'reds' },
                cyan: { _unit: 'percentUnit', _value: -6 },
                magenta: { _unit: 'percentUnit', _value: 2 },
                yellowColor: { _unit: 'percentUnit', _value: -4 },
                black: { _unit: 'percentUnit', _value: -4 }
              },
              {
                _obj: 'colorCorrection',
                colors: { _enum: 'colors', _value: 'yellows' },
                cyan: { _unit: 'percentUnit', _value: 0 },
                magenta: { _unit: 'percentUnit', _value: -3 },
                yellowColor: { _unit: 'percentUnit', _value: -8 },
                black: { _unit: 'percentUnit', _value: -2 }
              }
            ]
          }
        }
      }
    ]);
  });
  return 'SCCTLM_OK';
}

// SH: Làm nét (High Pass 1.8px + Overlay blend mode at 65% opacity).
async function runSH() {
  requireRgbDocument();
  await runModal('SCCTLM_Foto: Làm nét', async () => {
    await stampVisible('Làm nét');
    await batchPlay([
      { _obj: 'highPass', radius: { _unit: 'pixelsUnit', _value: 1.8 } },
      {
        _obj: 'set',
        _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }],
        to: {
          _obj: 'layer',
          mode: { _enum: 'blendMode', _value: 'overlay' },
          opacity: { _unit: 'percentUnit', _value: 65 }
        }
      }
    ]);
  });
  return 'SCCTLM_OK';
}

module.exports = { runRE, runTC, runSH };
