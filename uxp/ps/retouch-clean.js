// UXP port of the 14 clean-room retouch commands (10 doa + WT, DB, LS, BTNPFSD2) using non-destructive batchPlay layers.
'use strict';

const { batchPlay, requireRgbDocument, runModal, stampVisible } = require('./ps-utils.js');

async function addBlackMask() {
  await batchPlay([
    { _obj: 'make', new: { _class: 'channel' }, at: { _ref: 'channel', _enum: 'channel', _value: 'mask' }, using: { _enum: 'userMaskEnabled', _value: 'hideAll' } }
  ]);
}

async function selectPaintBrushWhite() {
  await batchPlay([
    { _obj: 'select', _target: [{ _ref: 'paintbrushTool' }] },
    { _obj: 'set', _target: [{ _ref: 'color', _property: 'foregroundColor' }], to: { _obj: 'RGBColor', red: 255, green: 255, blue: 255 } }
  ]);
}

async function makeCurvesLayer(name, points, blendMode, opacity, hideMask) {
  await batchPlay([
    {
      _obj: 'make',
      _target: [{ _ref: 'adjustmentLayer' }],
      using: {
        _obj: 'adjustmentLayer',
        name,
        opacity: { _unit: 'percentUnit', _value: opacity },
        mode: { _enum: 'blendMode', _value: blendMode || 'normal' },
        type: {
          _obj: 'curves',
          presetKind: { _enum: 'presetKindType', _value: 'presetKindCustom' },
          adjustment: [
            {
              _obj: 'curvesAdjustment',
              channel: { _ref: 'channel', _enum: 'channel', _value: 'composite' },
              curve: points.map(([h, v]) => ({ _obj: 'paint', horizontal: h, vertical: v }))
            }
          ]
        }
      }
    }
  ]);
  if (hideMask) {
    await batchPlay([
      { _obj: 'invert' }
    ]);
    await selectPaintBrushWhite();
  }
}

async function makeHueSatLayer(name, hue, sat, light, opacity, hideMask) {
  await batchPlay([
    {
      _obj: 'make',
      _target: [{ _ref: 'adjustmentLayer' }],
      using: {
        _obj: 'adjustmentLayer',
        name,
        opacity: { _unit: 'percentUnit', _value: opacity },
        type: {
          _obj: 'hueSaturation',
          presetKind: { _enum: 'presetKindType', _value: 'presetKindCustom' },
          colorize: false,
          adjustment: [{ _obj: 'hueSatAdjustmentV2', hue, saturation: sat, lightness: light }]
        }
      }
    }
  ]);
  if (hideMask) {
    await batchPlay([{ _obj: 'invert' }]);
    await selectPaintBrushWhite();
  }
}

async function makeSolidBlendLayer(name, rgb, blendMode, opacity, hideMask) {
  await batchPlay([
    {
      _obj: 'make',
      _target: [{ _ref: 'contentLayer' }],
      using: {
        _obj: 'contentLayer',
        name,
        opacity: { _unit: 'percentUnit', _value: opacity },
        mode: { _enum: 'blendMode', _value: blendMode },
        type: { _obj: 'solidColorLayer', color: { _obj: 'RGBColor', red: rgb[0], green: rgb[1], blue: rgb[2] } }
      }
    }
  ]);
  if (hideMask) {
    await batchPlay([{ _obj: 'invert' }]);
    await selectPaintBrushWhite();
  }
}

async function makeGrainLayer(name, amount, monochromatic) {
  await batchPlay([
    { _obj: 'make', _target: [{ _ref: 'layer' }], using: { _obj: 'layer', name, mode: { _enum: 'blendMode', _value: 'overlay' }, fillNeutral: true, opacity: { _unit: 'percentUnit', _value: 45 } } },
    { _obj: 'addNoise', distribution: { _enum: 'distribution', _value: 'gaussianDistribution' }, noise: { _unit: 'percentUnit', _value: amount }, monochromatic }
  ]);
}

const DOA_HANDLERS = {
  // Son môi
  ZCZQ: () => makeSolidBlendLayer('Son môi', [195, 42, 62], 'softLight', 45, true),
  // Highlight
  GGXS: () => makeCurvesLayer('Highlight', [[0, 0], [128, 152], [255, 255]], 'luminosity', 70, true),
  // Lông mi
  JMXS: () => makeCurvesLayer('Lông mi', [[0, 0], [128, 96], [255, 255]], 'multiply', 65, true),
  // Phủ phấn
  TJSH: () => makeSolidBlendLayer('Phủ phấn', [224, 130, 136], 'softLight', 30, true),
  // Trắng da
  MBPF: () => makeCurvesLayer('Trắng da', [[0, 0], [116, 138], [255, 255]], 'normal', 65, false),
  // Hạt phim
  MLXG: () => makeGrainLayer('Hạt phim', 4.5, true),
  // Bóng mắt
  TJYY: () => makeSolidBlendLayer('Bóng mắt', [92, 64, 54], 'multiply', 35, true),
  // Hào quang
  CGYSB: async () => {
    await stampVisible('Hào quang');
    await batchPlay([
      { _obj: 'gaussianBlur', radius: { _unit: 'pixelsUnit', _value: 28 } },
      { _obj: 'set', _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }], to: { _obj: 'layer', mode: { _enum: 'blendMode', _value: 'screen' }, opacity: { _unit: 'percentUnit', _value: 32 } } }
    ]);
  },
  // Hạt thô
  mcwl: () => makeGrainLayer('Hạt thô', 8.0, true),
  // Chấm
  sfb: () => makeGrainLayer('Hoa văn chấm', 6.0, false)
};

const EXT_HANDLERS = {
  // Trắng răng
  WT: () => makeHueSatLayer('Trắng răng', 0, -45, 18, 85, true),
  // Đánh khối (Dodge & Burn 50% gray softLight)
  DB: async () => {
    await batchPlay([
      { _obj: 'make', _target: [{ _ref: 'layer' }], using: { _obj: 'layer', name: 'Đánh khối (D&B)', mode: { _enum: 'blendMode', _value: 'softLight' }, fillNeutral: true } }
    ]);
    await selectPaintBrushWhite();
  },
  // Làm mịn cục bộ
  LS: async () => {
    await stampVisible('Làm mịn da');
    await batchPlay([
      { _obj: 'surfaceBlur', radius: { _unit: 'pixelsUnit', _value: 8 }, threshold: 18 },
      { _obj: 'set', _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }], to: { _obj: 'layer', opacity: { _unit: 'percentUnit', _value: 65 } } }
    ]);
    await addBlackMask();
    await selectPaintBrushWhite();
  },
  // Màu tổng (skin tone harmonization)
  BTNPFSD2: () => makeHueSatLayer('Màu da tổng', 0, -10, 6, 60, false)
};

async function runDoa(name) {
  const fn = DOA_HANDLERS[name];
  if (!fn) throw new Error('Missing command: ' + name);
  requireRgbDocument();
  await runModal('SCCTLM_Foto: ' + name, fn);
  return 'SCCTLM_OK';
}

async function runCleanExt(name) {
  const fn = EXT_HANDLERS[name];
  if (!fn) return null;
  requireRgbDocument();
  await runModal('SCCTLM_Foto: ' + name, fn);
  return 'SCCTLM_OK';
}

module.exports = {
  DOA_NAMES: Object.keys(DOA_HANDLERS),
  CLEAN_EXT_NAMES: Object.keys(EXT_HANDLERS),
  runDoa,
  runCleanExt
};
