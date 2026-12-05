// UXP port of Brush Lab (size, hardness, color, opacity, pen pressure), Eyedropper, Rim Light, and bundled .atn actions.
'use strict';

const { getPs, batchPlay, hexToRgb, runModal, createAppToken } = require('./ps-utils.js');

async function setBrushSizeHardness(size, hardness) {
  await runModal('SCCTLM_Foto: Chỉnh cọ', async () => {
    await batchPlay([
      {
        _obj: 'set',
        _target: [{ _ref: 'brush', _enum: 'ordinal', _value: 'targetEnum' }],
        to: {
          _obj: 'brush',
          diameter: { _unit: 'pixelsUnit', _value: Number(size) },
          hardness: { _unit: 'percentUnit', _value: Number(hardness) }
        }
      }
    ]);
  }, { suspendHistory: false });
  return 'SCCTLM_OK';
}

async function getBrushSizeHardness() {
  const res = await batchPlay([
    { _obj: 'get', _target: [{ _property: 'currentToolOptions' }, { _ref: 'application', _enum: 'ordinal', _value: 'targetEnum' }] }
  ]);
  const brush = res && res[0] && res[0].currentToolOptions && res[0].currentToolOptions.brush;
  const size = brush && brush.diameter ? Math.round(brush.diameter._value || 80) : 80;
  const hard = brush && brush.hardness ? Math.round(brush.hardness._value || 20) : 20;
  return `${size},${hard}`;
}

async function setForegroundHex(hex) {
  const rgb = hexToRgb(hex);
  await runModal('SCCTLM_Foto: Đổi màu cọ', async () => {
    await batchPlay([
      {
        _obj: 'set',
        _target: [{ _ref: 'color', _property: 'foregroundColor' }],
        to: { _obj: 'RGBColor', red: rgb.red, green: rgb.green, blue: rgb.blue }
      }
    ]);
  }, { suspendHistory: false });
  return 'SCCTLM_OK';
}

async function getForegroundHex() {
  const { app } = getPs();
  const fg = app.foregroundColor && app.foregroundColor.rgb;
  if (!fg) return '#ffffff';
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return '#' + toHex(fg.red) + toHex(fg.green) + toHex(fg.blue);
}

async function setBrushOpacity(opacity) {
  await runModal('SCCTLM_Foto: Độ mờ cọ', async () => {
    await batchPlay([
      {
        _obj: 'set',
        _target: [{ _ref: 'paintbrushTool' }],
        to: { _obj: 'currentToolOptions', opacity: Math.max(1, Math.min(100, Math.round(Number(opacity)))) }
      }
    ]);
  }, { suspendHistory: false });
  return 'SCCTLM_OK';
}

async function setupPenPressure() {
  await runModal('SCCTLM_Foto: Pen Pressure', async () => {
    await batchPlay([
      { _obj: 'select', _target: [{ _ref: 'paintbrushTool' }] },
      {
        _obj: 'set',
        _target: [{ _ref: 'brush', _enum: 'ordinal', _value: 'targetEnum' }],
        to: {
          _obj: 'brush',
          useTipDynamics: true,
          sizeDynamics: { _obj: 'brushDynamics', bVTy: 2 },
          angleDynamics: { _obj: 'brushDynamics', bVTy: 2 },
          roundnessDynamics: { _obj: 'brushDynamics', bVTy: 2 }
        }
      }
    ]);
  }, { suspendHistory: false });
  return 'SCCTLM_OK';
}

async function setRimLightColor(hex) {
  const { app } = getPs();
  if (!app.documents.length) return 'SCCTLM_NO_DOCUMENT';
  const rgb = hexToRgb(hex);
  await runModal('SCCTLM_Foto: Màu Rim Light', async () => {
    await batchPlay([
      {
        _obj: 'set',
        _target: [{ _ref: 'contentLayer', _name: 'Color' }],
        to: { _obj: 'solidColorLayer', color: { _obj: 'RGBColor', red: rgb.red, green: rgb.green, blue: rgb.blue } }
      }
    ]);
  });
  return 'SCCTLM_OK';
}

async function ensureAndPlayAction(spec, play) {
  const [atnFile, setName, actionName] = String(spec || '').split('\t');
  if (!atnFile || !setName || !actionName) throw new Error('Action spec không hợp lệ');
  const { app } = getPs();
  const hasSet = app.actionTree.some((s) => s.name === setName);
  await runModal('SCCTLM_Foto: Action ' + actionName, async () => {
    if (!hasSet) {
      const token = await createAppToken('presets/' + atnFile);
      await batchPlay([{ _obj: 'open', null: { _path: token, _kind: 'local' } }]);
    }
    if (play) {
      await batchPlay([{ _obj: 'play', _target: [{ _ref: 'action', _name: actionName }, { _ref: 'actionSet', _name: setName }] }]);
    }
  });
  return hasSet && !play ? 'SCCTLM_EXISTS' : 'SCCTLM_OK';
}

async function selectEyedropper() {
  await runModal('SCCTLM_Foto: Hút màu', async () => {
    await batchPlay([{ _obj: 'select', _target: [{ _ref: 'eyedropperTool' }] }]);
  }, { suspendHistory: false });
  return 'SCCTLM_OK';
}

module.exports = {
  setBrushSizeHardness,
  getBrushSizeHardness,
  setForegroundHex,
  getForegroundHex,
  setBrushOpacity,
  setupPenPressure,
  setRimLightColor,
  ensureAndPlayAction,
  selectEyedropper
};
