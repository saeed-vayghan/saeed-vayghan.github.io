/* ==========================================================================
   Wizard kit - shared by the step-by-step pickers in projects/
   --------------------------------------------------------------------------
   Used by:
     projects/ai-architecture-picker/
     projects/agent-framework-picker/

   Each picker has two YAML config files (loaded as .yaml.js scripts):
     knowledge.yaml.js  what the picker knows: questions, choices, scores...
     flow.yaml.js       the state machine: phases, screens, path of
                        questions and notices with 'when' rules
   and a picker.js that supplies the scoring and the picker-specific screens
   (intro, examples, results) to Kit.createWizard().

   This file holds everything the pickers share:
     Part 1  pure logic, no DOM (also loads in Node for tests):
             rules, path walking, small helpers, flow validation
     Part 2  the wizard UI: state, moving between screens, timeline,
             progress, question / notice / review screens, tooltips,
             link sharing, keyboard, self-test page, boot
   ========================================================================== */
(function (root) {
    'use strict';

    var Kit = {};
    var UNSURE = '?';
    Kit.UNSURE = UNSURE;

    /* ======================================================================
       PART 1 - LOGIC (no DOM)
       ====================================================================== */

    /* Does a rule from the YAML hold for these answers?
       { q, is } { q, in } { all: [...] } { any: [...] } { not: rule }
       A rule about a question with no answer is false. */
    Kit.test = function (rule, answers) {
        if (!rule) return true;
        if (rule.all) return rule.all.every(function (r) { return Kit.test(r, answers); });
        if (rule.any) return rule.any.some(function (r) { return Kit.test(r, answers); });
        if (rule.not) return !Kit.test(rule.not, answers);
        var v = answers[rule.q];
        if (v == null) return false;
        if (rule.is != null) return v === String(rule.is);
        if (rule['in']) return rule['in'].map(String).indexOf(v) >= 0;
        return false;
    };

    /* Walk the flow path with the current answers.
       Returns the items shown, the answers that count ("eff"), and which of
       those were filled in automatically ('otherwise'). */
    Kit.resolve = function (flow, answers) {
        var eff = {}, derived = {}, visible = [], skipped = [];
        flow.path.forEach(function (node) {
            var show = Kit.test(node.when, eff);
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

    Kit.byId = function (list, id) {
        for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return list[i];
        return null;
    };
    Kit.choiceOf = function (question, value) {
        for (var i = 0; i < question.choices.length; i++) {
            if (String(question.choices[i].value) === value) return question.choices[i];
        }
        return null;
    };

    Kit.esc = function (s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    };
    Kit.list = function (items) { return '<ul>' + items.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>'; };
    Kit.dots = function (n) {
        var s = '';
        for (var i = 1; i <= 5; i++) s += '<i class="' + (i <= n ? 'on' : '') + '"></i>';
        return '<span class="wz-dots" aria-hidden="true">' + s + '</span>';
    };

    /* Returns checkRule(rule, where): reports unknown questions or choices. */
    Kit.ruleChecker = function (questions, err) {
        var qById = {};
        questions.forEach(function (q) { qById[q.id] = q; });
        return function checkRule(rule, where) {
            if (!rule) return;
            if (rule.all || rule.any) return (rule.all || rule.any).forEach(function (r) { checkRule(r, where); });
            if (rule.not) return checkRule(rule.not, where);
            var q = qById[rule.q];
            if (!q) return err(where + ': unknown question "' + rule.q + '"');
            if (rule.is == null && !rule['in']) err(where + ': rule needs "is" or "in"');
            var vals = rule['in'] ? rule['in'] : [rule.is];
            vals.forEach(function (v) { if (v != null && !Kit.choiceOf(q, String(v))) err(where + ': question ' + q.id + ' has no choice "' + v + '"'); });
        };
    };

    /* Generic checks of flow.yaml: phases, rules, questions asked once,
       'otherwise' values, and every question asked somewhere.
       checkNotice(node, err) handles picker-specific notice fields. */
    Kit.checkFlow = function (F, questions, err, checkNotice) {
        var checkRule = Kit.ruleChecker(questions, err);
        var qById = {};
        questions.forEach(function (q) { qById[q.id] = q; });
        var phases = F.phases.map(function (p) { return p.id; });
        var asked = {}, ids = {};
        F.path.forEach(function (n) {
            var where = 'flow step ' + n.id;
            if (ids[n.id]) err(where + ': id used twice');
            ids[n.id] = true;
            if (phases.indexOf(n.phase) < 0) err(where + ': unknown phase "' + n.phase + '"');
            checkRule(n.when, where);
            if (n.type === 'question') {
                if (!qById[n.question]) return err(where + ': unknown question "' + n.question + '"');
                if (asked[n.question]) err(where + ': question ' + n.question + ' is asked twice');
                asked[n.question] = true;
                if (n.otherwise != null && !Kit.choiceOf(qById[n.question], String(n.otherwise))) err(where + ': "otherwise" value "' + n.otherwise + '" is not a choice');
            } else if (n.type === 'notice') {
                if (checkNotice) checkNotice(n, err);
            } else {
                err(where + ': type must be question or notice');
            }
        });
        questions.forEach(function (q) { if (!asked[q.id]) err('question ' + q.id + ' is never asked in flow.yaml.js'); });
        // Case summary sentences: every {question} must exist, and each of its choices needs a 'says' phrase.
        ((F.screens && F.screens.results && F.screens.results.case_sentences) || []).forEach(function (options, i) {
            if (!Array.isArray(options)) return err('case sentence ' + (i + 1) + ': must be a list of templates');
            options.forEach(function (t) {
                String(t).replace(/\{(\w+)\}/g, function (m, id) {
                    if (!qById[id]) return err('case sentence ' + (i + 1) + ': unknown question {' + id + '}');
                    qById[id].choices.forEach(function (c) { if (!c.says) err('question ' + id + '.' + c.value + ': missing "says" (used by the case summary)'); });
                });
            });
        });
    };

    /* A short plain-English description of the case, built from the answers.
       flow.yaml.js -> screens.results.case_sentences is a list of sentences;
       each sentence is a list of templates, tried in order. A template is
       used only if every {question} in it has a real answer (not skipped,
       not auto-filled, not "not sure"). The answer's 'says' phrase from
       knowledge.yaml.js fills the gap. */
    Kit.caseSummary = function (F, questions, eff, derived) {
        var qById = {};
        questions.forEach(function (q) { qById[q.id] = q; });
        var phrase = function (id) {
            var v = eff[id], q = qById[id];
            if (!q || v == null || v === UNSURE || (derived && derived[id])) return null;
            var c = Kit.choiceOf(q, v);
            return c && c.says ? String(c.says) : null;
        };
        var out = [];
        ((F.screens && F.screens.results && F.screens.results.case_sentences) || []).forEach(function (options) {
            for (var i = 0; i < options.length; i++) {
                var ok = true, text = String(options[i]).replace(/\{(\w+)\}/g, function (m, id) {
                    var p = phrase(id);
                    if (p == null) ok = false;
                    return p;
                });
                if (ok) { out.push(text.charAt(0).toUpperCase() + text.slice(1)); return; }
            }
        });
        return out.join(' ');
    };

    /* How often does a single changed answer change number 1? (robustness) */
    Kit.flipCount = function (F, questions, answers, visible, firstOf) {
        var qById = {}, flips = 0, tries = 0, base = firstOf(answers);
        questions.forEach(function (q) { qById[q.id] = q; });
        visible.forEach(function (n) {
            if (n.type !== 'question') return;
            qById[n.question].choices.forEach(function (c) {
                if (String(c.value) === answers[n.question]) return;
                var b = {};
                Object.keys(answers).forEach(function (k) { b[k] = answers[k]; });
                b[n.question] = String(c.value);
                tries++;
                if (firstOf(b) !== base) flips++;
            });
        });
        return { flips: flips, tries: tries };
    };

    if (typeof module === 'object' && module.exports) { module.exports = Kit; return; }
    root.WizardKit = Kit;

    /* ======================================================================
       PART 2 - WIZARD UI
       spec (from picker.js):
         prepare(K, F)          optional, called once after the YAML is read
         introHTML(ctx)         intro screen body
         examplesHTML(ctx)      examples screen body
         resultsHTML(ctx, r)    results screen body (r = Kit.resolve result)
         noticeExtraHTML(ctx, n) optional, extra content inside a notice
         loadExample(ctx, i)    returns { answers, name } for example i
         onAction(ctx, act, btn) optional, handles picker-specific buttons
         selfTest(K, F)         returns { errors: [], notes: [] }
       ctx = { K, F, S, render, go } plus the helpers in Kit.
       ====================================================================== */
    Kit.createWizard = function (spec) {
        var K = null, F = null, app = null, timer = null;
        var S = { screen: 'intro', node: null, answers: {}, editing: false, example: null };
        var esc = Kit.esc, byId = Kit.byId;
        var ctx = { S: S, go: go, render: render, Kit: Kit };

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
        function go2(id) { clearTimeout(timer); S.node = id; S.screen = 'node'; render(true); }   // keeps S.editing

        function start() { go('node', Kit.resolve(F, S.answers).visible[0].id); }

        function next() {
            var r = Kit.resolve(F, S.answers);
            var i = r.visible.map(function (n) { return n.id; }).indexOf(S.node);
            var following = r.visible[i + 1];
            if (S.editing) {
                // Show every notice the change made visible (wherever it sits in
                // the flow), then any question the new answer revealed.
                var fresh = r.visible.filter(function (n) { return n.type === 'notice' && !S.seen[n.id]; })[0];
                if (fresh) { S.seen[fresh.id] = true; return go2(fresh.id); }
                var open = r.visible.filter(function (n) { return n.type === 'question' && S.answers[n.question] == null; })[0];
                return open ? go2(open.id) : go('review');
            }
            return following ? go('node', following.id) : go('review');
        }

        function back() {
            if (S.editing) return go('review');
            var r = Kit.resolve(F, S.answers);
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
            if (S.screen === 'results') return ids.length;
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

        /* ---------- shared screens ---------- */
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
                '<p class="wz-lead">' + esc(n.text) + '</p>' +
                (spec.noticeExtraHTML ? spec.noticeExtraHTML(ctx, n) : '');
            h += '</div><div class="wz-nav wz-nav-split"><button type="button" class="wz-btn" data-act="back" data-tip="back">&larr; Back</button>' +
                '<button type="button" class="wz-btn wz-btn-primary" data-act="next" data-tip="continue">Continue &rarr;</button></div>';
            return h;
        }

        function answerLabel(q, v) {
            if (v == null) return null;
            if (v === UNSURE) return F.settings.unsure_label;
            var c = Kit.choiceOf(q, v);
            return c ? c.label : null;
        }
        ctx.answerLabel = answerLabel;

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
                        (shown ? '<button type="button" class="wz-link" data-act="edit" data-tip="edit" data-id="' + esc(n.id) + '">' + (label ? 'Change' : 'Answer') + '</button>' : '<span></span>') +
                        '</div>';
                });
                h += '</div>';
            });
            h += '<div class="wz-nav wz-nav-split"><button type="button" class="wz-btn" data-act="restart" data-tip="restart">Start over</button>' +
                '<button type="button" class="wz-btn wz-btn-primary wz-btn-big" data-act="results" data-tip="confirm">' + esc(t.confirm_label) + ' &rarr;</button></div>';
            return h;
        }

        /* "Your case" box for the top of the results screen: the example's title
           and story (if one was loaded), every answer given as label tags, and
           a short plain-English summary (Kit.caseSummary).
           Skipped, auto-filled and "not sure" answers are left out. */
        ctx.caseHTML = function (r, title, story) {
            var chips = r.visible.filter(function (n) {
                var v = r.eff[n.question];
                return n.type === 'question' && v != null && v !== UNSURE && !r.derived[n.question];
            }).map(function (n) {
                var q = question(n.question);
                return '<span class="wz-case-chip"><span class="wz-case-q">' + esc(q.label) + '</span>' + esc(answerLabel(q, r.eff[q.id])) + '</span>';
            });
            var summary = Kit.caseSummary(F, K.questions, r.eff, r.derived);
            return '<section class="wz-case" aria-label="Your case">' +
                '<p class="wz-case-title">' + (title ? 'Example: ' + esc(title) : 'Your case') + '</p>' +
                (story ? '<p class="wz-case-story">' + esc(story) + '</p>' : '') +
                (chips.length ? '<div class="wz-case-chips">' + chips.join('') + '</div>' : '') +
                (summary ? '<p class="wz-case-summary"><strong>In plain words:</strong> ' + esc(summary) + '</p>' : '') +
                '</section>';
        };

        /* Navigation row used at the bottom of the results screen. */
        ctx.resultsNavHTML = function () {
            return '<div class="wz-nav wz-nav-split"><button type="button" class="wz-btn" data-act="restart" data-tip="restart">Start over</button>' +
                '<span class="wz-nav-right"><button type="button" class="wz-btn" data-act="copy" data-tip="copy">Copy link</button>' +
                '<button type="button" class="wz-btn wz-btn-primary" data-act="review" data-tip="change">Change answers</button></span></div>';
        };

        /* ---------- render ---------- */
        function render(moved) {
            var r = Kit.resolve(F, S.answers), body;
            if (S.screen === 'intro') body = spec.introHTML(ctx);
            else if (S.screen === 'examples') body = spec.examplesHTML(ctx);
            else if (S.screen === 'review') body = reviewHTML(r);
            else if (S.screen === 'results') body = spec.resultsHTML(ctx, r);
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

        /* ---------- link sharing: #a=scope:multi,model:openai&r=1 ---------- */
        function writeHash() {
            var parts = Object.keys(S.answers).map(function (k) { return k + ':' + S.answers[k]; });
            var hash = parts.length ? '#a=' + parts.join(',') + (S.screen === 'results' ? '&r=1' : '') : '';
            history.replaceState(null, '', location.pathname + location.search + hash);
        }
        function readHash() {
            var m = /[#&]a=([^&]*)/.exec(location.hash);
            if (!m) return;
            var raw;
            try { raw = decodeURIComponent(m[1]); } catch (e) { return; }   // a broken link means "no answers"
            raw.split(',').forEach(function (p) {
                var kv = p.split(':'), q = question(kv[0]);
                if (q && (kv[1] === UNSURE || Kit.choiceOf(q, kv[1]))) S.answers[q.id] = kv[1];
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
                var ex = spec.loadExample(ctx, +btn.getAttribute('data-i'));
                S.answers = {};
                Object.keys(ex.answers).forEach(function (k) { S.answers[k] = String(ex.answers[k]); });
                S.example = ex.name;
                go('results');
            }
            else if (act === 'answer') answer(btn.getAttribute('data-v'));
            else if (act === 'next') next();
            else if (act === 'back') back();
            else if (act === 'edit') {
                // Remember which notices were already visible, so only new ones are shown.
                S.editing = true; S.seen = {};
                Kit.resolve(F, S.answers).visible.forEach(function (n) { if (n.type === 'notice') S.seen[n.id] = true; });
                go2(btn.getAttribute('data-id'));
            }
            else if (act === 'review') go('review');
            else if (act === 'results') go('results');
            else if (act === 'restart') { S.answers = {}; S.example = null; go('intro'); }
            else if (act === 'copy') {
                var done = function () { btn.textContent = 'Link copied'; setTimeout(function () { btn.textContent = 'Copy link'; }, 1600); };
                if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, function () { btn.textContent = 'Could not copy'; });
            }
            else if (spec.onAction) spec.onAction(ctx, act, btn);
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
            var t = spec.selfTest(K, F);
            app.innerHTML = '<div class="wz-screen"><p class="wz-eyebrow">Self-test</p>' +
                '<h2 class="wz-title">' + (t.errors.length ? t.errors.length + ' problem(s) found' : 'All checks passed') + '</h2>' +
                (t.errors.length ? Kit.list(t.errors.map(esc)) : '') +
                '<h4>Examples</h4>' + Kit.list(t.notes.map(esc)) + '</div>';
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
                if (spec.prepare) spec.prepare(K, F);
            } catch (err) {
                return fail('A config file has a mistake: ' + err.message);
            }
            ctx.K = K; ctx.F = F;
            if (/[?&]selftest/.test(location.search)) return showSelfTest();
            readHash();
            // A different shared link opened in a tab that already shows the picker
            // changes only the hash, so the page does not reload: read it again.
            // (The kit's own updates use history.replaceState, which does not fire this.)
            if (typeof window !== 'undefined' && window.addEventListener) {
                window.addEventListener('hashchange', function () {
                    S.answers = {}; S.example = null; S.editing = false; S.screen = 'intro';
                    readHash();
                    render(true);
                });
            }
            app.addEventListener('click', onClick);
            document.addEventListener('keydown', onKey);
            render(false);
        }

        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
        else boot();
        return ctx;
    };
})(this);
