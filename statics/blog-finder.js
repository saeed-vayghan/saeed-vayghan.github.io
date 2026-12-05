/* Blog finder: search box, topic and source filters, and year headings for
   blog/index.html. Progressive enhancement: without JS the full list shows.

   Each post row carries its topics in data-topics (space-separated keys from
   TOPICS below). Source comes from the link: external links are Medium posts.
   The filter state lives in the URL (?q=&topic=&source=) so a filtered view
   can be shared or bookmarked. */
(function () {
  'use strict';

  var TOPICS = [
    ['agents', 'AI Agents'],
    ['llms', 'LLMs & Prompting'],
    ['context', 'Context & Claude Code'],
    ['architecture', 'Architecture & Design'],
    ['security', 'Security & Compliance'],
    ['practice', 'Engineering Practice'],
    ['databases', 'Databases']
  ];
  var SOURCES = [
    ['site', 'On this site'],
    ['medium', 'Medium']
  ];

  function init() {
    var finder = document.getElementById('post-finder');
    var list = document.querySelector('.post-list');
    if (!finder || !list) return;

    var input = document.getElementById('post-search');
    var topicBox = document.getElementById('topic-chips');
    var sourceBox = document.getElementById('source-chips');
    var status = document.getElementById('finder-status');
    var clearBtn = document.getElementById('finder-clear');
    var empty = document.getElementById('finder-empty');
    var emptyClear = document.getElementById('finder-empty-clear');

    var topicLabel = {};
    TOPICS.forEach(function (t) { topicLabel[t[0]] = t[1]; });

    function text(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }
    function normalize(s) {
      return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    }

    // ---- Read the posts from the existing markup ----
    var posts = Array.prototype.map.call(list.querySelectorAll('.post-item'), function (li) {
      var link = li.querySelector('a');
      var href = link ? link.getAttribute('href') : '';
      var time = li.querySelector('time');
      var year = time ? (text(time).match(/\d{4}/) || [''])[0] : '';
      var topics = (li.getAttribute('data-topics') || '').split(/\s+/).filter(Boolean);
      var tags = Array.prototype.map.call(li.querySelectorAll('.tag'), text);
      var hay = [
        text(li.querySelector('h2')),
        text(li.querySelector('p')),
        tags.join(' '),
        topics.map(function (t) { return topicLabel[t] || t; }).join(' '),
        year
      ].join(' ');
      return {
        li: li,
        year: year,
        topics: topics,
        source: /^https?:/i.test(href) ? 'medium' : 'site',
        hay: normalize(hay)
      };
    });

    // ---- Year headings (the list is already newest first) ----
    var dividers = [];
    var lastYear = null;
    posts.forEach(function (p) {
      if (p.year && p.year !== lastYear) {
        var d = document.createElement('li');
        d.className = 'year-divider';
        d.textContent = p.year;
        list.insertBefore(d, p.li);
        dividers.push({ el: d, year: p.year });
        lastYear = p.year;
      }
    });

    // ---- State, kept in the URL ----
    var params = new URLSearchParams(window.location.search);
    var state = {
      q: params.get('q') || '',
      topic: topicLabel[params.get('topic')] ? params.get('topic') : 'all',
      source: params.get('source') === 'site' || params.get('source') === 'medium' ? params.get('source') : 'all'
    };
    input.value = state.q;

    function writeUrl() {
      var out = new URLSearchParams();
      if (state.q.trim()) out.set('q', state.q.trim());
      if (state.topic !== 'all') out.set('topic', state.topic);
      if (state.source !== 'all') out.set('source', state.source);
      var qs = out.toString();
      window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : '') + window.location.hash);
    }

    // ---- Matching ----
    function matchesQuery(p) {
      var words = normalize(state.q).split(/\s+/).filter(Boolean);
      return words.every(function (w) { return p.hay.indexOf(w) !== -1; });
    }
    function matchesTopic(p, topic) { return topic === 'all' || p.topics.indexOf(topic) !== -1; }
    function matchesSource(p, source) { return source === 'all' || p.source === source; }

    // ---- Chips ----
    function makeChip(key, label, group) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.setAttribute('data-key', key);
      b.setAttribute('aria-pressed', 'false');
      var name = document.createElement('span');
      name.textContent = label;
      var count = document.createElement('span');
      count.className = 'chip-count';
      b.appendChild(name);
      b.appendChild(count);
      b.addEventListener('click', function () {
        state[group] = (state[group] === key && key !== 'all') ? 'all' : key;
        update();
      });
      return b;
    }

    var topicChips = [makeChip('all', 'All', 'topic')].concat(
      TOPICS.map(function (t) { return makeChip(t[0], t[1], 'topic'); }));
    var sourceChips = [makeChip('all', 'All', 'source')].concat(
      SOURCES.map(function (s) { return makeChip(s[0], s[1], 'source'); }));
    topicChips.forEach(function (c) { topicBox.appendChild(c); });
    sourceChips.forEach(function (c) { sourceBox.appendChild(c); });

    function paintChips(chips, group, countFor) {
      chips.forEach(function (c) {
        var key = c.getAttribute('data-key');
        var n = countFor(key);
        c.querySelector('.chip-count').textContent = n;
        c.setAttribute('aria-pressed', String(state[group] === key));
        c.classList.toggle('is-empty', n === 0 && state[group] !== key);
      });
    }

    // ---- Render ----
    function update() {
      var shown = 0;
      var yearsShown = {};
      posts.forEach(function (p) {
        var ok = matchesQuery(p) && matchesTopic(p, state.topic) && matchesSource(p, state.source);
        p.li.hidden = !ok;
        if (ok) { shown++; yearsShown[p.year] = true; }
      });
      dividers.forEach(function (d) { d.el.hidden = !yearsShown[d.year]; });

      // Counts on each chip show what you would get if you picked it,
      // given the other filters.
      paintChips(topicChips, 'topic', function (key) {
        return posts.filter(function (p) {
          return matchesQuery(p) && matchesSource(p, state.source) && matchesTopic(p, key);
        }).length;
      });
      paintChips(sourceChips, 'source', function (key) {
        return posts.filter(function (p) {
          return matchesQuery(p) && matchesTopic(p, state.topic) && matchesSource(p, key);
        }).length;
      });

      var filtered = state.q.trim() !== '' || state.topic !== 'all' || state.source !== 'all';
      status.textContent = filtered
        ? 'Showing ' + shown + ' of ' + posts.length + ' posts'
        : posts.length + ' posts';
      clearBtn.hidden = !filtered;
      empty.hidden = shown !== 0;
      writeUrl();
    }

    function clearAll() {
      state.q = '';
      state.topic = 'all';
      state.source = 'all';
      input.value = '';
      update();
      input.focus();
    }

    // ---- Events ----
    input.addEventListener('input', function () { state.q = input.value; update(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (input.value) { input.value = ''; state.q = ''; update(); }
        else { input.blur(); }
      }
    });
    clearBtn.addEventListener('click', clearAll);
    emptyClear.addEventListener('click', clearAll);

    // Press "/" anywhere (outside a text field) to jump to the search box.
    document.addEventListener('keydown', function (e) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      input.focus();
    });

    finder.hidden = false;
    update();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
