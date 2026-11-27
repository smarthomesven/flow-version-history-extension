/*
 * Homey Flow Version History
 * Runs in the page's own JS world ("world": "MAIN") so it can read React's
 * fiber tree (to learn which flow a context menu belongs to) and the web app's
 * own localStorage session (to call the Homey API as the signed-in user).
 */
(() => {
  'use strict';

  if (window.__homeyVersionHistoryLoaded) return;
  window.__homeyVersionHistoryLoaded = true;

  const APP_ID = 'nl.dypodex.versionhistory';
  const APP_STORE_URL = `https://homey.app/a/${APP_ID}`;
  const IS_NL = /^nl\b/i.test(document.documentElement.lang || navigator.language || '');

  const T = IS_NL
    ? {
        menu: 'Versiegeschiedenis',
        versions: 'Versies',
        title: 'Versiegeschiedenis',
        loading: 'Versies ophalen…',
        empty: 'Geen versies gevonden. Installeer de app Flow Version History op je Homey om versies van je flows op te slaan.',
        install: 'Flow Version History openen in de Homey App Store',
        close: 'Sluiten',
        copy: 'JSON kopiëren',
        copied: 'Gekopieerd',
        count: (n) => (n === 1 ? '1 versie' : `${n} versies`),
        revision: (n) => `Versie ${n}`,
        noSession: 'Geen Homey-sessie gevonden in de opslag van deze pagina. Log opnieuw in op my.homey.app.',
        failed: (s) => `Het ophalen is mislukt (${s}).`,
        appMissing: `De app ${APP_ID} lijkt niet op deze Homey geïnstalleerd te zijn.`,
        restore: 'Herstellen',
        confirm: 'Huidige flow overschrijven met deze versie?',
        cancel: 'Annuleren',
        restoreNow: 'Overschrijven',
        restoring: 'Herstellen…',
        restored: 'Hersteld. De flow komt nu overeen met deze versie.',
        restoredReload: 'Hersteld. Pagina wordt opnieuw geladen…',
        noFile: 'Het opgeslagen flowbestand van deze versie kon niet worden gevonden.',
        typeMismatch: 'Deze versie is van een ander flowtype (standaard of geavanceerd) dan de huidige flow.',
        restoreFailed: (s) => `Herstellen is mislukt (${s}).`,
      }
    : {
        menu: 'Version History',
        versions: 'Versions',
        title: 'Version history',
        loading: 'Loading revisions…',
        empty: 'No revisions found. Install the Flow Version History app on your Homey to start saving revisions of your flows.',
        install: 'Open Flow Version History in the Homey App Store',
        close: 'Close',
        copy: 'Copy JSON',
        copied: 'Copied',
        count: (n) => (n === 1 ? '1 revision' : `${n} revisions`),
        revision: (n) => `Revision ${n}`,
        noSession: 'No Homey session found in this page’s storage. Sign in again at my.homey.app.',
        failed: (s) => `Loading failed (${s}).`,
        appMissing: `The app ${APP_ID} doesn’t seem to be installed on this Homey.`,
        restore: 'Restore',
        confirm: 'Overwrite the current flow with this revision?',
        cancel: 'Cancel',
        restoreNow: 'Overwrite',
        restoring: 'Restoring…',
        restored: 'Restored. The flow now matches this revision.',
        restoredReload: 'Restored. Reloading the page…',
        noFile: 'Couldn’t find the saved flow file for this revision.',
        typeMismatch: 'This revision is a different flow type (standard or advanced) than the current flow.',
        restoreFailed: (s) => `Restoring failed (${s}).`,
      };

  /* ------------------------------------------------------------------ *
   * Session + API
   * ------------------------------------------------------------------ */

  function getHomeySession() {
    let store = {};
    try {
      store = JSON.parse(localStorage.getItem('homey-api') || '{}') || {};
    } catch (_) { /* ignore */ }

    const tokenOf = (entry) => {
      const t = entry && entry.token;
      if (typeof t === 'string') return t;
      if (t && typeof t.access_token === 'string') return t.access_token;
      return null;
    };

    let homeyId = localStorage.getItem('current_homey_id');
    let token = homeyId ? tokenOf(store[`homey-${homeyId}`]) : null;

    if (!token) {
      const key = Object.keys(store).find((k) => k.startsWith('homey-') && tokenOf(store[k]));
      if (key) {
        homeyId = key.slice('homey-'.length);
        token = tokenOf(store[key]);
      }
    }

    if (!homeyId || !token) throw new Error(T.noSession);
    return { homeyId, token };
  }


  function readHomeyApiStore() {
    try {
      return JSON.parse(localStorage.getItem('homey-api') || '{}') || {};
    } catch (_) {
      return {};
    }
  }

  function currentHomeyId() {
    const id = localStorage.getItem('current_homey_id');
    if (id) return id;
    const key = Object.keys(readHomeyApiStore()).find((k) => k.startsWith('homey-'));
    return key ? key.slice('homey-'.length) : null;
  }

  // The web app keeps the account's /user/me response in the homey-api store;
  // each entry in user.homeys has platform: "local" | "cloud".
  // Fails open: if we can't tell, the item is shown.
  function isCloudHomey(homeyId) {
    if (!homeyId) return false;
    const homeys = readHomeyApiStore().user && readHomeyApiStore().user.homeys;
    if (!Array.isArray(homeys)) return false;
    const homey = homeys.find((h) => h && (h.id === homeyId || h._id === homeyId));
    return !!homey && homey.platform === 'cloud';
  }

  async function fetchFlowName(flow) {
    const { homeyId, token } = getHomeySession();
    const res = await fetch(
      `https://${homeyId}.connect.athom.com/api/manager/flow/${flow.advanced ? 'advancedflow' : 'flow'}/${encodeURIComponent(flow.id)}`,
      { headers: { Authorization: `Bearer ${token}`, 'X-Homey-ID': homeyId, Accept: 'application/json' } },
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data.name === 'string' ? data.name : null;
  }

  async function fetchRevisions(flowId) {
    const { homeyId, token } = getHomeySession();
    const url =
      `https://${homeyId}.connect.athom.com/api/manager/apps/app/${APP_ID}` +
      `/setting/${encodeURIComponent(`flow_revisions_${flowId}`)}`;

    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Homey-ID': homeyId,
        Accept: 'application/json',
      },
    });

    if (res.status === 404) return []; // no saved revisions => the app isn't installed
    if (res.status === 204) return [];
    if (!res.ok) throw new Error(T.failed(`${res.status} ${res.statusText}`.trim()));

    const raw = await res.text();
    if (!raw) return [];
    let body;
    try { body = JSON.parse(raw); } catch (_) { body = raw; }
    return toRevisionList(body);
  }

  /* ------------------------------------------------------------------ *
   * Normalising whatever the app stored into a list of revisions
   * ------------------------------------------------------------------ */

  function unwrap(v) {
    for (let i = 0; i < 4; i += 1) {
      if (typeof v === 'string') {
        try { v = JSON.parse(v); continue; } catch (_) { return v; }
      }
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if ('result' in v) { v = v.result; continue; }
        const keys = Object.keys(v);
        if ('value' in v && keys.length <= 3) { v = v.value; continue; }
        if (Array.isArray(v.revisions)) { v = v.revisions; continue; }
      }
      break;
    }
    return v;
  }

  function toRevisionList(body) {
    const v = unwrap(body);
    if (v == null || v === '') return [];
    if (Array.isArray(v)) return v;
    if (typeof v === 'object') {
      return Object.entries(v).map(([id, val]) =>
        val && typeof val === 'object' && !Array.isArray(val) ? { id, ...val } : { id, value: val });
    }
    return [v];
  }

  const TIME_KEYS = ['timestamp', 'time', 'date', 'createdAt', 'created', 'savedAt', 'updatedAt', 'modified', 'ts', 'at'];
  const TITLE_KEYS = ['title', 'name', 'label', 'message', 'comment', 'description', 'version', 'id'];

  function toDate(v) {
    if (typeof v === 'number' && isFinite(v)) {
      const d = new Date(v < 1e12 ? v * 1000 : v);
      return isNaN(d) ? null : d;
    }
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}|^\d{10,13}$/.test(v)) {
      const d = /^\d+$/.test(v) ? toDate(Number(v)) : new Date(v);
      return d && !isNaN(d) ? d : null;
    }
    return null;
  }

  function describe(rev, index) {
    let date = null;
    let title = null;
    if (rev && typeof rev === 'object') {
      for (const k of TIME_KEYS) { if (!date && k in rev) date = toDate(rev[k]); }
      for (const k of TITLE_KEYS) {
        if (!title && typeof rev[k] === 'string' && rev[k] && !toDate(rev[k])) title = rev[k];
      }
    } else {
      date = toDate(rev);
    }
    return { date, title: title || T.revision(index + 1), raw: rev };
  }

  function prepare(list) {
    const items = list.map(describe);
    if (items.length && items.every((i) => i.date)) items.sort((a, b) => b.date - a.date);
    return items;
  }


  /* ------------------------------------------------------------------ *
   * Restore: load the saved flow file, then PUT it onto the existing flow
   * ------------------------------------------------------------------ */

  // Homey's own exports are { type, name, trigger, conditions, actions } (standard)
  // and { type, name, cards } (advanced). Set to true to also restore the old name.
  const RESTORE_NAME = false;

  const FILE_KEYS = ['file', 'filename', 'fileName', 'path', 'url', 'href', 'key', 'id', 'revisionId'];

  function looksLikeFlow(o) {
    return !!o && typeof o === 'object' && ((o.cards && typeof o.cards === 'object') || ('trigger' in o && 'actions' in o));
  }

  function findFlowObject(o) {
    if (looksLikeFlow(o)) return o;
    if (o && typeof o === 'object') {
      for (const k of ['flow', 'snapshot', 'data', 'export']) {
        if (looksLikeFlow(o[k])) return o[k];
      }
    }
    return null;
  }

  function candidateUrls(raw, homeyId) {
    const origin = `https://${homeyId}.connect.athom.com`;
    const base = `${origin}/app/${APP_ID}/userdata/`;
    const names = [];
    if (typeof raw === 'string') names.push(raw);
    else if (raw && typeof raw === 'object') {
      for (const k of FILE_KEYS) if (typeof raw[k] === 'string' && raw[k]) names.push(raw[k]);
    }
    const urls = names.map((n) => {
      if (/^https?:\/\//i.test(n)) return n;
      if (n.startsWith('/')) return origin + n;
      return base + (/\.json$/i.test(n) ? n : `${n}.json`);
    });
    return [...new Set(urls)];
  }

  async function loadSnapshot(item) {
    const inline = findFlowObject(item.raw);
    if (inline) return inline;

    const { homeyId } = getHomeySession();
    for (const url of candidateUrls(item.raw, homeyId)) {
      try {
        const res = await fetch(url, { cache: 'no-store' }); // public, no auth
        if (!res.ok) continue;
        const found = findFlowObject(await res.json());
        if (found) return found;
      } catch (_) { /* try the next candidate */ }
    }
    throw new Error(T.noFile);
  }

  async function restoreFlow(flow, snapshot) {
    const isAdvanced = snapshot.type ? snapshot.type === 'advanced' : !!snapshot.cards && !('trigger' in snapshot);
    if (isAdvanced !== !!flow.advanced) throw new Error(T.typeMismatch);

    let body;
    if (isAdvanced) {
      body = { cards: snapshot.cards };
    } else {
      body = {};
      if ('trigger' in snapshot) body.trigger = snapshot.trigger;
      body.conditions = snapshot.conditions || [];
      body.actions = snapshot.actions || [];
    }
    if (RESTORE_NAME && typeof snapshot.name === 'string' && snapshot.name) body.name = snapshot.name;

    const { homeyId, token } = getHomeySession();
    const url =
      `https://${homeyId}.connect.athom.com/api/manager/flow/` +
      `${isAdvanced ? 'advancedflow' : 'flow'}/${encodeURIComponent(flow.id)}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      'X-Homey-ID': homeyId,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    let res = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body) });
    if (res.status === 400) {
      // Some API versions expect the payload wrapped under its parameter name.
      res = await fetch(url, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ [isAdvanced ? 'advancedflow' : 'flow']: body }),
      });
    }
    if (!res.ok) {
      let detail = '';
      try { const j = await res.json(); detail = j.error_description || j.error || j.message || ''; } catch (_) { /* ignore */ }
      throw new Error(T.restoreFailed(`${res.status}${detail ? `: ${detail}` : ''}`));
    }
  }

  /* ------------------------------------------------------------------ *
   * Dialog (Shadow DOM so Homey's CSS can't leak in or out)
   * ------------------------------------------------------------------ */

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    .backdrop {
      position: fixed; inset: 0; z-index: 2147483647;
      display: flex; align-items: center; justify-content: center;
      background: rgba(10, 14, 20, .5);
      font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      --bg: #ffffff; --fg: #1b2430; --muted: #66707d; --line: #e3e7ec;
      --soft: #f4f6f8; --accent: #1f7ae0; --danger: #c93b3b;
    }
    @media (prefers-color-scheme: dark) {
      .backdrop { --bg: #1d232b; --fg: #e8ecf1; --muted: #98a3b1; --line: #2e3640; --soft: #262d36; --accent: #5aa5ff; --danger: #ff7b7b; }
    }
    .dialog {
      width: min(600px, calc(100vw - 32px)); max-height: min(720px, calc(100vh - 48px));
      display: flex; flex-direction: column;
      background: var(--bg); color: var(--fg);
      border-radius: 12px; box-shadow: 0 24px 64px rgba(0,0,0,.35);
      overflow: hidden;
    }
    header { display: flex; align-items: flex-start; gap: 12px; padding: 18px 20px 14px; border-bottom: 1px solid var(--line); }
    header .text { flex: 1; min-width: 0; }
    h1 { margin: 0; font-size: 17px; font-weight: 650; }
    .sub { margin-top: 2px; color: var(--muted); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    button { font: inherit; color: inherit; cursor: pointer; }
    .x { border: 0; background: transparent; width: 30px; height: 30px; border-radius: 8px; font-size: 20px; line-height: 1; color: var(--muted); }
    .x:hover { background: var(--soft); color: var(--fg); }
    :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .body { overflow-y: auto; padding: 6px 0; }
    .state { padding: 28px 20px; color: var(--muted); }
    .state.error { color: var(--danger); }
    .state .msg { margin: 0 0 12px; color: var(--fg); }
    .install { display: inline-block; background: var(--accent); color: #fff; text-decoration: none; border-radius: 7px; padding: 6px 14px; font-weight: 550; font-size: 13px; }
    @media (prefers-color-scheme: dark) { .install { color: #0c1a2b; } }
    .install:hover { filter: brightness(1.08); }
    details { border-bottom: 1px solid var(--line); }
    details:last-child { border-bottom: 0; }
    summary { list-style: none; display: flex; align-items: baseline; gap: 12px; padding: 11px 20px; cursor: pointer; }
    summary::-webkit-details-marker { display: none; }
    summary:hover { background: var(--soft); }
    summary::before { content: "▸"; color: var(--muted); font-size: 11px; width: 10px; flex: none; transition: transform .12s; }
    details[open] summary::before { transform: rotate(90deg); }
    .rtitle { flex: 1; min-width: 0; font-weight: 550; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .rtime { color: var(--muted); font-size: 13px; white-space: nowrap; }
    .detail { padding: 0 20px 14px 42px; }
    pre {
      margin: 0 0 8px; padding: 10px 12px; max-height: 280px; overflow: auto;
      background: var(--soft); border-radius: 8px; font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      white-space: pre-wrap; word-break: break-word;
    }
    .copy { border: 1px solid var(--line); background: transparent; border-radius: 7px; padding: 4px 10px; font-size: 12.5px; }
    .copy:hover { background: var(--soft); }
    .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .restore, .go { border: 1px solid var(--accent); background: var(--accent); color: #fff; border-radius: 7px; padding: 4px 12px; font-size: 12.5px; font-weight: 550; }
    @media (prefers-color-scheme: dark) { .restore, .go { color: #0c1a2b; } }
    .restore:hover, .go:hover { filter: brightness(1.08); }
    .confirm { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .confirm .q { font-size: 13px; }
    .confirm .go { border-color: var(--danger); background: var(--danger); }
    button[disabled] { opacity: .55; cursor: default; filter: none; }
    .status { font-size: 13px; color: var(--muted); }
    .status.ok { color: #2e9a57; }
    .status.err { color: var(--danger); }
    @media (prefers-reduced-motion: reduce) { summary::before { transition: none; } }
  `;

  let activeHost = null;

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
    children.flat().forEach((c) => c != null && node.append(c));
    return node;
  }

  function closeDialog() {
    if (!activeHost) return;
    window.removeEventListener('keydown', onKeyDown, true);
    activeHost.remove();
    activeHost = null;
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeDialog();
    }
  }

  function openDialog(flow) {
    closeDialog();

    const host = el('div', { 'data-version-history-dialog': '1' });
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.append(el('style', { text: CSS }));

    const body = el('div', { class: 'body' }, el('div', { class: 'state', text: T.loading }));
    let countText = '';
    const sub = el('div', { class: 'sub' });
    const renderSub = () => { sub.textContent = (flow.name || flow.id) + (countText ? ` — ${countText}` : ''); };
    renderSub();
    if (!flow.name) {
      fetchFlowName(flow).then((n) => { if (n) { flow.name = n; renderSub(); } }).catch(() => {});
    }
    const closeBtn = el('button', { class: 'x', type: 'button', 'aria-label': T.close, title: T.close, text: '×', onclick: closeDialog });

    const dialog = el(
      'div',
      { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': T.title },
      el('header', {}, el('div', { class: 'text' }, el('h1', { text: T.title }), sub), closeBtn),
      body,
    );
    const backdrop = el('div', { class: 'backdrop', onmousedown: (e) => { if (e.target === backdrop) closeDialog(); } }, dialog);
    shadow.append(backdrop);

    document.body.append(host);
    activeHost = host;
    window.addEventListener('keydown', onKeyDown, true);
    closeBtn.focus();

    fetchRevisions(flow.id)
      .then((list) => {
        const items = prepare(list);
        body.replaceChildren();
        if (!items.length) {
          body.append(el(
            'div',
            { class: 'state' },
            el('p', { class: 'msg', text: T.empty }),
            el('a', { class: 'install', href: APP_STORE_URL, target: '_blank', rel: 'noopener noreferrer', text: T.install }),
          ));
          return;
        }
        countText = T.count(items.length);
        renderSub();
        const fmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
        items.forEach((item) => body.append(renderRevision(item, fmt, flow)));
      })
      .catch((err) => {
        console.error('[VersionHistory]', err);
        body.replaceChildren(el('div', { class: 'state error', text: err.message || String(err) }));
      });
  }

  function renderRevision(item, fmt, flow) {
    const json = JSON.stringify(item.raw, null, 2);
    const copyBtn = el('button', { class: 'copy', type: 'button', text: T.copy });
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(json);
        copyBtn.textContent = T.copied;
        setTimeout(() => { copyBtn.textContent = T.copy; }, 1200);
      } catch (_) { /* clipboard may be blocked */ }
    });

    return el(
      'details',
      {},
      el(
        'summary',
        {},
        el('span', { class: 'rtitle', text: item.title }),
        item.date ? el('span', { class: 'rtime', text: fmt.format(item.date) }) : null,
      ),
      el('div', { class: 'detail' }, el('pre', { text: json }), buildActions(item, flow, copyBtn)),
    );
  }


  function buildActions(item, flow, copyBtn) {
    const status = el('span', { class: 'status', role: 'status' });
    const restoreBtn = el('button', { class: 'restore', type: 'button', text: T.restore });
    const cancelBtn = el('button', { class: 'copy', type: 'button', text: T.cancel });
    const goBtn = el('button', { class: 'go', type: 'button', text: T.restoreNow });
    const confirm = el('span', { class: 'confirm' }, el('span', { class: 'q', text: T.confirm }), goBtn, cancelBtn);
    confirm.hidden = true;

    const setStatus = (text, kind) => { status.textContent = text; status.className = `status${kind ? ` ${kind}` : ''}`; };

    restoreBtn.addEventListener('click', () => {
      setStatus('');
      restoreBtn.hidden = true;
      confirm.hidden = false;
      goBtn.focus();
    });
    cancelBtn.addEventListener('click', () => {
      confirm.hidden = true;
      restoreBtn.hidden = false;
    });
    goBtn.addEventListener('click', async () => {
      goBtn.disabled = true;
      cancelBtn.disabled = true;
      setStatus(T.restoring);
      try {
        const snapshot = await loadSnapshot(item);
        await restoreFlow(flow, snapshot);
        confirm.hidden = true;
        restoreBtn.hidden = false;
        if (location.href.includes(String(flow.id))) {
          // The editor keeps its own copy of the flow, so reload to pick up the restored one.
          setStatus(T.restoredReload, 'ok');
          setTimeout(() => location.reload(), 700);
        } else {
          setStatus(T.restored, 'ok');
        }
      } catch (err) {
        console.error('[VersionHistory]', err);
        confirm.hidden = true;
        restoreBtn.hidden = false;
        setStatus(err.message || String(err), 'err');
      } finally {
        goBtn.disabled = false;
        cancelBtn.disabled = false;
      }
    });

    return el('div', { class: 'actions' }, restoreBtn, confirm, copyBtn, status);
  }

  /* ------------------------------------------------------------------ *
   * Context menu detection + injection
   * ------------------------------------------------------------------ */

  function fiberOf(node) {
    const key = Object.keys(node).find((k) => k.startsWith('__reactFiber$'));
    return key ? node[key] : null;
  }

  // Works out which flow a context menu belongs to by walking React's fiber tree.
  // Only the menu-content components count, recognised by their own props:
  //  - flow card menu:      { flowId, onTriggerRequest } / { advancedFlowId, onTriggerRequest }
  //  - sidebar tree menu:   { nodeId, onRenameRequest }  (+ tree item further up: { nodeType, nodeData })
  // Looser matching would also hit the add-card picker, which lives inside the flow editor.
  const MENU_SEARCH_DEPTH = 22;
  const TREE_SEARCH_DEPTH = 48;

  function getFlowInfo(node) {
    let id = null;
    let name = null;
    let advanced = false;
    let isTreeMenu = false;
    let nodeType = null;
    let depth = 0;

    for (let f = fiberOf(node); f; f = f.return, depth += 1) {
      if (id == null && depth > MENU_SEARCH_DEPTH) return null;
      if (depth > TREE_SEARCH_DEPTH) break;

      const p = f.memoizedProps;
      if (!p || typeof p !== 'object') continue;

      if (id == null) {
        if (p.flowId && typeof p.onTriggerRequest === 'function') id = p.flowId;
        else if (p.advancedFlowId && typeof p.onTriggerRequest === 'function') { id = p.advancedFlowId; advanced = true; }
        else if (p.nodeId && typeof p.onRenameRequest === 'function') { id = p.nodeId; isTreeMenu = true; }
        if (id != null && !isTreeMenu) break;
        continue;
      }

      if (isTreeMenu && p.nodeType && p.nodeData) {
        nodeType = String(p.nodeType);
        name = p.nodeData && p.nodeData.name;
        break;
      }
    }

    if (id == null) return null;
    if (isTreeMenu) {
      if (!/flow/i.test(nodeType || '')) return null; // folders etc.
      advanced = /advanced/i.test(nodeType);
    }
    return { id, name, advanced, isTreeMenu };
  }

  function setLabel(item, text) {
    item.querySelectorAll('[title]').forEach((n) => { n.title = text; });
    const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    let done = false;
    let t;
    while ((t = walker.nextNode())) {
      if (!t.nodeValue.trim()) continue;
      if (!done) { t.nodeValue = text; done = true; } else { t.nodeValue = ''; }
    }
  }

  function inject(ul) {
    if (ul.dataset.vhSeen) return;
    const items = Array.from(ul.children).filter((c) => c.tagName === 'LI');
    if (items.length < 3) return;
    ul.dataset.vhSeen = '1';

    const flow = getFlowInfo(items[0]);
    if (!flow) return;

    // The Flow Version History app isn't available on Homey Cloud.
    if (isCloudHomey(currentHomeyId())) return;

    // Clone an icon-less item (the 2nd: enable/disable) so we inherit styling.
    const clone = items[1].cloneNode(true);
    clone.setAttribute('data-version-history', '1');
    setLabel(clone, T.menu);
    clone.querySelectorAll('svg').forEach((s) => s.remove());

    clone.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      // Close the menu the way a normal item would, then open our dialog.
      ul.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      openDialog(flow);
    }, true);

    // Tree menu: after "Favorite" (4th). Card menu: after "Favorite" (2nd).
    const anchor = flow.isTreeMenu ? items[3] || items[items.length - 1] : items[1];
    anchor.after(clone);
  }


  /* ------------------------------------------------------------------ *
   * "Versions" button in the flow editor toolbar (next to Variables)
   * ------------------------------------------------------------------ */

  // /homeys/<homeyId>/flows/<uuid>  and  /homeys/<homeyId>/flows/advanced/<uuid>
  // (create routes like /flows/create don't match: no UUID, nothing stored yet)
  const FLOW_ROUTE = /^\/homeys\/([^/]+)\/flows\/(?:(advanced)\/)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i;
  // Same icon the web app ships as K.core.clockArrowCounterclockwise (icons are CSS masks on a span).
  const HISTORY_ICON_URI = `data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2064%2064'%3e%3cpath%20fill='%23303031'%20fill-rule='evenodd'%20d='M32.15%208C45.322%208%2056%2018.745%2056%2032S45.322%2056%2032.15%2056a2.66%202.66%200%200%201-2.65-2.667%202.66%202.66%200%200%201%202.65-2.666c10.245%200%2018.55-8.358%2018.55-18.667s-8.305-18.667-18.55-18.667c-10.244%200-18.549%208.356-18.55%2018.664l4.029.003c.702%200%201.271.61%201.271%201.36%200%20.337-.116.661-.326.911l-6.68%207.945a1.213%201.213%200%200%201-1.794.101l-.095-.1-6.679-7.946a1.43%201.43%200%200%201%20.095-1.922c.233-.225.536-.349.85-.349l4.026-.003.013-.705C8.682%2018.365%2019.213%208%2032.15%208m0%2010.667c1.359%200%202.48%201.03%202.632%202.355l.018.311-.003%209.016%203.838%201.933a2.674%202.674%200%200%201%201.307%203.291l-.122.286a2.644%202.644%200%200%201-3.27%201.316l-.285-.123-5.3-2.667a2.67%202.67%200%200%201-1.444-2.052L29.5%2032V21.333a2.66%202.66%200%200%201%202.65-2.666'/%3e%3c/svg%3e`;

  function currentFlowRoute() {
    const m = FLOW_ROUTE.exec(location.pathname);
    return m ? { homeyId: m[1], advanced: m[2] === 'advanced', id: m[3] } : null;
  }

  function buildToolbarButton(variablesBtn) {
    const btn = variablesBtn.cloneNode(true);
    btn.setAttribute('data-version-history-btn', '1');
    ['aria-haspopup', 'aria-expanded', 'aria-controls', 'id', 'data-is-pressed', 'data-is-focus-visible', 'disabled', 'data-is-disabled']
      .forEach((a) => btn.removeAttribute(a));
    btn.title = T.versions;
    setLabel(btn, T.versions);

    // The app renders icons as <span class="Glyph-root…" style="--prop-mask-image: url(...)">.
    const glyph = btn.querySelector('[class*="Glyph-root"]')
      || Array.from(btn.querySelectorAll('span')).find((n) => n.style && n.style.getPropertyValue('--prop-mask-image'));
    if (glyph) {
      glyph.style.setProperty('--prop-mask-image', `url("${HISTORY_ICON_URI}")`);
    } else {
      btn.querySelectorAll('svg').forEach((n) => n.remove()); // unknown icon markup: better none than the wrong one
    }

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const route = currentFlowRoute();
      if (!route || isCloudHomey(route.homeyId)) return;
      openDialog({ id: route.id, advanced: route.advanced });
    }, true);
    return btn;
  }

  function removeToolbarButtons() {
    document.querySelectorAll('[data-version-history-btn]').forEach((n) => n.remove());
  }

  function ensureToolbarButton() {
    const route = currentFlowRoute();
    if (!route || isCloudHomey(route.homeyId)) {
      removeToolbarButtons();
      return;
    }
    // The Variables trigger: a compact button that opens a listbox (no label matching needed).
    const variablesBtn = document.querySelector('button[aria-haspopup="listbox"][data-style-compact="true"]');
    if (!variablesBtn || !variablesBtn.parentElement) return;

    const existing = document.querySelectorAll('[data-version-history-btn]');
    if (existing.length === 1 && existing[0].previousElementSibling === variablesBtn) return;
    existing.forEach((n) => n.remove());
    variablesBtn.after(buildToolbarButton(variablesBtn));
  }

  let toolbarScheduled = false;
  function scheduleToolbar() {
    if (toolbarScheduled) return;
    toolbarScheduled = true;
    requestAnimationFrame(() => {
      toolbarScheduled = false;
      try { ensureToolbarButton(); } catch (err) { console.error('[VersionHistory]', err); }
    });
  }

  // The web app is a SPA: react to client-side navigation as well as DOM changes.
  ['pushState', 'replaceState'].forEach((k) => {
    const original = history[k];
    history[k] = function patched(...args) {
      const result = original.apply(this, args);
      scheduleToolbar();
      return result;
    };
  });
  window.addEventListener('popstate', scheduleToolbar);

  function scan(node) {
    if (node.nodeType !== 1) return;
    if (node.tagName === 'UL') inject(node);
    if (node.querySelectorAll) node.querySelectorAll('ul').forEach(inject);
  }

  new MutationObserver((mutations) => {
    for (const m of mutations) m.addedNodes.forEach(scan);
    scheduleToolbar();
  }).observe(document.documentElement, { childList: true, subtree: true });

  scheduleToolbar();
})();