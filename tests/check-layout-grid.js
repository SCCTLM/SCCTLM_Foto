// Run: node tests/check-layout-grid.js
// Verifies GridEngine (7 types, DPI units, bleed, error guards), GridSuggest,
// LayoutAuto (generate + exportBlocks pixel coordinates), panel.js CEP/UXP bridge, and UXP dispatcher routing.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const { GridEngine, GridSuggest } = require(path.join(root, 'src/app/js/layout-grid-engine.js'));
const ChuMau = require(path.join(root, 'src/app/js/layout-sample-text.js'));
const LayoutAuto = require(path.join(root, 'src/app/js/layout-auto.js'));

// 1. DPI-aware unit conversion (72 DPI vs 300 DPI)
assert.ok(Math.abs(GridEngine.toPx(1, 'in', 72) - 72) < 0.001, '1in at 72dpi = 72px');
assert.ok(Math.abs(GridEngine.toPx(1, 'in', 300) - 300) < 0.001, '1in at 300dpi = 300px');
assert.ok(Math.abs(GridEngine.toPx(25.4, 'mm', 300) - 300) < 0.01, '25.4mm at 300dpi = 300px');
assert.ok(Math.abs(GridEngine.fromPx(300, 'mm', 300) - 25.4) < 0.01, '300px at 300dpi = 25.4mm');
assert.ok(Math.abs(GridEngine.toPx(72, 'pt', 300) - 300) < 0.01, '72pt at 300dpi = 300px');

// 2. All 7 grid types + bleed + error guards
const abScreen = { width: 1080, height: 1350, dpi: 72 };
for (const type of ['columns', 'rows', 'modular', 'baseline', 'thirds', 'phi', 'center']) {
    const res = GridEngine.build({
        type, unit: 'px', columns: 4, rows: 6, gutter: 20, margin: 60, bleed: 10, baseline: 16
    }, abScreen);
    assert.equal(res.errors.length, 0, type + ' builds cleanly');
    assert.ok(res.lines.length >= 4, type + ' emits guide lines');
    assert.equal(res.rects.length, 1, type + ' emits bleed rect');
    assert.equal(res.rects[0].x, -10, type + ' bleed x = -10');
    assert.equal(res.rects[0].w, 1100, type + ' bleed w = 1100');
}

const errMargin = GridEngine.build({ type: 'columns', unit: 'px', columns: 4, gutter: 10, margin: 600 }, abScreen);
assert.equal(errMargin.errors[0].key, 'errMargin', 'oversized margin flagged');

const errGutter = GridEngine.build({ type: 'columns', unit: 'px', columns: 4, gutter: 500, margin: 40 }, abScreen);
assert.equal(errGutter.errors[0].key, 'errGutter', 'oversized gutter flagged');

const errBase = GridEngine.build({ type: 'baseline', unit: 'px', margin: 40, baseline: 0 }, abScreen);
assert.equal(errBase.errors[0].key, 'errBaseline', 'zero baseline flagged');

// 3. GridSuggest (screen RGB vs print CMYK)
const sugRgb = GridSuggest.suggest(abScreen, true);
assert.equal(sugRgb.kind, 'screen');
assert.equal(sugRgb.shape, 'portrait');
assert.equal(sugRgb.items.length, 3);
assert.equal(sugRgb.items[0].spec.unit, 'px');

const sugPrint = GridSuggest.suggest({ width: 2480, height: 3508, dpi: 300 }, false);
assert.equal(sugPrint.kind, 'print');
assert.equal(sugPrint.items[0].spec.unit, 'mm');
assert.ok(sugPrint.items[0].spec.margin >= 10 && sugPrint.items[0].spec.margin <= 25, 'A4 300dpi margin ~15mm');

// 4. LayoutAuto generation + exportBlocks pixel coordinates
const gridSpec = { type: 'modular', unit: 'px', columns: 4, rows: 6, gutter: 20, margin: 60, bleed: 0, baseline: 12 };
const gridRes = GridEngine.build(gridSpec, abScreen);
const mg = LayoutAuto.moduleGrid({ ab: { w: 1080, h: 1350, dpi: 72 }, spec: gridSpec, res: gridRes }, GridEngine);
assert.equal(mg.cx.length, 4);
assert.equal(mg.cy.length, 6);

const textBank = ChuMau.pick(() => 0.1);
assert.ok(textBank.title && textBank.sapo, 'ChuMau returns Vietnamese sample text');

const lay = LayoutAuto.generate(mg, LayoutAuto.ARCH[0], 42, { imgs: 3, ws: 15 });
assert.ok(lay.blocks.length >= 4, 'archetype generates blocks');

const expText = LayoutAuto.exportBlocks(mg, lay, textBank, false);
assert.equal(expText.archName, LayoutAuto.ARCH[0].name);
assert.ok(expText.blocks.some((b) => b.kind === 'text' && b.text === textBank.title), 'text mode exports title text layer');
assert.ok(expText.blocks.some((b) => b.kind === 'image'), 'text mode exports image placeholder');
for (const b of expText.blocks) {
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && b.w > 0 && b.h > 0, 'valid finite pixel rect');
    assert.ok(b.x >= -1 && b.y >= -1 && b.x + b.w <= 1085 && b.y + b.h <= 1355, 'block stays aligned to artboard bounds');
}

const expBlock = LayoutAuto.exportBlocks(mg, lay, textBank, true);
assert.ok(expBlock.blocks.every((b) => b.kind !== 'text'), 'block mode exports pure color/image blocks');

// 5. panel.js scctlmFotoLayoutGrid CEP & UXP bridge routing
const calls = [];
const alerts = [];
const panelCtx = {
    JSON, alert: (m) => alerts.push(m), SystemPath: { EXTENSION: 0 },
    GridEngine,
    document: { querySelectorAll: () => [], body: { classList: { add() {}, remove() {} } } },
    location: { reload() {} }
};
panelCtx.window = panelCtx;
panelCtx.CSInterface = function () {
    this.getSystemPath = () => 'D:/SCCTLM_Foto';
    this.evalScript = (code, cb) => calls.push({ code, cb });
};
vm.runInNewContext(fs.readFileSync(path.join(root, 'src/app/js/panel.js'), 'utf8'), panelCtx);
calls[0].cb('SCCTLM_READY');
calls.pop().cb('SCCTLM_OK'); // BUGFIX

let infoReply = null;
panelCtx.scctlmFotoLayoutGrid('info', null, (r) => { infoReply = r; });
assert.match(calls[calls.length - 1].code, /\$\._ext_LAYOUTGRID\.info\(\)/, 'CEP info calls _ext_LAYOUTGRID.info()');
calls.pop().cb('{"ok":true,"dpi":72}');
assert.equal(infoReply, '{"ok":true,"dpi":72}', 'info returns raw JSON without swallowing');
assert.equal(alerts.length, 0, 'info never pops error alert');

let badReply = null;
panelCtx.scctlmFotoLayoutGrid('evilAction', null, (r) => { badReply = r; });
assert.equal(badReply.ok, false, 'invalid action rejected before evalScript');

let protoReply = null;
panelCtx.scctlmFotoLayoutGrid('toString', null, (r) => { protoReply = r; });
assert.equal(protoReply.ok, false, 'Object.prototype property rejected before evalScript');

// 5b. UXP callback bridge routing (scctlmFotoHost.isUxp = true)
const uxpCalls = [];
panelCtx.scctlmFotoHost = {
    isUxp: true,
    run: (kind, name, arg, cb) => { uxpCalls.push({ kind, name, arg }); cb('{"ok":true,"dpi":144}'); }
};
let uxpInfo = null;
panelCtx.scctlmFotoLayoutGrid('info', null, (r) => { uxpInfo = r; });
assert.equal(uxpCalls.length, 1);
assert.equal(uxpCalls[0].kind, 'layoutgrid');
assert.equal(uxpCalls[0].name, 'info');
assert.equal(uxpInfo, '{"ok":true,"dpi":144}', 'UXP callback bridge returns JSON without throwing');

// 5c. CEP JSX has zero eval() calls
const jsxSrc = fs.readFileSync(path.join(root, 'src/app/jsx/layout-grid.jsx'), 'utf8');
assert.doesNotMatch(jsxSrc, /\beval\s*\(/, 'layout-grid.jsx must never call eval()');

// 6. UXP dispatcher routes layoutgrid
const dispatcherSrc = fs.readFileSync(path.join(root, 'uxp/ps/dispatcher.js'), 'utf8');
assert.match(dispatcherSrc, /kind === 'layoutgrid'/, 'UXP dispatcher handles layoutgrid');
assert.ok(fs.existsSync(path.join(root, 'uxp/ps/layout-grid.js')), 'uxp/ps/layout-grid.js exists');

console.log('check-layout-grid: OK');
