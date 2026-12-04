/* ==========================================================================
   Agent framework picker - engine
   --------------------------------------------------------------------------
   Reads two config files:
     knowledge.yaml.js  options, principles, layers, questions, scores, rules
     flow.yaml.js       the state machine (order of questions and notices)
   To change wording, scores, questions or their order, edit the YAML files.

   The wizard itself (moving between screens, question / notice / review
   screens, tooltips, link sharing) lives in ../utils/wizard-kit.js, shared
   with the AI Architecture Picker. This file adds:
     Part 1 (Core)  scoring, gate, tie-break, layers, self-test. No DOM, so it
                    can be tested in Node (module.exports).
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
    var Core = { test: Kit.test, resolve: Kit.resolve, UNSURE: UNSURE };

    /* Fill in scores that come from facts (score_by + overrides), so the
       'stability' scores always match each option's api_maturity. */
    Core.prepare = function (K) {
        K.questions.forEach(function (q) {
            q.choices.forEach(function (c) {
                c.scores = c.scores || {};
                if (!c.score_by) return;
                Object.keys(c.score_by).forEach(function (field) {
                    var map = c.score_by[field];
                    K.options.forEach(function (o) {
                        var v = map[String(o[field])];
                        if (typeof v === 'number' && v !== 0) c.scores[o.id] = v;
                    });
                });
                Object.keys(c.overrides || {}).forEach(function (id) { c.scores[id] = c.overrides[id].score; });
            });
        });
        return K;
    };

    function targets(K, addTo, except) {
        var ids = addTo === 'all' ? K.options.map(function (o) { return o.id; }) : (addTo || []);
        return ids.filter(function (id) { return !except || except.indexOf(id) < 0; });
    }
    function counts(v, derived, q) { return v != null && v !== UNSURE && !derived[q]; }

    /* Score every option and pick the top 2.
       eff      the answers that count (from Core.resolve)
       derived  answers filled in automatically: they trigger rules but add no points */
    Core.evaluate = function (K, eff, derived) {
        derived = derived || {};
        var order = {}, rows = K.options.map(function (o, i) {
            order[o.id] = i;
            return { id: o.id, score: 0, ruledOut: [], warnings: [], layers: [] };
        });
        var row = function (id) { return rows[order[id]]; };
        var real = 0;

        K.questions.forEach(function (q) {
            var v = eff[q.id];
            if (!counts(v, derived, q.id)) return;
            var c = choiceOf(q, v);
            if (!c) return;
            real++;
            Object.keys(c.scores || {}).forEach(function (id) { if (row(id)) row(id).score += c.scores[id]; });
        });

        (K.hard_limits || []).forEach(function (h) {
            if (Kit.test(h.when, eff)) h.rule_out.forEach(function (id) { row(id).ruledOut.push(h.reason); });
        });
        (K.warnings || []).forEach(function (w) {
            if (!Kit.test(w.when, eff)) return;
            targets(K, w.add_to).forEach(function (id) {
                if (w.if_rating_at_most) {
                    var o = K.options[order[id]], hit = Object.keys(w.if_rating_at_most).some(function (rt) {
                        return o.ratings[rt] <= w.if_rating_at_most[rt];
                    });
                    if (!hit) return;
                }
                row(id).warnings.push(w.text);
            });
        });
        (K.layer_rules || []).forEach(function (lr) {
            if (!Kit.test(lr.when, eff)) return;
            targets(K, lr.add_to, lr.except).forEach(function (id) {
                var r = row(id);
                if (!r.layers.some(function (x) { return x.id === lr.layer; })) r.layers.push({ id: lr.layer, text: lr.text });
            });
        });

        var simplicity = function (id) { return K.options[order[id]].ratings.simplicity; };
        var open = rows.filter(function (r) { return !r.ruledOut.length; }).sort(function (a, b) {
            return (b.score - a.score) || (simplicity(b.id) - simplicity(a.id)) || (order[a.id] - order[b.id]);
        });
        var enough = real >= K.settings.min_real_answers;
        var res = { rows: rows, open: open, real: real, enough: enough, best: open[0] || null, first: open[0] || null, second: null,
                    gateApplied: false, headlineWhy: null, simplicityApplied: false };
        if (!res.best) return res;

        // 1. The gate: "you may not need a framework".
        if (K.gate && Kit.test(K.gate.when, eff)) {
            var headline = null;
            (K.gate.headline_rules || []).some(function (hr) {
                var r = row(hr.use);
                if (Kit.test(hr.when, eff) && !r.ruledOut.length) { headline = r; res.headlineWhy = hr.why; return true; }
                return false;
            });
            if (!headline && !row(K.gate.headline).ruledOut.length) headline = row(K.gate.headline);
            if (headline) {
                res.gateApplied = true;
                res.first = headline;
                res.second = open.filter(function (r) { return r.id !== headline.id; })[0] || null;
                return res;
            }
        }

        // 2. Tie-break: the winner's own 'simpler' option wins if it is within
        //    tie_break_pct of the top score and no worse on the guard questions.
        var best = res.best, simplerId = K.options[order[best.id]].simpler;
        var simpler = simplerId ? open.filter(function (r) { return r.id === simplerId; })[0] : null;
        if (simpler) {
            var tol = Math.max(1, Math.round(Math.abs(best.score) * K.settings.tie_break_pct / 100));
            var guardOk = (K.settings.guard_questions || []).every(function (qid) {
                var v = eff[qid], q = byId(K.questions, qid);
                if (!counts(v, derived, qid)) return true;
                var c = choiceOf(q, v);
                return !c || (c.scores[simpler.id] || 0) >= (c.scores[best.id] || 0);
            });
            if (simpler.score >= best.score - tol && guardOk) { res.first = simpler; res.simplicityApplied = true; }
        }
        res.second = open.filter(function (r) { return r.id !== res.first.id; })[0] || null;
        return res;
    };

    /* The language the visitor chose (null if not answered). */
    function chosenLanguage(eff, derived) {
        var v = eff && eff.language;
        return counts(v, derived || {}, 'language') ? v : null;
    }

    /* Name to show for an option: the version for the chosen language if it
       has its own name (for example LangGraph.js), otherwise the usual name. */
    Core.displayName = function (K, id, eff, derived, short) {
        var o = byId(K.options, id), lang = chosenLanguage(eff, derived);
        var n = lang && o.language_names && o.language_names[lang];
        return n || (short ? o.short : o.name);
    };

    /* Does the option support the chosen language? Returns null when no
       language was given, else { answer, labels, supported }. */
    Core.languageFit = function (K, id, eff, derived) {
        var o = byId(K.options, id), lang = chosenLanguage(eff, derived);
        if (!lang) return null;
        var q = byId(K.questions, 'language'), labels = K.language_labels || {};
        var supported = (o.languages || []).some(function (l) { return labels[l] && (labels[l].serves === lang || labels[l].serves === 'any'); });
        return {
            answer: choiceOf(q, lang).label,
            labels: (o.languages || []).map(function (l) { return labels[l] ? labels[l].label : l; }),
            supported: supported
        };
    };

    /* Bar width 0-100 for a row, relative to the open options. */
    Core.barWidth = function (ev, r) {
        if (r.ruledOut.length || !ev.open.length) return 0;
        var hi = ev.open[0].score, lo = ev.open[ev.open.length - 1].score;
        return hi === lo ? 100 : Math.max(4, Math.round(100 * (r.score - lo) / (hi - lo)));
    };

    /* Which answers speak for and against one option? */
    Core.reasons = function (K, eff, id, derived) {
        derived = derived || {};
        var list = [];
        K.questions.forEach(function (q) {
            var v = eff[q.id];
            if (!counts(v, derived, q.id)) return;
            var c = choiceOf(q, v);
            if (c) list.push({ question: q, choice: c, s: (c.scores || {})[id] || 0 });
        });
        return {
            pro: list.filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 3),
            con: list.filter(function (x) { return x.s < 0; }).sort(function (a, b) { return a.s - b.s; }).slice(0, 2)
        };
    };

    Core.combo = function (K, a, b) {
        var found = null;
        (K.combos || []).forEach(function (c) {
            if ((c.pair[0] === a && c.pair[1] === b) || (c.pair[0] === b && c.pair[1] === a)) found = c.text;
        });
        return found;
    };

    /* Principles touched by the answers given. */
    Core.principlesFor = function (K, eff, derived) {
        derived = derived || {};
        return K.principles.filter(function (p) {
            return (p.asked_by || []).some(function (q) { return counts(eff[q], derived, q); });
        });
    };

    /* Days since meta.as_of (null if unknown). */
    Core.ageDays = function (K, now) {
        var t = Date.parse(K.meta && K.meta.as_of);
        return isNaN(t) ? null : Math.floor(((now || Date.now()) - t) / 86400000);
    };

    /* Check the config files and run every example. */
    Core.selfTest = function (K, F) {
        var errors = [], notes = [];
        var err = function (m) { errors.push(m); };
        var ids = K.options.map(function (o) { return o.id; });
        var layerIds = (K.layers || []).map(function (l) { return l.id; });
        var isOpt = function (id) { return ids.indexOf(id) >= 0; };
        var qById = {};
        K.questions.forEach(function (q) { qById[q.id] = q; });
        var checkRule = Kit.ruleChecker(K.questions, err);
        var checkTargets = function (addTo, where) {
            if (addTo === 'all') return;
            if (!Array.isArray(addTo)) return err(where + ': add_to must be a list or "all"');
            addTo.forEach(function (id) { if (!isOpt(id)) err(where + ': unknown option ' + id); });
        };

        ids.forEach(function (id, i) { if (ids.indexOf(id) !== i) err('option id used twice: ' + id); });
        K.options.forEach(function (o) {
            var where = 'option ' + o.id;
            if (o.simpler != null && !isOpt(o.simpler)) err(where + ': unknown simpler "' + o.simpler + '"');
            K.ratings.forEach(function (rt) {
                var v = (o.ratings || {})[rt.id];
                if (typeof v !== 'number' || v < 1 || v > 5) err(where + ': rating ' + rt.id + ' must be 1-5');
            });
            if (!K.status_labels.api_maturity.hasOwnProperty(String(o.api_maturity))) err(where + ': unknown api_maturity "' + o.api_maturity + '"');
            if (!K.status_labels.maintenance.hasOwnProperty(String(o.maintenance))) err(where + ': unknown maintenance "' + o.maintenance + '"');
            if (['high', 'medium', 'low'].indexOf(o.confidence) < 0) err(where + ': confidence must be high, medium or low');
            ['name', 'short', 'idea', 'when', 'why', 'how', 'best_for', 'avoid_when'].forEach(function (f) { if (!o[f]) err(where + ': missing ' + f); });
        });
        // Languages: every value has a label; language_names only for languages the option supports.
        var langQ = byId(K.questions, 'language');
        K.options.forEach(function (o) {
            (o.languages || []).forEach(function (l) { if (!(K.language_labels || {})[l]) err('option ' + o.id + ': language "' + l + '" has no entry in language_labels'); });
            Object.keys(o.language_names || {}).forEach(function (lang) {
                if (!langQ || !choiceOf(langQ, lang)) return err('option ' + o.id + ': language_names key "' + lang + '" is not a language choice');
                var ok = (o.languages || []).some(function (l) { return (K.language_labels[l] || {}).serves === lang; });
                if (!ok) err('option ' + o.id + ': has a name for ' + lang + ' but does not list that language');
            });
        });
        // ...and must remove every option with code that does not support it
        // (options for any language or no code at all are not language-bound).
        (langQ ? langQ.choices : []).forEach(function (c) {
            var lims = (K.hard_limits || []).filter(function (h) { return h.when && h.when.q === 'language' && String(h.when.is) === String(c.value); });
            if (!lims.length) return;
            K.options.forEach(function (o) {
                var ls = o.languages || [];
                if (ls.indexOf('any') >= 0 || ls.indexOf('none') >= 0) return;
                var serves = ls.some(function (l) { return (K.language_labels[l] || {}).serves === String(c.value); });
                var removed = lims.some(function (h) { return h.rule_out.indexOf(o.id) >= 0; });
                if (!serves && !removed) err('option ' + o.id + ' does not support ' + c.value + ', but no language limit removes it');
            });
        });
        // A language hard limit must never remove an option that supports that language.
        (K.hard_limits || []).forEach(function (h) {
            if (!h.when || h.when.q !== 'language' || h.when.is == null) return;
            h.rule_out.forEach(function (id) {
                var o = byId(K.options, id);
                if (o && (o.languages || []).some(function (l) { return (K.language_labels[l] || {}).serves === String(h.when.is); }))
                    err('hard limit ' + h.id + ': removes ' + id + ', which supports ' + h.when.is);
            });
        });
        // 'simpler' must not loop.
        K.options.forEach(function (o) {
            var seen = {}, cur = o;
            while (cur && cur.simpler) {
                if (seen[cur.id]) { err('option ' + o.id + ': simpler chain loops'); break; }
                seen[cur.id] = true;
                cur = byId(K.options, cur.simpler);
            }
        });

        K.questions.forEach(function (q) {
            q.choices.forEach(function (c) {
                Object.keys(c.scores || {}).forEach(function (id) {
                    var v = c.scores[id];
                    if (!isOpt(id)) err('question ' + q.id + '.' + c.value + ': unknown option ' + id);
                    else if (typeof v !== 'number' || v < -3 || v > 3) err('question ' + q.id + '.' + c.value + ': score for ' + id + ' must be -3 to 3');
                });
                Object.keys(c.overrides || {}).forEach(function (id) {
                    if (!isOpt(id)) err('question ' + q.id + '.' + c.value + ': override for unknown option ' + id);
                    if (!c.overrides[id].reason) err('question ' + q.id + '.' + c.value + ': override for ' + id + ' needs a reason');
                });
            });
        });

        (K.hard_limits || []).forEach(function (h) {
            checkRule(h.when, 'hard limit ' + h.id);
            h.rule_out.forEach(function (id) { if (!isOpt(id)) err('hard limit ' + h.id + ': unknown option ' + id); });
        });
        (K.warnings || []).forEach(function (w, i) {
            checkRule(w.when, 'warning ' + (i + 1));
            checkTargets(w.add_to, 'warning ' + (i + 1));
            Object.keys(w.if_rating_at_most || {}).forEach(function (rt) { if (!byId(K.ratings, rt)) err('warning ' + (i + 1) + ': unknown rating ' + rt); });
        });
        (K.layer_rules || []).forEach(function (lr, i) {
            checkRule(lr.when, 'layer rule ' + (i + 1));
            checkTargets(lr.add_to, 'layer rule ' + (i + 1));
            if (layerIds.indexOf(lr.layer) < 0) err('layer rule ' + (i + 1) + ': unknown layer ' + lr.layer);
        });
        (K.combos || []).forEach(function (c) {
            c.pair.forEach(function (id) { if (!isOpt(id)) err('combo ' + c.pair.join('+') + ': unknown option ' + id); });
        });
        if (K.gate) {
            checkRule(K.gate.when, 'gate');
            if (!isOpt(K.gate.headline)) err('gate: unknown headline ' + K.gate.headline);
            (K.gate.headline_rules || []).forEach(function (hr, i) {
                checkRule(hr.when, 'gate rule ' + (i + 1));
                if (!isOpt(hr.use)) err('gate rule ' + (i + 1) + ': unknown option ' + hr.use);
            });
        }
        K.principles.forEach(function (p) {
            (p.asked_by || []).forEach(function (q) { if (!qById[q]) err('principle ' + p.id + ': unknown question ' + q); });
            (p.strong_fits || []).forEach(function (id) { if (!isOpt(id) && layerIds.indexOf(id) < 0) err('principle ' + p.id + ': unknown option or layer ' + id); });
        });
        K.ratings.forEach(function (rt) { if (!byId(K.principles, rt.principle)) err('rating ' + rt.id + ': unknown principle ' + rt.principle); });
        K.questions.forEach(function (q) { if (q.principle && !byId(K.principles, q.principle)) err('question ' + q.id + ': unknown principle ' + q.principle); });
        (K.retired || []).forEach(function (r) { if (r.use_instead && !isOpt(r.use_instead)) err('retired ' + r.name + ': unknown option ' + r.use_instead); });

        Kit.checkFlow(F, K.questions, err, function (n, e) {
            if (n.hard_limit && !byId(K.hard_limits, n.hard_limit)) e('flow step ' + n.id + ': unknown hard limit "' + n.hard_limit + '"');
        });

        var firstOf = function (a) {
            var r = Kit.resolve(F, a), ev = Core.evaluate(K, r.eff, r.derived);
            return ev.first ? ev.first.id : null;
        };
        var winners = {};
        var checks = (K.examples || []).map(function (ex) { return { ex: ex, where: 'example "' + ex.title + '"', label: ex.title }; })
            .concat((K.reach_checks || []).map(function (ex, i) { return { ex: ex, where: 'reach check ' + (i + 1) + ' (' + ex.expect + ')', label: 'Reach: ' + ex.expect }; }));
        checks.forEach(function (c) {
            var ex = c.ex, where = c.where, a = {};
            Object.keys(ex.answers).forEach(function (k) {
                var v = String(ex.answers[k]);
                if (!qById[k]) return err(where + ': unknown question "' + k + '"');
                if (!choiceOf(qById[k], v)) return err(where + ': question ' + k + ' has no choice "' + v + '"');
                a[k] = v;
            });
            if (!isOpt(ex.expect)) return err(where + ': unknown expect "' + ex.expect + '"');
            var r = Kit.resolve(F, a), ev = Core.evaluate(K, r.eff, r.derived);
            Object.keys(a).forEach(function (k) {
                if (!r.visible.some(function (n) { return n.question === k; })) err(where + ': answers ' + k + ', but the flow never asks it for this case');
            });
            if (!ev.enough) return err(where + ': not enough answers');
            if (!ev.first || ev.first.id !== ex.expect) return err(where + ': expected ' + ex.expect + ', got ' + (ev.first ? ev.first.id : 'nothing'));
            var lead = ev.second ? ev.first.score - ev.second.score : 99;
            if (!ev.gateApplied && !ev.simplicityApplied && lead < K.settings.min_example_lead) err(where + ': wins by only ' + lead + ' point(s); needs ' + K.settings.min_example_lead);
            if (ex.expect_layer && !ev.first.layers.some(function (l) { return l.id === ex.expect_layer; })) err(where + ': expected layer ' + ex.expect_layer + ' on number 1');
            winners[ex.expect] = true;
            var fc = Kit.flipCount(F, K.questions, a, r.visible, firstOf);
            notes.push(c.label + ': ' + ex.expect + ' (' + ev.first.score + ')' + (ev.gateApplied ? ' via gate' : '') + (ev.simplicityApplied ? ' via tie-break' : '') +
                ', next ' + (ev.second ? ev.second.id + ' (' + ev.second.score + ')' : '-') +
                ', changes number 1 in ' + fc.flips + ' of ' + fc.tries + ' single-answer changes');
        });
        // Every option must be able to win: number 1 in at least one example or reach check.
        K.options.forEach(function (o) {
            if (!winners[o.id]) err('option ' + o.id + ' is never number 1 in an example or reach check; add a reach check that proves it can win');
        });
        return { errors: errors, notes: notes };
    };

    if (typeof module === 'object' && module.exports) { module.exports = Core; return; }

    /* ======================================================================
       PART 2 - UI (screens special to this picker; the rest is in the kit)
       ====================================================================== */
    var K = null, F = null, S = null;
    var esc = Kit.esc, list = Kit.list, dots = Kit.dots;
    function opt(id) { return byId(K.options, id); }
    function layer(id) { return byId(K.layers, id); }

    function badgesHTML(o) {
        var b = [], lab = K.status_labels;
        var m = lab.api_maturity[String(o.api_maturity)];
        if (m) b.push('<span class="afp-badge afp-badge-' + (o.api_maturity === 'stable' ? 'ok' : 'warn') + '">' + esc(m) + '</span>');
        var mt = lab.maintenance[String(o.maintenance)];
        if (mt) b.push('<span class="afp-badge afp-badge-bad">' + esc(mt) + '</span>');
        if (o.confidence === 'low') b.push('<span class="afp-badge afp-badge-warn">Few independent sources</span>');
        if (o.rank) b.push('<span class="afp-badge">Adoption #' + o.rank + '</span>');
        return b.length ? '<span class="afp-badges">' + b.join('') + '</span>' : '';
    }

    function optionsHTML() {
        return '<div class="wz-options">' + K.options.map(function (o) {
            return '<div class="wz-option"><div><strong>' + esc(o.name) + '</strong>' + badgesHTML(o) +
                '<p>' + esc(o.idea) + '</p></div></div>';
        }).join('') + '</div>';
    }

    function principlesHTML(ps, full) {
        return '<div class="afp-principles">' + ps.map(function (p) {
            return '<div class="afp-principle"><p class="afp-principle-name">' + esc(p.name) +
                '<span class="afp-origin">' + (p.origin === 'notes' ? 'core five' : 'added') + '</span></p>' +
                '<p>' + esc(p.summary) + '</p>' +
                '<p class="afp-principle-why"><strong>Why it changes the choice:</strong> ' + esc(p.why_it_matters) + '</p>' +
                (full ? '<p class="afp-principle-look"><strong>Look for:</strong> ' + esc((p.look_for || []).join(' · ')) + '</p>' : '') +
                '</div>';
        }).join('') + '</div>';
    }

    function introHTML() {
        var t = F.screens.intro;
        var retired = (K.retired || []).map(function (r) {
            return '<strong>' + esc(r.name) + '</strong>: ' + esc(r.status) + (r.use_instead ? ' Use ' + esc(opt(r.use_instead).short) + ' instead.' : '');
        });
        return '<p class="wz-eyebrow">' + esc(t.eyebrow) + '</p>' +
            '<h2 class="wz-title" tabindex="-1">' + esc(t.title) + '</h2>' +
            '<p class="wz-lead">' + esc(t.text) + '</p>' +
            '<ul class="wz-points">' + t.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
            '<div class="wz-nav"><button type="button" class="wz-btn wz-btn-primary wz-btn-big" data-act="start" data-tip="start">' + esc(t.start_label) + ' &rarr;</button>' +
            '<button type="button" class="wz-btn wz-btn-ghost" data-act="examples" data-tip="examples">' + esc(t.examples_label) + '</button></div>' +
            '<details class="wz-more"><summary>' + esc(t.options_title) + '</summary>' +
            '<p class="wz-small">No framework, the 14 most used agent frameworks, and low-code builders. DSPy, durable engines and protocols are added beside the result when your answers call for them.</p>' +
            optionsHTML() + '</details>' +
            '<details class="wz-more"><summary>' + esc(t.principles_title) + '</summary>' +
            '<p class="wz-small">' + esc(K.principles_takeaway) + '</p>' + principlesHTML(K.principles, true) + '</details>' +
            '<details class="wz-more"><summary>Retired or merged names</summary>' + list(retired) +
            '<p class="wz-small">' + esc(K.nearly_made_it) + '</p></details>';
    }

    function exampleResult(ex) {
        var a = {};
        Object.keys(ex.answers).forEach(function (k) { a[k] = String(ex.answers[k]); });
        var r = Kit.resolve(F, a), ev = Core.evaluate(K, r.eff, r.derived);
        ev.eff = r.eff; ev.derived = r.derived;
        return ev;
    }

    function stackHTML(row, size, eff, derived) {
        var o = opt(row.id), shown = row.layers.slice(0, K.settings.max_layers_shown);
        return '<span class="afp-stack afp-stack-' + size + '">' +
            (size === 'big' ? '<span class="afp-stack-title">Your stack</span>' : '') +
            '<span class="afp-stack-tags"><span class="afp-tag afp-tag-core">' + esc(Core.displayName(K, o.id, eff, derived, true)) + '</span>' +
            shown.map(function (l) {
                var L = layer(l.id);
                return '<span class="afp-tag afp-tag-layer" title="' + esc(L.what) + '"><span class="afp-plus">+</span>' + esc(L.name) +
                    (size === 'big' ? '<span class="afp-tag-group">' + esc(L.group) + '</span>' : '') + '</span>';
            }).join('') + '</span></span>';
    }

    function examplesHTML() {
        var t = F.screens.examples;
        return '<p class="wz-eyebrow">' + esc(t.eyebrow) + '</p>' +
            '<h2 class="wz-title" tabindex="-1">' + esc(t.title) + '</h2>' +
            '<p class="wz-lead">' + esc(t.text) + '</p>' +
            '<div class="wz-examples">' + K.examples.map(function (e, i) {
                var ev = exampleResult(e);
                return '<button type="button" class="wz-example" data-act="load" data-i="' + i + '">' +
                    '<strong>' + esc(e.title) + '</strong><span class="wz-example-blurb">' + esc(e.story) + '</span>' +
                    (ev.first ? stackHTML(ev.first, 'small', ev.eff, ev.derived) : '') + '</button>';
            }).join('') + '</div>' +
            '<div class="wz-nav"><button type="button" class="wz-btn" data-act="intro" data-tip="back_intro">&larr; Back</button></div>';
    }

    function strength(s) { return Math.abs(s) >= 3 ? 'strong match' : (Math.abs(s) === 2 ? 'good match' : 'small plus'); }

    function pickHTML(row, rank, r, ev) {
        var o = opt(row.id), t = F.screens.results;
        var why = Core.reasons(K, r.eff, o.id, r.derived);
        var lf = Core.languageFit(K, o.id, r.eff, r.derived);
        var label = ev.gateApplied ? (rank === 1 ? t.gate_first_label : t.gate_second_label) : (rank === 1 ? t.first_label : t.second_label);
        var h = '<article class="wz-pick' + (rank === 1 ? ' is-first' : '') + '">' +
            '<p class="wz-pick-rank"><span>' + rank + '</span>' + esc(label) + '</p>' +
            '<h3>' + esc(Core.displayName(K, o.id, r.eff, r.derived)) + '</h3>' +
            (Core.displayName(K, o.id, r.eff, r.derived) !== o.name ? '<p class="afp-version-of">The ' + esc(lf.answer) + ' version of ' + esc(o.name) + '</p>' : '') +
            badgesHTML(o) +
            (lf ? '<p class="afp-lang' + (lf.supported ? '' : ' is-missing') + '"><strong>' + (lf.supported ? 'Works in your language' : 'Check your language') + ':</strong> ' +
                esc(lf.labels.join(', ')) + '</p>' : '') +
            (rank === 2 && row.score <= 0 && !ev.gateApplied ? '<p class="wz-small">' + esc(t.weak_second_text) + '</p>' : '') +
            '<p class="wz-pick-like">' + esc(o.idea) + '</p>' +
            stackHTML(row, 'big', r.eff, r.derived) +
            '<div class="wz-fit"><span class="wz-fit-track"><span class="wz-fit-fill" data-w="' + Core.barWidth(ev, row) + '"></span></span>' +
            '<span class="wz-fit-num">' + (row.score > 0 ? '+' : '') + row.score + '</span><span class="wz-fit-label">points</span></div>';

        h += '<h4>When it fits</h4><p>' + esc(o.when) + '</p>' +
            '<h4>Why</h4><p>' + esc(o.why) + '</p>' +
            '<h4>How to start</h4><p>' + esc(o.how) + '</p>';

        var pros = why.pro.map(function (x) {
            return '<span class="wz-reason-q">' + esc(x.question.label) + ':</span> ' + esc(x.choice.label) +
                ' <span class="wz-badge">' + strength(x.s) + '</span>';
        });
        // The language answer only filters (no points), so say it explicitly.
        if (lf && lf.supported) pros.unshift('<span class="wz-reason-q">Language:</span> ' + esc(lf.answer) +
            (Core.displayName(K, o.id, r.eff, r.derived) !== o.name ? ' (use ' + esc(Core.displayName(K, o.id, r.eff, r.derived)) + ')' : '') +
            ' <span class="wz-badge">supported</span>');
        h += '<h4>Why it fits your case</h4>' + (pros.length ? list(pros) : '<p class="wz-small">None of your answers point clearly to this option.</p>');

        var cons = why.con.map(function (x) {
            return '<span class="wz-reason-q">' + esc(x.question.label) + ':</span> ' + esc(x.choice.label) + ' works against it.';
        }).concat((o.tradeoffs || []).slice(0, 2).map(esc));
        h += '<h4>Keep in mind</h4>' + list(cons);

        var watch = row.warnings.concat(o.caveats || []).filter(function (w, i, all) { return all.indexOf(w) === i; });
        if (watch.length) h += '<h4>Watch out</h4>' + list(watch.map(esc));

        if (row.layers.length) {
            h += '<h4>Add beside it</h4>' + list(row.layers.map(function (l) {
                return '<strong>' + esc(layer(l.id).name) + '</strong>: ' + esc(l.text);
            }));
        }

        h += '<h4>At a glance</h4><div class="wz-ratings">' + K.ratings.map(function (rt) {
            var n = o.ratings[rt.id];
            return '<span>' + esc(rt.label) + '</span>' + dots(n) + '<span class="wz-rating-word">' + n + ' / 5</span>';
        }).join('') + '</div>';

        var p = o.protocols || {};
        h += '<details class="wz-more"><summary>Facts and fit</summary>' +
            '<h4>Best for</h4><p>' + esc(o.best_for) + '</p>' +
            '<h4>Avoid when</h4><p>' + esc(o.avoid_when) + '</p>' +
            '<h4>Strengths</h4>' + list((o.strengths || []).map(esc)) +
            '<h4>Facts</h4>' + list([
                '<strong>Maintainer:</strong> ' + esc(o.maintainer),
                '<strong>Languages:</strong> ' + esc((o.languages || []).map(function (l) { return (K.language_labels[l] || {}).label || l; }).join(', ')),
                '<strong>Licence:</strong> ' + esc(o.license),
                '<strong>Status:</strong> ' + esc(o.status)
            ].concat(o.protocols ? ['<strong>Protocols:</strong> MCP ' + esc(p.mcp) + ', A2A ' + esc(p.a2a) + ', AG-UI ' + esc(p.ag_ui)] : [])) +
            '</details>';
        return h + '</article>';
    }

    function resultsHTML(ctx, r) {
        var t = F.screens.results, ev = Core.evaluate(K, r.eff, r.derived);
        var head = '<p class="wz-eyebrow">' + esc(t.eyebrow) + '</p>';
        var nav = ctx.resultsNavHTML();

        if (!ev.first) return head + '<h2 class="wz-title" tabindex="-1">' + esc(t.nothing_left_title) + '</h2><p class="wz-lead">' + esc(t.nothing_left_text) + '</p>' + nav;
        if (!ev.enough) return head + '<h2 class="wz-title" tabindex="-1">' + esc(t.not_enough_title) + '</h2><p class="wz-lead">' + esc(t.not_enough_text) + '</p>' + nav;

        var o1 = opt(ev.first.id), o2 = ev.second ? opt(ev.second.id) : null;
        var n1 = Core.displayName(K, o1.id, r.eff, r.derived), n2 = o2 ? Core.displayName(K, o2.id, r.eff, r.derived) : '';
        var h = head + '<h2 class="wz-title" tabindex="-1">' + esc(t.title) + '</h2>';
        h += ev.gateApplied
            ? '<p class="wz-lead">Based on ' + ev.real + ' answers, start with <strong>' + esc(n1) + '</strong>' +
              (o2 ? ', and move to <strong>' + esc(n2) + '</strong> when you outgrow it.' : '.') + '</p>'
            : '<p class="wz-lead">Based on ' + ev.real + ' answers, start with <strong>' + esc(n1) + '</strong>' +
              (o2 ? ', and keep <strong>' + esc(n2) + '</strong> in mind as the next best choice.' : '.') + '</p>';

        var ex = S.example ? K.examples.filter(function (e) { return e.title === S.example; })[0] : null;
        h += ctx.caseHTML(r, ex && ex.title, ex && ex.story);

        var age = Core.ageDays(K);
        if (age != null && age > K.meta.stale_after_days) {
            h += '<div class="wz-callout afp-stale"><p>' + esc(t.stale_text.replace('{date}', K.meta.as_of).replace('{days}', K.meta.stale_after_days)) + '</p></div>';
        }

        if (ev.gateApplied) {
            h += '<div class="wz-callout wz-callout-accent"><h4>' + esc(K.gate.title) + '</h4><p>' + esc(K.gate.text) +
                (ev.headlineWhy ? ' ' + esc(ev.headlineWhy) : '') + '</p></div>';
        }

        h += '<div class="wz-picks">' + pickHTML(ev.first, 1, r, ev) + (ev.second ? pickHTML(ev.second, 2, r, ev) : '') + '</div>';

        if (ev.simplicityApplied && ev.second && ev.best.id === ev.second.id) {
            h += '<div class="wz-callout"><h4>Why is number 2 scoring higher?</h4><p>' + esc(o2.name) + ' scored ' + (ev.second.score - ev.first.score) +
                ' point(s) more, which is too close to matter. ' + esc(o1.short) + ' is a lighter way to do the same job, so it goes first. Move up only if it proves not to be enough.</p></div>';
        }

        if (o2 && !ev.gateApplied) {
            var gap = ev.first.score - ev.second.score;
            var close = Math.abs(gap) <= Math.max(2, Math.round(Math.abs(ev.first.score) * K.settings.combo_pct / 100));
            var combo = Core.combo(K, o1.id, o2.id);
            if (close) {
                h += '<div class="wz-callout wz-callout-accent"><h4>' + (combo ? 'These two work well together' : 'A close call') + '</h4><p>' +
                    esc(combo || K.settings.combo_fallback) + '</p></div>';
            } else {
                h += '<div class="wz-callout"><h4>A clear winner</h4><p>' + esc(o1.short) + ' is ' + gap + ' points ahead. Treat ' + esc(o2.short) +
                    ' as a point of comparison, not as a goal.</p></div>';
            }
        }
        h += '<p class="wz-small afp-trial">' + esc(K.settings.advice_trial) + '</p>';

        var ps = Core.principlesFor(K, r.eff, r.derived);
        if (ps.length) {
            h += '<details class="wz-more"><summary>The principles your answers touched (' + ps.length + ' of ' + K.principles.length + ')</summary>' +
                principlesHTML(ps, false) + '</details>';
        }

        var out = ev.rows.filter(function (x) { return x.ruledOut.length; });
        if (out.length) {
            h += '<details class="wz-more"><summary>Ruled out by your limits (' + out.length + ')</summary>' + list(out.map(function (x) {
                return '<strong>' + esc(opt(x.id).name) + '</strong>: ' + esc(x.ruledOut[0]);
            })) + '</details>';
        }

        var sorted = ev.open.concat(out);
        h += '<details class="wz-more"><summary>How all ' + K.options.length + ' options scored</summary><div class="wz-scores">' + sorted.map(function (x) {
            var isOut = x.ruledOut.length > 0;
            return '<div class="wz-score' + (isOut ? ' is-out' : '') + (x.id === ev.first.id ? ' is-first' : '') + '">' +
                '<span>' + esc(opt(x.id).short) + '</span>' +
                '<span class="wz-fit-track"><span class="wz-fit-fill" data-w="' + Core.barWidth(ev, x) + '"></span></span>' +
                '<span class="wz-score-num">' + (isOut ? 'ruled out' : (x.score > 0 ? '+' : '') + x.score) + '</span></div>';
        }).join('') + '</div></details>';

        h += '<p class="wz-small afp-asof">Facts as of ' + esc(K.meta.as_of) + '. Badges show API stability and maintenance. They add no points themselves; the question about upgrades uses the same facts.</p>';
        return h + nav;
    }

    function noticeExtraHTML(n) {
        if (!n.hard_limit) return '';
        var hl = byId(K.hard_limits, n.hard_limit);
        return '<div class="wz-ruled">' + K.options.map(function (o) {
            var out = hl.rule_out.indexOf(o.id) >= 0;
            return '<span class="wz-tag ' + (out ? 'is-out' : 'is-in') + '">' + esc(o.short) + '</span>';
        }).join('') + '</div>';
    }

    Kit.createWizard({
        prepare: function (k, f) { K = Core.prepare(k); F = f; },
        introHTML: function (ctx) { S = ctx.S; return introHTML(); },
        examplesHTML: function (ctx) { S = ctx.S; return examplesHTML(); },
        resultsHTML: function (ctx, r) { S = ctx.S; return resultsHTML(ctx, r); },
        noticeExtraHTML: function (ctx, n) { return noticeExtraHTML(n); },
        loadExample: function (ctx, i) { return { answers: K.examples[i].answers, name: K.examples[i].title }; },
        selfTest: Core.selfTest
    });
})(this);
