/* Dàn trang tự động (22 archetype) cho tab Lưới trong SCCTLM_Foto (port từ SCCTLM_Vector + xuất khối pixel áp vào Photoshop). */
(function (root) {
    'use strict';

    var NS = 'http://www.w3.org/2000/svg';
    var W = 595;
    var PH = 842;
    var LEAD = 14;
    var DATE = '12.12 — 31.12.2026';

    var PAL = { lime: '#B8EE8A', ink: '#1F1E1D', purple: '#D984F7', cyan: '#64D5F0', salmon: '#EB947F' };
    var ROLE = { title: PAL.salmon, date: PAL.salmon, sapo: PAL.cyan, body: PAL.lime, image: PAL.purple };
    var NEUTRAL = { bg: PAL.ink, bgCross: '#3d3b39', band: '#e9e6e3', bar: PAL.ink, blockBg: '#3a3836', blockCross: '#b05fd6', blockBand: '#e9e6e3' };
    var IMG = { fill: '#ecc4fb', cross: '#c47ae6', cap: '#7d6a86' };

    function blk(type, x, y, w, h, f) {
        var o = { type: type, x: x, y: y, w: Math.max(1, w), h: Math.max(1, h) };
        if (f) for (var k in f) if (Object.prototype.hasOwnProperty.call(f, k)) o[k] = f[k];
        return o;
    }
    function T(x, y, w, h, f) { return blk('title', x, y, w, h, f); }
    function S(x, y, w, h, f) { return blk('sapo', x, y, w, h, f); }
    function D(x, y, w, h, f) { return blk('date', x, y, w, h, f); }
    function B(x, y, w, h, f) { return blk('body', x, y, w, h, f); }
    function I(x, y, w, h, f) { return blk('image', x, y, w, h, f); }
    function BG() { return { type: 'bg', x: 0, y: 0, w: 1, h: 1, free: true }; }
    function BAR() { return { type: 'bar', x: 0, y: 0, w: 1, h: 1, free: true }; }
    function BAND(y, h) { return { type: 'band', x: 0, y: y, w: 1, h: Math.max(1, h), free: true }; }
    function H(R, f) { return Math.max(0, Math.min(R - 1, Math.round(f * R))); }

    var ARCH = [
        { id: 'fourc', g: 'comp', name: 'Four Corners', img: 0.4, tip: 'Chữ neo 4 góc, hình giữa', b: function (C, R) {
            var cw = Math.max(1, Math.floor(C / 3)), iw = Math.max(1, C - 2 * cw);
            return [T(0, 0, cw, 2), D(C - cw, 0, cw, 1), I(cw, 1, iw, R - 2), S(0, R - 2, cw, 2), B(C - cw, R - 3, cw, 3)];
        } },
        { id: 'diag', g: 'comp', name: 'Diagonal', img: 0.5, tip: 'Hai khối chính theo đường chéo', b: function (C, R) {
            var hw = Math.ceil(C / 2), rh = Math.ceil(R / 2);
            return [I(C - hw, 0, hw, rh), I(0, R - rh, hw, rh), T(0, 0, C - hw, 2), S(0, 2, C - hw, 1), B(hw, rh, C - hw, R - rh - 1), D(hw, R - 1, C - hw, 1)];
        } },
        { id: 'topbot', g: 'comp', name: 'Top–Bottom Split', img: 0.45, tip: 'Hình một nửa, chữ nửa kia', b: function (C, R) {
            var rh = Math.max(1, Math.round(R * 0.48)), hw = Math.ceil(C / 2);
            return [I(0, 0, C, rh), T(0, rh, C, 2), S(0, rh + 2, hw, 1), B(hw, rh + 2, C - hw, R - rh - 2), D(0, R - 1, hw, 1)];
        } },
        { id: 'leftright', g: 'comp', name: 'Left–Right Split', img: 0.5, tip: 'Chia đôi dọc, đối thoại / so sánh', b: function (C, R) {
            var lw = Math.max(1, Math.floor(C / 2));
            return [I(lw, 0, C - lw, R), T(0, 0, lw, 2), S(0, 2, lw, 1), B(0, 3, lw, Math.max(1, R - 4)), D(0, R - 1, lw, 1)];
        } },
        { id: 'centered', g: 'comp', name: 'Centered', img: 0.4, tip: 'Chủ thể giữa, đối xứng, trang trọng', b: function (C, R) {
            var m = C >= 4 ? 1 : 0;
            return [T(0, 0, C, 2, { center: true }), I(m, 2, C - 2 * m, R - 4), S(m, R - 2, C - 2 * m, 1, { center: true }), D(0, R - 1, C, 1, { center: true })];
        } },
        { id: 'scatter', g: 'comp', name: 'Scattered', img: 0.3, fill: true, rand: true, tip: 'Rải tự do, vui mắt', b: function (C, R, rnd, n) {
            var out = [T(rnd() < 0.5 ? 0 : Math.floor(C / 3), H(R, rnd() * 0.3), Math.ceil(C / 2), 2), S(Math.floor(rnd() * Math.max(1, C - 2)), H(R, 0.3 + rnd() * 0.2), Math.min(2, C), 1)];
            for (var i = 0; i < n; i += 1) { var w = rnd() < 0.5 ? 1 : Math.min(2, C); out.push(I(Math.floor(rnd() * Math.max(1, C - w + 1)), Math.floor(rnd() * Math.max(1, R - w + 1)), w, w, { round: rnd() < 0.5 })); }
            out.push(D(0, R - 1, Math.ceil(C / 2), 1));
            return out;
        } },
        { id: 'enclosed', g: 'comp', name: 'Enclosed', img: 0.45, tip: 'Chữ bao quanh một hình', b: function (C, R) {
            return [T(0, 0, C, 1, { center: true }), I(1, 1, Math.max(1, C - 2), Math.max(1, R - 2), { round: true }), B(0, 1, 1, Math.max(1, R - 2)), B(C - 1, 1, 1, Math.max(1, R - 2)), D(0, R - 1, C, 1, { center: true })];
        } },
        { id: 'curve', g: 'comp', name: 'Curve (S-path)', img: 0.4, curve: true, tip: 'Khối nối theo đường S dẫn mắt', b: function (C, R) {
            var cw = Math.max(1, Math.ceil(C / 3));
            return [I(0, 0, cw, H(R, 0.3) || 1), T(cw, H(R, 0.12), Math.max(1, C - cw), 1), I(C - 2 * cw > 0 ? C - 2 * cw : 0, H(R, 0.3), Math.min(C, 2 * cw), H(R, 0.25) || 1),
                S(0, H(R, 0.6), Math.min(C, 2 * cw), 1), I(0, H(R, 0.7), Math.min(C, 2 * cw), H(R, 0.2) || 1), B(Math.min(C - 1, 2 * cw), H(R, 0.7), Math.max(1, C - 2 * cw), H(R, 0.25) || 1)];
        } },
        { id: 'composite', g: 'comp', name: 'Composite', img: 0.45, tip: 'Kết hợp nhiều kiểu trong một trang', b: function (C, R) {
            var tw = Math.max(1, Math.ceil(C * 2 / 3)), r6 = H(R, 0.62);
            return [T(0, 0, tw, 2), S(0, 2, tw, 1), I(tw, 0, Math.max(1, C - tw), r6), I(0, r6, C, Math.max(1, R - r6 - 1)), B(0, 3, tw, Math.max(1, r6 - 3)), D(0, R - 1, C, 1)];
        } },
        { id: 'masthead', g: 'poster', name: 'Masthead', img: 0.3, fill: true, rand: true, tip: 'Tiêu đề rộng hết khổ trên cùng, ảnh nhỏ rải theo module', b: function (C, R, rnd, n) {
            var out = [T(0, 0, C, 2, { bleed: false })];
            for (var i = 0; i < n; i += 1) out.push(I(Math.floor(rnd() * C), 2 + Math.floor(rnd() * Math.max(1, R - 4)), 1, rnd() < 0.5 ? 1 : 2));
            out.push(D(0, R - 1, C, 1));
            return out;
        } },
        { id: 'typebottom', g: 'poster', name: 'Type Bottom', img: 0, tip: 'Chữ nhỏ chia cột ở trên, tiêu đề lớn ở dưới', b: function (C, R) {
            var hw = Math.ceil(C / 2);
            return [S(0, 0, hw, 2), B(hw, 0, Math.max(1, C - hw), 2), T(0, Math.max(0, R - 4), C, 3), D(0, R - 1, C, 1)];
        } },
        { id: 'fullbleed', g: 'poster', name: 'Full Bleed + Columns', img: 1, tip: 'Ảnh tràn trang, chữ nhỏ vài cột ở góc', b: function (C, R) {
            var tw = Math.max(1, Math.ceil(C / 3));
            return [BG(), T(0, H(R, 0.42), C, 2), B(0, 0, tw, 2), B(C - tw, Math.max(0, R - 3), tw, 2), D(0, R - 1, Math.ceil(C / 2), 1)];
        } },
        { id: 'edgetitle', g: 'poster', name: 'Edge Title', img: 0.45, tip: 'Tiêu đề xoay dọc theo mép, ảnh nửa trên', b: function (C, R) {
            var r5 = H(R, 0.5) || 1;
            return [T(C - 1, 0, 1, R, { rotate: true }), I(0, 0, Math.max(1, C - 1), r5), S(0, r5, Math.max(1, C - 1), 1), B(0, r5 + 1, Math.max(1, C - 1), Math.max(1, R - r5 - 2)), D(0, R - 1, Math.max(1, C - 1), 1)];
        } },
        { id: 'splithalf', g: 'poster', name: 'Split Half', img: 0.5, tip: 'Ảnh nửa trên, nửa dưới thoáng, ngày ở chân', b: function (C, R) {
            var r5 = H(R, 0.5) || 1;
            return [I(0, 0, C, r5), T(0, 0, Math.ceil(C * 2 / 3), 1, { box: false }), D(0, r5, Math.ceil(C / 3), 1), S(0, Math.max(0, R - 2), Math.ceil(C * 2 / 3), 2)];
        } },
        { id: 'stagger', g: 'poster', name: 'Staggered Stack', img: 0, tip: 'Các dòng tiêu đề so le theo cột', b: function (C, R) {
            var y = H(R, 0.22);
            return [S(0, 0, Math.ceil(C / 2), 1), T(0, y, C, Math.min(4, Math.max(1, R - y - 2)), { stagger: true }), B(C - Math.ceil(C / 3), Math.min(R - 2, y + 4), Math.ceil(C / 3), 1), D(0, Math.max(0, R - 2), Math.ceil(C / 3), 2)];
        } },
        { id: 'bleedtype', g: 'poster', name: 'Oversized Bleed Type', img: 0, tip: 'Chữ lớn tràn mép, một cột chữ nhỏ', b: function (C, R) {
            var hw = Math.ceil(C / 2);
            return [S(hw, 0, Math.max(1, C - hw), 2), D(hw, 2, Math.max(1, C - hw), 1), T(0, Math.max(0, R - 4), C, Math.min(4, R), { bleed: true })];
        } },
        { id: 'staircase', g: 'poster', name: 'Staircase Boxes', img: 1, tip: 'Hộp chữ to dần xếp bậc thang trên ảnh', b: function (C, R) {
            var x = Math.max(0, C - 3);
            return [BG(), D(C - 1, H(R, 0.45), 1, 1, { box: true }), S(Math.max(0, C - 2), H(R, 0.55), Math.min(2, C), 1, { box: true }), T(x, H(R, 0.68), Math.min(3, C), 2, { box: true })];
        } },
        { id: 'vstrips', g: 'poster', name: 'Vertical Strips', img: 1, tip: 'Các dải chữ dọc so le trên ảnh tràn', b: function (C, R) {
            var out = [BG()];
            for (var i = 0; i < Math.min(4, C); i += 1) {
                var y = i % 2 ? H(R, 0.2) : 0, h = Math.max(2, H(R, 0.8));
                out.push(i === 1 ? T(i, y, 1, h, { rotate: true }) : (i === 0 ? D(i, y, 1, h, { rotate: true }) : S(i, y, 1, h, { rotate: true })));
            }
            return out;
        } },
        { id: 'spine', g: 'poster', name: 'Spine Bar', img: 1, tip: 'Dải màu dọc mép gáy, tiêu đề đè ảnh', b: function (C, R) {
            return [BG(), BAR(), T(0, H(R, 0.42), C, 2), S(0, Math.min(R - 1, H(R, 0.42) + 2), Math.ceil(C / 2), 1), I(0, Math.max(0, R - 2), 1, 2)];
        } },
        { id: 'threeband', g: 'book', name: 'Three-band', img: 0, tip: 'Dải màu trên + dưới, tên ở dải trắng giữa', b: function (C, R) {
            var b = Math.max(1, H(R, 0.3));
            return [BAND(0, b), S(0, 0, C, 1, { center: true }), T(0, b, C, Math.max(1, R - 2 * b), { center: true }), BAND(Math.max(0, R - b), b), D(0, R - 1, C, 1, { center: true })];
        } },
        { id: 'marber', g: 'book', name: 'Marber Grid', img: 0.75, tip: 'Dải chữ trên cùng + vùng hình lớn', b: function (C, R) {
            return [S(0, 0, C, 1), T(0, 1, C, 1), I(0, 2, C, Math.max(1, R - 2))];
        } },
        { id: 'icon', g: 'book', name: 'Central Icon', img: 0.15, tip: 'Một biểu tượng giữa nền trơn', b: function (C, R) {
            var w = Math.max(1, Math.round(C / 3)), h = Math.max(1, Math.round(R / 4));
            return [T(0, H(R, 0.08), C, 2, { center: true }), I(Math.floor((C - w) / 2), H(R, 0.4), w, h, { round: true }), D(0, R - 1, C, 1, { center: true })];
        } }
    ];

    function rng(seed) {
        var s = seed >>> 0;
        return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    }

    function hasCols(t) { return t === 'columns' || t === 'modular'; }
    function hasRows(t) { return t === 'rows' || t === 'modular'; }

    function moduleGrid(d, engine) {
        var E = engine || root.GridEngine;
        var ab = d.ab;
        var s = d.spec;
        var dpi = ab.dpi || 72;
        var k = ab.w / 595;
        var inner = d.res.inner;
        var gut = Math.max(0, E.toPx(+s.gutter || 0, s.unit, dpi)) / k;
        var ix = inner.x / k, iy = inner.y / k, iw = inner.w / k, ih = inner.h / k;
        var C = hasCols(s.type) ? s.columns : 4;
        C = Math.max(2, Math.min(12, C));
        var colW = (iw - gut * (C - 1)) / C;
        if (colW <= 4) { gut = 0; colW = iw / C; }
        var R = hasRows(s.type) ? s.rows : Math.round((ih + gut) / (colW + gut));
        R = Math.max(4, Math.min(12, R));
        var rowH = (ih - gut * (R - 1)) / R;
        if (rowH <= 4) rowH = ih / R;
        var cx = [], cy = [], i;
        for (i = 0; i < C; i += 1) cx.push(ix + i * (colW + gut));
        for (i = 0; i < R; i += 1) cy.push(iy + i * (rowH + gut));
        return { cx: cx, cy: cy, colW: colW, rowH: rowH, inner: { x: ix, y: iy, w: iw, h: ih }, k: k, H: ab.h / k };
    }

    function generate(g, arch, seed, opts) {
        opts = opts || {};
        var imgs = opts.imgs === undefined ? 3 : opts.imgs;
        var ws = opts.ws === undefined ? 15 : opts.ws;
        var locked = opts.locked || [];
        var rnd = rng(seed);
        var C = g.cx.length, Rw = g.cy.length, occ = [], i, j;
        for (i = 0; i < C; i += 1) { occ.push([]); for (j = 0; j < Rw; j += 1) occ[i].push(false); }
        function fits(b) {
            if (b.x < 0 || b.y < 0 || b.x + b.w > C || b.y + b.h > Rw) return false;
            for (var a = b.x; a < b.x + b.w; a += 1) for (var c = b.y; c < b.y + b.h; c += 1) if (occ[a][c]) return false;
            return true;
        }
        function take(b) { for (var a = b.x; a < b.x + b.w; a += 1) for (var c = b.y; c < b.y + b.h; c += 1) occ[a][c] = true; }
        var out = [];
        locked.forEach(function (b) { var c = Object.assign({}, b, { locked: true }); if (fits(c)) { take(c); out.push(c); } });
        var mirror = !arch.noMirror && rnd() < 0.4;
        arch.b(C, Rw, rnd, imgs).forEach(function (b0) {
            var b = Object.assign({}, b0);
            if (b.free) { out.push(b); return; }
            b.w = Math.min(b.w, C); b.h = Math.min(b.h, Rw);
            b.x = Math.max(0, Math.min(C - b.w, b.x)); b.y = Math.max(0, Math.min(Rw - b.h, b.y));
            if (mirror) b.x = C - b.x - b.w;
            if (out.some(function (o) { return o.locked && o.type === b.type && (b.type === 'title' || b.type === 'sapo' || b.type === 'date'); })) return;
            if (fits(b)) { take(b); out.push(b); }
        });
        if (mirror) out.forEach(function (b) { if (b.type === 'bar') b.right = true; });
        var total = C * Rw, freeCells = 0;
        if (arch.fill) {
            for (i = 0; i < C; i += 1) for (j = 0; j < Rw; j += 1) if (!occ[i][j]) freeCells += 1;
            var need = Math.max(0, freeCells - Math.round(total * ws / 100)), cols = [];
            for (i = 0; i < C; i += 1) cols.push(i);
            cols.sort(function () { return rnd() - 0.5; });
            for (var k = 0; k < cols.length && need > 0; k += 1) {
                for (j = 0; j < Rw && need > 0; j += 1) {
                    if (occ[cols[k]][j]) continue;
                    var e = j;
                    while (e + 1 < Rw && !occ[cols[k]][e + 1] && e + 1 - j + 1 <= need) e += 1;
                    var bb = B(cols[k], j, 1, e - j + 1);
                    take(bb); out.push(bb); need -= e - j + 1; j = e;
                }
            }
        }
        var img = 0, used = 0;
        out.forEach(function (b) {
            if (b.type === 'bg') img = total;
            else if (!b.free) { used += b.w * b.h; if (b.type === 'image') img += b.w * b.h; }
        });
        var hasBg = out.some(function (b) { return b.type === 'bg'; });
        return { arch: arch, blocks: out, imgPct: Math.round(Math.min(1, img / total) * 100), wsPct: hasBg ? 0 : Math.round((1 - used / total) * 100), mirror: mirror };
    }

    function rectOf(g, b) {
        var x = g.cx[b.x], y = g.cy[b.y];
        return { x: x, y: y, w: g.cx[b.x + b.w - 1] + g.colW - x, h: g.cy[b.y + b.h - 1] + g.rowH - y };
    }

    function r1(v) { return Math.round(v * 10) / 10; }

    /* Xuất danh sách khối theo tọa độ pixel thật trên artboard để Photoshop dựng layer bám đúng lưới. */
    function exportBlocks(g, lay, textBank, blockMode) {
        var order = { bg: 0, band: 1, bar: 2, image: 3, body: 4, sapo: 5, date: 6, title: 7 };
        var blocks = lay.blocks.slice().sort(function (a, b) { return order[a.type] - order[b.type]; });
        var hasBg = blocks.some(function (b) { return b.type === 'bg'; });
        var text = textBank || { title: 'Tiêu đề chính', sapo: 'Đoạn mô tả ngắn theo lưới bố cục.', caption: 'Chú thích ảnh' };
        var k = g.k;
        var abW = 595 * k;
        var abH = g.H * k;
        var out = [];
        var imgIndex = 0;

        blocks.forEach(function (b) {
            if (b.type === 'bg') {
                out.push({ kind: 'bg', name: 'Nền ảnh', x: 0, y: 0, w: r1(abW), h: r1(abH), color: blockMode ? NEUTRAL.blockBg : NEUTRAL.bg });
                return;
            }
            if (b.type === 'band') {
                var by = g.cy[b.y], bh = g.cy[b.y + b.h - 1] + g.rowH - by;
                out.push({ kind: 'band', name: 'Dải màu', x: 0, y: r1(by * k), w: r1(abW), h: r1(bh * k), color: blockMode ? NEUTRAL.blockBand : NEUTRAL.band });
                return;
            }
            if (b.type === 'bar') {
                var bw = 595 * 0.035;
                out.push({ kind: 'bar', name: 'Thanh gáy', x: r1((b.right ? 595 - bw : 0) * k), y: 0, w: r1(bw * k), h: r1(abH), color: blockMode ? NEUTRAL.blockBand : NEUTRAL.bar });
                return;
            }
            var r = rectOf(g, b);
            if (b.bleed) { r.x = 0; r.w = 595; r.h += g.rowH * 0.4; }
            var px = { x: r1(r.x * k), y: r1(r.y * k), w: r1(Math.max(4, r.w * k)), h: r1(Math.max(4, r.h * k)) };

            if (blockMode) {
                out.push({
                    kind: b.type === 'image' ? 'image' : 'block',
                    role: b.type,
                    name: b.type === 'image' ? ('Khối ảnh ' + (++imgIndex)) : ('Khối ' + b.type),
                    x: px.x, y: px.y, w: px.w, h: px.h,
                    color: ROLE[b.type] || PAL.cyan,
                    round: !!b.round
                });
                return;
            }
            if (b.type === 'image') {
                imgIndex += 1;
                out.push({
                    kind: 'image',
                    name: 'Khung ảnh ' + imgIndex,
                    x: px.x, y: px.y, w: px.w, h: px.h,
                    color: IMG.fill,
                    round: !!b.round
                });
                return;
            }
            var content = b.type === 'title' ? text.title
                : (b.type === 'sapo' ? text.sapo
                    : (b.type === 'date' ? DATE : text.sapo + ' ' + text.caption));
            var baseFs = b.type === 'title' ? Math.min(r.h * 0.34, r.w / 8.5)
                : (b.type === 'date' ? Math.max(9, Math.min(15, r.w / 10))
                    : (b.type === 'sapo' ? Math.max(8, Math.min(12, r.w / 15)) : 9.5));
            out.push({
                kind: 'text',
                role: b.type,
                name: b.type === 'title' ? 'Tiêu đề' : (b.type === 'sapo' ? 'Sapo' : (b.type === 'date' ? 'Ngày / Phụ đề' : 'Nội dung')),
                x: px.x, y: px.y, w: px.w, h: px.h,
                text: content,
                fontSizePx: r1(Math.max(10, baseFs * k)),
                color: b.box ? '#111111' : (hasBg ? '#FFFFFF' : '#111111'),
                boxColor: b.box ? '#FFFFFF' : '',
                center: !!b.center,
                bold: b.type === 'title' || b.type === 'date'
            });
        });

        return { archName: lay.arch.name, blocks: out };
    }

    var api = { ARCH: ARCH, moduleGrid: moduleGrid, generate: generate, exportBlocks: exportBlocks, getCurrentExport: function () { return null; } };
    if (typeof module === 'object' && module && module.exports) module.exports = api;
    root.LayoutAuto = api;

    if (typeof document === 'undefined') return;
    var ROOT = document.getElementById('lg-auto');
    if (!ROOT || !root.ChuMau) return;

    var $ = function (id) { return document.getElementById('lg-auto-' + id); };
    function el(tag, at, parent) {
        var e = document.createElementNS(NS, tag);
        for (var k in at) if (Object.prototype.hasOwnProperty.call(at, k)) e.setAttribute(k, at[k]);
        if (parent) parent.appendChild(e);
        return e;
    }

    var KEY = 'scctlm.foto.layoutauto.v1';
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
    var A = {
        open: saved.open === true,
        style: saved.style || 'free',
        imgs: saved.imgs === undefined ? 3 : saved.imgs,
        ws: 15,
        block: !!saved.block,
        customText: saved.customText && saved.customText.title ? saved.customText : null,
        seed: (Date.now() % 100000) + 1,
        sets: [],
        setIdx: -1,
        pick: 0,
        locked: [],
        on: {}
    };
    ARCH.forEach(function (a) { A.on[a.id] = true; });
    var STYLE = { free: { img: null }, image: { img: 0.6 }, balance: { img: 0.4 }, text: { img: 0.05 } };
    function persist() { try { localStorage.setItem(KEY, JSON.stringify({ open: A.open, style: A.style, imgs: A.imgs, block: A.block, customText: A.customText })); } catch (e) {} }
    function activeText() {
        if (A.customText) return A.customText;
        return (A.sets[A.setIdx] && A.sets[A.setIdx].text) || TEXT;
    }

    function pickArchs(n) {
        var list = ARCH.filter(function (a) { return A.on[a.id]; });
        if (!list.length) list = ARCH.slice();
        var t = (STYLE[A.style] || STYLE.free).img, rnd = rng(A.seed * 977), out = [];
        var w = list.map(function (a) { return t === null ? 1 : 1 / (0.12 + Math.abs(a.img - t)); });
        while (out.length < n && list.length) {
            var sum = w.reduce(function (s, v) { return s + v; }, 0), r = rnd() * sum, i = 0;
            for (; i < w.length - 1; i += 1) { r -= w[i]; if (r < 0) break; }
            out.push(list[i]); list.splice(i, 1); w.splice(i, 1);
        }
        return out;
    }

    var TEXT = { title: '', sapo: '', caption: '' };
    function wrap(grp, str, x, y, w, h, fs, weight, fill, lhMul, opt) {
        opt = opt || {};
        var words = String(str || '').split(' '), line = '', lines = [], maxCh = Math.max(3, Math.floor(w / (fs * 0.5)));
        words.forEach(function (wd) { if ((line + ' ' + wd).trim().length > maxCh) { lines.push(line.trim()); line = wd; } else line += ' ' + wd; });
        lines.push(line.trim());
        var lh = fs * (lhMul || 1.2), max = Math.max(1, Math.floor(h / lh));
        lines.slice(0, max).forEach(function (ln, k) {
            if (k === max - 1 && lines.length > max) ln = ln.replace(/\s*\S*$/, '') + '…';
            var tx = opt.center ? x + w / 2 : x + (opt.indent ? Math.min(w * 0.5, k * opt.indent) : 0);
            el('text', { x: tx, y: y + fs * 0.95 + k * lh, 'font-size': fs, 'font-weight': weight, fill: fill, 'text-anchor': opt.center ? 'middle' : 'start' }, grp).textContent = ln;
        });
    }
    function cross(grp, r, color, sw) {
        el('path', { d: 'M' + r.x + ' ' + r.y + 'L' + (r.x + r.w) + ' ' + (r.y + r.h) + 'M' + (r.x + r.w) + ' ' + r.y + 'L' + r.x + ' ' + (r.y + r.h), stroke: color, 'stroke-width': sw, fill: 'none' }, grp);
    }

    function drawLayout(svg, g, lay, big, mode) {
        var order = { bg: 0, band: 1, bar: 2, image: 3, body: 4, sapo: 5, date: 6, title: 7 };
        var blocks = lay.blocks.slice().sort(function (a, b) { return order[a.type] - order[b.type]; });
        var block = mode === 'block', hasBg = blocks.some(function (b) { return b.type === 'bg'; });
        var ink = hasBg && !block ? '#fff' : '#111';
        blocks.forEach(function (b) {
            var grp = el('g', {}, svg), r;
            if (b.type === 'bg') {
                r = { x: 0, y: 0, w: W, h: PH };
                el('rect', { x: 0, y: 0, width: W, height: PH, fill: block ? 'rgba(31,30,29,.18)' : NEUTRAL.bg }, grp);
                cross(grp, r, block ? NEUTRAL.blockCross : NEUTRAL.bgCross, big ? 1 : 2);
                return;
            }
            if (b.type === 'band') {
                var by = g.cy[b.y], bh = g.cy[b.y + b.h - 1] + g.rowH - by;
                el('rect', { x: 0, y: by, width: W, height: bh, fill: block ? NEUTRAL.blockBand : NEUTRAL.band }, grp);
                return;
            }
            if (b.type === 'bar') {
                el('rect', { x: b.right ? W - W * 0.035 : 0, y: 0, width: W * 0.035, height: PH, fill: block ? NEUTRAL.blockBand : NEUTRAL.bar }, grp);
                return;
            }
            r = rectOf(g, b);
            if (b.bleed) { r.x = 0; r.w = W; r.h += g.rowH * 0.4; }
            if (block) {
                el(b.round && b.type === 'image' ? 'ellipse' : 'rect', b.round && b.type === 'image' ? { cx: r.x + r.w / 2, cy: r.y + r.h / 2, rx: r.w / 2, ry: r.h / 2, fill: ROLE[b.type] } : { x: r.x, y: r.y, width: r.w, height: r.h, fill: ROLE[b.type], opacity: 0.92 }, grp);
                if (b.type === 'image') cross(grp, r, NEUTRAL.blockCross, big ? 0.8 : 1.6);
            } else if (b.type === 'image') {
                var capH = big ? 16 : 0, ir = { x: r.x, y: r.y, w: r.w, h: r.h - capH };
                if (b.round) el('ellipse', { cx: ir.x + ir.w / 2, cy: ir.y + ir.h / 2, rx: ir.w / 2, ry: ir.h / 2, fill: IMG.fill }, grp);
                else { el('rect', { x: ir.x, y: ir.y, width: ir.w, height: ir.h, fill: IMG.fill }, grp); cross(grp, ir, IMG.cross, big ? 1 : 2); }
                if (big) el('text', { x: r.x, y: r.y + r.h - 4, 'font-size': 7.5, fill: IMG.cap }, grp).textContent = TEXT.caption;
            } else if (!big) {
                var c = b.type === 'title' || b.type === 'date' ? PAL.salmon : (b.type === 'sapo' ? PAL.cyan : '#b9b6b2');
                if (b.box) el('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: '#fff' }, grp);
                if (b.rotate) el('rect', { x: r.x + r.w * 0.2, y: r.y, width: r.w * (b.type === 'title' ? 0.6 : 0.3), height: r.h, fill: c }, grp);
                else for (var yy = r.y + 6; yy < r.y + r.h - 4; yy += (b.type === 'title' ? 34 : 14)) el('rect', { x: r.x, y: yy, width: r.w * 0.9, height: b.type === 'title' ? 26 : 7, fill: c }, grp);
            } else {
                if (b.box) el('rect', { x: r.x - 3, y: r.y - 3, width: r.w + 6, height: r.h + 6, fill: '#fff' }, grp);
                var col = b.box ? '#111' : ink;
                var txt = b.type === 'title' ? TEXT.title : (b.type === 'sapo' ? TEXT.sapo : (b.type === 'date' ? DATE : ''));
                if (b.rotate) {
                    var rg = el('g', { transform: 'translate(' + r.x + ' ' + (r.y + r.h) + ') rotate(-90)' }, grp);
                    var fsr = b.type === 'title' ? Math.min(r.w * 0.62, (r.h * 1.1) / Math.max(6, (txt || '').length * 0.52)) : Math.min(r.w * 0.4, 13);
                    wrap(rg, txt || TEXT.sapo, 0, 0, r.h, r.w, fsr, b.type === 'title' ? 700 : 600, col, 1.05);
                } else if (b.type === 'title') {
                    var fs = b.bleed ? Math.min(r.h * 0.42, (2 * W * 1.1) / Math.max(6, txt.length * 0.55)) : (b.stagger ? Math.min(r.h / 4.2, r.w / 8) : Math.min(r.h * 0.36, r.w / 8.5));
                    wrap(grp, txt, r.x, r.y, r.w * (b.bleed ? 1.15 : 1), r.h, fs, 700, col, 1.02, { center: b.center, indent: b.stagger ? r.w * 0.17 : 0 });
                } else if (b.type === 'sapo' || b.type === 'date') {
                    wrap(grp, txt, r.x, r.y + 2, r.w, r.h - 2, b.type === 'date' ? Math.max(9, Math.min(15, r.w / 10)) : Math.max(8, Math.min(12, r.w / 16)), b.type === 'date' ? 700 : 600, b.box ? '#111' : (hasBg ? '#fff' : (b.type === 'date' ? '#111' : '#333')), 1.3, { center: b.center });
                } else {
                    for (var y2 = r.y + LEAD * 0.8; y2 < r.y + r.h - 2; y2 += LEAD) {
                        var lw = (y2 + LEAD >= r.y + r.h - 2) ? r.w * 0.55 : r.w * (0.9 + 0.1 * ((Math.round(y2) % 3) / 2));
                        el('rect', { x: r.x, y: y2 - 3, width: Math.min(r.w, lw), height: 3, fill: hasBg ? 'rgba(255,255,255,.75)' : '#9a9a9a', rx: 0.5 }, grp);
                    }
                }
            }
        });
    }

    var last = null, gridKey = '';
    function newSet(g) {
        var archs = pickArchs(3), out = [];
        archs.forEach(function (a, i) { out.push(generate(g, a, A.seed * 7919 + i * 131, { imgs: A.imgs, ws: A.ws, locked: A.locked })); });
        A.seed += 1;
        out.text = root.ChuMau.pick(Math.random);
        A.sets = A.sets.slice(0, A.setIdx + 1);
        A.sets.push(out);
        A.setIdx = A.sets.length - 1;
        A.pick = 0;
        if (A.sets.length > 30) { A.sets.shift(); A.setIdx -= 1; }
    }

    function drawInto(parent, g, lay, big, mode) {
        W = 595; PH = g.H; LEAD = Math.max(8, Math.min(16, g.rowH / 3));
        TEXT = activeText();
        var grp = el('g', { transform: 'scale(' + g.k + ')', 'class': 'lg-auto-layer' }, parent);
        drawLayout(grp, g, lay, big, mode);
        return grp;
    }

    function overlay() {
        if (!last || !A.open || !A.sets.length) return;
        var old = last.layer.querySelector('.lg-auto-layer');
        if (old) old.parentNode.removeChild(old);
        var g = moduleGrid(last);
        drawInto(last.layer, g, A.sets[A.setIdx][A.pick], true, A.block ? 'block' : 'text');
    }

    function thumbs() {
        var box = $('cands');
        if (!box) return;
        box.innerHTML = '';
        if (!last || !A.sets.length) return;
        var g = moduleGrid(last), set = A.sets[A.setIdx], ab = last.ab;
        set.forEach(function (lay, i) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'lg-auto-cand' + (i === A.pick ? ' on' : '');
            b.title = lay.arch.name + ' — ' + lay.arch.tip + ' · ảnh ' + lay.imgPct + '% · trắng ' + lay.wsPct + '%';
            var s = el('svg', { viewBox: '0 0 ' + ab.w + ' ' + ab.h, preserveAspectRatio: 'xMidYMid meet' });
            el('rect', { x: 0, y: 0, width: ab.w, height: ab.h, fill: '#fff' }, s);
            drawInto(s, g, lay, false, 'block');
            b.appendChild(s);
            var sm = document.createElement('small');
            sm.textContent = lay.arch.name;
            b.appendChild(sm);
            b.onclick = function () { A.pick = i; render(); };
            box.appendChild(b);
        });
    }

    function render() {
        ROOT.classList.toggle('closed', !A.open);
        $('head').setAttribute('aria-expanded', A.open ? 'true' : 'false');
        Array.prototype.forEach.call($('style').querySelectorAll('button'), function (b) {
            b.classList.toggle('on', b.getAttribute('data-s') === A.style);
        });
        $('imgN').textContent = A.imgs;
        $('block').checked = A.block;
        var set = A.sets[A.setIdx];
        $('sum').textContent = set ? set[A.pick].arch.name : '';
        $('cnt').textContent = A.sets.length ? (A.setIdx + 1) + '/' + A.sets.length : '';
        $('prev').disabled = A.setIdx <= 0;
        $('next').disabled = A.setIdx >= A.sets.length - 1;
        var curTxt = activeText();
        $('tag').textContent = curTxt && curTxt.title ? ((A.customText ? 'Từ artboard: ' : ('Chữ mẫu: ' + curTxt.groupName + ' · ')) + '“' + curTxt.title + '”') : '';
        if ($('tbBadge')) $('tbBadge').textContent = A.customText ? 'Từ artboard' : 'Chữ mẫu';
        if ($('clearText')) $('clearText').hidden = !A.customText;
        var applyBtn = $('apply');
        if (applyBtn) applyBtn.disabled = !(last && set);
        if (A.open) thumbs();
        if (last) {
            var old = last.layer.querySelector('.lg-auto-layer');
            if (old) old.parentNode.removeChild(old);
            overlay();
        }
        if (root.PanelFit && root.PanelFit.refit) root.PanelFit.refit();
    }

    function rollDice() {
        var btn = $('dice');
        if (!btn) return;
        btn.classList.remove('rolling');
        void btn.offsetWidth;
        btn.classList.add('rolling');
    }
    function regen() { if (!last) return; newSet(moduleGrid(last)); persist(); render(); }

    api.getCurrentExport = function () {
        if (!last || !A.sets.length) return null;
        var set = A.sets[A.setIdx];
        var g = moduleGrid(last);
        return exportBlocks(g, set[A.pick], activeText(), A.block);
    };

    document.addEventListener('layoutgrid-drawn', function (e) {
        last = e.detail;
        var g = moduleGrid(last), key = g.cx.length + 'x' + g.cy.length;
        if (key !== gridKey || !A.sets.length) {
            gridKey = key; A.sets = []; A.setIdx = -1; newSet(g); render(); return;
        }
        overlay();
        if (A.open && !$('cands').firstChild) thumbs();
    });

    function toggleOpen() { A.open = !A.open; persist(); render(); }
    $('head').addEventListener('click', toggleOpen);
    $('head').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleOpen(); } });
    $('style').addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button[data-s]') : null;
        if (b) { A.style = b.getAttribute('data-s'); regen(); }
    });
    $('imgMinus').onclick = function () { A.imgs = Math.max(0, A.imgs - 1); regen(); };
    $('imgPlus').onclick = function () { A.imgs = Math.min(8, A.imgs + 1); regen(); };
    $('block').onchange = function () { A.block = this.checked; persist(); render(); };
    $('dice').onclick = function () { rollDice(); regen(); };
    $('prev').onclick = function () { if (A.setIdx > 0) { A.setIdx -= 1; A.pick = 0; render(); } };
    $('next').onclick = function () { if (A.setIdx < A.sets.length - 1) { A.setIdx += 1; A.pick = 0; render(); } };
    function pullArtboardText() {
        if (!root.scctlmFotoLayoutGrid) return;
        var payload = last && last.ab ? { artboardId: last.ab.id || 0 } : null;
        root.scctlmFotoLayoutGrid('readText', payload, function (reply) {
            var r = reply;
            if (typeof reply === 'string') { try { r = JSON.parse(reply); } catch (e) { r = null; } }
            if (r && r.ok && r.title) {
                A.customText = { group: 'artboard', groupName: 'Artboard', title: r.title, sapo: r.sapo || r.title, caption: r.caption || '' };
                persist();
                render();
            } else if (root.scctlmFotoStatus) {
                root.scctlmFotoStatus('Không tìm thấy lớp chữ nào trên artboard đang chọn.', true);
            }
        });
    }
    if ($('pullText')) $('pullText').onclick = pullArtboardText;
    if ($('clearText')) $('clearText').onclick = function () { A.customText = null; persist(); render(); };
    if ($('apply')) {
        $('apply').onclick = function () {
            var exp = api.getCurrentExport();
            if (!exp) return;
            document.dispatchEvent(new CustomEvent('layoutauto-apply', { detail: exp }));
        };
    }
    render();
}(typeof window !== 'undefined' ? window : globalThis));
