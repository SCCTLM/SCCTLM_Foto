/* Subtab Tài liệu trong tab Artboard của SCCTLM_Foto (port từ SCCTLM_Vector):
   Danh sách artboard/canvas, đổi kích thước + Smart Paste tiếng Việt, nút hướng trang có trạng thái sáng màu, và chuyển hệ màu RGB/CMYK. */
(function (root) {
    'use strict';

    var SP = root.SizePaste;
    var ROOT = typeof document !== 'undefined' ? document.getElementById('doc-card') : null;
    if (!ROOT || !SP) return;

    var $ = function (id) { return document.getElementById(id); };
    var KEY = 'scctlm.foto.docpanel.v1';
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }

    var unit = saved.unit || 'px';
    var lastRatio = saved.lastRatio && saved.lastRatio > 1 ? saved.lastRatio : (4 / 3);
    var info = null;
    var lastDocName = '';
    var selected = {};

    function abKey(ab) { return ab.id ? ('id_' + ab.id) : ('idx_' + ab.i); }

    function friendlyError(r, fallback) {
        var reason = r && r.reason;
        if (reason === 'nodoc') return 'Chưa mở tài liệu Photoshop.';
        if (reason === 'offline') return 'Đang kết nối Photoshop… hãy thử lại sau giây lát.';
        if (reason === 'busy') return 'Photoshop đang chạy một lệnh khác, vui lòng đợi xong.';
        if (reason === 'notfound') return 'Không tìm thấy artboard cần chỉnh trong tài liệu.';
        if (root.scctlmFotoErrorLine) return root.scctlmFotoErrorLine(r && (r.raw || r.reason) || 'SCCTLM_ERROR', { source: 'docpanel' });
        return fallback || 'Không thể thực hiện trên Photoshop.';
    }

    function persist() {
        try { localStorage.setItem(KEY, JSON.stringify({ unit: unit, lastRatio: lastRatio })); } catch (e) {}
    }

    function docDpi() { return (info && info.ok && info.dpi) ? info.dpi : 72; }

    function showStatus(msg, isErr) {
        var box = $('doc-status');
        if (!box) return;
        box.textContent = msg || '';
        box.className = 'doc-status' + (isErr ? ' is-err' : (msg ? ' is-ok' : ''));
    }

    function hostCall(action, payload, cb) {
        if (!root.scctlmFotoLayoutGrid) {
            cb({ ok: false, reason: 'offline' });
            return;
        }
        root.scctlmFotoLayoutGrid(action, payload, function (reply) {
            if (reply && typeof reply === 'object') { cb(reply); return; }
            try { cb(JSON.parse(String(reply || '{}'))); }
            catch (e) { cb({ ok: false, reason: 'error', raw: String(reply || '') }); }
        });
    }

    function orientOf(w, h) {
        if (Math.abs(w - h) <= Math.max(1, Math.min(w, h) * 0.01)) return 'square';
        return h > w ? 'portrait' : 'landscape';
    }

    function targetBoards() {
        if (!info || !info.ok || !info.artboards || !info.artboards.length) return [];
        var checked = info.artboards.filter(function (a) { return !!selected[abKey(a)]; });
        return checked.length ? checked : info.artboards;
    }

    function applyOrientClasses(orient) {
        var map = { portrait: 'orient-portrait', landscape: 'orient-landscape', square: 'orient-square' };
        Object.keys(map).forEach(function (k) {
            var btn = $(map[k]);
            if (!btn) return;
            var on = orient === k;
            btn.classList.toggle('on', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    function renderArtboards() {
        var list = $('doc-artboards');
        var cnt = $('doc-ab-count');
        if (!list) return;
        list.innerHTML = '';
        if (!info || !info.ok || !info.artboards || !info.artboards.length) {
            if (cnt) cnt.textContent = '0';
            var empty = document.createElement('div');
            empty.className = 'doc-ab-empty';
            empty.textContent = 'Chưa mở tài liệu Photoshop.';
            list.appendChild(empty);
            return;
        }
        var dpi = docDpi();
        var checkedCount = info.artboards.filter(function (a) { return !!selected[abKey(a)]; }).length;
        if (cnt) cnt.textContent = checkedCount ? (checkedCount + '/' + info.artboards.length) : String(info.artboards.length);
        info.artboards.forEach(function (ab) {
            var k = abKey(ab);
            var row = document.createElement('label');
            row.className = 'doc-ab-row' + (selected[k] ? ' is-checked' : '');
            var cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = !!selected[k];
            cb.onchange = function () { selected[k] = cb.checked; renderAll(); };
            var name = document.createElement('span');
            name.className = 'doc-ab-name';
            name.textContent = ab.name;
            var dim = document.createElement('span');
            dim.className = 'doc-ab-dim';
            dim.textContent = SP.fmt(SP.fromPx(ab.w, unit, dpi)) + ' × ' + SP.fmt(SP.fromPx(ab.h, unit, dpi)) + ' ' + unit;
            row.appendChild(cb);
            row.appendChild(name);
            row.appendChild(dim);
            list.appendChild(row);
        });
    }

    function renderSizeAndOrient() {
        var inp = $('doc-size-input');
        var tg = targetBoards();
        var dpi = docDpi();
        Array.prototype.forEach.call(ROOT.querySelectorAll('#ds-units button[data-u]'), function (b) {
            var on = b.getAttribute('data-u') === unit;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        if (!tg.length) {
            if (inp && document.activeElement !== inp) inp.value = '';
            applyOrientClasses('');
            return;
        }
        var first = tg[0];
        var sameSize = tg.every(function (a) { return Math.abs(a.w - first.w) < 1 && Math.abs(a.h - first.h) < 1; });
        if (inp && document.activeElement !== inp) {
            inp.value = sameSize
                ? (SP.fmt(SP.fromPx(first.w, unit, dpi)) + unit + ' × ' + SP.fmt(SP.fromPx(first.h, unit, dpi)) + unit)
                : 'Hỗn hợp';
        }
        var o0 = orientOf(first.w, first.h);
        var sameOrient = tg.every(function (a) { return orientOf(a.w, a.h) === o0; });
        if (sameOrient && o0 !== 'square') {
            var r = Math.max(first.w, first.h) / Math.max(1, Math.min(first.w, first.h));
            if (r > 1.02) { lastRatio = r; persist(); }
        }
        applyOrientClasses(sameOrient ? o0 : '');
    }

    function renderColorMode() {
        var isRgb = !(info && info.ok && info.rgb === false);
        var bRgb = $('color-mode-rgb');
        var bCmyk = $('color-mode-cmyk');
        if (bRgb) {
            bRgb.classList.toggle('is-active', isRgb && !!(info && info.ok));
            bRgb.setAttribute('aria-checked', isRgb && !!(info && info.ok) ? 'true' : 'false');
            bRgb.disabled = !(info && info.ok);
        }
        if (bCmyk) {
            bCmyk.classList.toggle('is-active', !isRgb && !!(info && info.ok));
            bCmyk.setAttribute('aria-checked', !isRgb && !!(info && info.ok) ? 'true' : 'false');
            bCmyk.disabled = !(info && info.ok);
        }
    }

    function renderAll() {
        renderArtboards();
        renderSizeAndOrient();
        renderColorMode();
        if (root.scctlmFotoSegmentMotion) root.scctlmFotoSegmentMotion.refresh();
        if (root.PanelFit && root.PanelFit.refit) root.PanelFit.refit();
    }

    function refresh() {
        hostCall('info', null, function (r) {
            info = r;
            if (!info || !info.ok || !info.artboards) {
                selected = {};
                lastDocName = '';
            } else {
                if (info.name !== lastDocName) {
                    selected = {};
                    lastDocName = info.name || '';
                } else {
                    var valid = {};
                    info.artboards.forEach(function (a) { valid[abKey(a)] = true; });
                    Object.keys(selected).forEach(function (k) { if (!valid[k]) delete selected[k]; });
                }
            }
            renderAll();
        });
    }

    function hideChips() {
        var box = $('ds-paste');
        if (box) { box.innerHTML = ''; box.hidden = true; }
    }

    function applyResize(job, labelText) {
        if (!info || !info.ok) { showStatus('Chưa mở tài liệu Photoshop.', true); return; }
        hostCall('resizeArtboards', job, function (r) {
            if (!r.ok) {
                showStatus(friendlyError(r, 'Không đổi được kích thước.'), true);
                renderSizeAndOrient();
                return;
            }
            hideChips();
            showStatus(labelText || ('Đã cập nhật ' + (r.count || 1) + ' artboard.'), false);
            refresh();
        });
    }

    function applyCandidate(c, scale) {
        var tg = targetBoards();
        if (!tg.length) return;
        var dpi = docDpi();
        var s = scale || 1;
        var wPx = Math.max(1, Math.round(SP.toPx(c.w / s, c.unit, dpi)));
        var hPx = Math.max(1, Math.round(SP.toPx(c.h / s, c.unit, dpi)));
        if (wPx > SP.MAX_PX || hPx > SP.MAX_PX) {
            showStatus('Kích thước vượt giới hạn 300.000 px của Photoshop.', true);
            return;
        }
        applyResize({
            ids: tg.map(function (a) { return a.id || 0; }),
            widthPx: wPx,
            heightPx: hPx
        }, 'Đã đặt khổ ' + SP.fmt(c.w / s) + ' × ' + SP.fmt(c.h / s) + ' ' + c.unit + (s > 1 ? ' (1:' + s + ')' : ''));
    }

    function showFound(list) {
        var box = $('ds-paste');
        if (!box) return;
        box.innerHTML = '';
        if (!list.length) { box.hidden = true; return; }
        var dpi = docDpi();
        list.slice(0, 4).forEach(function (c) {
            var big = SP.tooBig(c, dpi);
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ds-chip' + (big ? ' ds-scale' : '');
            btn.textContent = big ? (SP.label(c) + ' → 1:10') : SP.label(c);
            btn.title = big ? 'Vượt giới hạn Photoshop, bấm để áp tỉ lệ 1:10' : ('Áp kích thước ' + SP.label(c));
            btn.onclick = function () { applyCandidate(c, big ? 10 : 1); };
            box.appendChild(btn);
        });
        box.hidden = false;
    }

    function setOrientation(targetOrient) {
        var tg = targetBoards();
        if (!tg.length) { showStatus('Chưa mở tài liệu Photoshop.', true); return; }
        applyOrientClasses(targetOrient);
        var items = tg.map(function (a) {
            var w = a.w, h = a.h, nw = w, nh = h, o = orientOf(w, h);
            if (targetOrient === 'square') {
                var side = Math.min(SP.MAX_PX, Math.max(1, Math.round((w + h) / 2)));
                nw = side; nh = side;
            } else if (targetOrient === 'portrait') {
                var shortP = Math.min(w, h);
                nw = Math.min(SP.MAX_PX, Math.max(1, Math.round(shortP)));
                nh = Math.min(SP.MAX_PX, Math.max(1, Math.round(o === 'square' ? shortP * lastRatio : Math.max(w, h))));
            } else if (targetOrient === 'landscape') {
                var shortL = Math.min(w, h);
                nh = Math.min(SP.MAX_PX, Math.max(1, Math.round(shortL)));
                nw = Math.min(SP.MAX_PX, Math.max(1, Math.round(o === 'square' ? shortL * lastRatio : Math.max(w, h))));
            }
            return { id: a.id || 0, widthPx: nw, heightPx: nh };
        });
        applyResize({ items: items },
            targetOrient === 'square' ? 'Đã đặt khổ vuông.' : (targetOrient === 'portrait' ? 'Đã xoay dọc.' : 'Đã xoay ngang.'));
    }

    function setColorSpace(space) {
        if (!info || !info.ok) return;
        hostCall('setColorSpace', { space: space }, function (r) {
            if (!r.ok) {
                showStatus(friendlyError(r, 'Không chuyển được hệ màu.'), true);
                return;
            }
            showStatus('Đã chuyển tài liệu sang hệ màu ' + space + '.', false);
            refresh();
        });
    }

    function init() {
        var units = $('ds-units');
        if (units) {
            units.addEventListener('click', function (e) {
                var b = e.target && e.target.closest ? e.target.closest('button[data-u]') : null;
                if (!b) return;
                unit = b.getAttribute('data-u');
                persist();
                renderAll();
            });
        }
        var inp = $('doc-size-input');
        if (inp) {
            inp.addEventListener('input', function () {
                var found = SP.parse(inp.value, unit, docDpi());
                showFound(found);
            });
            inp.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    var found = SP.parse(inp.value, unit, docDpi());
                    if (found.length) applyCandidate(found[0], SP.tooBig(found[0], docDpi()) ? 10 : 1);
                    else showStatus('Không nhận diện được kích thước (vd: 1080x1350 hoặc 2m4 x 1m2).', true);
                } else if (e.key === 'Escape') {
                    hideChips();
                    renderSizeAndOrient();
                }
            });
        }
        var bAll = $('doc-ab-all'), bNone = $('doc-ab-none');
        if (bAll) bAll.onclick = function () { if (info && info.artboards) info.artboards.forEach(function (a) { selected[abKey(a)] = true; }); renderAll(); };
        if (bNone) bNone.onclick = function () { selected = {}; renderAll(); };

        var bP = $('orient-portrait'), bL = $('orient-landscape'), bS = $('orient-square');
        if (bP) bP.onclick = function () { setOrientation('portrait'); };
        if (bL) bL.onclick = function () { setOrientation('landscape'); };
        if (bS) bS.onclick = function () { setOrientation('square'); };

        var bRgb = $('color-mode-rgb'), bCmyk = $('color-mode-cmyk');
        if (bRgb) bRgb.onclick = function () { setColorSpace('RGB'); };
        if (bCmyk) bCmyk.onclick = function () { setColorSpace('CMYK'); };

        var onVisible = function () {
            if (ROOT.offsetParent === null) return;
            refresh();
        };
        document.addEventListener('tab-changed', onVisible);
        document.addEventListener('subtab-changed', onVisible);
        document.addEventListener('scctlm-ready', refresh);
        window.addEventListener('focus', function () { if (!document.hidden && ROOT.offsetParent !== null) refresh(); });
        renderAll();
    }

    root.scctlmFotoInitDocPanel = init;
    root.scctlmFotoDocPanel = { orientOf: orientOf };
}(typeof window !== 'undefined' ? window : globalThis));
