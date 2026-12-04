/* ==========================================================================
   AI architecture picker - engine
   --------------------------------------------------------------------------
   Reads two config files and runs the step-by-step tool:
     knowledge.yaml.js  what the picker knows (options, questions, scores, limits)
     flow.yaml.js       how the visitor moves through it (the state machine)
   To change wording, scores, questions or their order, edit the YAML files.
   This file only needs changes when the behaviour of the tool itself changes.

   Part 1 (Core) is pure logic with no DOM, so it can be tested in Node.
   Part 2 (UI) draws the screens.
   ========================================================================== */
(function (root) {
    'use strict';

    var UNSURE = '?';

    /* ======================================================================
       PART 1 - CORE (no DOM)
       ====================================================================== */
    var Core = {};

    /* Does a rule from the YAML hold for these answers? */
    Core.test = function (rule, answers) {
        if (!rule) return true;
        if (rule.all) return rule.all.every(function (r) { return Core.test(r, answers); });
        if (rule.any) return rule.any.some(function (r) { return Core.test(r, answers); });
        if (rule.not) return !Core.test(rule.not, answers);
        var v = answers[rule.q];
        if (v == null) return false;
        if (rule.is != null) return v === String(rule.is);
        if (rule['in']) return rule['in'].map(String).indexOf(v) >= 0;
        return false;
    };

    /* Walk the path with the current answers.
       Returns the items that are shown, the answers that count ("effective"),
       and which of those were filled in automatically. */
    Core.resolve = function (flow, answers) {
        var eff = {}, derived = {}, visible = [], skipped = [];
        flow.path.forEach(function (node) {
            var show = Core.test(node.when, eff);
            if (node.type === 'question') {
                var q = node.question;
                if (show) {
                    visible.push(node);
                    if (answers[q] != null) eff[q] = answers[q];
                } else if (node.otherwise != null) {
                    eff[q] = String(node.otherwise);
                    derived[q] = true;
                    skipped.push(node);
                } else {
                    skipped.push(node);
                }
            } else if (show) {
                visible.push(node);
            }
        });
        return { visible: visible, eff: eff, derived: derived, skipped: skipped };
    };

    function byId(list, id) {
        for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
        return null;
    }
    function choiceOf(question, value) {
        for (var i = 0; i < question.choices.length; i++) {
            if (String(question.choices[i].value) === value) return question.choices[i];
        }
        return null;
    }
    Core.byId = byId;
    Core.choiceOf = choiceOf;

    /* Score every architecture and pick the top 2.
       eff      the answers that count (from Core.resolve)
       derived  answers filled in automatically. They still trigger hard limits
                and warnings, but they add no points and do not count as answers. */
    Core.evaluate = function (K, eff, derived) {
        derived = derived || {};
        var order = {};
        var rows = K.architectures.map(function (a, i) {
            order[a.id] = i;
            return { id: a.id, score: 0, min: 0, max: 0, fit: 0, ruledOut: [], warnings: [] };
        });
        var real = 0;

        K.questions.forEach(function (q) {
            var v = eff[q.id];
            if (v == null || v === UNSURE || derived[q.id]) return;
            var c = choiceOf(q, v);
            if (!c) return;
            real++;
            rows.forEach(function (r) {
                var lo = Infinity, hi = -Infinity;
                q.choices.forEach(function (o) {
                    var s = o.scores[r.id] || 0;
                    if (s < lo) lo = s;
                    if (s > hi) hi = s;
                });
                r.min += lo; r.max += hi; r.score += (c.scores[r.id] || 0);
            });
        });

        (K.hard_limits || []).forEach(function (h) {
            if (Core.test(h.when, eff)) h.rule_out.forEach(function (id) { rows[order[id]].ruledOut.push(h.reason); });
        });
        (K.warnings || []).forEach(function (w) {
            if (Core.test(w.when, eff)) w.applies_to.forEach(function (id) { rows[order[id]].warnings.push(w.text); });
        });

        rows.forEach(function (r) {
            r.fit = (real && r.max > r.min) ? Math.round(100 * (r.score - r.min) / (r.max - r.min)) : 0;
        });

        // Highest fit first; on a tie the simpler architecture comes first.
        var open = rows.filter(function (r) { return !r.ruledOut.length; })
                       .sort(function (a, b) { return (b.fit - a.fit) || (order[a.id] - order[b.id]); });
        var best = open[0] || null, first = best, second = null;
        if (best) {
            // Simplicity rule, one rung only: the best option's own "simpler" step
            // (set per architecture in knowledge.yaml.js) wins if it is close enough.
            var simplerId = K.architectures[order[best.id]].simpler;
            var simpler = simplerId ? open.filter(function (r) { return r.id === simplerId; })[0] : null;
            if (simpler && simpler.fit >= best.fit - K.settings.simplicity_margin) first = simpler;
            second = open.filter(function (r) { return r.id !== first.id; })[0] || null;
        }
        return {
            rows: rows, real: real, best: best, first: first, second: second,
            simplicityApplied: !!(best && first && best.id !== first.id),
            enough: real >= K.settings.min_real_answers
        };
    };

    /* Which answers speak for and against one architecture? */
    Core.reasons = function (K, eff, archId, derived) {
        derived = derived || {};
        var list = [];
        K.questions.forEach(function (q) {
            var v = eff[q.id];
            if (v == null || v === UNSURE || derived[q.id]) return;
            var c = choiceOf(q, v);
            if (c) list.push({ question: q, choice: c, s: c.scores[archId] || 0 });
        });
        return {
            pro: list.filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 3),
            con: list.filter(function (x) { return x.s < 0; }).sort(function (a, b) { return a.s - b.s; }).slice(0, 2)
        };
    };

    /* Advice for combining two architectures (ids in any order).
       Falls back to settings.combo_fallback with {simpler} and {other} filled in. */
    Core.combo = function (K, idA, idB) {
        var found = null;
        (K.combos || []).forEach(function (c) {
            if ((c.pair[0] === idA && c.pair[1] === idB) || (c.pair[0] === idB && c.pair[1] === idA)) found = c.text;
        });
        if (found || !K.settings.combo_fallback) return found;
        var ia = -1, ib = -1;
        K.architectures.forEach(function (a, i) { if (a.id === idA) ia = i; if (a.id === idB) ib = i; });
        var lo = K.architectures[Math.min(ia, ib)], hi = K.architectures[Math.max(ia, ib)];
        return K.settings.combo_fallback.replace(/\{simpler\}/g, lo.name).replace(/\{other\}/g, hi.name.toLowerCase());
    };

    /* The building blocks of one architecture for these answers.
       Returns [{ id, label, hint, w, added }], biggest part first, then in the
       order of K.components. `added` = true when an answer added or raised it. */
    Core.components = function (K, archId, eff) {
        var arch = byId(K.architectures, archId), w = {}, added = {};
        var base = (arch && arch.components) || {};
        Object.keys(base).forEach(function (id) { w[id] = base[id]; });
        (K.component_rules || []).forEach(function (rule) {
            if (rule.applies_to.indexOf(archId) < 0 || !Core.test(rule.when, eff || {})) return;
            Object.keys(rule.add).forEach(function (id) {
                if ((w[id] || 0) < rule.add[id]) { w[id] = rule.add[id]; added[id] = true; }
            });
        });
        var order = (K.components || []).map(function (c) { return c.id; });
        return (K.components || []).filter(function (c) { return w[c.id]; }).map(function (c) {
            return { id: c.id, label: c.label, hint: c.hint, w: w[c.id], added: !!added[c.id] };
        }).sort(function (a, b) { return (b.w - a.w) || (order.indexOf(a.id) - order.indexOf(b.id)); });
    };

    /* Check both config files for broken references and run every example.
       Returns { errors: [...], notes: [...] }. Run it in the browser by opening
       the page with ?selftest at the end of the address. */
    Core.selfTest = function (K, F) {
        var errors = [], notes = [];
        var err = function (m) { errors.push(m); };
        var archIds = K.architectures.map(function (a) { return a.id; });
        var isArch = function (id) { return archIds.indexOf(id) >= 0; };
        var qById = {};
        K.questions.forEach(function (q) { qById[q.id] = q; });

        archIds.forEach(function (id, i) { if (archIds.indexOf(id) !== i) err('architecture id used twice: ' + id); });
        K.architectures.forEach(function (a) {
            if (a.simpler && !isArch(a.simpler)) err('architecture ' + a.id + ': unknown simpler "' + a.simpler + '"');
            if (a.simpler && archIds.indexOf(a.simpler) >= archIds.indexOf(a.id)) err('architecture ' + a.id + ': simpler "' + a.simpler + '" is not earlier in the list');
            (K.ratings || []).forEach(function (rt) { if (typeof (a.ratings || {})[rt.id] !== 'number') err('architecture ' + a.id + ': missing rating ' + rt.id); });
        });
        K.questions.forEach(function (q) {
            q.choices.forEach(function (c) {
                archIds.forEach(function (id) {
                    var v = c.scores[id];
                    if (typeof v !== 'number' || v < -3 || v > 3) err('question ' + q.id + '.' + c.value + ': score for ' + id + ' must be a number from -3 to 3');
                });
                Object.keys(c.scores).forEach(function (id) { if (!isArch(id)) err('question ' + q.id + '.' + c.value + ': unknown architecture ' + id); });
            });
        });

        function checkRule(rule, where) {
            if (!rule) return;
            if (rule.all || rule.any) return (rule.all || rule.any).forEach(function (r) { checkRule(r, where); });
            if (rule.not) return checkRule(rule.not, where);
            var q = qById[rule.q];
            if (!q) return err(where + ': unknown question "' + rule.q + '"');
            var vals = rule['in'] ? rule['in'] : [rule.is];
            if (rule.is == null && !rule['in']) err(where + ': rule needs "is" or "in"');
            vals.forEach(function (v) { if (v != null && !choiceOf(q, String(v))) err(where + ': question ' + q.id + ' has no choice "' + v + '"'); });
        }
        (K.hard_limits || []).forEach(function (h) {
            checkRule(h.when, 'hard limit ' + h.id);
            h.rule_out.forEach(function (id) { if (!isArch(id)) err('hard limit ' + h.id + ': unknown architecture ' + id); });
        });
        (K.warnings || []).forEach(function (w, i) {
            checkRule(w.when, 'warning ' + (i + 1));
            w.applies_to.forEach(function (id) { if (!isArch(id)) err('warning ' + (i + 1) + ': unknown architecture ' + id); });
        });
        (K.combos || []).forEach(function (c) {
            c.pair.forEach(function (id) { if (!isArch(id)) err('combo ' + c.pair.join('+') + ': unknown architecture ' + id); });
        });
        var compIds = (K.components || []).map(function (c) { return c.id; });
        var checkWeights = function (map, where) {
            Object.keys(map || {}).forEach(function (id) {
                if (compIds.indexOf(id) < 0) err(where + ': unknown component "' + id + '"');
                if ([1, 2, 3].indexOf(map[id]) < 0) err(where + ': weight of ' + id + ' must be 1, 2 or 3');
            });
        };
        K.architectures.forEach(function (a) {
            if (!a.components || !Object.keys(a.components).length) err('architecture ' + a.id + ': no components');
            checkWeights(a.components, 'architecture ' + a.id);
        });
        (K.component_rules || []).forEach(function (r, i) {
            checkRule(r.when, 'component rule ' + (i + 1));
            checkWeights(r.add, 'component rule ' + (i + 1));
            r.applies_to.forEach(function (id) { if (!isArch(id)) err('component rule ' + (i + 1) + ': unknown architecture ' + id); });
        });

        var phases = F.phases.map(function (p) { return p.id; });
        var asked = {};
        F.path.forEach(function (n) {
            var where = 'flow step ' + n.id;
            if (phases.indexOf(n.phase) < 0) err(where + ': unknown phase "' + n.phase + '"');
            checkRule(n.when, where);
            if (n.type === 'question') {
                if (!qById[n.question]) return err(where + ': unknown question "' + n.question + '"');
                if (asked[n.question]) err(where + ': question ' + n.question + ' is asked twice');
                asked[n.question] = true;
                if (n.otherwise != null && !choiceOf(qById[n.question], String(n.otherwise))) err(where + ': "otherwise" value "' + n.otherwise + '" is not a choice');
            } else if (n.type === 'notice') {
                if (n.hard_limit && !byId(K.hard_limits, n.hard_limit)) err(where + ': unknown hard limit "' + n.hard_limit + '"');
            } else {
                err(where + ': type must be question or notice');
            }
        });
        K.questions.forEach(function (q) { if (!asked[q.id]) err('question ' + q.id + ' is never asked in flow.yaml.js'); });

        (K.examples || []).forEach(function (ex) {
            var where = 'example "' + ex.name + '"', a = {};
            Object.keys(ex.answers).forEach(function (k) {
                var v = String(ex.answers[k]);
                if (!qById[k]) return err(where + ': unknown question "' + k + '"');
                if (!choiceOf(qById[k], v)) return err(where + ': question ' + k + ' has no choice "' + v + '"');
                a[k] = v;
            });
            if (!isArch(ex.expect)) return err(where + ': unknown expect "' + ex.expect + '"');
            var r = Core.resolve(F, a), ev = Core.evaluate(K, r.eff, r.derived);
            if (!ev.first || ev.first.id !== ex.expect) return err(where + ': expected ' + ex.expect + ', got ' + (ev.first ? ev.first.id : 'nothing'));
            // Robustness: how many single-answer changes would change number 1?
            var flips = 0, tries = 0;
            r.visible.forEach(function (n) {
                if (n.type !== 'question') return;
                qById[n.question].choices.forEach(function (c) {
                    if (String(c.value) === a[n.question]) return;
                    var b = {}; Object.keys(a).forEach(function (k) { b[k] = a[k]; });
                    b[n.question] = String(c.value);
                    var rb = Core.resolve(F, b), eb = Core.evaluate(K, rb.eff, rb.derived);
                    tries++;
                    if (!eb.first || eb.first.id !== ex.expect) flips++;
                });
            });
            notes.push(ex.name + ': ' + ex.expect + ' ' + ev.first.fit + '%, next ' + (ev.second ? ev.second.id + ' ' + ev.second.fit + '%' : '-') +
                ', changes number 1 in ' + flips + ' of ' + tries + ' single-answer changes');
        });
        return { errors: errors, notes: notes };
    };

    Core.UNSURE = UNSURE;

    if (typeof module === 'object' && module.exports) { module.exports = Core; return; }

    /* ======================================================================
       PART 2 - UI
       ====================================================================== */
    var K = null, F = null;          // knowledge.yaml and flow.yaml
    var app = null;
    var timer = null;
    var S = { screen: 'intro', node: null, answers: {}, editing: false, example: null };

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function list(items) { return '<ul>' + items.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>'; }
    function arch(id) { return byId(K.architectures, id); }
    function question(id) { return byId(K.questions, id); }
    function node(id) { return byId(F.path, id); }

    /* ---------- moving between screens ---------- */
    function go(screen, nodeId) {
        clearTimeout(timer);
        S.screen = screen;
        S.node = nodeId || null;
        if (screen !== 'node') S.editing = false;
        render(true);
    }

    function start() {
        var r = Core.resolve(F, S.answers);
        go('node', r.visible[0].id);
    }

    function next() {
        var r = Core.resolve(F, S.answers);
        var i = r.visible.map(function (n) { return n.id; }).indexOf(S.node);
        var following = r.visible[i + 1];
        if (S.editing) {
            // Show a notice triggered by this answer, then any question the new answer revealed.
            if (following && following.type === 'notice' && node(S.node).type === 'question') return go2(following.id);
            var open = r.visible.filter(function (n) { return n.type === 'question' && S.answers[n.question] == null; })[0];
            return open ? go2(open.id) : go('review');
        }
        return following ? go('node', following.id) : go('review');
    }
    function go2(id) { clearTimeout(timer); S.node = id; S.screen = 'node'; render(true); }   // keeps S.editing

    function back() {
        if (S.editing) return go('review');
        var r = Core.resolve(F, S.answers);
        var i = r.visible.map(function (n) { return n.id; }).indexOf(S.node);
        return i > 0 ? go('node', r.visible[i - 1].id) : go('intro');
    }

    function answer(value) {
        var n = node(S.node);
        if (!n || n.type !== 'question') return;
        S.answers[n.question] = value;
        S.example = null;
        render(false);                       // show the selection at once
        clearTimeout(timer);
        timer = setTimeout(next, F.settings.auto_advance_ms);
    }

    /* ---------- timeline and progress ---------- */
    function phaseIndex() {
        var ids = F.phases.map(function (p) { return p.id; });
        if (S.screen === 'node') return ids.indexOf(node(S.node).phase);
        if (S.screen === 'review') return ids.length - 1;
        if (S.screen === 'results') return ids.length;       // everything done
        return -1;
    }

    function timelineHTML() {
        var cur = phaseIndex();
        return '<ol class="wz-timeline">' + F.phases.map(function (p, i) {
            var cls = i < cur ? 'is-done' : (i === cur ? 'is-current' : '');
            return '<li class="' + cls + '"' + (i === cur ? ' aria-current="step"' : '') + '>' +
                '<span class="wz-tl-dot">' + (i < cur ? '&#10003;' : (i + 1)) + '</span>' +
                '<span class="wz-tl-label">' + esc(p.label) + '</span></li>';
        }).join('') + '</ol>';
    }

    function progressHTML(r) {
        if (S.screen !== 'node') return '';
        var qs = r.visible.filter(function (n) { return n.type === 'question'; });
        var n = node(S.node), label, done;
        if (n.type === 'question') {
            var pos = qs.map(function (x) { return x.id; }).indexOf(n.id);
            label = 'Question ' + (pos + 1) + ' of ' + qs.length;
            done = pos;
        } else {
            done = qs.filter(function (x) { return S.answers[x.question] != null; }).length;
            label = 'Good to know';
        }
        return '<div class="wz-progress"><span class="wz-progress-label">' + label + '</span>' +
            '<span class="wz-progress-track"><span class="wz-progress-fill" data-w="' + Math.round(100 * done / qs.length) + '"></span></span></div>';
    }

    /* ---------- building blocks: bar + labelled tags ----------
       size: 'big' (result cards), 'small' (example and option cards).
       Built from spans only, so it can sit inside a <button>. */
    function compHTML(parts, size) {
        if (!parts.length) return '';
        var wl = K.weight_labels || {};
        var name = parts.map(function (p) { return p.label + ' (' + (wl[p.w] || p.w) + ')'; }).join(', ');
        var bar = '<span class="wz-comp-bar" role="img" aria-label="Built from: ' + esc(name) + '">' + parts.map(function (p) {
            return '<span class="wz-seg wz-c-' + esc(p.id) + ' w' + p.w + '" title="' + esc(p.label + ': ' + (wl[p.w] || '')) + '"></span>';
        }).join('') + '</span>';
        var tags = '<span class="wz-comp-tags" aria-hidden="true">' + parts.map(function (p) {
            return '<span class="wz-ctag w' + p.w + '" title="' + esc(p.hint) + '">' +
                '<i class="wz-sw wz-c-' + esc(p.id) + '"></i><span class="wz-ctag-name">' + esc(p.label) + '</span>' +
                (size === 'big' ? '<span class="wz-ctag-w">' + esc(wl[p.w] || '') + '</span>' : '') +
                (size === 'big' && p.added ? '<span class="wz-ctag-added">for your case</span>' : '') +
                '</span>';
        }).join('') + '</span>';
        return '<span class="wz-comp wz-comp-' + size + '">' +
            (size === 'big' ? '<span class="wz-comp-title">Built from</span>' : '') + bar + tags + '</span>';
    }

    function exampleParts(ex) {
        var a = {};
        Object.keys(ex.answers).forEach(function (k) { a[k] = String(ex.answers[k]); });
        return Core.components(K, ex.expect, Core.resolve(F, a).eff);
    }

    /* ---------- screens ---------- */
    function optionsHTML() {
        return '<div class="wz-options">' + K.architectures.map(function (a, i) {
            return '<div class="wz-option"><span class="wz-option-num">' + (i + 1) + '</span><div>' +
                '<strong>' + esc(a.name) + '</strong><p>' + esc(a.like) + '</p>' + compHTML(Core.components(K, a.id, {}), 'small') + '</div></div>';
        }).join('') + '</div>';
    }

    function introHTML() {
        var t = F.screens.intro;
        return '<p class="wz-eyebrow">' + esc(t.eyebrow) + '</p>' +
            '<h2 class="wz-title" tabindex="-1">' + esc(t.title) + '</h2>' +
            '<p class="wz-lead">' + esc(t.text) + '</p>' +
            '<ul class="wz-points">' + t.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
            '<div class="wz-nav"><button type="button" class="wz-btn wz-btn-primary wz-btn-big" data-act="start" data-tip="start">' + esc(t.start_label) + ' &rarr;</button>' +
            '<button type="button" class="wz-btn wz-btn-ghost" data-act="examples" data-tip="examples">' + esc(t.examples_label) + '</button></div>' +
            '<details class="wz-more"><summary>' + esc(t.options_title) + '</summary>' +
            '<p class="wz-small">From the simplest to the most independent:</p>' + optionsHTML() + '</details>';
    }

    function examplesHTML() {
        var t = F.screens.examples;
        return '<p class="wz-eyebrow">' + esc(t.eyebrow) + '</p>' +
            '<h2 class="wz-title" tabindex="-1">' + esc(t.title) + '</h2>' +
            '<p class="wz-lead">' + esc(t.text) + '</p>' +
            '<p class="wz-comp-key">' + esc(t.key) + '</p>' +
            '<div class="wz-examples">' + K.examples.map(function (e, i) {
                return '<button type="button" class="wz-example" data-act="load" data-i="' + i + '">' +
                    '<strong>' + esc(e.name) + '</strong><span class="wz-example-blurb">' + esc(e.blurb) + '</span>' +
                    compHTML(exampleParts(e), 'small') + '</button>';
            }).join('') + '</div>' +
            '<div class="wz-nav"><button type="button" class="wz-btn" data-act="intro" data-tip="back_intro">&larr; Back</button></div>';
    }

    function questionHTML(n) {
        var q = question(n.question), cur = S.answers[q.id];
        var phase = byId(F.phases, n.phase);
        var h = '<p class="wz-eyebrow">' + esc(phase.label) + '</p>' +
            '<h2 class="wz-title" tabindex="-1">' + esc(q.title) + '</h2>' +
            '<p class="wz-why"><strong>Why we ask:</strong> ' + esc(q.why) + '</p>' +
            '<div class="wz-choices" role="radiogroup" aria-label="' + esc(q.title) + '">';
        q.choices.forEach(function (c, i) {
            var on = cur === String(c.value);
            h += '<button type="button" class="wz-choice' + (on ? ' is-selected' : '') + '" role="radio" aria-checked="' + on +
                '" data-act="answer" data-v="' + esc(c.value) + '">' +
                '<span class="wz-choice-key">' + (i + 1) + '</span>' +
                '<span class="wz-choice-body"><strong>' + esc(c.label) + '</strong><span>' + esc(c.example) + '</span></span></button>';
        });
        h += '</div>';
        h += '<div class="wz-nav wz-nav-split"><button type="button" class="wz-btn" data-act="back" data-tip="' + (S.editing ? 'back_review' : 'back') + '">&larr; ' + (S.editing ? 'Back to review' : 'Back') + '</button>' +
            '<span class="wz-nav-right"><button type="button" class="wz-btn wz-btn-ghost' + (cur === UNSURE ? ' is-selected' : '') + '" data-act="answer" data-v="' + UNSURE + '" data-tip="unsure">' + esc(F.settings.unsure_label) + '</button>' +
            (cur != null ? '<button type="button" class="wz-btn wz-btn-primary" data-act="next" data-tip="next">Next &rarr;</button>' : '') + '</span></div>';
        return h;
    }

    function noticeHTML(n) {
        var tone = { limit: 'Limit found', guard: 'Safety rule added', hint: 'Early signal' }[n.tone] || 'Good to know';
        var h = '<div class="wz-notice wz-notice-' + esc(n.tone) + '">' +
            '<p class="wz-eyebrow">' + tone + '</p>' +
            '<h2 class="wz-title" tabindex="-1">' + esc(n.title) + '</h2>' +
            '<p class="wz-lead">' + esc(n.text) + '</p>';
        if (n.hard_limit) {
            var hl = byId(K.hard_limits, n.hard_limit);
            h += '<div class="wz-ruled">' + K.architectures.map(function (a) {
                var out = hl.rule_out.indexOf(a.id) >= 0;
                return '<span class="wz-tag ' + (out ? 'is-out' : 'is-in') + '">' + esc(a.name) + '</span>';
            }).join('') + '</div>';
        }
        h += '</div><div class="wz-nav wz-nav-split"><button type="button" class="wz-btn" data-act="back" data-tip="back">&larr; Back</button>' +
            '<button type="button" class="wz-btn wz-btn-primary" data-act="next" data-tip="continue">Continue &rarr;</button></div>';
        return h;
    }

    function answerLabel(q, v) {
        if (v == null) return null;
        if (v === UNSURE) return F.settings.unsure_label;
        var c = choiceOf(q, v);
        return c ? c.label : null;
    }

    function reviewHTML(r) {
        var t = F.screens.review;
        var h = '<p class="wz-eyebrow">' + esc(t.eyebrow) + '</p>' +
            '<h2 class="wz-title" tabindex="-1">' + esc(t.title) + '</h2>' +
            '<p class="wz-lead">' + esc(t.text) + '</p>';
        F.phases.forEach(function (p) {
            var nodes = F.path.filter(function (n) { return n.type === 'question' && n.phase === p.id; });
            if (!nodes.length) return;
            h += '<div class="wz-review-group"><h3>' + esc(p.label) + '</h3>';
            nodes.forEach(function (n) {
                var q = question(n.question);
                var shown = r.visible.indexOf(n) >= 0;
                var label = answerLabel(q, r.eff[q.id]);
                var note = '';
                if (!shown) note = r.derived[q.id] ? t.auto_note : t.skipped_note;
                h += '<div class="wz-review-row' + (shown ? '' : ' is-auto') + '">' +
                    '<span class="wz-review-q">' + esc(q.label) + '</span>' +
                    '<span class="wz-review-a">' + (label ? esc(label) : '&ndash;') + (note ? ' <em>(' + esc(note) + ')</em>' : '') + '</span>' +
                    (shown ? '<button type="button" class="wz-link" data-act="edit" data-tip="edit" data-id="' + n.id + '">' + (label ? 'Change' : 'Answer') + '</button>' : '<span></span>') +
                    '</div>';
            });
            h += '</div>';
        });
        h += '<div class="wz-nav wz-nav-split"><button type="button" class="wz-btn" data-act="restart" data-tip="restart">Start over</button>' +
            '<button type="button" class="wz-btn wz-btn-primary wz-btn-big" data-act="results" data-tip="confirm">' + esc(t.confirm_label) + ' &rarr;</button></div>';
        return h;
    }

    function ratingWord(rating, n) { return n <= 2 ? rating.low : (n >= 4 ? rating.high : 'medium'); }
    function dots(n) {
        var s = '';
        for (var i = 1; i <= 5; i++) s += '<i class="' + (i <= n ? 'on' : '') + '"></i>';
        return '<span class="wz-dots" aria-hidden="true">' + s + '</span>';
    }
    function strength(s) { return Math.abs(s) >= 3 ? 'strong match' : (Math.abs(s) === 2 ? 'good match' : 'small plus'); }

    function pickHTML(row, rank, r) {
        var a = arch(row.id), t = F.screens.results;
        var why = Core.reasons(K, r.eff, a.id, r.derived);
        var h = '<article class="wz-pick' + (rank === 1 ? ' is-first' : '') + '">' +
            '<p class="wz-pick-rank"><span>' + rank + '</span>' + esc(rank === 1 ? t.first_label : t.second_label) + '</p>' +
            '<h3>' + esc(a.name) + '</h3>' +
            '<p class="wz-pick-like">' + esc(a.like) + '</p>' +
            compHTML(Core.components(K, a.id, r.eff), 'big') +
            '<div class="wz-fit"><span class="wz-fit-track"><span class="wz-fit-fill" data-w="' + row.fit + '"></span></span>' +
            '<span class="wz-fit-num">' + row.fit + '%</span><span class="wz-fit-label">fit</span></div>' +
            '<p class="wz-pick-what">' + esc(a.what) + '</p>';

        h += '<h4>Why it fits your case</h4>' + (why.pro.length ? list(why.pro.map(function (x) {
            return '<span class="wz-reason-q">' + esc(x.question.label) + ':</span> ' + esc(x.choice.label) +
                ' <span class="wz-badge">' + strength(x.s) + '</span>';
        })) : '<p class="wz-small">None of your answers point clearly to this option.</p>');

        var cons = why.con.map(function (x) {
            return '<span class="wz-reason-q">' + esc(x.question.label) + ':</span> ' + esc(x.choice.label) + ' works against it.';
        }).concat(a.weaknesses.slice(0, 2).map(esc));
        h += '<h4>Keep in mind</h4>' + list(cons);

        h += '<h4>Must-have safeguards</h4>' + list(row.warnings.concat(a.guardrails).map(esc));

        h += '<h4>At a glance</h4><div class="wz-ratings">' + K.ratings.map(function (rt) {
            var n = a.ratings[rt.id];
            return '<span>' + esc(rt.label) + '</span>' + dots(n) + '<span class="wz-rating-word">' + esc(ratingWord(rt, n)) + '</span>';
        }).join('') + '</div>';

        h += '<details class="wz-more"><summary>Examples, tools and testing</summary>' +
            '<h4>Typical uses</h4>' + list(a.examples.map(esc)) +
            '<h4>Tools to start with</h4><p>' + esc(a.tools) + '</p>' +
            '<h4>How to test it</h4><p>' + esc(a.testing) + '</p>' +
            '<h4>When to move on</h4><p>' + esc(a.move_up_when) + '</p></details>';
        return h + '</article>';
    }

    function resultsHTML(r) {
        var t = F.screens.results, ev = Core.evaluate(K, r.eff, r.derived);
        var head = '<p class="wz-eyebrow">' + esc(t.eyebrow) + (S.example ? ' &middot; example: ' + esc(S.example) : '') + '</p>';
        var nav = '<div class="wz-nav wz-nav-split"><button type="button" class="wz-btn" data-act="restart" data-tip="restart">Start over</button>' +
            '<span class="wz-nav-right"><button type="button" class="wz-btn" data-act="copy" data-tip="copy">Copy link</button>' +
            '<button type="button" class="wz-btn wz-btn-primary" data-act="review" data-tip="change">Change answers</button></span></div>';

        if (!ev.first) {
            return head + '<h2 class="wz-title" tabindex="-1">' + esc(t.nothing_left_title) + '</h2><p class="wz-lead">' + esc(t.nothing_left_text) + '</p>' + nav;
        }
        if (!ev.enough) {
            return head + '<h2 class="wz-title" tabindex="-1">' + esc(t.not_enough_title) + '</h2><p class="wz-lead">' + esc(t.not_enough_text) + '</p>' + nav;
        }

        var a1 = arch(ev.first.id), a2 = ev.second ? arch(ev.second.id) : null;
        var h = head + '<h2 class="wz-title" tabindex="-1">' + esc(t.title) + '</h2>' +
            '<p class="wz-lead">Based on ' + ev.real + ' answers, start with <strong>' + esc(a1.name) + '</strong>' +
            (a2 ? ', and keep <strong>' + esc(a2.name) + '</strong> in mind as the next best choice.' : '.') + '</p>';

        h += '<div class="wz-picks">' + pickHTML(ev.first, 1, r) + (ev.second ? pickHTML(ev.second, 2, r) : '') + '</div>';

        if (ev.simplicityApplied && ev.second && ev.best.id === ev.second.id) {
            h += '<div class="wz-callout"><h4>Why is number 2 scoring higher?</h4><p>' + esc(a2.name) + ' scored ' + (ev.second.fit - ev.first.fit) +
                ' points more, which is too close to matter. When two options are that close, the simpler one goes first: it is cheaper to build, easier to test and easier to explain. Move up only if it proves not to be enough.</p></div>';
        }

        if (a2) {
            var gap = Math.abs(ev.first.fit - ev.second.fit), combo = Core.combo(K, a1.id, a2.id);
            if (gap <= K.settings.combo_margin && combo) {
                h += '<div class="wz-callout wz-callout-accent"><h4>These two work well together</h4><p>' + esc(combo) + '</p></div>';
            } else if (gap > K.settings.combo_margin) {
                h += '<div class="wz-callout"><h4>A clear winner</h4><p>' + esc(a1.name) + ' is ' + gap + ' points ahead. Treat ' + esc(a2.name) +
                    ' as a point of comparison, not as a goal.</p></div>';
            }
        }

        var out = ev.rows.filter(function (x) { return x.ruledOut.length; });
        if (out.length) {
            h += '<details class="wz-more"><summary>Ruled out by your limits (' + out.length + ')</summary>' + list(out.map(function (x) {
                return '<strong>' + esc(arch(x.id).name) + '</strong>: ' + esc(x.ruledOut[0]);
            })) + '</details>';
        }

        h += '<details class="wz-more"><summary>How all six options scored</summary><div class="wz-scores">' + ev.rows.map(function (x) {
            var isOut = x.ruledOut.length > 0;
            return '<div class="wz-score' + (isOut ? ' is-out' : '') + (x.id === ev.first.id ? ' is-first' : '') + '">' +
                '<span>' + esc(arch(x.id).name) + '</span>' +
                '<span class="wz-fit-track"><span class="wz-fit-fill" data-w="' + (isOut ? 0 : x.fit) + '"></span></span>' +
                '<span class="wz-score-num">' + (isOut ? 'ruled out' : x.fit + '%') + '</span></div>';
        }).join('') + '</div></details>';

        h += '<details class="wz-more"><summary>What do the six options mean?</summary>' + optionsHTML() + '</details>';
        return h + nav;
    }

    /* ---------- render ---------- */
    function render(moved) {
        var r = Core.resolve(F, S.answers), body;
        if (S.screen === 'intro') body = introHTML();
        else if (S.screen === 'examples') body = examplesHTML();
        else if (S.screen === 'review') body = reviewHTML(r);
        else if (S.screen === 'results') body = resultsHTML(r);
        else { var n = node(S.node); body = n.type === 'question' ? questionHTML(n) : noticeHTML(n); }

        app.innerHTML = timelineHTML() + progressHTML(r) +
            '<div class="wz-screen wz-screen-' + S.screen + (moved ? ' is-entering' : '') + '">' + body + '</div>';
        app.setAttribute('data-screen', S.screen);
        addTooltips();

        // Bars animate from 0 to their value.
        var bars = app.querySelectorAll('[data-w]');
        requestAnimationFrame(function () {
            Array.prototype.forEach.call(bars, function (b) { b.style.width = b.getAttribute('data-w') + '%'; });
        });

        writeHash();
        if (moved && render.ready) {
            if (app.getBoundingClientRect().top < 0) app.scrollIntoView({ block: 'start' });
            var title = app.querySelector('.wz-title');
            if (title) title.focus({ preventScroll: true });
        }
        render.ready = true;
    }

    /* ---------- tooltips: any element with data-tip="<key>" gets the text
       from flow.yaml.js (settings.tips.<key>), shown on hover and keyboard focus ---------- */
    function addTooltips() {
        var tips = (F.settings && F.settings.tips) || {};
        Array.prototype.forEach.call(app.querySelectorAll('[data-tip]'), function (btn, i) {
            var text = tips[btn.getAttribute('data-tip')];
            if (!text) return;
            var wrap = document.createElement('span');
            wrap.className = 'wz-has-tip';
            btn.parentNode.insertBefore(wrap, btn);
            wrap.appendChild(btn);
            var tip = document.createElement('span');
            tip.className = 'wz-tip';
            tip.id = 'wz-tip-' + i;
            tip.setAttribute('role', 'tooltip');
            tip.textContent = text;
            wrap.appendChild(tip);
            btn.setAttribute('aria-describedby', tip.id);
        });
    }

    /* ---------- link sharing: #a=job:act,input:free&r=1 ---------- */
    function writeHash() {
        var parts = Object.keys(S.answers).map(function (k) { return k + ':' + S.answers[k]; });
        var hash = parts.length ? '#a=' + parts.join(',') + (S.screen === 'results' ? '&r=1' : '') : '';
        history.replaceState(null, '', location.pathname + location.search + hash);
    }
    function readHash() {
        var m = /[#&]a=([^&]*)/.exec(location.hash);
        if (!m) return;
        decodeURIComponent(m[1]).split(',').forEach(function (p) {
            var kv = p.split(':'), q = question(kv[0]);
            if (q && (kv[1] === UNSURE || choiceOf(q, kv[1]))) S.answers[q.id] = kv[1];
        });
        if (Object.keys(S.answers).length) S.screen = /[#&]r=1/.test(location.hash) ? 'results' : 'review';
    }

    /* ---------- events ---------- */
    function onClick(e) {
        var btn = e.target.closest('[data-act]');
        if (!btn || !app.contains(btn)) return;
        var act = btn.getAttribute('data-act');
        if (act === 'start') start();
        else if (act === 'examples') go('examples');
        else if (act === 'intro') go('intro');
        else if (act === 'load') {
            var ex = K.examples[+btn.getAttribute('data-i')];
            S.answers = {};
            Object.keys(ex.answers).forEach(function (k) { S.answers[k] = String(ex.answers[k]); });
            S.example = ex.name;
            go('results');
        }
        else if (act === 'answer') answer(btn.getAttribute('data-v'));
        else if (act === 'next') next();
        else if (act === 'back') back();
        else if (act === 'edit') { S.editing = true; go2(btn.getAttribute('data-id')); }
        else if (act === 'review') go('review');
        else if (act === 'results') go('results');
        else if (act === 'restart') { S.answers = {}; S.example = null; go('intro'); }
        else if (act === 'copy') {
            var done = function () { btn.textContent = 'Link copied'; setTimeout(function () { btn.textContent = 'Copy link'; }, 1600); };
            if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, function () { btn.textContent = 'Could not copy'; });
        }
    }

    function onKey(e) {
        if (e.key === 'Escape' && app.contains(document.activeElement)) { document.activeElement.blur(); return; }
        if (S.screen !== 'node' || e.metaKey || e.ctrlKey || e.altKey) return;
        var n = node(S.node);
        if (n.type === 'question' && /^[1-9]$/.test(e.key)) {
            var c = question(n.question).choices[+e.key - 1];
            if (c) { e.preventDefault(); answer(String(c.value)); }
        }
    }

    function fail(message) {
        app.innerHTML = '<div class="wz-screen"><h2 class="wz-title">The picker could not load</h2><p class="wz-lead">' + esc(message) + '</p></div>';
    }

    function showSelfTest() {
        var t = Core.selfTest(K, F);
        app.innerHTML = '<div class="wz-screen"><p class="wz-eyebrow">Self-test</p>' +
            '<h2 class="wz-title">' + (t.errors.length ? t.errors.length + ' problem(s) found' : 'All checks passed') + '</h2>' +
            (t.errors.length ? list(t.errors.map(esc)) : '') +
            '<h4>Examples</h4>' + list(t.notes.map(esc)) + '</div>';
    }

    function boot() {
        app = document.getElementById('wz-app');
        if (!app) return;
        if (!root.jsyaml) return fail('The YAML reader did not load. Check your internet connection and reload the page.');
        var cfg = root.PICKER_CONFIG || {};
        if (!cfg.knowledge || !cfg.flow) return fail('The config files (knowledge.yaml.js and flow.yaml.js) did not load.');
        try {
            K = root.jsyaml.load(cfg.knowledge);
            F = root.jsyaml.load(cfg.flow);
        } catch (err) {
            return fail('A config file has a YAML mistake: ' + err.message);
        }
        if (/[?&]selftest/.test(location.search)) return showSelfTest();
        readHash();
        app.addEventListener('click', onClick);
        document.addEventListener('keydown', onKey);
        render(false);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})(this);
