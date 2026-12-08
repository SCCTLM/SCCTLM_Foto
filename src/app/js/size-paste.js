/* Bộ phân tích kích thước tiếng Việt (Smart Paste) cho tab Artboard -> Tài liệu của SCCTLM_Foto.
   Port từ SCCTLM_Vector, mở rộng hỗ trợ DPI Photoshop (giới hạn 300.000 px) và đơn vị px/mm/cm/m/in/pt. */
(function (root) {
    'use strict';

    var UNIT_RE = '(mm|cm|m(?![a-zà-ỹ])|met|mét|px|pt|inch|in(?![a-zà-ỹ])|")?';
    var NUM_VN = '(\\d+\\s*m\\s*\\d{1,3}(?!\\d|[.,]\\d)(?!\\s*(?:mm|cm|m\\b)))';
    var NUM = '(\\d+(?:[.,]\\d+)?)';
    var VAL = '(?:' + NUM_VN + '|' + NUM + ')\\s*' + UNIT_RE;
    var PAIR = new RegExp(VAL + '\\s*(?:x|×|\\*)\\s*' + VAL, 'gi');
    var KW_W = '(?:chiều\\s*ngang|chiều\\s*rộng|chiều\\s*dài|ngang|rộng|dài|\\bw\\b|\\br\\b|\\bd\\b)';
    var KW_H = '(?:chiều\\s*cao|chiều\\s*dọc|cao|dọc|\\bh\\b|\\bc\\b)';
    var KW = new RegExp(KW_W + '\\s*[:=]?\\s*' + VAL + '[\\s\\S]{0,30}?' + KW_H + '\\s*[:=]?\\s*' + VAL, 'i');
    var MONEY_AFTER = /^\s*(?:đ|đồng|vnđ|vnd|k\b|tr\b|triệu|nghìn|ngàn|usd|\$)/i;

    var MAX_PX = 300000;

    function normDpi(dpi) {
        var d = +dpi;
        return isFinite(d) && d > 0 ? d : 72;
    }

    function pxPerUnit(unit, dpi) {
        var d = normDpi(dpi);
        if (unit === 'px') return 1;
        if (unit === 'in') return d;
        if (unit === 'mm') return d / 25.4;
        if (unit === 'cm') return d / 2.54;
        if (unit === 'm') return (d * 100) / 2.54;
        if (unit === 'pt') return d / 72;
        return 1;
    }

    function toPx(v, unit, dpi) { return (+v || 0) * pxPerUnit(unit, dpi); }
    function fromPx(v, unit, dpi) { return (+v || 0) / pxPerUnit(unit, dpi); }

    function normUnit(u) {
        if (!u) return '';
        u = u.toLowerCase();
        if (u === 'met' || u === 'mét') return 'm';
        if (u === 'inch' || u === '"') return 'in';
        return u;
    }

    function numOf(vn, plain, unit, defaultUnit) {
        if (vn) {
            var m = /^(\d+)\s*m\s*(\d+)$/i.exec(vn.replace(/\s+/g, ''));
            return { v: parseFloat(m[1] + '.' + m[2]), unit: 'm' };
        }
        var s = plain;
        var effUnit = unit || defaultUnit || 'px';
        if (/^\d{1,3}[.,]\d{3}$/.test(s) && (effUnit === 'mm' || effUnit === 'px')) {
            return { v: parseFloat(s.replace(/[.,]/, '')), unit: unit };
        }
        return { v: parseFloat(s.replace(',', '.')), unit: unit };
    }

    function round(n) { return Math.round(n * 1000) / 1000; }

    function make(g, at, defaultUnit, dpi) {
        var u1 = normUnit(g[2]), u2 = normUnit(g[5]);
        var a = numOf(g[0], g[1], u1, defaultUnit), b = numOf(g[3], g[4], u2, defaultUnit);
        var ua = a.unit || b.unit, ub = b.unit || a.unit;

        var w = a.v, h = b.v, unit = ua || defaultUnit || 'px';
        if (ua && ub && ua !== ub) {
            var d = normDpi(dpi);
            var F = { mm: 1, cm: 10, m: 1000, 'in': 25.4, pt: 25.4 / 72, px: 25.4 / d };
            unit = F[ua] <= F[ub] ? ua : ub;
            w = a.v * F[ua] / F[unit];
            h = b.v * F[ub] / F[unit];
        }
        if (!(w > 0) || !(h > 0) || !isFinite(w) || !isFinite(h)) return null;
        return { w: round(w), h: round(h), unit: unit, at: at };
    }

    function parse(text, defaultUnit, dpi) {
        var src = String(text == null ? '' : text).replace(/[\u00a0\u2009\u202f]/g, ' ');
        var out = [], seen = {}, m;
        function push(c, raw) {
            if (!c) return;
            var k = c.w + '|' + c.h + '|' + c.unit;
            if (seen[k]) return;
            seen[k] = 1;
            c.text = raw.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
            out.push(c);
        }
        PAIR.lastIndex = 0;
        while ((m = PAIR.exec(src)) !== null) {
            var after = src.substring(m.index + m[0].length);
            if (MONEY_AFTER.test(after) && !m[6]) continue;
            var before = src.substring(Math.max(0, m.index - 1), m.index);
            if (/[\d.,]/.test(before)) continue;
            push(make([m[1], m[2], m[3], m[4], m[5], m[6]], m.index, defaultUnit, dpi), m[0]);
        }
        if (!out.length) {
            m = KW.exec(src);
            if (m) push(make([m[1], m[2], m[3], m[4], m[5], m[6]], m.index, defaultUnit, dpi), m[0]);
        }
        out.sort(function (a, b) { return a.at - b.at; });
        return out;
    }

    function tooBig(c, dpi) {
        if (!c) return false;
        return toPx(c.w, c.unit, dpi) > MAX_PX || toPx(c.h, c.unit, dpi) > MAX_PX;
    }

    function fmt(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }
    function label(c) { return fmt(c.w) + ' × ' + fmt(c.h) + ' ' + c.unit; }

    var api = { parse: parse, tooBig: tooBig, label: label, fmt: fmt, toPx: toPx, fromPx: fromPx, MAX_PX: MAX_PX };
    if (typeof module === 'object' && module && module.exports) module.exports = api;
    root.SizePaste = api;
}(typeof window !== 'undefined' ? window : globalThis));
