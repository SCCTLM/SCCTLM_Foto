/* Lõi tính toán lưới bố cục (GridEngine) & gợi ý thông minh (GridSuggest) cho SCCTLM_Foto.
   Hỗ trợ DPI của tài liệu Photoshop (px/mm/cm/in/pt), 7 loại lưới, bleed và kiểm tra hợp lệ. */
(function (root, factory) {
    'use strict';
    var api = factory();
    if (typeof module === 'object' && module && module.exports) module.exports = api;
    root.GridEngine = api.GridEngine;
    root.GridSuggest = api.GridSuggest;
})(typeof window !== 'undefined' ? window : globalThis, function () {
    'use strict';

    var PHI = 0.6180339887;
    var EPS = 0.001;
    var MAX_LINES = 2000;
    var VALID_ACTIONS = {
        info: 1, apply: 1, clear: 1, applyLayout: 1,
        readText: 1, selectionSize: 1, resizeArtboards: 1, setColorSpace: 1
    };

    function normDpi(dpi) {
        var d = +dpi;
        return isFinite(d) && d > 0 ? d : 72;
    }

    function unitFactor(unit, dpi) {
        var d = normDpi(dpi);
        if (unit === 'px') return 1;
        if (unit === 'in') return d;
        if (unit === 'mm') return d / 25.4;
        if (unit === 'cm') return d / 2.54;
        if (unit === 'pt') return d / 72;
        return 1;
    }

    function toPx(v, unit, dpi) { return (+v || 0) * unitFactor(unit, dpi); }
    function fromPx(v, unit, dpi) { return (+v || 0) / unitFactor(unit, dpi); }
    function clampInt(v, lo, hi) { v = Math.round(+v || 0); return v < lo ? lo : v > hi ? hi : v; }
    function round(v) { return Math.round(v * 1000) / 1000; }

    function tracks(start, len, n, g) {
        var out = [];
        var size = (len - g * (n - 1)) / n;
        for (var i = 0; i < n; i += 1) {
            var a = start + i * (size + g);
            out.push([a, a + size]);
        }
        return out;
    }

    function build(spec, ab) {
        spec = spec || {};
        ab = ab || {};
        var u = spec.unit || 'px';
        var dpi = normDpi(ab.dpi || spec.dpi);
        var W = +ab.width || 0;
        var H = +ab.height || 0;
        var mg = typeof spec.margin === 'object' && spec.margin !== null
            ? spec.margin
            : { top: spec.margin, right: spec.margin, bottom: spec.margin, left: spec.margin };
        var m = {
            top: toPx(mg.top, u, dpi),
            right: toPx(mg.right, u, dpi),
            bottom: toPx(mg.bottom, u, dpi),
            left: toPx(mg.left, u, dpi)
        };
        var inner = { x: m.left, y: m.top, w: W - m.left - m.right, h: H - m.top - m.bottom };
        var g = Math.max(0, toPx(spec.gutter, u, dpi));
        var cols = clampInt(spec.columns, 1, 48);
        var rows = clampInt(spec.rows, 1, 48);
        var type = spec.type || 'columns';
        var res = {
            lines: [],
            rects: [],
            cells: [],
            inner: inner,
            errors: [],
            artboard: { width: W, height: H, dpi: dpi }
        };
        var seenV = {};
        var seenH = {};

        function addV(x, kind) {
            var k = Math.round(x * 100);
            if (seenV[k] || x < -EPS || x > W + EPS) return;
            seenV[k] = 1;
            res.lines.push({ x1: round(x), y1: 0, x2: round(x), y2: round(H), kind: kind });
        }
        function addH(y, kind) {
            var k = Math.round(y * 100);
            if (seenH[k] || y < -EPS || y > H + EPS) return;
            seenH[k] = 1;
            res.lines.push({ x1: 0, y1: round(y), x2: round(W), y2: round(y), kind: kind });
        }

        if (W <= 0 || H <= 0 || inner.w <= 0 || inner.h <= 0 || m.top < 0 || m.left < 0 || m.right < 0 || m.bottom < 0) {
            res.errors.push({ key: 'errMargin' });
            return res;
        }
        var useCols = type === 'columns' || type === 'modular';
        var useRows = type === 'rows' || type === 'modular';
        if (useCols && inner.w - g * (cols - 1) <= cols * EPS) {
            res.errors.push({
                key: 'errGutter',
                axis: 'x',
                max: Math.floor(fromPx(inner.w / Math.max(1, cols - 1), u, dpi) * 10) / 10
            });
            return res;
        }
        if (useRows && inner.h - g * (rows - 1) <= rows * EPS) {
            res.errors.push({
                key: 'errGutter',
                axis: 'y',
                max: Math.floor(fromPx(inner.h / Math.max(1, rows - 1), u, dpi) * 10) / 10
            });
            return res;
        }

        addV(inner.x, 'margin');
        addV(inner.x + inner.w, 'margin');
        addH(inner.y, 'margin');
        addH(inner.y + inner.h, 'margin');

        var cx = [[inner.x, inner.x + inner.w]];
        var cy = [[inner.y, inner.y + inner.h]];
        var i, j, t;

        if (useCols) {
            cx = tracks(inner.x, inner.w, cols, g);
            for (i = 0; i < cx.length; i += 1) { addV(cx[i][0], 'col'); addV(cx[i][1], 'col'); }
        }
        if (useRows) {
            cy = tracks(inner.y, inner.h, rows, g);
            for (i = 0; i < cy.length; i += 1) { addH(cy[i][0], 'row'); addH(cy[i][1], 'row'); }
        }
        if (type === 'baseline') {
            var lead = toPx(spec.baseline, spec.baselineUnit || 'pt', dpi);
            if (lead < 1) {
                res.errors.push({ key: 'errBaseline' });
                res.lines = [];
                return res;
            }
            for (t = inner.y; t <= inner.y + inner.h + EPS && res.lines.length < MAX_LINES; t += lead) addH(t, 'base');
        }
        if (type === 'thirds') {
            for (i = 1; i < 3; i += 1) {
                addV(inner.x + inner.w * i / 3, 'aux');
                addH(inner.y + inner.h * i / 3, 'aux');
            }
        }
        if (type === 'phi') {
            addV(inner.x + inner.w * (1 - PHI), 'aux');
            addV(inner.x + inner.w * PHI, 'aux');
            addH(inner.y + inner.h * (1 - PHI), 'aux');
            addH(inner.y + inner.h * PHI, 'aux');
        }
        if (type === 'center') {
            addV(inner.x + inner.w / 2, 'aux');
            addH(inner.y + inner.h / 2, 'aux');
        }

        for (i = 0; i < cx.length; i += 1) {
            for (j = 0; j < cy.length; j += 1) {
                res.cells.push({
                    x: round(cx[i][0]),
                    y: round(cy[j][0]),
                    w: round(cx[i][1] - cx[i][0]),
                    h: round(cy[j][1] - cy[j][0])
                });
            }
        }

        var b = toPx(spec.bleed, u, dpi);
        if (b > 0) {
            res.rects.push({ x: round(-b), y: round(-b), w: round(W + 2 * b), h: round(H + 2 * b), kind: 'bleed' });
        }

        return res;
    }

    function validateAction(action, payload) {
        if (typeof action !== 'string' || !Object.prototype.hasOwnProperty.call(VALID_ACTIONS, action)) {
            return { ok: false, error: 'Invalid layout grid action' };
        }
        if (action === 'info') return { ok: true };
        if (action === 'clear') {
            if (payload !== undefined && !Array.isArray(payload)) return { ok: false, error: 'Invalid clear indices' };
            return { ok: true };
        }
        if (action === 'apply') {
            if (!Array.isArray(payload) || !payload.length || payload.length > 50) return { ok: false, error: 'Invalid apply jobs' };
            return { ok: true };
        }
        if (action === 'applyLayout') {
            if (!payload || typeof payload !== 'object' || !Array.isArray(payload.blocks) || !payload.blocks.length || payload.blocks.length > 80) {
                return { ok: false, error: 'Invalid layout payload' };
            }
            return { ok: true };
        }
        if (action === 'resizeArtboards') {
            if (!payload || typeof payload !== 'object') return { ok: false, error: 'Invalid resize payload' };
            var hasIds = Array.isArray(payload.ids) && payload.ids.length > 0 && payload.ids.length <= 50;
            var hasItems = Array.isArray(payload.items) && payload.items.length > 0 && payload.items.length <= 50;
            if (!hasIds && !hasItems) return { ok: false, error: 'Invalid resize payload' };
            return { ok: true };
        }
        if (action === 'setColorSpace') {
            if (!payload || (payload.space !== 'RGB' && payload.space !== 'CMYK')) {
                return { ok: false, error: 'Invalid color space' };
            }
            return { ok: true };
        }
        return { ok: true };
    }

    var GridEngine = {
        build: build,
        toPx: toPx,
        fromPx: fromPx,
        toPt: toPx,
        fromPt: fromPx,
        normDpi: normDpi,
        validateAction: validateAction
    };

    function r05(v) { return Math.max(0.5, Math.round(v * 2) / 2); }
    function r1(v) { return Math.max(1, Math.round(v)); }

    function classify(ab, rgb) {
        var ratio = ab.height / Math.max(1, ab.width);
        var shape = ratio > 1.15 ? 'portrait' : ratio < 0.87 ? 'landscape' : 'square';
        return { kind: rgb ? 'screen' : 'print', shape: shape };
    }

    function makeSug(id, type, extra, base) {
        var s = { type: type, unit: base.unit, columns: 4, rows: 6, gutter: base.gutter, margin: base.margin, bleed: 0, baseline: 12 };
        for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) s[k] = extra[k];
        return { id: id, spec: s };
    }

    function suggest(ab, rgb) {
        var c = classify(ab, rgb);
        var dpi = normDpi(ab.dpi);
        var out, base;
        if (c.kind === 'print') {
            var shortMm = fromPx(Math.min(ab.width, ab.height), 'mm', dpi);
            base = { unit: 'mm', margin: r05(shortMm * 0.0715), gutter: r05(shortMm * 0.024) };
            if (c.shape === 'portrait') {
                out = [
                    makeSug('p-catalog', 'modular', { columns: 4, rows: 6 }, base),
                    makeSug('p-magazine', 'columns', { columns: 12, gutter: r05(base.gutter * 0.8) }, base),
                    makeSug('p-cover', 'phi', {}, base)
                ];
            } else if (c.shape === 'landscape') {
                out = [
                    makeSug('p-brochure', 'modular', { columns: 6, rows: 4 }, base),
                    makeSug('p-spread', 'columns', { columns: 3 }, base),
                    makeSug('p-poster', 'thirds', {}, base)
                ];
            } else {
                out = [
                    makeSug('p-square', 'modular', { columns: 3, rows: 3 }, base),
                    makeSug('p-2col', 'columns', { columns: 2 }, base),
                    makeSug('p-sym', 'center', {}, base)
                ];
            }
        } else {
            var shortPx = Math.min(ab.width, ab.height);
            base = { unit: 'px', margin: r1(shortPx * 0.0556), gutter: r1(ab.width * 0.0125) };
            if (c.shape === 'landscape') {
                out = [
                    makeSug('s-web', 'columns', { columns: 12, margin: r1(ab.width * 0.05) }, base),
                    makeSug('s-slide', 'thirds', {}, base),
                    makeSug('s-dash', 'modular', { columns: 6, rows: 4 }, base)
                ];
            } else {
                out = [
                    makeSug('s-social', 'thirds', {}, base),
                    makeSug('s-carousel', 'columns', { columns: 3 }, base),
                    makeSug('s-logo', 'center', {}, base)
                ];
            }
        }
        return { kind: c.kind, shape: c.shape, items: out };
    }

    var GridSuggest = { suggest: suggest, classify: classify };
    return { GridEngine: GridEngine, GridSuggest: GridSuggest };
});
