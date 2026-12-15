/* ==========================================================================
   BOOKING UI ENHANCEMENTS — visual service/size/time pickers
   ==========================================================================
   Pure progressive enhancement, layered on top of booking-new.js. It never
   touches pricing, validation, or submission — it only builds a nicer-to-tap
   UI from the existing <select> elements and keeps them in sync:
     - click a card/chip -> sets the real <select>.value -> dispatches
       'change' -> booking-new.js's own listeners run exactly as before.
     - the real <select> stays in the DOM (visually hidden once enhanced) so
       nothing else about the booking flow has to know this exists. If this
       script fails to load, the plain dropdowns still work.
   ========================================================================== */
(function () {
  'use strict';

  function escapeHtml(s) {
    var d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  function hideSelect(select) {
    select.classList.add('visually-hidden-select');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
  }

  /* ---- small chip-button group for short selects (size, time window) --- */
  function enhanceChipSelect(select, wrapperClass) {
    if (!select) { return; }
    var options = Array.prototype.filter.call(select.options, function (o) { return o.value; });
    if (options.length < 2) { return; }

    var group = document.createElement('div');
    group.className = 'chip-select ' + wrapperClass;

    options.forEach(function (opt) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-option';
      btn.setAttribute('data-value', opt.value);
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = opt.textContent;
      btn.addEventListener('click', function () {
        select.value = opt.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
      group.appendChild(btn);
    });

    select.insertAdjacentElement('afterend', group);
    hideSelect(select);

    function sync() {
      Array.prototype.forEach.call(group.children, function (btn) {
        var active = btn.getAttribute('data-value') === select.value;
        btn.classList.toggle('is-selected', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }
    select.addEventListener('change', sync);
    sync();
    return sync;
  }

  /* ---- tabbed card picker for the long, grouped service list ------------ */
  function enhanceServicePicker() {
    var select = document.getElementById('bkv2-service');
    if (!select) { return null; }
    var groups = Array.prototype.slice.call(select.querySelectorAll('optgroup'));
    if (!groups.length) { return null; }

    var labelEl = document.querySelector('label[for="bkv2-service"]');
    if (labelEl && !labelEl.id) { labelEl.id = 'bkv2-service-label'; }

    var wrap = document.createElement('div');
    wrap.className = 'service-picker';
    if (labelEl) { wrap.setAttribute('aria-labelledby', labelEl.id); }

    var tabs = document.createElement('div');
    tabs.className = 'sp-tabs';

    var panels = document.createElement('div');
    panels.className = 'sp-panels';

    groups.forEach(function (og, i) {
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'sp-tab' + (i === 0 ? ' is-active' : '');
      tab.textContent = og.label;
      tabs.appendChild(tab);

      var panel = document.createElement('div');
      panel.className = 'sp-panel' + (i === 0 ? ' is-active' : '');

      Array.prototype.slice.call(og.querySelectorAll('option')).forEach(function (opt) {
        var card = document.createElement('button');
        card.type = 'button';
        card.className = 'sp-card';
        card.setAttribute('data-value', opt.value);
        card.setAttribute('aria-pressed', 'false');
        var parts = opt.textContent.split(' — ');
        var badge = opt.getAttribute('data-badge');
        card.innerHTML =
          (badge ? '<span class="sp-card-badge">' + escapeHtml(badge) + '</span>' : '') +
          '<span class="sp-card-name">' + escapeHtml(parts[0]) + '</span>' +
          (parts[1] ? '<span class="sp-card-price">' + escapeHtml(parts[1]) + '</span>' : '');
        card.addEventListener('click', function () {
          select.value = opt.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        });
        panel.appendChild(card);
      });

      panels.appendChild(panel);

      tab.addEventListener('click', function () {
        Array.prototype.forEach.call(tabs.children, function (t) { t.classList.remove('is-active'); });
        Array.prototype.forEach.call(panels.children, function (p) { p.classList.remove('is-active'); });
        tab.classList.add('is-active');
        panel.classList.add('is-active');
      });
    });

    wrap.appendChild(tabs);
    wrap.appendChild(panels);
    select.insertAdjacentElement('afterend', wrap);
    hideSelect(select);

    function sync() {
      var cards = panels.querySelectorAll('.sp-card');
      var activePanel = null;
      Array.prototype.forEach.call(cards, function (c) {
        var selected = c.getAttribute('data-value') === select.value;
        c.classList.toggle('is-selected', selected);
        c.setAttribute('aria-pressed', String(selected));
        if (selected) { activePanel = c.closest('.sp-panel'); }
      });
      // If the current value lives in a tab that isn't showing (e.g. set by
      // clicking a "Book This Package" button elsewhere on the page),
      // switch the picker to that tab so it visibly matches the selection.
      if (activePanel && !activePanel.classList.contains('is-active')) {
        var idx = Array.prototype.indexOf.call(panels.children, activePanel);
        Array.prototype.forEach.call(tabs.children, function (t, i) { t.classList.toggle('is-active', i === idx); });
        Array.prototype.forEach.call(panels.children, function (p) { p.classList.remove('is-active'); });
        activePanel.classList.add('is-active');
      }
    }
    select.addEventListener('change', sync);
    sync();
    return sync;
  }

  var syncService = enhanceServicePicker();
  var syncSize = enhanceChipSelect(document.getElementById('bkv2-size'), 'chip-select-size');
  enhanceChipSelect(document.getElementById('bkv2-time'), 'chip-select-time');

  // The vehicle-size field gets silently reset to '' by booking-new.js's
  // updatePrice() whenever the chosen service doesn't need a size (without
  // dispatching 'change', to avoid re-triggering itself) — re-sync the size
  // chips whenever the service changes so they never show a stale pick.
  var serviceField = document.getElementById('bkv2-service');
  if (serviceField && syncSize) { serviceField.addEventListener('change', syncSize); }

  // "Book Southern Wash" etc. buttons elsewhere on the page set the select's
  // value directly (booking-new.js's own click listener, attached before
  // this script runs). Re-sync the picker after that same click.
  if (syncService) {
    document.querySelectorAll('[data-package]').forEach(function (btn) {
      btn.addEventListener('click', function () { syncService(); });
    });
  }
})();
