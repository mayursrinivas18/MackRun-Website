// Mobile menu toggle (Figma "Menu open · Mobile")
(function () {
  var toggle = document.querySelector('.menu-toggle');
  var menu = document.getElementById('mobile-menu');
  if (!toggle || !menu) return;

  function setOpen(open) {
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  toggle.addEventListener('click', function () {
    setOpen(!document.body.classList.contains('menu-open'));
  });
  menu.addEventListener('click', function (e) {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setOpen(false);
  });
  window.matchMedia('(min-width: 901px)').addEventListener('change', function (mq) {
    if (mq.matches) setOpen(false);
  });
})();

// FAQ accordions
// [data-accordion]: only one answer open at a time.
// [data-open-desktop]: the Figma desktop frames show every answer beside its
// question, so above 900px all items are open and can't be collapsed; below
// that it falls back to the accordion with the first item open.
(function () {
  var desktop = window.matchMedia('(min-width: 901px)');
  var groups = document.querySelectorAll('[data-accordion]');

  function isStatic(group) {
    return group.hasAttribute('data-open-desktop') && desktop.matches;
  }

  function sync() {
    groups.forEach(function (group) {
      if (!group.hasAttribute('data-open-desktop')) return;
      group.querySelectorAll('details').forEach(function (d, i) {
        d.open = desktop.matches || i === 0;
      });
    });
  }

  groups.forEach(function (group) {
    group.addEventListener('toggle', function (e) {
      if (!e.target.open || isStatic(group)) return;
      group.querySelectorAll('details[open]').forEach(function (d) {
        if (d !== e.target) d.open = false;
      });
    }, true);
    group.addEventListener('click', function (e) {
      if (isStatic(group) && e.target.closest('summary')) e.preventDefault();
    });
  });

  sync();
  desktop.addEventListener('change', sync);
})();

// Landing chart on the home page: on small screens it scrolls sideways, so start it where movement changed
(function () {
  var box = document.querySelector('.trace__scroll');
  if (!box) return;
  function place() {
    if (box.scrollWidth <= box.clientWidth) return;
    var svg = box.querySelector('svg');
    var onset = box.querySelector('.log__onset');
    if (!svg || !onset || !svg.viewBox || !svg.viewBox.baseVal.width) return;
    var x = parseFloat(onset.getAttribute('x1')) / svg.viewBox.baseVal.width * svg.getBoundingClientRect().width;
    box.scrollLeft = Math.max(0, x - box.clientWidth * 0.3);
  }
  place();
  window.addEventListener('load', place);
})();

// Play the landing log only once it is on screen
(function () {
  var trace = document.querySelector('.trace--band');
  if (!trace || !('IntersectionObserver' in window)) return;
  trace.classList.add('trace--wait');
  var io = new IntersectionObserver(function (entries) {
    if (entries.some(function (e) { return e.isIntersecting; })) { trace.classList.remove('trace--wait'); io.disconnect(); }
  }, { threshold: 0.35 });
  io.observe(trace);
})();

// Clinic dashboard: pick a patient to see their week
[].forEach.call(document.querySelectorAll('[data-dash]'), function (dash) {
  var tabs = [].slice.call(dash.querySelectorAll('[role="tab"]'));
  var panes = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var narrow = window.matchMedia('(max-width: 760px)');
  var current = 0;
  dash.classList.add('dash--js');

  function play(pane) {
    pane.classList.remove('is-in');
    void pane.offsetWidth;
    requestAnimationFrame(function () { pane.classList.add('is-in'); });
  }
  function show(i, opts) {
    opts = opts || {};
    current = i;
    tabs.forEach(function (t, j) {
      var on = i === j;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      panes[j].hidden = !on;
    });
    play(panes[i]);
    if (opts.focus) tabs[i].focus();
    if (opts.click && narrow.matches) {
      var top = panes[i].getBoundingClientRect().top;
      if (top > window.innerHeight * 0.55) panes[i].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { if (i !== current || !panes[i].classList.contains('is-in')) show(i, { click: true }); });
    t.addEventListener('keydown', function (e) {
      var n = tabs.length, j = null;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % n;
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + n) % n;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = n - 1;
      if (j !== null) { e.preventDefault(); show(j, { focus: true }); }
    });
  });

  // First patient: grow the bars once the dashboard is on screen
  panes[0].classList.remove('is-in');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { play(panes[current]); io.disconnect(); }
    }, { threshold: 0.3 });
    io.observe(dash);
  } else {
    panes[0].classList.add('is-in');
  }
});

// App copies on the Clinics and Athletes pages: cards open a page, colors filter, chips switch views
[].forEach.call(document.querySelectorAll('[data-ma]'), function (app) {
  var list = app.querySelector('[role="tablist"]');
  var main = app.querySelector('.ma__main');
  var side = app.querySelector('.ma__side');
  var narrow = window.matchMedia('(max-width: 860px)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  app.classList.add('ma--js');

  function tabs() { return [].slice.call(list.querySelectorAll('[role="tab"]')).filter(function (t) { return !t.hidden; }); }
  function pane(t) { return document.getElementById(t.getAttribute('aria-controls')); }
  function play(p) {
    p.classList.remove('is-in');
    void p.offsetWidth;
    requestAnimationFrame(function () { p.classList.add('is-in'); });
  }
  function open(t, opts) {
    opts = opts || {};
    [].forEach.call(list.querySelectorAll('[role="tab"]'), function (o) {
      var on = o === t;
      o.setAttribute('aria-selected', on ? 'true' : 'false');
      o.tabIndex = on ? 0 : -1;
      pane(o).hidden = !on;
    });
    var p = pane(t);
    play(p);
    if (opts.focus) t.focus();
    if (opts.click && narrow.matches) {
      main.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      p.focus({ preventScroll: true });
    }
  }
  list.addEventListener('click', function (e) {
    var t = e.target.closest('[role="tab"]');
    if (t) open(t, { click: true });
  });
  list.addEventListener('keydown', function (e) {
    var t = e.target.closest('[role="tab"]');
    if (!t) return;
    var all = tabs(), i = all.indexOf(t), j = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % all.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + all.length) % all.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = all.length - 1;
    if (j !== null) { e.preventDefault(); open(all[j], { focus: true }); }
  });

  // Chips that switch between views inside a page (weeks, time ranges, exercises)
  [].forEach.call(app.querySelectorAll('[data-seg]'), function (group) {
    var btns = [].slice.call(group.querySelectorAll('button'));
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (o) {
          var on = o === b;
          o.setAttribute('aria-pressed', on ? 'true' : 'false');
          document.getElementById(o.getAttribute('aria-controls')).hidden = !on;
        });
        var p = b.closest('.ma-pane');
        if (p) play(p);
      });
    });
  });

  // Count tiles filter the list
  var filters = [].slice.call(app.querySelectorAll('[data-filter]'));
  var empty = app.querySelector('.ma-empty');
  filters.forEach(function (f) {
    f.addEventListener('click', function () {
      var on = f.getAttribute('aria-pressed') !== 'true';
      filters.forEach(function (o) { o.setAttribute('aria-pressed', o === f && on ? 'true' : 'false'); });
      var level = on ? f.dataset.filter : null, shown = 0;
      [].forEach.call(list.querySelectorAll('[role="tab"]'), function (t) {
        t.hidden = !!level && t.dataset.level !== level;
        if (!t.hidden) shown++;
      });
      if (empty) empty.hidden = shown > 0;
      var visible = tabs();
      if (visible.length && visible.indexOf(list.querySelector('[aria-selected="true"]')) < 0) open(visible[0]);
    });
  });

  // Sort chips reorder the cards
  var sorts = [].slice.call(app.querySelectorAll('[data-sort]'));
  sorts.forEach(function (s) {
    s.addEventListener('click', function () {
      sorts.forEach(function (o) { o.setAttribute('aria-pressed', o === s ? 'true' : 'false'); });
      var key = s.dataset.sort;
      var cards = [].slice.call(list.querySelectorAll('[role="tab"]'));
      cards.sort(function (a, b) {
        if (key === 'name') return a.dataset.name.localeCompare(b.dataset.name);
        return (+a.dataset[key]) - (+b.dataset[key]);
      });
      cards.forEach(function (c) { list.appendChild(c); });
    });
  });

  // Dismiss a flag
  app.addEventListener('click', function (e) {
    var x = e.target.closest('[data-dismiss]');
    if (!x) return;
    var flag = x.closest('.ma-flag');
    flag.classList.add('is-gone');
    setTimeout(function () { flag.remove(); }, reduce ? 0 : 250);
  });

  // Back to the list on phones
  [].forEach.call(app.querySelectorAll('[data-back]'), function (b) {
    b.addEventListener('click', function () {
      side.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      var sel = list.querySelector('[aria-selected="true"]');
      if (sel) sel.focus({ preventScroll: true });
    });
  });

  // Grow the first page's bars once the app is on screen
  var first = app.querySelector('.ma-pane:not([hidden])');
  if (first) {
    first.classList.remove('is-in');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) { play(app.querySelector('.ma-pane:not([hidden])')); io.disconnect(); }
      }, { threshold: 0.2 });
      io.observe(app);
    } else { first.classList.add('is-in'); }
  }
});
