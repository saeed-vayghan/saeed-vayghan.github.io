/* ==========================================================================
   AI architecture picker - engine
   --------------------------------------------------------------------------
   Reads two config files and runs the step-by-step tool:
     knowledge.yaml.js  what the picker knows (options, questions, scores, limits)
     flow.yaml.js       how the visitor moves through it (the state machine)
   To change wording, scores, questions or their order, edit the YAML files.

   The wizard itself (moving between screens, question / notice / review
   screens, tooltips, link sharing) lives in ../utils/wizard-kit.js, shared
   with the other pickers. This file adds what is special to this picker:
     Part 1 (Core)  scoring, reasons, building blocks, self-test. No DOM, so it
                    can be tested in Node.
     Part 2 (UI)    the intro, examples and results screens.
   ========================================================================== */
(function (root) {
    'use strict';

    var Kit = root.WizardKit || (typeof require === 'function' ? require('../utils/wizard-kit.js') : null);
    var UNSURE = Kit.UNSURE;
    var byId = Kit.byId, choiceOf = Kit.choiceOf;

    /* ======================================================================
       PART 1 - CORE (no DOM)
       ====================================================================== */
    var Core = {};
    Core.test = Kit.test;
    Core.resolve = Kit.resolve;
    Core.byId = byId;
    Core.choiceOf = choiceOf;

    /* Does this answer add points? Not when it is missing, "not sure",
       filled in automatically, or its question is marked 'scored: false'. */
    function counts(q, v, derived) {
        return v != null && v !== UNSURE && !derived[q.id] && q.scored !== false;
    }

    /* Is the simpler option no worse than the other one on every guard
       question the visitor really answered? The guard questions are
       settings.guard_questions plus the other option's own 'guard_questions'
       (the answers that are the reason that option exists). */
    Core.guardOk = function (K, eff, derived, simplerId, otherId) {
        var other = byId(K.architectures, otherId) || {};
        var qs = (K.settings.guard_questions || []).concat(other.guard_questions || []);
        return qs.every(function (qid) {
            var q = byId(K.questions, qid), v = eff[qid];
            if (!q || v == null || v === UNSURE || (derived || {})[qid]) return true;
            var c = choiceOf(q, v);
            return !c || (c.scores[simplerId] || 0) >= (c.scores[otherId] || 0);
        });
    };

    /* Score every architecture and pick the top 2.
       eff      the answers that count (from Core.resolve)
       derived  answers filled in automatically. They still trigger hard limits,
                warnings and the gate, but they add no points and do not count
                as answers. */
    Core.evaluate = function (K, eff, derived) {
        derived = derived || {};
        var order = {};
        var arch = function (id) { return K.architectures[order[id]]; };
        var rows = K.architectures.map(function (a, i) {
            order[a.id] = i;
            return { id: a.id, score: 0, ruledOut: [], warnings: [] };
        });
        var real = 0;

        K.questions.forEach(function (q) {
            var v = eff[q.id];
            if (!counts(q, v, derived)) return;
            var c = choiceOf(q, v);
            if (!c) return;
            real++;
            rows.forEach(function (r) { r.score += (c.scores[r.id] || 0); });
        });

        (K.hard_limits || []).forEach(function (h) {
            if (Core.test(h.when, eff)) h.rule_out.forEach(function (id) { rows[order[id]].ruledOut.push(h.reason); });
        });
        (K.warnings || []).forEach(function (w) {
            if (Core.test(w.when, eff)) w.applies_to.forEach(function (id) { rows[order[id]].warnings.push(w.text); });
        });

        // Highest total first; on a tie the simpler architecture comes first.
        var open = rows.filter(function (r) { return !r.ruledOut.length; })
                       .sort(function (a, b) { return (b.score - a.score) || (order[a.id] - order[b.id]); });
        var res = { rows: rows, open: open, real: real, best: open[0] || null, first: open[0] || null, second: null,
                    gateApplied: false, simplicityApplied: false, closeCall: false, weak: false,
                    enough: real >= K.settings.min_real_answers };
        if (!res.best) return res;

        // An exact tie: the simpler one (earlier in the list) keeps first place
        // only if it is no worse on the guard questions.
        var best = res.best;
        var up = open.filter(function (r) { return r.id !== best.id && r.score === best.score; })[0];
        if (up && !Core.guardOk(K, eff, derived, best.id, up.id)) best = up;
        res.best = res.first = best;

        // 1. Gate: "you may not need an AI model".
        var g = K.gate;
        if (g && Core.test(g.when, eff) && g.candidates.indexOf(best.id) < 0) {
            var cand = open.filter(function (r) { return g.candidates.indexOf(r.id) >= 0; })[0];
            if (cand) { res.first = cand; res.gateApplied = true; }
        }

        // 2. Simplicity rule, one rung only: the best option's own 'simpler' step
        //    wins if it is close enough and no worse on the guard questions.
        if (!res.gateApplied) {
            var simpler = open.filter(function (r) { return r.id === arch(best.id).simpler; })[0];
            if (simpler && simpler.score >= best.score - K.settings.simplicity_margin &&
                Core.guardOk(K, eff, derived, simpler.id, best.id)) {
                res.first = simpler;
                res.simplicityApplied = true;
            }
        }
        res.second = open.filter(function (r) { return r.id !== res.first.id; })[0] || null;
        res.closeCall = !!(res.second && !res.gateApplied && !res.simplicityApplied &&
                           res.first.score - res.second.score <= K.settings.close_call_margin);
        res.weak = res.first.score <= 0;
        return res;
    };

    /* "Strong match", "Good match"... for one row (settings in match_labels). */
    Core.matchLabel = function (K, row, real) {
        var ratio = real ? row.score / (3 * real) : 0;
        var hit = (K.match_labels || []).filter(function (m) { return ratio >= m.min; })[0];
        return hit ? hit.label : '';
    };

    /* Bar width 0-100 for a row, relative to the open options. */
    Core.barWidth = function (ev, r) {
        if (r.ruledOut.length || !ev.open.length) return 0;
        var hi = ev.open[0].score, lo = ev.open[ev.open.length - 1].score;
        return hi === lo ? 100 : Math.max(4, Math.round(100 * (r.score - lo) / (hi - lo)));
    };

    /* The reasons of every hard limit that applies (for "nothing left"). */
    Core.limitReasons = function (K, eff) {
        var out = [];
        (K.hard_limits || []).forEach(function (h) {
            if (Core.test(h.when, eff) && out.indexOf(h.reason) < 0) out.push(h.reason);
        });
        return out;
    };

    /* Average total of each architecture when every scored question gets a
       random answer: the built-in lean of the score rows (self-test note). */
    Core.prior = function (K) {
        var out = {};
        K.architectures.forEach(function (a) { out[a.id] = 0; });
        K.questions.forEach(function (q) {
            if (q.scored === false) return;
            K.architectures.forEach(function (a) {
                var sum = 0;
                q.choices.forEach(function (c) { sum += c.scores[a.id] || 0; });
                out[a.id] += sum / q.choices.length;
            });
        });
        return out;
    };

    /* Which answers speak for and against one architecture? */
    Core.reasons = function (K, eff, archId, derived) {
        derived = derived || {};
        var list = [];
        K.questions.forEach(function (q) {
            var v = eff[q.id];
            if (!counts(q, v, derived)) return;
            var c = choiceOf(q, v);
            if (c) list.push({ question: q, choice: c, s: c.scores[archId] || 0 });
        });
        return {
            pro: list.filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 3),
            con: list.filter(function (x) { return x.s < 0; }).sort(function (a, b) { return a.s - b.s; }).slice(0, 2)
        };
    };

    /* Advice for combining two architectures (ids in any order). */
    Core.combo = function (K, idA, idB) {
        var found = null;
        (K.combos || []).forEach(function (c) {
            if ((c.pair[0] === idA && c.pair[1] === idB) || (c.pair[0] === idB && c.pair[1] === idA)) found = c.text;
        });
        return found;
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
        var checkRule = Kit.ruleChecker(K.questions, err);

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
        // Every pair of architectures needs exactly one combo.
        archIds.forEach(function (a, i) {
            archIds.slice(i + 1).forEach(function (b) {
                var n = (K.combos || []).filter(function (c) { return (c.pair[0] === a && c.pair[1] === b) || (c.pair[0] === b && c.pair[1] === a); }).length;
                if (n !== 1) err('combo ' + a + '+' + b + ': needs exactly one combo, found ' + n);
            });
        });
        (K.questions || []).forEach(function (q) {
            if (q.scored !== false) return;
            q.choices.forEach(function (c) {
                archIds.forEach(function (id) { if (c.scores[id]) err('question ' + q.id + ' has scored: false, so ' + c.value + ' must score 0 for ' + id); });
            });
        });
        K.architectures.forEach(function (a) { (a.guard_questions || []).forEach(function (id) { if (!qById[id]) err('architecture ' + a.id + ': unknown guard question "' + id + '"'); }); });
        (K.settings.guard_questions || []).forEach(function (id) { if (!qById[id]) err('settings.guard_questions: unknown question ' + id); });
        ['simplicity_margin', 'combo_margin', 'close_call_margin', 'min_real_answers', 'min_example_lead', 'max_flip_share'].forEach(function (k) {
            if (typeof K.settings[k] !== 'number') err('settings.' + k + ' must be a number');
        });
        if (!(K.match_labels || []).length) err('match_labels: at least one label is needed');
        if (K.gate) {
            checkRule(K.gate.when, 'gate');
            (K.gate.candidates || []).forEach(function (id) { if (!isArch(id)) err('gate: unknown candidate ' + id); });
        }
        if (K.meta && K.meta.as_of && isNaN(Date.parse(K.meta.as_of))) err('meta.as_of: not a date');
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

        Kit.checkFlow(F, K.questions, err, function (n, e) {
            if (n.hard_limit && !byId(K.hard_limits, n.hard_limit)) e('flow step ' + n.id + ': unknown hard limit "' + n.hard_limit + '"');
        });

        var firstOf = function (a) {
            var r = Core.resolve(F, a), ev = Core.evaluate(K, r.eff, r.derived);
            return ev.first ? ev.first.id : null;
        };
        var winners = {}, S = K.settings;
        var checks = (K.examples || []).map(function (ex) { return { ex: ex, where: 'example "' + ex.name + '"', label: ex.name }; })
            .concat((K.reach_checks || []).map(function (ex, i) { return { ex: ex, where: 'reach check ' + (i + 1) + ' (' + ex.expect + ')', label: 'Reach: ' + ex.why }; }));
        checks.forEach(function (chk) {
            var ex = chk.ex, where = chk.where, a = {}, bad = false;
            Object.keys(ex.answers).forEach(function (k) {
                var v = String(ex.answers[k]);
                if (!qById[k]) { bad = true; return err(where + ': unknown question "' + k + '"'); }
                if (!choiceOf(qById[k], v)) { bad = true; return err(where + ': question ' + k + ' has no choice "' + v + '"'); }
                a[k] = v;
            });
            if (bad) return;
            var special = ex.expect === 'none' || ex.expect === 'not_enough';
            if (!special && !isArch(ex.expect)) return err(where + ': unknown expect "' + ex.expect + '"');
            ['expect_second'].forEach(function (f) { if (ex[f] && !isArch(ex[f])) err(where + ': unknown ' + f + ' "' + ex[f] + '"'); });
            var r = Core.resolve(F, a), ev = Core.evaluate(K, r.eff, r.derived);
            Object.keys(a).forEach(function (k) {
                if (!r.visible.some(function (n) { return n.question === k; })) err(where + ': answers ' + k + ', but the flow never asks it for this case');
            });
            if (ex.expect === 'none') {
                if (ev.first) err(where + ': expected every option ruled out, got ' + ev.first.id);
                else notes.push(chk.label + ': nothing left, as expected');
                return;
            }
            if (ex.expect === 'not_enough') {
                if (!ev.first || ev.enough) err(where + ': expected "not enough answers", got ' + (ev.first ? ev.real + ' answers' : 'nothing left'));
                else notes.push(chk.label + ': not enough answers (' + ev.real + '), as expected');
                return;
            }
            if (!ev.enough) return err(where + ': not enough answers (' + ev.real + ')');
            if (!ev.first || ev.first.id !== ex.expect) return err(where + ': expected ' + ex.expect + ', got ' + (ev.first ? ev.first.id : 'nothing'));
            if (ex.expect_second && (!ev.second || ev.second.id !== ex.expect_second)) err(where + ': expected number 2 ' + ex.expect_second + ', got ' + (ev.second ? ev.second.id : 'nothing'));
            if (ex.expect_simpler && !ev.simplicityApplied) err(where + ': expected to win through the simplicity rule');
            if (ex.expect_gate && !ev.gateApplied) err(where + ': expected to win through the gate');
            if (ex.close_call && !ex.expect_second) err(where + ': close_call needs expect_second');
            var lead = ev.second ? ev.best.score - ev.second.score : 99;
            if (!ex.close_call && !ev.simplicityApplied && !ev.gateApplied && lead < S.min_example_lead) {
                err(where + ': wins by only ' + lead + ' point(s); needs ' + S.min_example_lead + ' (or mark it close_call)');
            }
            winners[ex.expect] = true;
            // Robustness: how many single-answer changes would change number 1?
            var fc = Kit.flipCount(F, K.questions, a, r.visible, firstOf), share = fc.tries ? fc.flips / fc.tries : 0;
            if (share > S.max_flip_share) err(where + ': too fragile, ' + fc.flips + ' of ' + fc.tries + ' single-answer changes change number 1');
            notes.push(chk.label + ': ' + ex.expect + ' (' + ev.first.score + ')' + (ev.gateApplied ? ' via gate' : '') + (ev.simplicityApplied ? ' via simplicity rule' : '') +
                ', next ' + (ev.second ? ev.second.id + ' (' + ev.second.score + ')' : '-') +
                ', changes number 1 in ' + fc.flips + ' of ' + fc.tries + ' single-answer changes' + (share > 0.25 ? ' (fragile)' : ''));
        });
        // Every architecture must be able to win.
        archIds.forEach(function (id) {
            if (!winners[id]) err('architecture ' + id + ' is never number 1 in an example or reach check');
        });
        var pr = Core.prior(K);
        notes.push('Built-in lean (average total for random answers): ' + archIds.map(function (id) { return id + ' ' + (Math.round(pr[id] * 10) / 10 || 0).toFixed(1); }).join(', '));
        return { errors: errors, notes: notes };
    };

    Core.UNSURE = UNSURE;

    if (typeof module === 'object' && module.exports) { module.exports = Core; return; }

    /* ======================================================================
       PART 2 - UI (screens special to this picker; the rest is in the kit)
       ====================================================================== */
    var K = null, F = null, S = null;
    var esc = Kit.esc, list = Kit.list, dots = Kit.dots;
    function arch(id) { return byId(K.architectures, id); }
    function question(id) { return byId(K.questions, id); }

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

    function ratingWord(rating, n) { return n <= 2 ? rating.low : (n >= 4 ? rating.high : 'medium'); }
    // Per-answer weight. Not called 'match': that word is for the whole option.
    function strength(s) { return Math.abs(s) >= 3 ? 'strong reason' : (Math.abs(s) === 2 ? 'good reason' : 'small reason'); }

    function points(n) { return (n > 0 ? '+' : '') + n + (Math.abs(n) === 1 ? ' point' : ' points'); }

    function pickHTML(row, rank, r, ev) {
        var a = arch(row.id), t = F.screens.results;
        var why = Core.reasons(K, r.eff, a.id, r.derived);
        var h = '<article class="wz-pick' + (rank === 1 ? ' is-first' : '') + '">' +
            '<p class="wz-pick-rank"><span>' + rank + '</span>' + esc(rank === 1 ? t.first_label : t.second_label) + '</p>' +
            '<h3>' + esc(a.name) + '</h3>' +
            '<p class="wz-pick-like">' + esc(a.like) + '</p>' +
            compHTML(Core.components(K, a.id, r.eff), 'big') +
            '<div class="wz-fit"><span class="wz-fit-track"><span class="wz-fit-fill" data-w="' + Core.barWidth(ev, row) + '"></span></span>' +
            '<span class="wz-fit-num ap-match">' + esc(Core.matchLabel(K, row, ev.real)) + '</span><span class="wz-fit-label">' + esc(points(row.score)) + '</span></div>' +
            '<p class="wz-pick-what">' + esc(a.what) + '</p>';
        if (rank === 2 && row.score <= 0) h += '<p class="wz-small">' + esc(t.weak_second_text) + '</p>';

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

    function resultsHTML(ctx, r) {
        var t = F.screens.results, ev = Core.evaluate(K, r.eff, r.derived);
        var head = '<p class="wz-eyebrow">' + esc(t.eyebrow) + '</p>';
        var nav = ctx.resultsNavHTML();

        if (!ev.first) {
            return head + '<h2 class="wz-title" tabindex="-1">' + esc(t.nothing_left_title) + '</h2><p class="wz-lead">' + esc(t.nothing_left_lead) + '</p>' +
                list(Core.limitReasons(K, r.eff).map(esc)) + '<p>' + esc(t.nothing_left_after) + '</p>' + nav;
        }
        if (!ev.enough) {
            return head + '<h2 class="wz-title" tabindex="-1">' + esc(t.not_enough_title) + '</h2><p class="wz-lead">' + esc(t.not_enough_text) + '</p>' + nav;
        }

        var a1 = arch(ev.first.id), a2 = ev.second ? arch(ev.second.id) : null;
        var h = head + '<h2 class="wz-title" tabindex="-1">' + esc(t.title) + '</h2>' +
            '<p class="wz-lead">Based on ' + ev.real + ' answers, start with <strong>' + esc(a1.name) + '</strong>' +
            (a2 ? ', and keep <strong>' + esc(a2.name) + '</strong> in mind as the next best choice.' : '.') + '</p>';
        if (ev.closeCall) h += '<p class="wz-small">' + esc(t.close_call_text) + '</p>';

        var ex = S.example ? K.examples.filter(function (e) { return e.name === S.example; })[0] : null;
        h += ctx.caseHTML(r, ex && ex.name, ex && ex.blurb);

        if (ev.weak) {
            // If the visitor's own limits removed most options, say so instead.
            var out = ev.rows.filter(function (x) { return x.ruledOut.length; }).length;
            h += '<div class="wz-callout"><h4>' + esc(t.weak_title) + '</h4><p>' +
                esc(out >= K.settings.limited_when_ruled_out ? t.weak_limited_text : t.weak_text) + '</p></div>';
        }
        if (ev.gateApplied) {
            h += '<div class="wz-callout wz-callout-accent"><h4>' + esc(K.gate.title) + '</h4><p>' + esc(K.gate.text) + '</p></div>';
        }

        h += '<div class="wz-picks">' + pickHTML(ev.first, 1, r, ev) + (ev.second ? pickHTML(ev.second, 2, r, ev) : '') + '</div>';

        if (ev.simplicityApplied && ev.second && ev.best.id === ev.second.id) {
            var more = ev.second.score - ev.first.score;
            h += '<div class="wz-callout"><h4>Why is number 2 scoring higher?</h4><p>' + esc(a2.name) + ' scored ' +
                (more ? esc(points(more)) + ' more, which is too close to matter' : 'the same') +
                '. When two options are that close, the simpler one goes first: it is cheaper to build, easier to test and easier to explain. Move up only if it proves not to be enough.</p></div>';
        }

        if (a2 && !ev.gateApplied) {
            var gap = Math.abs(ev.first.score - ev.second.score), combo = Core.combo(K, a1.id, a2.id);
            if (gap <= K.settings.combo_margin && combo) {
                h += '<div class="wz-callout wz-callout-accent"><h4>These two work well together</h4><p>' + esc(combo) + '</p></div>';
            } else if (gap > K.settings.combo_margin) {
                h += '<div class="wz-callout"><h4>A clear winner</h4><p>' + esc(a1.name) + ' is ' + esc(points(gap)) + ' ahead. Treat ' + esc(a2.name) +
                    ' as a point of comparison, not as a goal.</p></div>';
            }
        }

        var out = ev.rows.filter(function (x) { return x.ruledOut.length; });
        if (out.length) {
            h += '<details class="wz-more"><summary>Ruled out by your limits (' + out.length + ')</summary>' + list(out.map(function (x) {
                return '<strong>' + esc(arch(x.id).name) + '</strong>: ' + esc(x.ruledOut[0]);
            })) + '</details>';
        }

        h += '<details class="wz-more"><summary>How the options scored</summary><div class="wz-scores">' + ev.rows.map(function (x) {
            var isOut = x.ruledOut.length > 0;
            return '<div class="wz-score' + (isOut ? ' is-out' : '') + (x.id === ev.first.id ? ' is-first' : '') + '">' +
                '<span>' + esc(arch(x.id).name) + '</span>' +
                '<span class="wz-fit-track"><span class="wz-fit-fill" data-w="' + Core.barWidth(ev, x) + '"></span></span>' +
                '<span class="wz-score-num">' + (isOut ? 'ruled out' : esc(points(x.score))) + '</span></div>';
        }).join('') + '</div></details>';

        h += '<details class="wz-more"><summary>What do the ' + K.architectures.length + ' options mean?</summary>' + optionsHTML() + '</details>';
        if (K.meta && K.meta.as_of && t.as_of_text) h += '<p class="wz-small">' + esc(t.as_of_text.replace('{date}', K.meta.as_of_label || K.meta.as_of)) + '</p>';
        return h + nav;
    }

    function noticeExtraHTML(n) {
        if (!n.hard_limit) return '';
        var hl = byId(K.hard_limits, n.hard_limit);
        return '<div class="wz-ruled">' + K.architectures.map(function (a) {
            var out = hl.rule_out.indexOf(a.id) >= 0;
            return '<span class="wz-tag ' + (out ? 'is-out' : 'is-in') + '">' + esc(a.name) + '</span>';
        }).join('') + '</div>';
    }

    Kit.createWizard({
        prepare: function (k, f) { K = k; F = f; },
        introHTML: function (ctx) { S = ctx.S; return introHTML(); },
        examplesHTML: function (ctx) { S = ctx.S; return examplesHTML(); },
        resultsHTML: function (ctx, r) { S = ctx.S; return resultsHTML(ctx, r); },
        noticeExtraHTML: function (ctx, n) { return noticeExtraHTML(n); },
        loadExample: function (ctx, i) { return { answers: K.examples[i].answers, name: K.examples[i].name }; },
        selfTest: Core.selfTest
    });
})(this);
