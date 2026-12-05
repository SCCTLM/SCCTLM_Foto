// Clean-room UXP port of DS (Làm da) and SE (Tùy chỉnh: bán kính, chi tiết, bảo vệ vùng sáng).
'use strict';

const { batchPlay, requireRgbDocument, runModal, stampVisible } = require('./ps-utils.js');

const DEFAULT_SETTINGS = {
  radius: 9,
  detail: 3,
  highlightProtect: 40,
  opacity: 75
};

let currentSettings = { ...DEFAULT_SETTINGS };

function clamp(v, min, max, fallback) {
  const n = Number(v);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function getSettings() {
  return { ...currentSettings };
}

function setSettings(next) {
  if (!next || typeof next !== 'object') return getSettings();
  currentSettings = {
    radius: clamp(next.radius, 1, 40, currentSettings.radius),
    detail: clamp(next.detail, 0.5, 10, currentSettings.detail),
    highlightProtect: clamp(next.highlightProtect, 0, 100, currentSettings.highlightProtect),
    opacity: clamp(next.opacity, 10, 100, currentSettings.opacity)
  };
  return getSettings();
}

// Non-destructive frequency-separation skin retouch (low-frequency smooth + high-frequency texture preservation).
async function applySkinToActiveDocument(opts) {
  const cfg = setSettings(opts || currentSettings);

  // 1. Low-frequency smooth layer
  await stampVisible('Làm mịn da');
  await batchPlay([
    {
      _obj: 'surfaceBlur',
      radius: { _unit: 'pixelsUnit', _value: cfg.radius },
      threshold: Math.round(12 + cfg.radius * 1.1)
    },
    {
      _obj: 'set',
      _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }],
      to: {
        _obj: 'layer',
        opacity: { _unit: 'percentUnit', _value: cfg.opacity }
      }
    }
  ]);

  // 2. High-frequency texture detail layer (High Pass + Linear Light)
  await stampVisible('Chi tiết da');
  await batchPlay([
    {
      _obj: 'highPass',
      radius: { _unit: 'pixelsUnit', _value: cfg.detail }
    },
    {
      _obj: 'set',
      _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }],
      to: {
        _obj: 'layer',
        mode: { _enum: 'blendMode', _value: 'linearLight' },
        opacity: { _unit: 'percentUnit', _value: Math.round(35 + (cfg.highlightProtect * 0.35)) }
      }
    }
  ]);
}

async function runDS(settingsOverride) {
  requireRgbDocument();
  await runModal('SCCTLM_Foto: Làm da', async () => {
    await applySkinToActiveDocument(settingsOverride);
  });
  return 'SCCTLM_OK';
}

async function runSE(settingsJson) {
  if (settingsJson) {
    const parsed = typeof settingsJson === 'string' ? JSON.parse(settingsJson) : settingsJson;
    setSettings(parsed);
  }
  return 'SCCTLM_OK';
}

module.exports = {
  DEFAULT_SETTINGS,
  getSettings,
  setSettings,
  applySkinToActiveDocument,
  runDS,
  runSE
};
