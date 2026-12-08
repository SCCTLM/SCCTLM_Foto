// UXP batchPlay implementation for Artboard -> Lưới (Layout Grid + Apply Auto-Layout).
'use strict';

const LAYOUT_GROUP = 'SCCTLM Bố cục';
const docMetaStore = new Map();

function getPs() {
    return require('photoshop');
}

function parseHex(hex) {
    let h = String(hex || '#cccccc').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    if (Number.isNaN(n)) return [204, 204, 204];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function metaKey(doc) {
    return String(doc.id || doc.title || 'doc');
}

function activeAncestorIds(doc) {
    const ids = new Set();
    for (const l of (doc.activeLayers || [])) {
        let cur = l;
        while (cur) {
            if (cur.id) ids.add(cur.id);
            cur = cur.parent;
        }
    }
    return ids;
}

async function getArtboardInfo(doc, action) {
    const meta = docMetaStore.get(metaKey(doc)) || {};
    const list = [];
    let activeIdx = 0;
    const activeIds = activeAncestorIds(doc);

    for (const layer of (doc.layers || [])) {
        try {
            const res = await action.batchPlay([{
                _obj: 'get',
                _target: [{ _ref: 'layer', _id: layer.id }, { _ref: 'document', _id: doc.id }],
                _options: { dialogOptions: 'dontDisplay' }
            }], {});
            const desc = res && res[0];
            if (desc && desc.artboard && desc.artboard.artboardRect) {
                const r = desc.artboard.artboardRect;
                if (activeIds.has(layer.id)) activeIdx = list.length;
                const k = 'ab_' + layer.id;
                const m = meta[k] || null;
                list.push({
                    i: list.length,
                    id: layer.id,
                    name: layer.name,
                    l: r.left,
                    t: r.top,
                    w: r.right - r.left,
                    h: r.bottom - r.top,
                    dpi: doc.resolution || 72,
                    hasGrid: !!(m && m.note),
                    note: (m && m.note) || ''
                });
            }
        } catch (e) { /* skip non-artboard */ }
    }
    if (!list.length) {
        const m = meta.canvas || null;
        list.push({
            i: 0, id: 0, name: doc.title || 'Canvas', l: 0, t: 0,
            w: doc.width, h: doc.height, dpi: doc.resolution || 72,
            hasGrid: !!(m && m.note), note: (m && m.note) || ''
        });
    }
    return { list, active: activeIdx, meta };
}

function guidePosToPx(positionObj, dir, doc) {
    if (!positionObj || typeof positionObj._value !== 'number') return 0;
    const val = positionObj._value;
    const unit = positionObj._unit || 'pixelsUnit';
    const dpi = doc.resolution || 72;
    if (unit === 'pixelsUnit') return val;
    if (unit === 'pointsUnit') return (val * dpi) / 72;
    if (unit === 'inchesUnit') return val * dpi;
    if (unit === 'millimetersUnit') return (val * dpi) / 25.4;
    if (unit === 'centimetersUnit') return (val * dpi) / 2.54;
    if (unit === 'percentUnit') return (val / 100) * (dir === 'V' ? doc.width : doc.height);
    return val;
}

async function listDocGuides(doc, action) {
    const res = await action.batchPlay([{
        _obj: 'get',
        _target: [{ _property: 'numberOfGuides' }, { _ref: 'document', _id: doc.id }],
        _options: { dialogOptions: 'dontDisplay' }
    }], {});
    const count = (res && res[0] && res[0].numberOfGuides) || 0;
    const guides = [];
    for (let i = 1; i <= count; i += 1) {
        try {
            const gRes = await action.batchPlay([{
                _obj: 'get',
                _target: [{ _ref: 'guide', _index: i }, { _ref: 'document', _id: doc.id }],
                _options: { dialogOptions: 'dontDisplay' }
            }], {});
            const g = gRes && gRes[0];
            if (g) {
                const ori = g.orientation && g.orientation._value;
                const dir = ori === 'vertical' ? 'V' : 'H';
                guides.push({ index: i, d: dir, p: guidePosToPx(g.position, dir, doc) });
            }
        } catch (e) { /* ignore */ }
    }
    return guides;
}

async function removeTrackedGuides(doc, action, entries) {
    if (!entries || !entries.length) return 0;
    const existing = await listDocGuides(doc, action);
    let removed = 0;
    for (let i = existing.length - 1; i >= 0; i -= 1) {
        const g = existing[i];
        const hit = entries.some((e) => e.d === g.d && Math.abs(e.p - g.p) <= 0.6);
        if (hit) {
            await action.batchPlay([{
                _obj: 'delete',
                _target: [{ _ref: 'guide', _index: g.index }],
                _options: { dialogOptions: 'dontDisplay' }
            }], {});
            removed += 1;
        }
    }
    return removed;
}

async function pickFontName(app) {
    const preferred = ['ArialMT', 'HelveticaNeue', 'Helvetica', 'SegoeUI', 'Roboto-Regular'];
    try {
        const fonts = app.fonts || [];
        for (const p of preferred) {
            if (fonts.some((f) => f.postScriptName === p)) return p;
        }
        if (fonts.length) return fonts[0].postScriptName;
    } catch (e) {}
    return 'ArialMT';
}

async function withHistory(executionContext, doc, title, fn) {
    const hc = executionContext && executionContext.hostControl;
    const susp = hc && hc.suspendHistory ? await hc.suspendHistory({ documentID: doc.id, name: title }) : null;
    try {
        return await fn();
    } finally {
        if (susp && hc && hc.resumeHistory) await hc.resumeHistory(susp);
    }
}

async function run(actionName, payload) {
    const { app, core, action, constants } = getPs();
    const doc = app.activeDocument;
    if (!doc) return JSON.stringify({ ok: false, reason: 'nodoc' });

    if (actionName === 'info') {
        const { list, active } = await getArtboardInfo(doc, action);
        const mode = String(doc.mode || '').toLowerCase();
        return JSON.stringify({
            ok: true,
            name: doc.title,
            dpi: doc.resolution || 72,
            rgb: !mode.includes('cmyk'),
            active,
            artboards: list
        });
    }

    if (actionName === 'apply') {
        const jobs = Array.isArray(payload) ? payload : [];
        let totalGuides = 0;
        await core.executeAsModal(async (ctx) => withHistory(ctx, doc, 'SCCTLM Lưới bố cục', async () => {
            const meta = docMetaStore.get(metaKey(doc)) || {};
            for (const job of jobs) {
                const key = job.id ? ('ab_' + job.id) : 'canvas';
                if (meta[key] && meta[key].guides) await removeTrackedGuides(doc, action, meta[key].guides);
                const tracked = [];
                const seenV = new Set(), seenH = new Set();
                const cmds = [];
                const pushG = (dir, pos) => {
                    const rk = Math.round(pos * 10);
                    const set = dir === 'V' ? seenV : seenH;
                    if (set.has(rk)) return;
                    set.add(rk);
                    tracked.push({ d: dir, p: Math.round(pos * 100) / 100 });
                    cmds.push({
                        _obj: 'make',
                        new: {
                            _obj: 'good',
                            position: { _unit: 'pixelsUnit', _value: pos },
                            orientation: { _enum: 'orientation', _value: dir === 'V' ? 'vertical' : 'horizontal' }
                        },
                        _target: [{ _ref: 'good' }],
                        _options: { dialogOptions: 'dontDisplay' }
                    });
                    totalGuides += 1;
                };
                for (const ln of (job.lines || [])) {
                    if (Math.abs(ln.x1 - ln.x2) < 0.01) pushG('V', (job.l || 0) + ln.x1);
                    else pushG('H', (job.t || 0) + ln.y1);
                }
                for (const rc of (job.rects || [])) {
                    const gx = (job.l || 0) + rc.x, gy = (job.t || 0) + rc.y;
                    pushG('V', gx); pushG('V', gx + rc.w);
                    pushG('H', gy); pushG('H', gy + rc.h);
                }
                if (cmds.length) await action.batchPlay(cmds, {});
                meta[key] = { note: job.note || '', guides: tracked };
            }
            docMetaStore.set(metaKey(doc), meta);
        }), { commandName: 'SCCTLM Lưới bố cục' });
        return JSON.stringify({ ok: true, guides: totalGuides, artboards: jobs.length });
    }

    if (actionName === 'clear') {
        const indices = Array.isArray(payload) ? payload : [];
        let removed = 0;
        await core.executeAsModal(async (ctx) => withHistory(ctx, doc, 'SCCTLM Xóa lưới', async () => {
            const { list, meta } = await getArtboardInfo(doc, action);
            const targetAll = !indices.length;
            for (const ab of list) {
                if (!targetAll && !indices.includes(ab.i)) continue;
                const key = ab.id ? ('ab_' + ab.id) : 'canvas';
                if (meta[key]) {
                    await removeTrackedGuides(doc, action, meta[key].guides || []);
                    delete meta[key];
                    removed += 1;
                }
            }
            docMetaStore.set(metaKey(doc), meta);
        }), { commandName: 'SCCTLM Xóa lưới' });
        return JSON.stringify({ ok: true, removed });
    }

    if (actionName === 'applyLayout') {
        const mode = String(doc.mode || '').toLowerCase();
        if (mode.includes('bitmap') || mode.includes('indexed')) {
            return JSON.stringify({ ok: false, reason: 'colormode' });
        }
        const p = payload || {};
        const blocks = Array.isArray(p.blocks) ? p.blocks : [];
        const ox = p.l || 0, oy = p.t || 0;
        const dpi = doc.resolution || 72;
        const docW = Math.max(1, doc.width), docH = Math.max(1, doc.height);
        const fontName = await pickFontName(app);
        let count = 0;

        await core.executeAsModal(async (ctx) => withHistory(ctx, doc, 'SCCTLM Áp bố cục', async () => {
            const targetAb = p.artboardId ? (doc.layers || []).find((l) => l.id === p.artboardId) : null;
            const containerLayers = targetAb && targetAb.layers ? targetAb.layers : (doc.layers || []);
            for (const existing of [...containerLayers]) {
                if (existing && existing.name === LAYOUT_GROUP) {
                    try { await existing.delete(); } catch (e) {}
                }
            }
            if (targetAb) {
                await action.batchPlay([{
                    _obj: 'select',
                    _target: [{ _ref: 'layer', _id: targetAb.id }],
                    makeVisible: false,
                    _options: { dialogOptions: 'dontDisplay' }
                }], {});
            }
            await action.batchPlay([{
                _obj: 'make',
                _target: [{ _ref: 'layerSection' }],
                using: { _obj: 'layerSection', name: LAYOUT_GROUP },
                _options: { dialogOptions: 'dontDisplay' }
            }], {});
            const groupLayer = doc.activeLayers && doc.activeLayers[0];
            if (targetAb && groupLayer && groupLayer.parent !== targetAb && constants && constants.ElementPlacement) {
                try { groupLayer.move(targetAb, constants.ElementPlacement.PLACEINSIDE); } catch (e) {}
            }
            const moveIntoGroup = async () => {
                const created = doc.activeLayers && doc.activeLayers[0];
                if (created && groupLayer && created.id !== groupLayer.id && created.parent !== groupLayer && constants && constants.ElementPlacement) {
                    try { created.move(groupLayer, constants.ElementPlacement.PLACEINSIDE); } catch (e) {}
                }
            };

            const makeShape = async (x, y, w, h, hex, round, name) => {
                const [r, g, b] = parseHex(hex);
                await action.batchPlay([{
                    _obj: 'make',
                    _target: [{ _ref: 'contentLayer' }],
                    using: {
                        _obj: 'contentLayer',
                        name: name || 'Block',
                        type: { _obj: 'solidColorLayer', color: { _obj: 'RGBColor', red: r, grain: g, blue: b } },
                        shape: {
                            _obj: round ? 'ellipse' : 'rectangle',
                            top: { _unit: 'pixelsUnit', _value: y },
                            left: { _unit: 'pixelsUnit', _value: x },
                            bottom: { _unit: 'pixelsUnit', _value: y + h },
                            right: { _unit: 'pixelsUnit', _value: x + w }
                        }
                    },
                    _options: { dialogOptions: 'dontDisplay' }
                }], {});
                await moveIntoGroup();
                count += 1;
            };

            for (const b of blocks) {
                const bx = ox + b.x, by = oy + b.y, bw = Math.max(4, b.w), bh = Math.max(4, b.h);
                if (b.kind === 'text') {
                    if (b.boxColor) await makeShape(bx, by, bw, bh, b.boxColor, false, (b.name || 'Text') + ' BG');
                    const [r, g, bl] = parseHex(b.color || '#111111');
                    const ptSize = Math.max(6, (b.fontSizePx || 14) * 72 / dpi);
                    const boxWpt = bw * 72 / dpi;
                    const boxHpt = bh * 72 / dpi;
                    const txt = String(b.text || '');
                    await action.batchPlay([{
                        _obj: 'make',
                        _target: [{ _ref: 'textLayer' }],
                        using: {
                            _obj: 'textLayer',
                            name: b.name || 'Text',
                            textKey: txt,
                            textClickPoint: {
                                _obj: 'paint',
                                horizontal: { _unit: 'percentUnit', _value: (bx / docW) * 100 },
                                vertical: { _unit: 'percentUnit', _value: (by / docH) * 100 }
                            },
                            textShape: [{
                                _obj: 'textShape',
                                char: { _enum: 'char', _value: 'box' },
                                bounds: {
                                    _obj: 'rectangle',
                                    top: { _unit: 'pointsUnit', _value: 0 },
                                    left: { _unit: 'pointsUnit', _value: 0 },
                                    bottom: { _unit: 'pointsUnit', _value: boxHpt },
                                    right: { _unit: 'pointsUnit', _value: boxWpt }
                                }
                            }],
                            textStyleRange: [{
                                _obj: 'textStyleRange',
                                from: 0,
                                to: txt.length,
                                textStyle: {
                                    _obj: 'textStyle',
                                    fontPostScriptName: fontName,
                                    size: { _unit: 'pointsUnit', _value: ptSize },
                                    color: { _obj: 'RGBColor', red: r, grain: g, blue: bl }
                                }
                            }],
                            paragraphStyleRange: [{
                                _obj: 'paragraphStyleRange',
                                from: 0,
                                to: txt.length,
                                paragraphStyle: {
                                    _obj: 'paragraphStyle',
                                    align: { _enum: 'alignmentType', _value: b.center ? 'center' : 'left' }
                                }
                            }]
                        },
                        _options: { dialogOptions: 'dontDisplay' }
                    }], {});
                    await moveIntoGroup();
                    count += 1;
                } else {
                    await makeShape(bx, by, bw, bh, b.color || '#cccccc', !!b.round, b.name || 'Block');
                }
            }
        }), { commandName: 'SCCTLM Áp bố cục' });
        return JSON.stringify({ ok: true, layers: count });
    }

    if (actionName === 'readText') {
        const { list, active } = await getArtboardInfo(doc, action);
        const abId = (payload && payload.artboardId) || (list[active] && list[active].id) || 0;
        const targetAb = abId ? (doc.layers || []).find((l) => l.id === abId) : null;
        const roots = targetAb && targetAb.layers ? targetAb.layers : (doc.layers || []);
        const found = [];
        const walk = (layers) => {
            for (const l of (layers || [])) {
                if (!l || l.visible === false) continue;
                try {
                    if (l.kind === 'text' && l.textItem && l.textItem.contents) {
                        const txt = String(l.textItem.contents).trim();
                        let sz = 12;
                        try { sz = (l.textItem.characterStyle && l.textItem.characterStyle.size) || 12; } catch (e) {}
                        if (txt) found.push({ text: txt, size: sz });
                    }
                } catch (e) {}
                if (l.layers && l.layers.length) walk(l.layers);
            }
        };
        walk(roots);
        if (!found.length) return JSON.stringify({ ok: false, reason: 'notext' });
        found.sort((a, b) => b.size - a.size);
        return JSON.stringify({
            ok: true,
            title: found[0].text,
            sapo: found.length > 1 ? found[1].text : found[0].text,
            caption: found.length > 2 ? found[2].text : '',
            count: found.length
        });
    }

    if (actionName === 'selectionSize') {
        try {
            const sb = doc.selection && doc.selection.bounds;
            if (sb && sb.width > 0 && sb.height > 0) {
                return JSON.stringify({ ok: true, w: Math.round(sb.width), h: Math.round(sb.height), source: 'selection' });
            }
        } catch (e) {}
        const active = doc.activeLayers && doc.activeLayers[0];
        if (active && active.bounds && active.bounds.width > 0 && active.bounds.height > 0) {
            return JSON.stringify({ ok: true, w: Math.round(active.bounds.width), h: Math.round(active.bounds.height), source: 'layer' });
        }
        return JSON.stringify({ ok: false, reason: 'nosel' });
    }

    if (actionName === 'resizeArtboards') {
        const job = payload || {};
        const items = Array.isArray(job.items) && job.items.length
            ? job.items
            : (Array.isArray(job.ids) ? job.ids.map((id) => ({ id, widthPx: job.widthPx, heightPx: job.heightPx, swap: !!job.swap })) : []);
        let count = 0;
        let errMsg = '';
        await core.executeAsModal(async (ctx) => withHistory(ctx, doc, 'SCCTLM Đổi kích thước artboard', async () => {
            const { list } = await getArtboardInfo(doc, action);
            for (const it of items) {
                if (!it.id) {
                    const nw = it.swap ? doc.height : Math.max(1, it.widthPx || doc.width);
                    const nh = it.swap ? doc.width : Math.max(1, it.heightPx || doc.height);
                    await doc.resizeCanvas(nw, nh, constants && constants.AnchorPosition ? constants.AnchorPosition.TOPLEFT : undefined);
                    count += 1;
                    break;
                }
                const ab = list.find((a) => a.id === it.id);
                if (!ab) continue;
                const nw = it.swap ? ab.h : Math.max(1, it.widthPx || ab.w);
                const nh = it.swap ? ab.w : Math.max(1, it.heightPx || ab.h);
                const res = await action.batchPlay([
                    { _obj: 'select', _target: [{ _ref: 'layer', _id: it.id }], makeVisible: false, _options: { dialogOptions: 'dontDisplay' } },
                    {
                        _obj: 'editArtboardEvent',
                        _target: [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }],
                        artboard: {
                            _obj: 'artboard',
                            artboardRect: { _obj: 'classFloatRect', top: ab.t, left: ab.l, bottom: ab.t + nh, right: ab.l + nw }
                        },
                        _options: { dialogOptions: 'dontDisplay' }
                    }
                ], {});
                const bad = Array.isArray(res) && res.find((r) => r && (r._obj === 'error' || r.message));
                if (bad) { errMsg = bad.message || 'error'; break; }
                count += 1;
            }
        }), { commandName: 'SCCTLM Đổi kích thước artboard' });
        if (errMsg) return JSON.stringify({ ok: false, reason: 'error', raw: errMsg });
        return JSON.stringify(count > 0 ? { ok: true, count } : { ok: false, reason: 'notfound' });
    }

    if (actionName === 'setColorSpace') {
        const space = payload && payload.space;
        if (space !== 'RGB' && space !== 'CMYK') return JSON.stringify({ ok: false, reason: 'invalid' });
        const curMode = String(doc.mode || '').toLowerCase();
        const curIsCmyk = curMode.includes('cmyk');
        if ((space === 'CMYK' && curIsCmyk) || (space === 'RGB' && !curIsCmyk && curMode.includes('rgb'))) {
            return JSON.stringify({ ok: true, rgb: !curIsCmyk });
        }
        let errMsg = '';
        await core.executeAsModal(async () => {
            const res = await action.batchPlay([{
                _obj: 'convertMode',
                to: { _class: space === 'CMYK' ? 'CMYKColorMode' : 'RGBColorMode' },
                _options: { dialogOptions: 'dontDisplay' }
            }], {});
            const bad = Array.isArray(res) && res.find((r) => r && (r._obj === 'error' || r.message));
            if (bad) errMsg = bad.message || 'error';
        }, { commandName: 'SCCTLM Đổi hệ màu' });
        if (errMsg) return JSON.stringify({ ok: false, reason: 'error', raw: errMsg });
        return JSON.stringify({ ok: true, rgb: !String(doc.mode || '').toLowerCase().includes('cmyk') });
    }

    return JSON.stringify({ ok: false, reason: 'invalid_action' });
}

module.exports = { run };
