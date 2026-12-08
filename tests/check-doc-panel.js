// Run: node tests/check-doc-panel.js
// Verifies Artboard -> Tài liệu (SizePaste Vietnamese parser, DPI conversion, orientation/resize/colorSpace actions),
// #ab2-fit (Fit to Selection), and #lg-auto-textbar (Read Artboard Text) across CEP and UXP.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const SizePaste = require(path.join(root, 'src/app/js/size-paste.js'));
const { GridEngine } = require(path.join(root, 'src/app/js/layout-grid-engine.js'));

// 1. Vietnamese Smart Paste parsing
const p1 = SizePaste.parse('In bạt 2m4 x 1m2, giá 2x500k');
assert.equal(p1.length, 1, 'ignores currency pair 2x500k');
assert.equal(p1[0].w, 2.4);
assert.equal(p1[0].h, 1.2);
assert.equal(p1[0].unit, 'm');

const p2 = SizePaste.parse('rộng 70cm, cao 30cm');
assert.equal(p2.length, 1);
assert.equal(p2[0].w, 70);
assert.equal(p2[0].h, 30);
assert.equal(p2[0].unit, 'cm');

const p3 = SizePaste.parse('1m x 50cm');
assert.equal(p3.length, 1);
assert.equal(p3[0].unit, 'cm');
assert.equal(p3[0].w, 100);
assert.equal(p3[0].h, 50);

const p4 = SizePaste.parse('1080x1350', 'px');
assert.equal(p4.length, 1);
assert.equal(p4[0].w, 1080);
assert.equal(p4[0].h, 1350);
assert.equal(p4[0].unit, 'px');

const pMixed300 = SizePaste.parse('1000px x 10cm', 'px', 300);
assert.equal(pMixed300.length, 1);
assert.equal(pMixed300[0].unit, 'px');
assert.ok(Math.abs(pMixed300[0].h - 1181.102) < 0.1, '10cm at 300dpi converts to ~1181.1px');

const pMeters = SizePaste.parse('1.250 x 0.500', 'm');
assert.equal(pMeters[0].w, 1.25, '3-decimal meters not treated as thousand separator');

// 2. DPI-aware px conversion & Photoshop 300,000 px limit
assert.ok(Math.abs(SizePaste.toPx(2.54, 'cm', 300) - 300) < 0.01, '2.54cm at 300dpi = 300px');
assert.equal(SizePaste.tooBig({ w: 1000, h: 1000, unit: 'px' }, 72), false);
assert.equal(SizePaste.tooBig({ w: 400000, h: 1000, unit: 'px' }, 72), true);

// 3. Action validation for new Artboard actions
assert.equal(GridEngine.validateAction('readText', null).ok, true);
assert.equal(GridEngine.validateAction('selectionSize', null).ok, true);
assert.equal(GridEngine.validateAction('resizeArtboards', { ids: [1], widthPx: 1080, heightPx: 1350 }).ok, true);
assert.equal(GridEngine.validateAction('resizeArtboards', { items: [{ id: 1, widthPx: 1080, heightPx: 1920 }] }).ok, true);
assert.equal(GridEngine.validateAction('resizeArtboards', { ids: [] }).ok, false);
assert.equal(GridEngine.validateAction('setColorSpace', { space: 'CMYK' }).ok, true);
assert.equal(GridEngine.validateAction('setColorSpace', { space: 'LAB' }).ok, false);

// 4. HTML markup & CEP/UXP parity checks
const html = fs.readFileSync(path.join(root, 'src/app/index.html'), 'utf8');
for (const id of [
    'ab2-fit', 'lg-auto-textbar', 'lg-auto-pullText', 'lg-auto-clearText',
    'doc-card', 'doc-artboards', 'ds-units', 'doc-size-input', 'ds-paste',
    'orient-portrait', 'orient-landscape', 'orient-square', 'color-mode-rgb', 'color-mode-cmyk'
]) {
    assert.ok(html.includes('id="' + id + '"'), 'index.html contains #' + id);
}
assert.match(html, /data-sub="doc"/, 'Artboard has 3rd subtab Tài liệu');

const jsx = fs.readFileSync(path.join(root, 'src/app/jsx/layout-grid.jsx'), 'utf8');
const uxp = fs.readFileSync(path.join(root, 'uxp/ps/layout-grid.js'), 'utf8');
for (const fn of ['readText', 'selectionSize', 'resizeArtboards', 'setColorSpace']) {
    assert.ok(jsx.includes(fn), 'CEP layout-grid.jsx implements ' + fn);
    assert.ok(uxp.includes("'" + fn + "'"), 'UXP layout-grid.js implements ' + fn);
}

console.log('check-doc-panel: OK');
