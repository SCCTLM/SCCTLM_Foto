/* Co giãn các vùng [data-fill="height"|"max"] theo khoảng trống dọc của panel (chuyển thể từ SCCTLM_Vector).
   Không gọi resizeContent/fitHeight để tránh vòng lặp đổi kích thước cửa sổ CEP. */
(function (global) {
    'use strict';

    var doc = document;
    var busy = false;
    var queued = false;
    var RESERVE = 6;

    function isVisible(el) {
        return el.offsetParent !== null || (global.getComputedStyle && global.getComputedStyle(el).position === 'fixed');
    }

    function contentBottom() {
        var max = 0;
        var scrollY = global.pageYOffset || 0;
        var panel = doc.querySelector('.panel');
        var host = panel || doc.body;
        if (!host) return 0;
        var rect = host.getBoundingClientRect ? host.getBoundingClientRect() : null;
        if (rect && rect.height > 0) max = rect.bottom + scrollY;
        var padBottom = global.getComputedStyle ? (parseFloat(global.getComputedStyle(doc.body).paddingBottom) || 0) : 0;
        return max + padBottom;
    }

    function fit() {
        queued = false;
        if (busy || !doc.querySelectorAll) return;
        busy = true;
        try {
            var all = doc.querySelectorAll('[data-fill]');
            var active = [];
            Array.prototype.forEach.call(all, function (el) {
                var prop = el.getAttribute('data-fill') === 'max' ? 'maxHeight' : 'height';
                if (el.style[prop]) el.style[prop] = '';
                if (isVisible(el)) active.push({ el: el, prop: prop });
            });
            if (active.length) {
                var spare = (global.innerHeight || 0) - contentBottom() - RESERVE;
                if (spare > 4) {
                    var each = Math.floor(spare / active.length);
                    active.forEach(function (item) {
                        var cs = global.getComputedStyle ? global.getComputedStyle(item.el) : {};
                        var cap = parseFloat(item.el.getAttribute('data-fill-max')) || 1e9;
                        var now = item.prop === 'height'
                            ? item.el.getBoundingClientRect().height
                            : (parseFloat(cs.maxHeight) || item.el.scrollHeight || 0);
                        var add = Math.min(each, cap - now);
                        if (add > 1) {
                            var base = item.prop === 'height' ? (parseFloat(cs.height) || now) : now;
                            item.el.style[item.prop] = Math.round(base + add) + 'px';
                        }
                    });
                }
            }
        } finally {
            busy = false;
        }
    }

    function refit() {
        if (queued) return;
        queued = true;
        (global.requestAnimationFrame || setTimeout)(fit, 0);
    }

    if (global.addEventListener) {
        global.addEventListener('resize', function () { if (!busy) refit(); });
    }
    if (doc.addEventListener) {
        doc.addEventListener('tab-changed', refit);
        doc.addEventListener('subtab-changed', refit);
    }
    global.PanelFit = { fit: fit, refit: refit };
}(window));
