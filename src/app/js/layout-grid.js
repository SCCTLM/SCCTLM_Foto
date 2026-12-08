/* Bộ điều khiển UI cho tab Lưới (Layout Grid) trong Artboard của SCCTLM_Foto.
   Port từ SCCTLM_Vector, thích ứng với Photoshop (DPI, artboard/canvas, CEP & UXP, Áp bố cục lên artboard). */
(function (root) {
    'use strict';

    var E = root.GridEngine;
    var G = root.GridSuggest;
    var ROOT = typeof document !== 'undefined' ? document.getElementById('lg-card') : null;
    if (!ROOT || !E || !G) return;

    var $ = function (id) { return document.getElementById('lg-' + id); };
    var NS = 'http://www.w3.org/2000/svg';
    var TYPES = ['columns', 'rows', 'modular', 'baseline', 'thirds', 'phi', 'center'];
    var STEP = { mm: 0.5, cm: 0.1, px: 1, pt: 1, 'in': 0.05 };
    var DEFAULT_SPEC = { type: 'columns', unit: 'px', columns: 4, rows: 6, gutter: 20, margin: 60, bleed: 0, baseline: 12 };

    var I18N = {
        print: 'In ấn', screen: 'Màn hình', portrait: 'dọc', landscape: 'ngang', square: 'vuông',
        sugFor: 'Gợi ý cho {what}', current: 'Lưới hiện tại', mine: 'Của tôi',
        use: 'Dùng', inUse: 'Đang dùng', edit: 'Chỉnh',
        thisAb: 'Artboard này', allAb: 'Tất cả ({n})',
        custom: 'Tự chỉnh thông số', back: 'Gợi ý',
        apply: 'Áp dụng', update: 'Cập nhật', clear: 'Xóa lưới', clearConfirm: 'Bấm lần nữa để xóa', save: 'Lưu',
        cols: 'cột', rows: 'hàng', gutter: 'Gutter', margin: 'Lề', bleed: 'Bleed', lead: 'Dòng',
        t_columns: 'Columns · lưới cột', t_rows: 'Rows · lưới hàng', t_modular: 'Modular · cột × hàng',
        t_baseline: 'Baseline · lưới dòng chữ', t_thirds: 'Rule of Thirds · chia 3',
        t_phi: 'Golden Ratio · tỉ lệ vàng', t_center: 'Center · trục giữa',
        'p-catalog': 'Modular 4 × 6|Catalog, trang nhiều ảnh',
        'p-magazine': '12 cột|Tạp chí, bố cục linh hoạt',
        'p-cover': 'Golden Ratio|Bìa sách, poster',
        'p-brochure': 'Modular 6 × 4|Brochure ngang, profile',
        'p-spread': '3 cột|Trang ngang, nhiều chữ',
        'p-poster': 'Rule of Thirds|Poster ngang có ảnh lớn',
        'p-square': 'Modular 3 × 3|Catalog vuông, lookbook',
        'p-2col': '2 cột|Trang vuông có chữ',
        'p-sym': 'Center|Bìa đối xứng, logo',
        's-web': '12 cột|Web, slide 16:9',
        's-slide': 'Rule of Thirds|Slide có ảnh lớn',
        's-dash': 'Modular 6 × 4|Dashboard, bảng biểu',
        's-social': 'Rule of Thirds + lề an toàn|Post có chữ và ảnh',
        's-carousel': '3 cột|Carousel, infographic',
        's-logo': 'Center|Logo, bố cục đối xứng',
        noDoc: 'Chưa mở tài liệu nào trong Photoshop. Mở hoặc tạo file để bắt đầu.',
        applied: 'Đã tạo {n} guide trên {a} artboard.',
        layoutApplied: 'Đã dựng {n} lớp bố cục lên artboard.',
        undo: 'Hoàn tác', undone: 'Đã hoàn tác.',
        cleared: 'Đã xóa lưới trên {n} artboard.', nothingToClear: 'Không có lưới SCCTLM nào để xóa.',
        saved: 'Đã lưu vào "Của tôi".',
        errMargin: 'Lề lớn hơn artboard. Giảm lề để còn vùng trống bên trong.',
        errGutter: 'Gutter quá lớn. Đặt nhỏ hơn {max} {u} hoặc bớt số {axis}.',
        errBaseline: 'Khoảng dòng phải từ 1 pt trở lên.', axisX: 'cột', axisY: 'hàng',
        dragHint: 'Kéo tay nắm hồng để đổi lề, xanh để đổi gutter. Dùng phím ← → để chỉnh mịn.',
        guides: '{n} guide', hMargin: 'Lề', hGutter: 'Gutter'
    };

    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
    function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
    function t(key, vars) {
        var s = I18N[key] || key;
        if (vars) for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split('{' + k + '}').join(vars[k]);
        return s;
    }
    function fmt(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }
    function el(tag, attrs, parent) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
        if (parent) parent.appendChild(e);
        return e;
    }
    function snap(v, unit) { var s = STEP[unit] || 1; return Math.round(Math.round(v / s) * s * 100) / 100; }
    function hasCols(type) { return type === 'columns' || type === 'modular'; }
    function hasRows(type) { return type === 'rows' || type === 'modular'; }

    var state = load('scctlm.foto.layoutgrid.v1', null) || { target: 'active', screen: 'home', spec: clone(DEFAULT_SPEC) };
    var mine = load('scctlm.foto.layoutgrid.mine', []);
    var info = null, hover = null, lastUndo = null, clearArmed = 0, drag = null;
    function persist() { save('scctlm.foto.layoutgrid.v1', state); }

    function normalize(s) {
        var o = clone(DEFAULT_SPEC);
        if (s) for (var k in s) if (s[k] !== undefined && s[k] !== null) o[k] = s[k];
        if (typeof o.margin === 'object') o.margin = +o.margin.top || 0;
        return o;
    }
    function engineSpec(s) {
        var m = +s.margin || 0;
        return {
            type: s.type, unit: s.unit, columns: s.columns, rows: s.rows,
            gutter: +s.gutter || 0, baseline: +s.baseline || 12, baselineUnit: 'pt',
            bleed: +s.bleed || 0, margin: { top: m, right: m, bottom: m, left: m }
        };
    }
    function sameSpec(a, b) {
        if (!a || !b) return false;
        var ks = ['type', 'unit', 'gutter', 'margin', 'bleed'];
        if (hasCols(a.type)) ks.push('columns');
        if (hasRows(a.type)) ks.push('rows');
        if (a.type === 'baseline') ks.push('baseline');
        for (var i = 0; i < ks.length; i += 1) if (String(a[ks[i]]) !== String(b[ks[i]])) return false;
        return true;
    }
    function summary(s) {
        var p = [];
        if (hasCols(s.type)) p.push(s.columns + ' ' + t('cols'));
        if (hasRows(s.type)) p.push(s.rows + ' ' + t('rows'));
        if (!hasCols(s.type) && !hasRows(s.type)) p.push(t('t_' + s.type));
        if (hasCols(s.type) || hasRows(s.type)) p.push(t('gutter').toLowerCase() + ' ' + fmt(s.gutter));
        p.push(t('margin').toLowerCase() + ' ' + fmt(s.margin) + ' ' + s.unit);
        return p.join(' · ');
    }

    function hostCall(action, payload, cb) {
        if (!root.scctlmFotoLayoutGrid) {
            setTimeout(function () { cb({ ok: false, reason: 'offline' }); }, 0);
            return;
        }
        root.scctlmFotoLayoutGrid(action, payload, function (reply) {
            if (reply && typeof reply === 'object') { cb(reply); return; }
            try { cb(JSON.parse(String(reply || '{}'))); }
            catch (e) { cb({ ok: false, reason: 'error', raw: String(reply || '') }); }
        });
    }

    function friendlyHostError(reply) {
        var reason = reply && reply.reason;
        if (reason === 'offline') return 'Đang kết nối Photoshop… hãy thử lại sau giây lát.';
        if (reason === 'busy') return 'Photoshop đang chạy một lệnh khác, vui lòng đợi xong rồi thử lại.';
        if (reason === 'colormode') return 'Tài liệu đang ở chế độ Bitmap hoặc Indexed Color; hãy đổi sang RGB/CMYK trước.';
        if (reason === 'invalid') return 'Thông số lưới không hợp lệ.';
        var code = reply && (reply.raw || reply.reason || 'SCCTLM_ERROR');
        return root.scctlmFotoErrorLine ? root.scctlmFotoErrorLine(code, { source: 'layoutgrid' }) : 'Không thể thực hiện trên Photoshop.';
    }

    function docDpi() { return (info && info.ok && info.dpi) ? info.dpi : 72; }
    function activeAb() {
        if (info && info.ok && info.artboards && info.artboards.length) {
            return info.artboards[Math.max(0, info.active || 0)] || info.artboards[0];
        }
        return { i: 0, name: 'Artboard 1', l: 0, t: 0, w: 1080, h: 1350, dpi: 72, hasGrid: false, note: '' };
    }
    function abSize(ab) { return { width: ab.w, height: ab.h, dpi: ab.dpi || docDpi() }; }
    function currentSpec(ab) { if (!ab.hasGrid || !ab.note) return null; try { return normalize(JSON.parse(ab.note)); } catch (e) { return null; } }
    function targets() { if (!info || !info.ok || !info.artboards) return []; return state.target === 'all' ? info.artboards : [activeAb()]; }
    function targetHasGrid() { return targets().some(function (a) { return a.hasGrid; }); }

    function typeIcon(type, cls) {
        var s = el('svg', { viewBox: '0 0 24 30', 'class': cls || '', 'aria-hidden': 'true' }), i;
        el('rect', { 'class': 'p', x: 1.5, y: 1.5, width: 21, height: 27, rx: 1.5, fill: '#1F1E1D', stroke: '#4a4846' }, s);
        function L(a, b, c, d) { el('line', { 'class': 'l', x1: a, y1: b, x2: c, y2: d, stroke: '#64D5F0' }, s); }
        if (type === 'columns') for (i = 0; i < 4; i += 1) { L(4 + i * 4.5, 4, 4 + i * 4.5, 26); L(7 + i * 4.5, 4, 7 + i * 4.5, 26); }
        if (type === 'rows') for (i = 0; i < 4; i += 1) { L(4, 4 + i * 6, 20, 4 + i * 6); L(4, 8 + i * 6, 20, 8 + i * 6); }
        if (type === 'modular') { for (i = 0; i < 3; i += 1) { L(4 + i * 6, 4, 4 + i * 6, 26); L(8 + i * 6, 4, 8 + i * 6, 26); } for (i = 0; i < 4; i += 1) { L(4, 4 + i * 6, 20, 4 + i * 6); L(4, 8 + i * 6, 20, 8 + i * 6); } }
        if (type === 'baseline') for (i = 0; i < 10; i += 1) L(4, 4 + i * 2.4, 20, 4 + i * 2.4);
        if (type === 'thirds') { L(9, 1.5, 9, 28.5); L(15, 1.5, 15, 28.5); L(1.5, 11, 22.5, 11); L(1.5, 19, 22.5, 19); }
        if (type === 'phi') { L(9.5, 1.5, 9.5, 28.5); L(14.5, 1.5, 14.5, 28.5); L(1.5, 12, 22.5, 12); L(1.5, 18, 22.5, 18); }
        if (type === 'center') { L(12, 1.5, 12, 28.5); L(1.5, 15, 22.5, 15); }
        return s;
    }

    function cssVar(n) { return getComputedStyle(ROOT).getPropertyValue(n).trim(); }

    function drawGrid(svg, layer, spec, ab) {
        while (layer.firstChild) layer.removeChild(layer.firstChild);
        var res = E.build(engineSpec(spec), abSize(ab));
        var bleedPx = res.rects.length ? -res.rects[0].x : 0;
        var pad = Math.max(ab.w, ab.h) * 0.02 + bleedPx;
        svg.setAttribute('viewBox', [-pad, -pad, ab.w + 2 * pad, ab.h + 2 * pad].join(' '));
        if (bleedPx) el('rect', { x: -bleedPx, y: -bleedPx, width: ab.w + 2 * bleedPx, height: ab.h + 2 * bleedPx, fill: 'none', stroke: '#D984F7', 'stroke-dasharray': '4 3', 'vector-effect': 'non-scaling-stroke' }, layer);
        el('rect', { x: 0, y: 0, width: ab.w, height: ab.h, fill: cssVar('--paper') || '#f6f6f6' }, layer);
        if (res.errors.length) return res;
        if (hasCols(spec.type) || hasRows(spec.type)) {
            var cellColor = cssVar('--g-cell') || 'rgba(100,213,240,.2)';
            res.cells.forEach(function (c) { el('rect', { x: c.x, y: c.y, width: c.w, height: c.h, fill: cellColor }, layer); });
        }
        var guide = cssVar('--g-guide') || '#3fc6e8';
        var margin = cssVar('--g-margin') || '#eb947f';
        res.lines.forEach(function (l) {
            el('line', {
                x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2,
                stroke: l.kind === 'margin' ? margin : guide,
                'stroke-width': l.kind === 'base' ? 0.6 : 1,
                opacity: l.kind === 'base' ? 0.7 : 1,
                'vector-effect': 'non-scaling-stroke'
            }, layer);
        });
        var abWithDpi = Object.assign({}, ab, { dpi: ab.dpi || docDpi() });
        document.dispatchEvent(new CustomEvent('layoutgrid-drawn', { detail: { svg: svg, layer: layer, spec: spec, ab: abWithDpi, res: res } }));
        return res;
    }

    function renderHeader() {
        var edit = state.screen === 'edit';
        $('backBtn').hidden = !edit;
        $('brand').hidden = edit;
        $('unit').hidden = !edit;
        var line = $('docLine');
        line.innerHTML = '';
        if (!info) return;
        if (!info.ok) {
            line.textContent = info.reason === 'nodoc' ? t('noDoc') : friendlyHostError(info);
            return;
        }
        var ab = activeAb();
        var u = edit ? state.spec.unit : (info.rgb ? 'px' : 'mm');
        var sp = document.createElement('span');
        sp.textContent = ab.name + ' · ' + fmt(E.fromPx(ab.w, u, docDpi())) + ' × ' + fmt(E.fromPx(ab.h, u, docDpi())) + ' ' + u;
        line.appendChild(sp);
        var k = document.createElement('span');
        k.className = 'pill';
        k.textContent = t(info.rgb ? 'screen' : 'print');
        line.appendChild(k);
    }

    function showStatus(msg, kind, undoFn) {
        var s = $('status');
        s.innerHTML = '';
        s.className = 'status' + (kind ? ' ' + kind : '');
        if (!msg) return;
        var sp = document.createElement('span');
        sp.textContent = msg;
        s.appendChild(sp);
        if (undoFn) {
            var b = document.createElement('button');
            b.type = 'button';
            b.textContent = t('undo');
            b.onclick = undoFn;
            s.appendChild(b);
        }
    }

    function sugRow(opts) {
        var row = document.createElement('div');
        row.className = 'sug'; row.tabIndex = 0; row.setAttribute('role', 'listitem');
        row.appendChild(typeIcon(opts.spec.type, 'ic'));
        var tx = document.createElement('div'); tx.className = 'tx';
        var b = document.createElement('b'); b.textContent = opts.title; tx.appendChild(b);
        var sm = document.createElement('small'); sm.textContent = opts.sub; tx.appendChild(sm);
        row.appendChild(tx);
        var act = document.createElement('button'); act.type = 'button';
        if (opts.inUse) { act.className = 'act done'; act.textContent = '✓ ' + t('inUse'); act.disabled = true; }
        else if (opts.editOnly) { act.className = 'act sec'; act.textContent = t('edit'); }
        else { act.className = 'act'; act.textContent = t('use'); }
        row.appendChild(act);
        if (opts.onDelete) {
            var x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Xóa');
            x.onclick = function (e) { e.stopPropagation(); opts.onDelete(); };
            row.appendChild(x);
        }
        var go = function () { if (opts.editOnly) openEdit(opts.spec); else if (!opts.inUse) applySpec(opts.spec); };
        act.onclick = function (e) { e.stopPropagation(); go(); };
        row.onclick = go;
        row.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
        row.onmouseenter = row.onfocus = function () { hover = opts.spec; renderHomePreview(); };
        return row;
    }

    function renderHome() {
        var ab = activeAb(), cur = currentSpec(ab), sug = G.suggest(abSize(ab), !(info && info.ok && info.rgb === false));
        $('sugTitle').textContent = t('sugFor', { what: t(sug.kind) + ' · ' + t(sug.shape) });
        var list = $('sugList');
        list.innerHTML = '';
        if (cur && !sug.items.some(function (s) { return sameSpec(s.spec, cur); })) {
            list.appendChild(sugRow({ spec: cur, title: t('current'), sub: summary(cur), editOnly: true }));
        }
        sug.items.forEach(function (s) {
            var parts = t(s.id).split('|');
            list.appendChild(sugRow({ spec: s.spec, title: parts[0], sub: parts[1], inUse: sameSpec(s.spec, cur) }));
        });
        var mineShown = mine.slice(0, 2);
        if (mineShown.length) {
            var lab = document.createElement('div'); lab.className = 'sub-lab'; lab.textContent = t('mine');
            list.appendChild(lab);
            mineShown.forEach(function (m) {
                list.appendChild(sugRow({
                    spec: m.spec, title: t('t_' + m.spec.type), sub: summary(m.spec), inUse: sameSpec(m.spec, cur),
                    onDelete: function () { mine = mine.filter(function (x) { return x.id !== m.id; }); save('scctlm.foto.layoutgrid.mine', mine); renderHome(); }
                }));
            });
        }
        list.onmouseleave = function () { hover = null; renderHomePreview(); };
        $('tActive').textContent = t('thisAb');
        $('tAll').textContent = t('allAb', { n: info && info.ok && info.artboards ? info.artboards.length : 1 });
        Array.prototype.forEach.call(ROOT.querySelectorAll('input[name=lg-target]'), function (r) { r.checked = r.value === state.target; });
        renderHomePreview();
    }

    function renderHomePreview() {
        var ab = activeAb(), cur = currentSpec(ab), sug = G.suggest(abSize(ab), !(info && info.ok && info.rgb === false));
        var spec = hover || cur || sug.items[0].spec, svg = $('homePv');
        var res = drawGrid(svg, svg, spec, ab);
        $('homeMeta').textContent = res.errors.length ? '' : t('guides', { n: res.lines.length + res.rects.length }) + ' · ' + summary(spec);
    }

    function openEdit(spec) {
        var ab = activeAb();
        state.spec = normalize(spec || currentSpec(ab) || G.suggest(abSize(ab), !(info && info.ok && info.rgb === false)).items[0].spec);
        state.screen = 'edit';
        showStatus('');
        render();
    }

    function buildTypes() {
        var box = $('types');
        box.innerHTML = '';
        TYPES.forEach(function (ty) {
            var lab = document.createElement('label'); lab.className = 'type'; lab.title = t('t_' + ty); lab.dataset.t = ty;
            var inp = document.createElement('input'); inp.type = 'radio'; inp.name = 'lg-gtype'; inp.value = ty; inp.setAttribute('aria-label', t('t_' + ty));
            inp.onchange = function () { state.spec.type = ty; renderEdit(); };
            lab.appendChild(inp); lab.appendChild(typeIcon(ty)); box.appendChild(lab);
        });
    }

    function renderEdit(fromDrag) {
        var s = state.spec, ab = activeAb();
        Array.prototype.forEach.call(ROOT.querySelectorAll('.type'), function (n) {
            var on = n.dataset.t === s.type;
            n.classList.toggle('on', on);
            n.querySelector('input').checked = on;
        });
        $('colStep').hidden = !hasCols(s.type);
        $('rowStep').hidden = !hasRows(s.type);
        $('colStep').querySelector('output').textContent = s.columns + ' ' + t('cols');
        $('rowStep').querySelector('output').textContent = s.rows + ' ' + t('rows');
        $('vGutter').hidden = !(hasCols(s.type) || hasRows(s.type));
        $('vLead').hidden = s.type !== 'baseline';
        $('unit').value = s.unit;
        ['gutter', 'margin', 'bleed', 'baseline'].forEach(function (k) {
            if (document.activeElement !== $(k)) $(k).value = s[k];
        });

        var svg = $('editPv'), res = drawGrid(svg, $('gridLayer'), s, ab);
        placeHandles(res, ab);

        var errItem = res.errors[0];
        Array.prototype.forEach.call(ROOT.querySelectorAll('.v'), function (v) { v.classList.remove('bad'); });
        if (errItem) {
            $('error').hidden = false;
            $('error').textContent = t(errItem.key, { max: fmt(errItem.max || 0), u: s.unit, axis: t(errItem.axis === 'y' ? 'axisY' : 'axisX') });
            (errItem.key === 'errGutter' ? ['gutter'] : errItem.key === 'errMargin' ? ['margin'] : ['baseline']).forEach(function (id) {
                $(id).parentNode.classList.add('bad');
            });
        } else {
            $('error').hidden = true;
        }
        $('editMeta').textContent = errItem ? '' : t('guides', { n: res.lines.length + res.rects.length });
        $('applyBtn').textContent = targetHasGrid() ? t('update') : t('apply');
        $('applyBtn').disabled = !!errItem || !(info && info.ok);
        $('clearBtn').disabled = !(info && info.ok);
        if (!fromDrag) persist();
    }

    function placeHandles(res, ab) {
        var svg = $('editPv'), vb = svg.viewBox.baseVal, w = svg.clientWidth || 200, h = svg.clientHeight || 200;
        var k = Math.max((vb.width || ab.w) / w, (vb.height || ab.h) / h), s = state.spec, hasErr = res.errors.length > 0;
        var hm = $('hMargin'), hg = $('hGutter'), dpi = docDpi();
        var mPx = E.toPx(s.margin, s.unit, dpi), gPx = E.toPx(s.gutter, s.unit, dpi);
        hm.classList.toggle('hidden', hasErr);
        hm.setAttribute('width', 9 * k); hm.setAttribute('height', 26 * k);
        hm.setAttribute('x', mPx - 4.5 * k); hm.setAttribute('y', ab.h / 2 - 13 * k);
        hm.setAttribute('aria-label', t('hMargin')); hm.setAttribute('aria-valuenow', s.margin);
        var showG = !hasErr && hasCols(s.type) && s.columns >= 2;
        hg.classList.toggle('hidden', !showG);
        if (showG) {
            var inner = res.inner, colW = (inner.w - gPx * (s.columns - 1)) / s.columns;
            hg.setAttribute('width', 9 * k); hg.setAttribute('height', 26 * k);
            hg.setAttribute('x', inner.x + colW + gPx - 4.5 * k); hg.setAttribute('y', inner.y + 8 * k);
            hg.setAttribute('aria-label', t('hGutter')); hg.setAttribute('aria-valuenow', s.gutter);
        }
    }

    function toSvg(e) {
        var svg = $('editPv');
        var ctm = svg && svg.getScreenCTM ? svg.getScreenCTM() : null;
        if (!ctm) return { x: 0, y: 0 };
        var p = svg.createSVGPoint();
        p.x = e.clientX; p.y = e.clientY;
        return p.matrixTransform(ctm.inverse());
    }

    function showTip(kind) {
        var s = state.spec, tip = $('dragTip');
        tip.hidden = false;
        tip.textContent = (kind === 'margin' ? t('hMargin') : t('hGutter')) + ' ' + fmt(kind === 'margin' ? s.margin : s.gutter) + ' ' + s.unit;
    }

    function wireHandle(id, kind) {
        var h = $(id);
        h.addEventListener('pointerdown', function (e) {
            e.preventDefault(); h.setPointerCapture(e.pointerId); h.focus();
            var p = toSvg(e);
            drag = { kind: kind, x0: p.x, g0: E.toPx(state.spec.gutter, state.spec.unit, docDpi()) };
            showTip(kind);
        });
        h.addEventListener('pointermove', function (e) {
            if (!drag || drag.kind !== kind) return;
            var p = toSvg(e), ab = activeAb(), s = state.spec, dpi = docDpi();
            if (kind === 'margin') s.margin = snap(E.fromPx(Math.max(0, Math.min(p.x, Math.min(ab.w, ab.h) * 0.45)), s.unit, dpi), s.unit);
            else s.gutter = snap(E.fromPx(Math.max(0, drag.g0 + (p.x - drag.x0)), s.unit, dpi), s.unit);
            showTip(kind);
            renderEdit(true);
        });
        var end = function () { if (!drag) return; drag = null; $('dragTip').hidden = true; persist(); };
        h.addEventListener('pointerup', end);
        h.addEventListener('pointercancel', end);
        h.addEventListener('keydown', function (e) {
            var d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
            if (!d) return;
            e.preventDefault();
            var s = state.spec, st = (STEP[s.unit] || 1) * (e.shiftKey ? 10 : 1);
            s[kind] = Math.max(0, snap(s[kind] + d * st, s.unit));
            showTip(kind);
            renderEdit();
            clearTimeout(h._tipT);
            h._tipT = setTimeout(function () { $('dragTip').hidden = true; }, 900);
        });
    }

    function refresh(cb) {
        hostCall('info', null, function (r) {
            var changed = JSON.stringify(r) !== JSON.stringify(info);
            info = r;
            if (changed) render();
            if (cb) cb();
        });
    }

    function applySpec(spec) {
        var tg = targets();
        if (!tg.length) { showStatus(t('noDoc'), 'err'); return; }
        var note = JSON.stringify(spec), jobs = [], bad = null;
        var prev = tg.map(function (a) { return { i: a.i, note: a.hasGrid ? a.note : '' }; });
        tg.forEach(function (ab) {
            var r = E.build(engineSpec(spec), abSize(ab));
            if (r.errors.length) { bad = bad || ab.name; return; }
            jobs.push({
                i: ab.i, id: ab.id || 0, l: ab.l || 0, t: ab.t || 0, w: ab.w, h: ab.h,
                lines: r.lines.map(function (l) { return { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, kind: l.kind }; }),
                rects: r.rects, note: note
            });
        });
        if (bad) { showStatus(bad + ': ' + t('errMargin'), 'err'); return; }
        hostCall('apply', jobs, function (r) {
            if (!r.ok) { showStatus(friendlyHostError(r), 'err'); return; }
            lastUndo = prev;
            showStatus(t('applied', { n: r.guides || 0, a: r.artboards || jobs.length }), 'ok', undoLast);
            hover = null;
            refresh(function () { render(); });
        });
    }

    function undoLast() {
        var prev = lastUndo;
        if (!prev || !info || !info.artboards) return;
        lastUndo = null;
        var restore = [], wipe = [];
        prev.forEach(function (p) {
            var ab = info.artboards[p.i];
            if (!ab) return;
            if (p.note) {
                var s; try { s = normalize(JSON.parse(p.note)); } catch (e) { return; }
                var r = E.build(engineSpec(s), abSize(ab));
                restore.push({
                    i: p.i, id: ab.id || 0, l: ab.l || 0, t: ab.t || 0, w: ab.w, h: ab.h,
                    lines: r.lines.map(function (l) { return { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, kind: l.kind }; }),
                    rects: r.rects, note: p.note
                });
            } else {
                wipe.push(p.i);
            }
        });
        var finish = function () { showStatus(t('undone')); refresh(function () { render(); }); };
        var doWipe = function () { if (wipe.length) hostCall('clear', wipe, finish); else finish(); };
        if (restore.length) hostCall('apply', restore, doWipe); else doWipe();
    }

    function doClear() {
        var btn = $('clearBtn');
        if (!clearArmed) {
            clearArmed = setTimeout(function () { clearArmed = 0; btn.classList.remove('danger'); btn.innerHTML = btn._icon; }, 3000);
            btn._icon = btn.innerHTML;
            btn.classList.add('danger');
            btn.textContent = t('clearConfirm');
            return;
        }
        clearTimeout(clearArmed); clearArmed = 0;
        btn.classList.remove('danger'); btn.innerHTML = btn._icon;
        var idx = state.target === 'all' ? [] : [activeAb().i];
        hostCall('clear', idx, function (r) {
            if (!r.ok) showStatus(friendlyHostError(r), 'err');
            else if (!r.removed) showStatus(t('nothingToClear'));
            else showStatus(t('cleared', { n: r.removed }), 'ok');
            lastUndo = null;
            refresh(function () { render(); });
        });
    }

    function applyAutoLayout(exp) {
        if (!info || !info.ok) { showStatus(t('noDoc'), 'err'); return; }
        var ab = activeAb();
        var payload = {
            artboardIndex: ab.i,
            artboardId: ab.id || 0,
            l: ab.l || 0,
            t: ab.t || 0,
            w: ab.w,
            h: ab.h,
            dpi: docDpi(),
            archName: exp.archName,
            blocks: exp.blocks
        };
        hostCall('applyLayout', payload, function (r) {
            if (!r.ok) { showStatus(friendlyHostError(r), 'err'); return; }
            showStatus(t('layoutApplied', { n: r.layers || exp.blocks.length }), 'ok');
        });
    }

    function render() {
        Array.prototype.forEach.call(ROOT.querySelectorAll('[data-i18n]'), function (n) {
            n.textContent = t(n.getAttribute('data-i18n'));
        });
        $('saveBtn').title = t('save');
        $('clearBtn').title = t('clear');
        var edit = state.screen === 'edit';
        $('home').hidden = edit;
        $('edit').hidden = !edit;
        $('homeActions').hidden = edit;
        $('editActions').hidden = !edit;
        renderHeader();
        if (edit) { if (!$('types').firstChild) buildTypes(); renderEdit(); }
        else renderHome();
    }

    function wireStepper(id) {
        Array.prototype.forEach.call($(id).querySelectorAll('button'), function (b) {
            b.onclick = function () {
                var k = $(id).getAttribute('data-k'), s = state.spec;
                s[k] = Math.max(1, Math.min(48, s[k] + (+b.getAttribute('data-d'))));
                renderEdit();
            };
        });
    }

    function init() {
        state.spec = normalize(state.spec || DEFAULT_SPEC);
        $('backBtn').onclick = function () { state.screen = 'home'; persist(); showStatus(''); render(); };
        $('customBtn').onclick = function () { openEdit(hover || null); };
        $('applyBtn').onclick = function () { applySpec(normalize(state.spec)); };
        $('clearBtn').onclick = doClear;
        $('saveBtn').onclick = function () {
            mine.unshift({ id: 'u' + Date.now(), spec: normalize(state.spec) });
            mine = mine.slice(0, 6);
            save('scctlm.foto.layoutgrid.mine', mine);
            showStatus(t('saved'), 'ok');
        };
        $('unit').onchange = function () {
            var s = state.spec, prev = s.unit, next = $('unit').value, dpi = docDpi();
            ['gutter', 'margin', 'bleed'].forEach(function (k) {
                s[k] = snap(E.fromPx(E.toPx(s[k], prev, dpi), next, dpi), next);
            });
            s.unit = next;
            renderHeader();
            renderEdit();
        };
        ['gutter', 'margin', 'bleed', 'baseline'].forEach(function (k) {
            $(k).oninput = function () { var v = parseFloat($(k).value); state.spec[k] = isFinite(v) ? v : 0; renderEdit(); };
        });
        Array.prototype.forEach.call(ROOT.querySelectorAll('input[name=lg-target]'), function (r) {
            r.onchange = function () { state.target = r.value; persist(); render(); };
        });
        wireStepper('colStep');
        wireStepper('rowStep');
        wireHandle('hMargin', 'margin');
        wireHandle('hGutter', 'gutter');
        window.addEventListener('resize', function () { if (state.screen === 'edit') renderEdit(true); });

        var onVisible = function () {
            if (ROOT.offsetParent === null) return;
            render();
            refresh();
        };
        document.addEventListener('tab-changed', onVisible);
        document.addEventListener('subtab-changed', onVisible);
        document.addEventListener('scctlm-ready', function () { refresh(); });
        document.addEventListener('layoutauto-apply', function (e) { if (e && e.detail) applyAutoLayout(e.detail); });
        window.addEventListener('focus', function () { if (!document.hidden && !drag && ROOT.offsetParent !== null) refresh(); });

        buildTypes();
        render();
        refresh();
    }

    root.scctlmFotoInitLayoutGrid = init;
}(typeof window !== 'undefined' ? window : globalThis));
