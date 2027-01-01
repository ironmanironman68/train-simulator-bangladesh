/* Train Simulator Bangladesh v11 — website shim for the exact Space build.
 *
 * The game code on this site IS the Space client bundle (same JS/CSS/logo
 * files, byte for byte). The only difference: in the Space, profile/trips
 * are saved through server actions (POST ./actions). Here those calls are
 * intercepted before they leave the page and answered from localStorage,
 * so the game plays identically and fully offline.
 *
 * Save preservation: the old website save (train-simulator-bd-save-v1) is
 * migrated into the Space profile shape (tsb-profile) on first load —
 * taka, owned/selected train, route, upgrades, missions, stats and driver
 * name carry over. The original keys are kept, and every new save is also
 * written back in the old shape, so nothing is lost either way.
 * Hidden admin + heartbeat are already inside the Space bundle. */
(function () {
  'use strict';

  var PROFILE_KEY = 'tsb-profile';
  var PROFILE_BACKUP_KEY = 'tsb-profile-backup';
  var TRIPS_KEY = 'tsb-trips';
  var OLD_KEY = 'train-simulator-bd-save-v1';
  var OLD_BACKUP_KEY = OLD_KEY + '-backup';
  var VERSION = 'v11';

  function readJSON(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }
  function removeKey(key) {
    try { localStorage.removeItem(key); } catch (e) { /* noop */ }
  }
  function num(v) { var n = +v; return isFinite(n) && n > 0 ? n : 0; }

  /* ---------- old website save -> Space profile ---------- */
  var ROUTE_MAP = {
    ctg: 'dhaka-chattogram', syl: 'dhaka-sylhet', khu: 'dhaka-khulna',
    raj: 'dhaka-rajshahi', cox: 'ctg-cox', metro: 'dhaka-metro'
  };
  var TRAIN_MAP = {
    local: 'local', subarna: 'intercity', sonar: 'sonar',
    metroT: 'metro', royal: 'padma'
  };
  var ROUTE_BACK = {}, TRAIN_BACK = {};
  Object.keys(ROUTE_MAP).forEach(function (k) { ROUTE_BACK[ROUTE_MAP[k]] = k; });
  Object.keys(TRAIN_MAP).forEach(function (k) { TRAIN_BACK[TRAIN_MAP[k]] = k; });

  function oldProgressed(s) {
    return !!(s && s.stats && (s.stats.trips > 0 || s.stats.earned > 0 ||
      s.taka > 1500 || (s.owned && s.owned.length > 1)));
  }
  function profileProgressed(p) {
    return !!(p && ((p.stats && (p.stats.trips > 0 || p.stats.lifetimeEarned > 0)) ||
      p.taka > 1500 || (p.owned && p.owned.length > 1)));
  }

  function migrateOldSave(old) {
    var st = old.stats || {};
    var owned = [];
    (Array.isArray(old.owned) ? old.owned : []).forEach(function (id) {
      var mapped = TRAIN_MAP[id];
      if (mapped && owned.indexOf(mapped) < 0) owned.push(mapped);
    });
    if (!owned.length) owned = ['local'];
    var selectedTrain = TRAIN_MAP[old.train];
    if (!selectedTrain || owned.indexOf(selectedTrain) < 0) selectedTrain = owned[0];

    var up = old.up || {};
    var upgrades = {};
    if (num(up.engine)) upgrades.engine = Math.min(5, num(up.engine));
    if (num(up.brake)) upgrades.brakes = Math.min(5, num(up.brake));
    if (num(up.comfort)) upgrades.comfort = Math.min(5, num(up.comfort));
    if (num(up.hornU)) upgrades.hornU = Math.min(5, num(up.hornU));

    /* Only missions whose meaning matches carry their claimed state. */
    var claimed = [];
    var done = Array.isArray(old.missionsDone) ? old.missionsDone : [];
    if (done.indexOf('m1') >= 0) claimed.push('m1'); /* first trip */
    if (done.indexOf('m3') >= 0) claimed.push('m3'); /* 2,000 passengers */
    if (done.indexOf('m6') >= 0) claimed.push('m2'); /* 5 perfect stops */

    return {
      taka: Math.max(0, num(old.taka)),
      owned: owned,
      selectedTrain: selectedTrain,
      selectedRoute: ROUTE_MAP[old.route] || 'dhaka-chattogram',
      upgrades: upgrades,
      claimedMissions: claimed,
      stats: {
        trips: num(st.trips),
        stops: num(st.stops),
        passengers: num(st.passengers),
        lifetimeEarned: num(st.earned),
        perfectStops: num(st.perfect),
        topSpeed: num(st.topSpeed),
        km: num(st.km),
        playSeconds: num(st.playSeconds)
      },
      routesCompleted: [],
      driverName: String(old.driverName || '').slice(0, 24) || 'Driver',
      quality: old.graphics === 'balanced' ? 'balanced' : 'high'
    };
  }

  /* Space profile -> old website shape (kept in sync on every save). */
  function toOldSave(p) {
    var st = p.stats || {};
    var up = p.upgrades || {};
    var owned = [];
    (Array.isArray(p.owned) ? p.owned : []).forEach(function (id) {
      var mapped = TRAIN_BACK[id];
      if (mapped && owned.indexOf(mapped) < 0) owned.push(mapped);
    });
    if (!owned.length) owned = ['local'];
    var train = TRAIN_BACK[p.selectedTrain];
    if (!train || owned.indexOf(train) < 0) train = owned[0];
    var claimed = Array.isArray(p.claimedMissions) ? p.claimedMissions : [];
    var missionsDone = [];
    if (claimed.indexOf('m1') >= 0) missionsDone.push('m1');
    if (claimed.indexOf('m3') >= 0) missionsDone.push('m3');
    if (claimed.indexOf('m2') >= 0) missionsDone.push('m6');
    return {
      taka: Math.max(0, num(p.taka)),
      route: ROUTE_BACK[p.selectedRoute] || 'ctg',
      train: train,
      owned: owned,
      up: {
        engine: Math.min(5, num(up.engine)),
        brake: Math.min(5, num(up.brakes)),
        comfort: Math.min(5, num(up.comfort)),
        hornU: Math.min(5, num(up.hornU))
      },
      missionsDone: missionsDone,
      stats: {
        trips: num(st.trips),
        stops: num(st.stops),
        passengers: num(st.passengers),
        earned: num(st.lifetimeEarned),
        perfect: num(st.perfectStops),
        topSpeed: num(st.topSpeed),
        km: num(st.km),
        playSeconds: num(st.playSeconds)
      },
      graphics: p.quality === 'balanced' ? 'balanced' : 'high',
      time: 'day',
      driverName: p.driverName && p.driverName !== 'Driver'
        ? String(p.driverName).slice(0, 24) : ''
    };
  }

  function bestOldSave() {
    var main = readJSON(OLD_KEY);
    if (oldProgressed(main)) return main;
    var backup = readJSON(OLD_BACKUP_KEY);
    if (oldProgressed(backup)) return backup;
    return main || backup || null;
  }

  /* Migrate before the game bundle reads tsb-profile. Never overwrite a
     progressed Space profile with the old save. */
  (function migrate() {
    var current = readJSON(PROFILE_KEY);
    if (profileProgressed(current)) return;
    var old = bestOldSave();
    if (!oldProgressed(old)) return;
    var migrated = migrateOldSave(old);
    writeJSON(PROFILE_KEY, migrated);
    writeJSON(PROFILE_BACKUP_KEY, migrated);
  })();

  /* ---------- server-action shim (localStorage backend) ---------- */
  var resetAt = 0;

  function getState() {
    var profile = null;
    try { profile = localStorage.getItem(PROFILE_KEY); } catch (e) { /* noop */ }
    if (!profile) {
      var backup = readJSON(PROFILE_BACKUP_KEY);
      if (profileProgressed(backup)) {
        writeJSON(PROFILE_KEY, backup);
        profile = JSON.stringify(backup);
      }
    }
    var trips = readJSON(TRIPS_KEY);
    return { profile: profile || null, trips: Array.isArray(trips) ? trips.slice(0, 30) : [] };
  }

  function saveProfile(data) {
    var profile = null;
    try { profile = JSON.parse(data); } catch (e) { return { ok: false }; }
    if (!profile || typeof profile !== 'object') return { ok: false };
    /* A save scheduled just before "Reset save data" must not resurrect it. */
    if (resetAt && Date.now() - resetAt < 2000 && profileProgressed(profile) &&
        !profileProgressed(readJSON(PROFILE_KEY))) {
      return { ok: true };
    }
    try { localStorage.setItem(PROFILE_KEY, data); } catch (e) { /* noop */ }
    if (profileProgressed(profile)) writeJSON(PROFILE_BACKUP_KEY, profile);
    var oldShape = toOldSave(profile);
    writeJSON(OLD_KEY, oldShape);
    if (oldProgressed(oldShape)) writeJSON(OLD_BACKUP_KEY, oldShape);
    return { ok: true };
  }

  function recordTrip(args) {
    var trips = readJSON(TRIPS_KEY);
    if (!Array.isArray(trips)) trips = [];
    trips.unshift({
      id: Date.now(),
      route: String(args.route || '').slice(0, 80),
      train: String(args.train || '').slice(0, 80),
      earned: Math.floor(num(args.earned)),
      passengers: Math.floor(num(args.passengers)),
      rating: Math.min(5, Math.floor(num(args.rating))),
      created_at: new Date().toISOString()
    });
    writeJSON(TRIPS_KEY, trips.slice(0, 30));
    return { ok: true };
  }

  function resetSave() {
    resetAt = Date.now();
    removeKey(TRIPS_KEY);
    removeKey(PROFILE_BACKUP_KEY);
    removeKey(OLD_KEY);
    removeKey(OLD_BACKUP_KEY);
    /* tsb-profile itself is left as the game just set it (fresh profile). */
    return { ok: true };
  }

  var ACTIONS = {
    getState: function () { return getState(); },
    saveProfile: function (args) { return saveProfile(args.data); },
    recordTrip: function (args) { return recordTrip(args); },
    resetSave: function () { return resetSave(); }
  };

  function jsonResponse(status, body) {
    return new Response(JSON.stringify(body), {
      status: status,
      headers: { 'content-type': 'application/json' }
    });
  }

  function handleAction(payload) {
    var action = payload && payload.action;
    var fn = ACTIONS[action];
    if (!fn) return jsonResponse(400, { error: 'unknown action: ' + String(action) });
    try {
      return jsonResponse(200, {
        data: fn(payload.args || {}),
        changedData: action !== 'getState'
      });
    } catch (e) {
      return jsonResponse(500, { error: 'local save failed' });
    }
  }

  var originalFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = '';
    try {
      url = typeof input === 'string' ? input
        : input && input.url ? input.url : String(input);
    } catch (e) { url = ''; }
    var isActionCall = false;
    try {
      isActionCall = new URL(url, window.location.href).pathname.slice(-8) === '/actions';
    } catch (e) { isActionCall = false; }
    if (!isActionCall) return originalFetch(input, init);

    if (init && typeof init.body === 'string') {
      var payload = null;
      try { payload = JSON.parse(init.body); } catch (e) { payload = null; }
      return Promise.resolve(handleAction(payload));
    }
    if (input && typeof input.clone === 'function') {
      return input.clone().text().then(function (text) {
        var payload = null;
        try { payload = JSON.parse(text); } catch (e) { payload = null; }
        return handleAction(payload);
      });
    }
    return Promise.resolve(handleAction(null));
  };

  /* ---------- PWA: offline, install prompt, version marker ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        if (reg && reg.update) reg.update().catch(function () { /* offline */ });
      }).catch(function () { /* game still runs online */ });
    });
  }

  function pill(text, top) {
    var el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:' + top +
      ';z-index:9999;pointer-events:none;background:rgba(4,32,24,.92);color:#ffd76a;' +
      'font:700 12px system-ui,sans-serif;padding:6px 14px;border-radius:999px;' +
      'border:1px solid rgba(255,215,106,.55);box-shadow:0 6px 20px rgba(0,0,0,.45);' +
      'transition:opacity .6s ease;white-space:nowrap;';
    document.body.appendChild(el);
    return el;
  }

  function showVersionMarker() {
    var badge = pill(VERSION + ' · exact Space build', 'max(8px, env(safe-area-inset-top))');
    badge.setAttribute('aria-label', 'Version 11, exact Space build');
    window.setTimeout(function () { badge.style.opacity = '0'; }, 6000);
    window.setTimeout(function () { badge.remove(); }, 6800);
  }

  var offlinePill = null;
  function syncOnline() {
    if (!navigator.onLine) {
      if (!offlinePill) offlinePill = pill('📴 অফলাইন — Offline · game চলবে!', '48px');
      offlinePill.style.opacity = '1';
    } else if (offlinePill) {
      offlinePill.textContent = '✅ আবার অনলাইন!';
      window.setTimeout(function () {
        if (offlinePill && navigator.onLine) offlinePill.style.opacity = '0';
      }, 2200);
    }
  }

  var deferredPrompt = null;
  function installDismissed() {
    try { return Date.now() - (+localStorage.getItem('train-install-dismiss') || 0) < 7 * 864e5; }
    catch (e) { return false; }
  }
  function showInstallBar(ios) {
    if (installDismissed() || document.getElementById('tsb-install-bar')) return;
    var bar = document.createElement('div');
    bar.id = 'tsb-install-bar';
    bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);' +
      'bottom:calc(env(safe-area-inset-bottom, 0px) + 84px);z-index:9998;' +
      'display:flex;align-items:center;gap:10px;background:rgba(4,32,24,.95);' +
      'color:#f3ead3;font:700 13px system-ui,sans-serif;padding:10px 14px;' +
      'border-radius:16px;border:1px solid rgba(255,215,106,.5);' +
      'box-shadow:0 10px 28px rgba(0,0,0,.5);max-width:92vw;';
    var label = document.createElement('span');
    label.textContent = ios
      ? '📲 Share → Add to Home Screen — play offline!'
      : '📲 Install — play offline anytime!';
    bar.appendChild(label);
    if (!ios) {
      var installBtn = document.createElement('button');
      installBtn.type = 'button';
      installBtn.textContent = 'Install';
      installBtn.style.cssText = 'background:#e8b84b;color:#000;font:800 13px system-ui,sans-serif;' +
        'border:0;border-radius:999px;padding:7px 16px;cursor:pointer;';
      installBtn.addEventListener('click', function () {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () {
          bar.remove();
          deferredPrompt = null;
        });
      });
      bar.appendChild(installBtn);
    }
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Dismiss install prompt');
    closeBtn.style.cssText = 'background:transparent;color:#f3ead3;border:0;' +
      'font:700 14px system-ui,sans-serif;cursor:pointer;padding:4px;';
    closeBtn.addEventListener('click', function () {
      bar.remove();
      try { localStorage.setItem('train-install-dismiss', String(Date.now())); } catch (e) { /* noop */ }
    });
    bar.appendChild(closeBtn);
    document.body.appendChild(bar);
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    showInstallBar(false);
  });
  window.addEventListener('online', syncOnline);
  window.addEventListener('offline', syncOnline);

  function onReady() {
    showVersionMarker();
    syncOnline();
    if (/iphone|ipad/i.test(navigator.userAgent) && !navigator.standalone) {
      showInstallBar(true);
    }
  }
  if (document.body) onReady();
  else document.addEventListener('DOMContentLoaded', onReady);
})();

/* ---------- exact Space bundle loader ----------
 * The Space client bundle (assets/index-ngn3cbvd.js, 429,122 bytes,
 * sha256 f75478d50dab8e6402e309cf40b26a024a635e31087d1b62296ca1691d71eee0)
 * is shipped split into assets/bundle.1.txt … bundle.6.txt (each <85 KB,
 * for the Vercel/GitHub upload limits). The chunks are fetched in order,
 * joined as raw bytes — byte-for-byte the original bundle, nothing
 * re-encoded or minified — and run from a Blob URL as a module, exactly
 * as the original <script type="module"> did. Relative URLs keep this
 * working on GitHub Pages subpaths as well as the Vercel root. */
(function () {
  'use strict';
  var CHUNKS = [1, 2, 3, 4, 5, 6];

  /* The bundle references its logo by the absolute Space path
     /assets/logo-eaamp13p.png, which 404s on a GitHub Pages subpath (and
     the PNG cannot be pushed through the text-only GitHub route at all).
     Point it at the relative PNG (present on Vercel); if that fails,
     fall back to assets/logo.svg, which embeds the same logo image. */
  function fixLogo(img) {
    var src = img.getAttribute('src') || '';
    if (src.indexOf('logo-eaamp13p.png') < 0) return;
    if (img.dataset.tsbLogoFixed) return;
    img.dataset.tsbLogoFixed = '1';
    img.addEventListener('error', function () {
      if (img.getAttribute('src') !== 'assets/logo.svg?v=11') {
        img.src = 'assets/logo.svg?v=11';
      }
    });
    img.src = 'assets/logo-eaamp13p.png';
  }
  function scanLogos(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.tagName === 'IMG') fixLogo(root);
    if (root.querySelectorAll) {
      var imgs = root.querySelectorAll('img[src*="logo-eaamp13p"]');
      for (var i = 0; i < imgs.length; i++) fixLogo(imgs[i]);
    }
  }
  if (window.MutationObserver) {
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        if (m.type === 'attributes') scanLogos(m.target);
        m.addedNodes.forEach(scanLogos);
      });
    }).observe(document.documentElement, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['src']
    });
  }

  function fetchChunk(n) {
    var url = new URL('assets/bundle.' + n + '.txt?v=11', window.location.href);
    return fetch(url.href).then(function (res) {
      if (!res.ok) throw new Error('bundle chunk ' + n + ' HTTP ' + res.status);
      return res.arrayBuffer();
    });
  }

  function load(attempt) {
    /* Promise.all preserves chunk order regardless of arrival order. */
    return Promise.all(CHUNKS.map(fetchChunk)).then(function (parts) {
      var total = parts.reduce(function (s, p) { return s + p.byteLength; }, 0);
      var bytes = new Uint8Array(total);
      var off = 0;
      parts.forEach(function (p) { bytes.set(new Uint8Array(p), off); off += p.byteLength; });
      var blob = new Blob([bytes], { type: 'text/javascript' });
      var script = document.createElement('script');
      script.type = 'module';
      script.crossOrigin = 'anonymous';
      script.src = URL.createObjectURL(blob);
      document.body.appendChild(script);
    }).catch(function (err) {
      if (attempt < 1) {
        return new Promise(function (r) { setTimeout(r, 1200); })
          .then(function () { return load(attempt + 1); });
      }
      var el = document.createElement('div');
      el.textContent = '🚆 Game files failed to load — check internet and refresh.';
      el.style.cssText = 'position:fixed;inset:auto 16px 96px 16px;z-index:9999;' +
        'background:rgba(4,32,24,.95);color:#ffd76a;font:700 14px system-ui,sans-serif;' +
        'padding:14px;border-radius:16px;text-align:center;';
      document.body.appendChild(el);
      if (window.console) console.error(err);
    });
  }
  load(0);
})();
