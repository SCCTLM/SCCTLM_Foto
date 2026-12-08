/*
 * LAYOUTGRID - Photoshop ExtendScript host for the Artboard -> Luoi tab (CEP).
 * Strict ASCII only (required by tests/check-script-stability.js); zero CEP APIs.
 * Supports multi-artboard documents and standard single-canvas documents.
 * Tracks SCCTLM-created guides in doc.info.instructions so clear/re-apply never wipes user guides.
 */
$._ext_LAYOUTGRID = {
    META_START: '[[SCCTLM_LG]]',
    META_END: '[[/SCCTLM_LG]]',
    LAYOUT_GROUP: 'SCCTLM B\u1ED1 c\u1EE5c',

    jsonStr: function (s) {
        return '"' + String(s || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"')
            .replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t') + '"';
    },

    toJson: function (v) {
        var t = typeof v, out, i, k;
        if (v === null || t === 'undefined') return 'null';
        if (t === 'number') return isFinite(v) ? String(v) : '0';
        if (t === 'boolean') return v ? 'true' : 'false';
        if (t === 'string') return this.jsonStr(v);
        if (v instanceof Array) {
            out = [];
            for (i = 0; i < v.length; i += 1) out.push(this.toJson(v[i]));
            return '[' + out.join(',') + ']';
        }
        out = [];
        for (k in v) if (v.hasOwnProperty(k)) out.push(this.jsonStr(k) + ':' + this.toJson(v[k]));
        return '{' + out.join(',') + '}';
    },

    // Strict recursive-descent JSON parser (pure ES3, zero eval) for untrusted document metadata.
    parseJson: function (src) {
        var s = String(src || ''), i = 0, len = s.length;
        function ws() { while (i < len && ' \t\r\n'.indexOf(s.charAt(i)) >= 0) i += 1; }
        function parseStr() {
            var out = '', ch, hex;
            i += 1;
            while (i < len) {
                ch = s.charAt(i); i += 1;
                if (ch === '"') return out;
                if (ch === '\\') {
                    ch = s.charAt(i); i += 1;
                    if (ch === '"' || ch === '\\' || ch === '/') out += ch;
                    else if (ch === 'b') out += '\b';
                    else if (ch === 'f') out += '\f';
                    else if (ch === 'n') out += '\n';
                    else if (ch === 'r') out += '\r';
                    else if (ch === 't') out += '\t';
                    else if (ch === 'u') {
                        hex = s.substr(i, 4);
                        if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new Error('bad unicode');
                        out += String.fromCharCode(parseInt(hex, 16));
                        i += 4;
                    } else throw new Error('bad escape');
                } else out += ch;
            }
            throw new Error('unterminated string');
        }
        function parseVal() {
            ws();
            if (i >= len) throw new Error('eof');
            var c = s.charAt(i);
            if (c === '"') return parseStr();
            if (c === '{') {
                var obj = {}; i += 1; ws();
                if (s.charAt(i) === '}') { i += 1; return obj; }
                while (i < len) {
                    ws(); if (s.charAt(i) !== '"') throw new Error('bad key');
                    var k = parseStr(); ws();
                    if (s.charAt(i) !== ':') throw new Error('bad colon');
                    i += 1; obj[k] = parseVal(); ws();
                    if (s.charAt(i) === '}') { i += 1; return obj; }
                    if (s.charAt(i) !== ',') throw new Error('bad comma');
                    i += 1;
                }
                throw new Error('unterminated obj');
            }
            if (c === '[') {
                var arr = []; i += 1; ws();
                if (s.charAt(i) === ']') { i += 1; return arr; }
                while (i < len) {
                    arr.push(parseVal()); ws();
                    if (s.charAt(i) === ']') { i += 1; return arr; }
                    if (s.charAt(i) !== ',') throw new Error('bad comma');
                    i += 1;
                }
                throw new Error('unterminated arr');
            }
            if (s.substr(i, 4) === 'true') { i += 4; return true; }
            if (s.substr(i, 5) === 'false') { i += 5; return false; }
            if (s.substr(i, 4) === 'null') { i += 4; return null; }
            var m = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(s.substr(i));
            if (m) { i += m[0].length; return parseFloat(m[0]); }
            throw new Error('bad token');
        }
        try {
            var val = parseVal(); ws();
            return i === len ? val : null;
        } catch (e) { return null; }
    },

    readMeta: function (doc) {
        try {
            var raw = String(doc.info.instructions || '');
            var a = raw.indexOf(this.META_START);
            var b = raw.indexOf(this.META_END);
            if (a >= 0 && b > a) {
                var parsed = this.parseJson(raw.substring(a + this.META_START.length, b));
                if (parsed && typeof parsed === 'object') return parsed;
            }
        } catch (e) {}
        return {};
    },

    writeMeta: function (doc, meta) {
        try {
            var raw = String(doc.info.instructions || '');
            var a = raw.indexOf(this.META_START);
            var b = raw.indexOf(this.META_END);
            var clean = (a >= 0 && b > a)
                ? (raw.substring(0, a) + raw.substring(b + this.META_END.length)).replace(/\s+$/, '')
                : raw.replace(/\s+$/, '');
            var hasAny = false, k;
            for (k in meta) if (meta.hasOwnProperty(k)) { hasAny = true; break; }
            var block = hasAny ? (this.META_START + this.toJson(meta) + this.META_END) : '';
            doc.info.instructions = clean && block ? (clean + '\n' + block) : (clean || block);
        } catch (e) {}
    },

    artboardRect: function (layer) {
        try {
            var ref = new ActionReference();
            ref.putIdentifier(charIDToTypeID('Lyr '), layer.id);
            var desc = executeActionGet(ref);
            if (!desc.hasKey(stringIDToTypeID('artboard'))) return null;
            var rect = desc.getObjectValue(stringIDToTypeID('artboard')).getObjectValue(stringIDToTypeID('artboardRect'));
            return {
                left: rect.getDouble(stringIDToTypeID('left')),
                top: rect.getDouble(stringIDToTypeID('top')),
                right: rect.getDouble(stringIDToTypeID('right')),
                bottom: rect.getDouble(stringIDToTypeID('bottom'))
            };
        } catch (e) { return null; }
    },

    activeArtboardId: function (doc) {
        try {
            var cur = doc.activeLayer;
            while (cur && cur.typename !== 'Document') {
                if (cur.typename === 'LayerSet' && this.artboardRect(cur)) return cur.id;
                cur = cur.parent;
            }
        } catch (e) {}
        return 0;
    },

    collectArtboards: function (doc, meta) {
        var list = [], activeId = this.activeArtboardId(doc), activeIdx = 0, i, ls, r, key, m;
        for (i = 0; i < doc.layerSets.length; i += 1) {
            ls = doc.layerSets[i];
            r = this.artboardRect(ls);
            if (!r) continue;
            if (ls.id === activeId) activeIdx = list.length;
            key = 'ab_' + ls.id;
            m = meta[key] || null;
            list.push({
                i: list.length,
                id: ls.id,
                name: ls.name,
                l: r.left,
                t: r.top,
                w: r.right - r.left,
                h: r.bottom - r.top,
                dpi: doc.resolution,
                hasGrid: !!(m && m.note),
                note: (m && m.note) || ''
            });
        }
        if (!list.length) {
            var wPx = doc.width.as('px');
            var hPx = doc.height.as('px');
            m = meta.canvas || null;
            list.push({
                i: 0, id: 0, name: doc.name, l: 0, t: 0, w: wPx, h: hPx,
                dpi: doc.resolution, hasGrid: !!(m && m.note), note: (m && m.note) || ''
            });
        }
        return { list: list, active: activeIdx };
    },

    info: function () {
        if (!app.documents.length) return this.toJson({ ok: false, reason: 'nodoc' });
        var doc = app.activeDocument;
        var meta = this.readMeta(doc);
        var col = this.collectArtboards(doc, meta);
        var isRgb = doc.mode !== DocumentMode.CMYK;
        return this.toJson({
            ok: true,
            name: doc.name,
            dpi: doc.resolution,
            rgb: isRgb,
            active: col.active,
            artboards: col.list
        });
    },

    removeTrackedGuides: function (doc, entries) {
        if (!entries || !entries.length) return 0;
        var removed = 0, i, j, g, pos, dir;
        for (i = doc.guides.length - 1; i >= 0; i -= 1) {
            g = doc.guides[i];
            pos = g.coordinate.as('px');
            dir = g.direction === Direction.VERTICAL ? 'V' : 'H';
            for (j = 0; j < entries.length; j += 1) {
                if (entries[j].d === dir && Math.abs(entries[j].p - pos) <= 0.6) {
                    g.remove();
                    removed += 1;
                    break;
                }
            }
        }
        return removed;
    },

    _runApply: function () {
        var self = $._ext_LAYOUTGRID;
        var doc = app.activeDocument;
        var jobs = self._jobs || [];
        var meta = self.readMeta(doc);
        var totalGuides = 0, j, job, key, tracked, seenV, seenH, k, ln, rc, gx, gy;

        for (j = 0; j < jobs.length; j += 1) {
            job = jobs[j];
            key = job.id ? ('ab_' + job.id) : 'canvas';
            if (meta[key] && meta[key].guides) self.removeTrackedGuides(doc, meta[key].guides);
            tracked = [];
            seenV = {};
            seenH = {};
            var addG = function (dir, pos) {
                var rk = Math.round(pos * 10);
                if (dir === 'V') { if (seenV[rk]) return; seenV[rk] = 1; doc.guides.add(Direction.VERTICAL, UnitValue(pos, 'px')); }
                else { if (seenH[rk]) return; seenH[rk] = 1; doc.guides.add(Direction.HORIZONTAL, UnitValue(pos, 'px')); }
                tracked.push({ d: dir, p: Math.round(pos * 100) / 100 });
                totalGuides += 1;
            };
            var lines = job.lines || [];
            for (k = 0; k < lines.length; k += 1) {
                ln = lines[k];
                if (Math.abs(ln.x1 - ln.x2) < 0.01) addG('V', (job.l || 0) + ln.x1);
                else addG('H', (job.t || 0) + ln.y1);
            }
            if (job.rects && job.rects.length) {
                for (k = 0; k < job.rects.length; k += 1) {
                    rc = job.rects[k];
                    gx = (job.l || 0) + rc.x;
                    gy = (job.t || 0) + rc.y;
                    addG('V', gx);
                    addG('V', gx + rc.w);
                    addG('H', gy);
                    addG('H', gy + rc.h);
                }
            }
            meta[key] = { note: job.note || '', guides: tracked };
        }
        self.writeMeta(doc, meta);
        self._result = { ok: true, guides: totalGuides, artboards: jobs.length };
    },

    apply: function (jobs) {
        if (!app.documents.length) return this.toJson({ ok: false, reason: 'nodoc' });
        var oldUnits = app.preferences.rulerUnits;
        var oldDialogs = app.displayDialogs;
        app.preferences.rulerUnits = Units.PIXELS;
        app.displayDialogs = DialogModes.NO;
        this._jobs = jobs;
        this._result = { ok: false, reason: 'error' };
        try {
            app.activeDocument.suspendHistory('SCCTLM Luoi bo cuc', '$._ext_LAYOUTGRID._runApply()');
        } catch (e) {
            this._result = { ok: false, reason: 'error' };
        } finally {
            app.preferences.rulerUnits = oldUnits;
            app.displayDialogs = oldDialogs;
        }
        return this.toJson(this._result);
    },

    _runClear: function () {
        var self = $._ext_LAYOUTGRID;
        var doc = app.activeDocument;
        var indices = self._indices || [];
        var meta = self.readMeta(doc);
        var col = self.collectArtboards(doc, meta);
        var removedCount = 0, i, ab, key;
        var targetAll = !indices.length;

        for (i = 0; i < col.list.length; i += 1) {
            ab = col.list[i];
            if (!targetAll) {
                var hit = false, j;
                for (j = 0; j < indices.length; j += 1) if (indices[j] === ab.i) { hit = true; break; }
                if (!hit) continue;
            }
            key = ab.id ? ('ab_' + ab.id) : 'canvas';
            if (meta[key]) {
                self.removeTrackedGuides(doc, meta[key].guides || []);
                delete meta[key];
                removedCount += 1;
            }
        }
        self.writeMeta(doc, meta);
        self._result = { ok: true, removed: removedCount };
    },

    clear: function (indices) {
        if (!app.documents.length) return this.toJson({ ok: false, reason: 'nodoc' });
        var oldUnits = app.preferences.rulerUnits;
        var oldDialogs = app.displayDialogs;
        app.preferences.rulerUnits = Units.PIXELS;
        app.displayDialogs = DialogModes.NO;
        this._indices = indices || [];
        this._result = { ok: false, reason: 'error' };
        try {
            app.activeDocument.suspendHistory('SCCTLM Xoa luoi', '$._ext_LAYOUTGRID._runClear()');
        } catch (e) {
            this._result = { ok: false, reason: 'error' };
        } finally {
            app.preferences.rulerUnits = oldUnits;
            app.displayDialogs = oldDialogs;
        }
        return this.toJson(this._result);
    },

    parseHex: function (hex) {
        var h = String(hex || '#cccccc').replace('#', '');
        if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
        var n = parseInt(h, 16);
        if (isNaN(n)) return [204, 204, 204];
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    },

    makeShape: function (x, y, w, h, hex, round, name) {
        var rgbArr = this.parseHex(hex);
        var rgb = new ActionDescriptor();
        rgb.putDouble(charIDToTypeID('Rd  '), rgbArr[0]);
        rgb.putDouble(charIDToTypeID('Grn '), rgbArr[1]);
        rgb.putDouble(charIDToTypeID('Bl  '), rgbArr[2]);
        var solid = new ActionDescriptor();
        solid.putObject(charIDToTypeID('Clr '), charIDToTypeID('RGBC'), rgb);
        var shapeRect = new ActionDescriptor();
        shapeRect.putUnitDouble(charIDToTypeID('Top '), charIDToTypeID('#Pxl'), y);
        shapeRect.putUnitDouble(charIDToTypeID('Left'), charIDToTypeID('#Pxl'), x);
        shapeRect.putUnitDouble(charIDToTypeID('Btom'), charIDToTypeID('#Pxl'), y + h);
        shapeRect.putUnitDouble(charIDToTypeID('Rght'), charIDToTypeID('#Pxl'), x + w);
        var layerDesc = new ActionDescriptor();
        layerDesc.putObject(charIDToTypeID('Type'), stringIDToTypeID('solidColorLayer'), solid);
        layerDesc.putObject(charIDToTypeID('Shp '), charIDToTypeID(round ? 'Elps' : 'Rctn'), shapeRect);
        var ref = new ActionReference();
        ref.putClass(stringIDToTypeID('contentLayer'));
        var desc = new ActionDescriptor();
        desc.putReference(charIDToTypeID('null'), ref);
        desc.putObject(charIDToTypeID('Usng'), stringIDToTypeID('contentLayer'), layerDesc);
        executeAction(charIDToTypeID('Mk  '), desc, DialogModes.NO);
        app.activeDocument.activeLayer.name = name || 'Shape';
        return app.activeDocument.activeLayer;
    },

    findArtboardSet: function (doc, id) {
        if (!id) return null;
        for (var i = 0; i < doc.layerSets.length; i += 1) {
            if (doc.layerSets[i].id === id) return doc.layerSets[i];
        }
        return null;
    },

    _runApplyLayout: function () {
        var self = $._ext_LAYOUTGRID;
        var doc = app.activeDocument;
        var p = self._layout;
        var parentSet = self.findArtboardSet(doc, p.artboardId);
        var container = parentSet || doc;
        var i;
        for (i = container.layerSets.length - 1; i >= 0; i -= 1) {
            if (container.layerSets[i].name === self.LAYOUT_GROUP) container.layerSets[i].remove();
        }
        var grp = container.layerSets.add();
        grp.name = self.LAYOUT_GROUP;
        var ox = p.l || 0, oy = p.t || 0, dpi = doc.resolution || 72, count = 0;

        for (i = 0; i < p.blocks.length; i += 1) {
            var b = p.blocks[i];
            var bx = ox + b.x, by = oy + b.y, bw = Math.max(4, b.w), bh = Math.max(4, b.h);
            if (b.kind === 'text') {
                if (b.boxColor) {
                    var boxLyr = self.makeShape(bx, by, bw, bh, b.boxColor, false, (b.name || 'Text') + ' BG');
                    if (boxLyr.parent !== grp) boxLyr.move(grp, ElementPlacement.INSIDE);
                    count += 1;
                }
                var tLyr = grp.artLayers.add();
                tLyr.kind = LayerKind.TEXT;
                tLyr.name = b.name || 'Text';
                var ti = tLyr.textItem;
                ti.kind = TextType.PARAGRAPHTEXT;
                ti.position = [UnitValue(bx, 'px'), UnitValue(by, 'px')];
                ti.width = UnitValue(bw, 'px');
                ti.height = UnitValue(bh, 'px');
                ti.size = UnitValue(Math.max(6, (b.fontSizePx || 14) * 72 / dpi), 'pt');
                ti.contents = String(b.text || '');
                if (b.center) ti.justification = Justification.CENTER;
                var tc = new SolidColor(), rgb = self.parseHex(b.color || '#111111');
                tc.rgb.red = rgb[0]; tc.rgb.green = rgb[1]; tc.rgb.blue = rgb[2];
                ti.color = tc;
                count += 1;
            } else {
                var sLyr = self.makeShape(bx, by, bw, bh, b.color || '#cccccc', !!b.round, b.name || 'Block');
                if (sLyr.parent !== grp) sLyr.move(grp, ElementPlacement.INSIDE);
                count += 1;
            }
        }
        self._result = { ok: true, layers: count };
    },

    applyLayout: function (payload) {
        if (!app.documents.length) return this.toJson({ ok: false, reason: 'nodoc' });
        var doc = app.activeDocument;
        if (doc.mode === DocumentMode.BITMAP || doc.mode === DocumentMode.INDEXEDCOLOR) {
            return this.toJson({ ok: false, reason: 'colormode' });
        }
        var oldUnits = app.preferences.rulerUnits;
        var oldDialogs = app.displayDialogs;
        app.preferences.rulerUnits = Units.PIXELS;
        app.displayDialogs = DialogModes.NO;
        this._layout = payload;
        this._result = { ok: false, reason: 'error' };
        try {
            doc.suspendHistory('SCCTLM Ap bo cuc', '$._ext_LAYOUTGRID._runApplyLayout()');
        } catch (e) {
            this._result = { ok: false, reason: 'error' };
        } finally {
            app.preferences.rulerUnits = oldUnits;
            app.displayDialogs = oldDialogs;
        }
        return this.toJson(this._result);
    },

    collectTextInContainer: function (container, out) {
        var i, lyr, txt, sz;
        for (i = 0; i < container.artLayers.length; i += 1) {
            lyr = container.artLayers[i];
            if (!lyr.visible || lyr.kind !== LayerKind.TEXT) continue;
            try {
                txt = String(lyr.textItem.contents || '').replace(/^\s+|\s+$/g, '');
                if (!txt) continue;
                sz = 12;
                try { sz = lyr.textItem.size.as('pt'); } catch (e) {}
                out.push({ text: txt, size: sz });
            } catch (e) {}
        }
        for (i = 0; i < container.layerSets.length; i += 1) {
            if (!container.layerSets[i].visible) continue;
            this.collectTextInContainer(container.layerSets[i], out);
        }
    },

    readText: function (payload) {
        if (!app.documents.length) return this.toJson({ ok: false, reason: 'nodoc' });
        var doc = app.activeDocument;
        var abId = payload && payload.artboardId ? payload.artboardId : this.activeArtboardId(doc);
        var container = this.findArtboardSet(doc, abId) || doc;
        var found = [];
        this.collectTextInContainer(container, found);
        if (!found.length) return this.toJson({ ok: false, reason: 'notext' });
        found.sort(function (a, b) { return b.size - a.size; });
        return this.toJson({
            ok: true,
            title: found[0].text,
            sapo: found.length > 1 ? found[1].text : found[0].text,
            caption: found.length > 2 ? found[2].text : '',
            count: found.length
        });
    },

    selectionSize: function () {
        if (!app.documents.length) return this.toJson({ ok: false, reason: 'nodoc' });
        var doc = app.activeDocument;
        var oldUnits = app.preferences.rulerUnits;
        app.preferences.rulerUnits = Units.PIXELS;
        try {
            var b;
            try {
                b = doc.selection.bounds;
                var sw = b[2].as('px') - b[0].as('px');
                var sh = b[3].as('px') - b[1].as('px');
                if (sw > 0 && sh > 0) return this.toJson({ ok: true, w: Math.round(sw), h: Math.round(sh), source: 'selection' });
            } catch (e) {}
            try {
                if (doc.activeLayer) {
                    b = doc.activeLayer.bounds;
                    var lw = b[2].as('px') - b[0].as('px');
                    var lh = b[3].as('px') - b[1].as('px');
                    if (lw > 0 && lh > 0) return this.toJson({ ok: true, w: Math.round(lw), h: Math.round(lh), source: 'layer' });
                }
            } catch (e) {}
            return this.toJson({ ok: false, reason: 'nosel' });
        } finally {
            app.preferences.rulerUnits = oldUnits;
        }
    },

    editArtboardRect: function (layerId, left, top, right, bottom) {
        var selRef = new ActionReference();
        selRef.putIdentifier(charIDToTypeID('Lyr '), layerId);
        var selDesc = new ActionDescriptor();
        selDesc.putReference(charIDToTypeID('null'), selRef);
        selDesc.putBoolean(charIDToTypeID('MkVs'), false);
        executeAction(charIDToTypeID('slct'), selDesc, DialogModes.NO);

        var rect = new ActionDescriptor();
        rect.putDouble(stringIDToTypeID('top'), top);
        rect.putDouble(stringIDToTypeID('left'), left);
        rect.putDouble(stringIDToTypeID('bottom'), bottom);
        rect.putDouble(stringIDToTypeID('right'), right);
        var abObj = new ActionDescriptor();
        abObj.putObject(stringIDToTypeID('artboardRect'), stringIDToTypeID('classFloatRect'), rect);
        var targetRef = new ActionReference();
        targetRef.putEnumerated(charIDToTypeID('Lyr '), charIDToTypeID('Ordn'), charIDToTypeID('Trgt'));
        var desc = new ActionDescriptor();
        desc.putReference(charIDToTypeID('null'), targetRef);
        desc.putObject(stringIDToTypeID('artboard'), stringIDToTypeID('artboard'), abObj);
        executeAction(stringIDToTypeID('editArtboardEvent'), desc, DialogModes.NO);
    },

    _runResizeArtboards: function () {
        var self = $._ext_LAYOUTGRID;
        var doc = app.activeDocument;
        var job = self._resizeJob || {};
        var items = job.items;
        var i, it, ls, r, nw, nh, count = 0;
        if (!items || !items.length) {
            items = [];
            var ids = job.ids || [];
            for (i = 0; i < ids.length; i += 1) {
                items.push({ id: ids[i], widthPx: job.widthPx, heightPx: job.heightPx, swap: !!job.swap });
            }
        }
        for (i = 0; i < items.length; i += 1) {
            it = items[i];
            if (!it.id) {
                var cw = doc.width.as('px'), ch = doc.height.as('px');
                nw = it.swap ? ch : Math.max(1, it.widthPx || cw);
                nh = it.swap ? cw : Math.max(1, it.heightPx || ch);
                doc.resizeCanvas(UnitValue(nw, 'px'), UnitValue(nh, 'px'), AnchorPosition.TOPLEFT);
                count += 1;
                break;
            }
            ls = self.findArtboardSet(doc, it.id);
            if (!ls) continue;
            r = self.artboardRect(ls);
            if (!r) continue;
            nw = it.swap ? (r.bottom - r.top) : Math.max(1, it.widthPx || (r.right - r.left));
            nh = it.swap ? (r.right - r.left) : Math.max(1, it.heightPx || (r.bottom - r.top));
            self.editArtboardRect(ls.id, r.left, r.top, r.left + nw, r.top + nh);
            count += 1;
        }
        self._result = count > 0 ? { ok: true, count: count } : { ok: false, reason: 'notfound' };
    },

    resizeArtboards: function (job) {
        if (!app.documents.length) return this.toJson({ ok: false, reason: 'nodoc' });
        var oldUnits = app.preferences.rulerUnits;
        var oldDialogs = app.displayDialogs;
        app.preferences.rulerUnits = Units.PIXELS;
        app.displayDialogs = DialogModes.NO;
        this._resizeJob = job || {};
        this._result = { ok: false, reason: 'error' };
        try {
            app.activeDocument.suspendHistory('SCCTLM Doi kich thuoc artboard', '$._ext_LAYOUTGRID._runResizeArtboards()');
        } catch (e) {
            this._result = { ok: false, reason: 'error' };
        } finally {
            app.preferences.rulerUnits = oldUnits;
            app.displayDialogs = oldDialogs;
        }
        return this.toJson(this._result);
    },

    setColorSpace: function (payload) {
        if (!app.documents.length) return this.toJson({ ok: false, reason: 'nodoc' });
        var space = payload && payload.space;
        if (space !== 'RGB' && space !== 'CMYK') return this.toJson({ ok: false, reason: 'invalid' });
        var doc = app.activeDocument;
        var oldDialogs = app.displayDialogs;
        app.displayDialogs = DialogModes.NO;
        try {
            doc.changeMode(space === 'CMYK' ? ChangeMode.CMYK : ChangeMode.RGB);
            return this.toJson({ ok: true, rgb: doc.mode !== DocumentMode.CMYK });
        } catch (e) {
            return this.toJson({ ok: false, reason: 'error' });
        } finally {
            app.displayDialogs = oldDialogs;
        }
    }
};
