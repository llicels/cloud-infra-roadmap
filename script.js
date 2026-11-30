/**
 * Cloud & Infra Roadmap 4.1 — script.js
 * Renderização por etapa, checklist, progresso, busca, filtros e persistência.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'cloud-infra-roadmap-v1';
  const DIRTY_KEY = 'cloud-infra-roadmap-dirty-v1';
  const UI_KEY = 'cloud-infra-roadmap-ui-v1';
  const STORAGE_VERSION = 1;
  const UI_VERSION = 1;
  const UNAVAILABLE_NOTE = 'Não foi possível salvar localmente neste navegador. O progresso vale apenas nesta sessão.';
  const FILTERS = ['all', 'pending', 'done'];
  const VIEWS = ['home', 'roadmap', 'materials', 'about'];

  /**
   * Modos de exibição:
   * - 'edit'  : editável — sessão autenticada no backend.
   * - 'share' : instantâneo avulso via #s=… — somente leitura.
   * - 'owner' : progresso publicado em D1 — somente leitura para visitantes.
   * A URL pública é SEMPRE somente leitura; editar só com sessão do dono.
   */
  let mode = 'owner';

  let data = null;
  let index = null;
  let storageAvailable = true;
  let viewMode = true; // modo somente leitura ('share' ou 'owner') — não persiste
  let pushTimer = null; // debounce do envio ao backend
  let pushPromise = null;
  let saveRevision = 0;
  let dirtyLocal = false;
  let authenticatedLogin = null;
  let legacyEditRequested = false;
  let pendingCheckpointFocus = null;
  let searchTimer = null;
  let drawerOpen = false;

  const state = { tasks: {}, checkpoint: {} };

  const uiState = {
    activeStage: null,
    view: 'roadmap',
    openBlocks: {},
    filter: 'all',
    focus: false
  };

  const ui = {
    stageNavRefs: {},
    homeStageRefs: {},
    homeNextTaskId: null,
    homeNextCheckpointId: null,
    viewSections: {},
    blockRefs: {},
    stageDetails: [],
    ckptRefs: {},
    filterButtons: [],
    filterCounts: {},
    viewLinks: []
  };

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const RING_R = 54;
  const RING_C = 2 * Math.PI * RING_R;

  /**
   * Regra de cálculo de progresso (SDD §8.5 — requisito de documentação):
   *
   * 1. PROGRESSO GERAL = somente steps com type:"task" concluídos, sobre o total de tasks
   *    do roadmap. O checkpoint final é EXCLUÍDO do total geral (estado totalmente
   *    independente, IDs ckpt-* — evita dupla contagem) e os steps type:"note" NUNCA contam
   *    como atividade (são observações não marcáveis).
   * 2. PROGRESSO POR ETAPA = apenas as tasks daquela etapa (isolado). Etapa concluída =
   *    todas as tasks dela concluídas.
   * 3. PROGRESSO POR BLOCO = tasks do bloco; o contador do resumo mostra "n/total".
   *    Um bloco só é concluído pelas próprias tasks, nunca por marcar itens de outros blocos.
   * 4. PORCENTAGEM = Math.floor(done / total * 100).
   * 5. Uma etapa NUNCA é classificada como atrasada com base na data — datas são só
   *    informação textual (SDD §8.2/§8.5).
   */
  function progressOf(taskIds, source) {
    const total = taskIds.length;
    const map = source || state.tasks;
    let done = 0;
    for (let i = 0; i < total; i += 1) {
      if (map[taskIds[i]] === true) {
        done += 1;
      }
    }
    const pct = total === 0 ? 0 : Math.floor((done / total) * 100);
    return { done: done, total: total, pct: pct };
  }

  function stageStatus(progress) {
    if (progress.total > 0 && progress.done === progress.total) {
      return 'Concluída';
    }
    return progress.done > 0 ? 'Em andamento' : 'A fazer';
  }

  /** Converte "45–60 minutos" / "1,5–2 horas" em uma faixa de minutos. */
  function parseEstimate(text) {
    if (typeof text !== 'string' || !text.trim()) {
      return null;
    }
    const normalized = text.replace(',', '.').toLowerCase();
    const match = normalized.match(/(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?\s*(min|hora)/);
    if (!match) {
      return null;
    }
    const factor = /^min/.test(match[3]) ? 1 : 60;
    const low = parseFloat(match[1]) * factor;
    const high = (match[2] ? parseFloat(match[2]) : parseFloat(match[1])) * factor;
    return { min: low, max: high };
  }

  /** Soma proporcional das faixas dos blocos que ainda têm atividades pendentes. */
  function remainingEstimate() {
    let low = 0;
    let high = 0;
    index.blocks.forEach(function (block) {
      if (!block.taskIds.length) {
        return;
      }
      let pending = 0;
      block.taskIds.forEach(function (id) {
        if (state.tasks[id] !== true) {
          pending += 1;
        }
      });
      if (pending === 0) {
        return;
      }
      const estimate = parseEstimate(block.estimate);
      if (!estimate) {
        return;
      }
      const fraction = pending / block.taskIds.length;
      low += estimate.min * fraction;
      high += estimate.max * fraction;
    });
    return { min: Math.round(low), max: Math.round(high) };
  }

  function formatEstimate(range) {
    if (!range || range.max <= 0) {
      return '0 h';
    }
    if (range.max < 60) {
      return range.min + '–' + range.max + ' min';
    }
    const low = Math.max(1, Math.round(range.min / 60));
    const high = Math.max(low, Math.round(range.max / 60));
    return low === high ? high + ' h' : low + '–' + high + ' h';
  }

  function formatDateTime(date) {
    try {
      return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    } catch (err) {
      return date.toLocaleString('pt-BR');
    }
  }

  /** Cria um elemento. Texto SEMPRE via textContent/createTextNode (nunca innerHTML com dados). */
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        const value = attrs[key];
        if (value === null || value === undefined || value === false) {
          return;
        }
        if (key === 'class') {
          node.className = value;
        } else if (key === 'text') {
          node.textContent = String(value);
        } else {
          node.setAttribute(key, value === true ? '' : String(value));
        }
      });
    }
    (children || []).forEach(function (child) {
      if (child === null || child === undefined || child === false) {
        return;
      }
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  }

  /** Sanitiza URL de dados: aceita apenas https absoluto (defesa contra javascript:/data:). */
  function safeUrl(u) {
    return typeof u === 'string' && /^https:\/\//i.test(u) && !/^https:\/\/\/|\s/.test(u) ? u : null;
  }

  function fold(value) {
    return String(value)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  /** Anel de progresso (SVG puro, sem dependências). */
  function makeRing(max, className) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('class', className || 'overall-ring');
    svg.setAttribute('role', 'progressbar');
    svg.setAttribute('aria-label', 'Progresso geral das atividades');
    svg.setAttribute('aria-valuemin', '0');
    svg.setAttribute('aria-valuemax', String(max));
    svg.setAttribute('aria-valuenow', '0');
    const track = document.createElementNS(SVG_NS, 'circle');
    track.setAttribute('class', 'ring-track');
    track.setAttribute('cx', '60');
    track.setAttribute('cy', '60');
    track.setAttribute('r', String(RING_R));
    const arc = document.createElementNS(SVG_NS, 'circle');
    arc.setAttribute('class', 'ring-arc');
    arc.setAttribute('cx', '60');
    arc.setAttribute('cy', '60');
    arc.setAttribute('r', String(RING_R));
    arc.setAttribute('stroke-dasharray', String(RING_C));
    arc.setAttribute('stroke-dashoffset', String(RING_C));
    arc.setAttribute('transform', 'rotate(-90 60 60)');
    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('class', 'ring-label');
    label.setAttribute('x', '60');
    label.setAttribute('y', '60');
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('dominant-baseline', 'central');
    label.textContent = '0%';
    svg.appendChild(track);
    svg.appendChild(arc);
    svg.appendChild(label);
    return { node: svg, arc: arc, label: label };
  }

  function setRing(ring, p) {
    if (!ring) {
      return;
    }
    ring.node.setAttribute('aria-valuenow', String(p.done));
    ring.node.setAttribute('aria-valuetext', p.done + ' de ' + p.total + ' atividades');
    ring.arc.setAttribute('stroke-dashoffset', String(RING_C * (1 - p.done / (p.total || 1))));
    ring.label.textContent = p.pct + '%';
  }

  /* ---------------- Persistência do progresso ---------------- */

  function readStored() {
    if (!storageAvailable) {
      return null;
    }
    let raw;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      storageAvailable = false;
      return null;
    }
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function buildPayload() {
    return {
      version: STORAGE_VERSION,
      tasks: state.tasks,
      checkpoint: state.checkpoint,
      updated: new Date().toISOString()
    };
  }

  function save() {
    if (mode !== 'edit') {
      return;
    }
    saveRevision += 1;
    dirtyLocal = true;
    const payload = buildPayload();
    ownerDate = new Date(payload.updated);
    if (storageAvailable) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        window.localStorage.setItem(DIRTY_KEY, '1');
      } catch (err) {
        storageAvailable = false;
        updateFooterNote();
      }
    }
    schedulePush();
  }

  function hydrate(stored) {
    if (!stored || stored.version !== STORAGE_VERSION || typeof stored !== 'object') {
      return;
    }
    const storedTasks = stored.tasks && typeof stored.tasks === 'object' ? stored.tasks : {};
    Object.keys(storedTasks).forEach(function (id) {
      if (index.taskIds[id] === true && storedTasks[id] === true) {
        state.tasks[id] = true;
      }
    });
    const storedCkpt = stored.checkpoint && typeof stored.checkpoint === 'object' ? stored.checkpoint : {};
    Object.keys(storedCkpt).forEach(function (id) {
      if (index.ckptIds[id] === true && storedCkpt[id] === true) {
        state.checkpoint[id] = true;
      }
    });
  }

  function updateFooterNote() {
    const noteEl = document.getElementById('local-note');
    if (!noteEl) {
      return;
    }
    if (mode === 'owner') {
      noteEl.textContent = 'Progresso publicado pelo dono do roadmap — somente leitura, não editável.';
    } else if (mode === 'share') {
      noteEl.textContent = 'Instantâneo compartilhado — somente leitura, não editável.';
    } else if (storageAvailable && data && data.meta && data.meta.localNote) {
      noteEl.textContent = 'Progresso salvo neste dispositivo e sincronizado com a nuvem.';
    } else if (!storageAvailable) {
      noteEl.textContent = UNAVAILABLE_NOTE;
    }
  }

  function hasDirtyLocalProgress() {
    try {
      return window.localStorage.getItem(DIRTY_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function clearDirtyLocalProgress() {
    dirtyLocal = false;
    try {
      window.localStorage.removeItem(DIRTY_KEY);
    } catch (err) {
      /* Falha de storage não impede o estado em memória de seguir. */
    }
  }

  /* ---------------- Persistência da interface ---------------- */

  function readUiState() {
    try {
      const raw = window.localStorage.getItem(UI_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (err) {
      return null;
    }
  }

  function loadUiState() {
    const stored = readUiState();
    if (!stored || stored.version !== UI_VERSION) {
      return;
    }
    if (Number.isInteger(stored.activeStage) && index.stageByNumber[stored.activeStage]) {
      uiState.activeStage = stored.activeStage;
    }
    if (FILTERS.indexOf(stored.filter) !== -1) {
      uiState.filter = stored.filter;
    }
    if (typeof stored.focus === 'boolean') {
      uiState.focus = stored.focus;
    }
    if (stored.openBlocks && typeof stored.openBlocks === 'object') {
      Object.keys(stored.openBlocks).forEach(function (id) {
        if (index.blockById[id]) {
          uiState.openBlocks[id] = stored.openBlocks[id] === true;
        }
      });
    }
  }

  function saveUiState() {
    try {
      window.localStorage.setItem(UI_KEY, JSON.stringify({
        version: UI_VERSION,
        activeStage: uiState.activeStage,
        openBlocks: uiState.openBlocks,
        filter: uiState.filter,
        focus: uiState.focus
      }));
    } catch (err) {
      /* preferências de interface são descartáveis */
    }
  }

  /* ---------------- Rota da interface ---------------- */

  function routeFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const stage = Number.parseInt(params.get('etapa'), 10);
    const view = params.get('view');
    return {
      stage: Number.isInteger(stage) ? stage : null,
      view: VIEWS.indexOf(view) !== -1 ? view : null,
      checkpointShortcut: view === 'checkpoint',
      anthropicShortcut: view === 'anthropic'
    };
  }

  function applyRouteFromUrl() {
    const route = routeFromUrl();
    if (route.checkpointShortcut) {
      const checkpoint = nextPendingCheckpoint() || firstCheckpoint();
      uiState.view = 'roadmap';
      if (checkpoint) {
        uiState.activeStage = checkpoint.stage;
        pendingCheckpointFocus = checkpoint.id;
      }
    } else if (route.anthropicShortcut) {
      uiState.view = 'roadmap';
      uiState.activeStage = index.anthropicStageNumber;
    } else if (route.view) {
      uiState.view = route.view;
    } else if (route.stage) {
      uiState.view = 'roadmap';
    } else {
      uiState.view = 'home';
    }
    if (!route.checkpointShortcut && !route.anthropicShortcut && route.stage && index.stageByNumber[route.stage]) {
      uiState.activeStage = route.stage;
    }
    if (!index.stageByNumber[uiState.activeStage]) {
      uiState.activeStage = firstPendingStage() || 1;
    }
  }

  function writeUrl(push) {
    const params = new URLSearchParams(window.location.search);
    if (uiState.view === 'home') {
      params.delete('etapa');
      params.delete('view');
    } else {
      params.set('etapa', String(uiState.activeStage));
      if (uiState.view !== 'roadmap') {
        params.set('view', uiState.view);
      } else {
        params.delete('view');
      }
    }
    const qs = params.toString();
    const url = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash;
    try {
      if (push) {
        window.history.pushState(null, '', url);
      } else {
        window.history.replaceState(null, '', url);
      }
    } catch (err) {
      /* histórico indisponível: a interface continua funcionando */
    }
  }

  function firstPendingStage() {
    for (let i = 0; i < index.stages.length; i += 1) {
      const stage = index.stages[i];
      for (let j = 0; j < stage.taskIds.length; j += 1) {
        if (state.tasks[stage.taskIds[j]] !== true) {
          return stage.number;
        }
      }
    }
    return null;
  }

  /* ---------------- Dono: edição e sincronização com o servidor ---------------- */

  function ownerConfig() {
    const p = window.OWNER_PROGRESS;
    return p && typeof p === 'object' ? p : {};
  }

  function gistOwner() {
    const u = ownerConfig().owner;
    return typeof u === 'string' ? u.trim() : '';
  }

  function configured() {
    return true;
  }

  function hasShareHash() {
    return /[#&]s=([A-Za-z0-9_-]+)/.test(window.location.hash || '');
  }

  /** Remove o antigo token do fragmento sem afetar um hash de snapshot. */
  function stripLegacyEditToken() {
    const hash = window.location.hash || '';
    if (!/[#&]edit=[A-Za-z0-9_-]+/.test(hash)) {
      return;
    }
    const cleaned = hash
      .replace(/([#&])edit=[A-Za-z0-9_-]+/, '')
      .replace(/^#&/, '#')
      .replace(/&$/, '');
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search + (cleaned === '#' ? '' : cleaned));
    } catch (err) {
      /* A URL continua somente leitura caso o histórico seja indisponível. */
    }
  }

  function beginLogin() {
    window.location.assign('/auth/login');
  }

  function clearOwner() {
    if (ui.editExit) {
      ui.editExit.disabled = true;
    }
    flushPush().then(function () {
      return window.fetch('/auth/logout', { method: 'POST', credentials: 'same-origin' });
    }).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      mode = 'owner';
      viewMode = true;
      authenticatedLogin = null;
      ui.shareBtn.hidden = true;
      ui.loginBtn.hidden = !configured();
      document.getElementById('edit-banner').hidden = true;
      enterViewModeUi();
      updateFooterNote();
      renderRoute({ focusHeading: false });
    }).catch(function () {
      if (ui.editExit) {
        ui.editExit.disabled = false;
      }
      showEditBanner('error', 'Não foi possível salvar ou encerrar a sessão. Suas alterações continuam abertas; tente novamente.');
      setStatus('error', 'Não foi possível sair com segurança.');
    });
  }

  function showEditBanner(kind, message) {
    const banner = document.getElementById('edit-banner');
    if (!banner) {
      return;
    }
    const label = document.getElementById('edit-message');
    if (label) {
      label.textContent = message;
    }
    banner.className = 'edit-banner edit-banner--' + kind;
    banner.removeAttribute('hidden');
    const exit = document.getElementById('edit-exit');
    if (exit) {
      exit.hidden = mode !== 'edit';
      exit.textContent = kind === 'error' ? 'Tentar salvar e sair' : 'Sair do modo edição';
    }
  }

  function setStatus(kind, message) {
    if (!ui.saveStatus) {
      return;
    }
    ui.saveStatus.textContent = message;
    ui.saveStatus.className = 'save-status action-status action-status-' + kind;
  }

  function fetchSession() {
    return window.fetch('/api/session', { cache: 'no-store', credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) { throw new Error('HTTP ' + res.status); }
        return res.json();
      });
  }

  function showAuthResult() {
    const params = new URLSearchParams(window.location.search);
    const error = params.get('auth_error');
    const notice = params.get('auth_notice');
    if (!error && !notice) {
      return;
    }
    const messages = {
      access_denied: 'O login foi cancelado. O site continua em modo somente leitura.',
      authorization_denied: 'O login foi cancelado. O site continua em modo somente leitura.',
      wrong_account: 'Esta conta não tem permissão para editar este progresso.',
      owner_required: 'Esta conta não tem permissão para editar este progresso.',
      github_unavailable: 'O serviço de autenticação não respondeu. Tente novamente em instantes.',
      configuration_required: 'O acesso de edição ainda não está configurado no servidor.',
      invalid_state: 'A validação do login expirou. Tente entrar novamente.',
      invalid_callback: 'A resposta do login não foi válida. Tente entrar novamente.',
      service_unavailable: 'O serviço de login está temporariamente indisponível.',
      github_token_unavailable: 'O Worker não conseguiu trocar o código pelo token do GitHub. Inicie o login de novo.',
      github_account_unavailable: 'O GitHub autorizou o login, mas o Worker não conseguiu consultar sua conta.',
      github_client_rejected: 'O GitHub recusou as credenciais do OAuth App. Confira o Client ID e o Client Secret na Cloudflare.',
      github_callback_mismatch: 'O GitHub recusou o endereço de retorno. Confira a Authorization callback URL do OAuth App.',
      github_code_expired: 'O código de login expirou ou já foi usado. Inicie um novo login pelo botão.',
      github_email_unverified: 'Verifique seu e-mail principal na conta do GitHub e tente novamente.',
      github_token_rejected: 'O GitHub recusou o token ao consultar a conta. Inicie um novo login pelo botão.',
      oauth_failed: 'Não foi possível concluir o login. Tente novamente.',
      session_failed: 'Não foi possível criar sua sessão. Tente entrar novamente.'
    };
    const message = notice === 'revocation_failed'
      ? 'Você saiu do modo de edição, mas não foi possível encerrar a sessão. Tente novamente.'
      : (messages[error] || 'O login não foi concluído. Você continua em modo somente leitura.');
    showEditBanner('error', message);
    params.delete('auth_error');
    params.delete('auth_notice');
    const query = params.toString();
    try {
      window.history.replaceState(null, '', window.location.pathname + (query ? '?' + query : '') + window.location.hash);
    } catch (err) {
      /* A mensagem já está visível, mesmo se a URL não puder ser limpa. */
    }
  }

  function loadProgress() {
    if (!configured()) {
      return Promise.resolve(null);
    }
    return window.fetch('/api/progress?_=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) { throw new Error('HTTP ' + res.status); }
        return res.json();
      })
      .catch(function () { return null; });
  }

  function schedulePush(delay) {
    if (mode !== 'edit') {
      return;
    }
    setStatus('saving', 'Salvando…');
    if (pushTimer) {
      window.clearTimeout(pushTimer);
    }
    pushTimer = window.setTimeout(function () { pushProgress().catch(function () {}); }, delay === undefined ? 1200 : delay);
  }

  function pushProgress() {
    pushTimer = null;
    if (mode !== 'edit') {
      return Promise.reject(new Error('Sessão indisponível'));
    }
    if (pushPromise) {
      return pushPromise;
    }
    const revision = saveRevision;
    const payload = buildPayload();
    pushPromise = window.fetch('/api/progress', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (res.status === 401 || res.status === 403) {
        throw new Error('Sessão encerrada');
      }
      if (!res.ok) { throw new Error('HTTP ' + res.status); }
      if (revision === saveRevision) {
        clearDirtyLocalProgress();
        setStatus('saved', 'Salvo ' + new Date().toLocaleTimeString('pt-BR'));
      }
    }).catch(function (err) {
      const sessionEnded = /Sessão encerrada/.test(err.message);
      const message = sessionEnded
        ? 'Sua sessão expirou. Entre novamente; o progresso pendente foi mantido neste navegador.'
        : 'Falha ao salvar (' + err.message + '). O progresso pendente foi mantido neste navegador.';
      setStatus('error', message);
      if (sessionEnded) {
        mode = 'owner';
        viewMode = true;
        authenticatedLogin = null;
        ui.shareBtn.hidden = true;
        ui.loginBtn.hidden = !configured();
        document.getElementById('edit-banner').hidden = true;
        enterViewModeUi();
        updateFooterNote();
        renderRoute({ focusHeading: false });
      }
      throw err;
    }).finally(function () {
      pushPromise = null;
      if (revision !== saveRevision && mode === 'edit') {
        schedulePush();
      }
    });
    return pushPromise;
  }

  function flushPush() {
    if (pushTimer) {
      window.clearTimeout(pushTimer);
      pushTimer = null;
    }
    if (pushPromise) {
      return pushPromise.then(function () {
        return dirtyLocal ? flushPush() : null;
      });
    }
    if (!dirtyLocal) {
      return Promise.resolve(null);
    }
    return pushProgress();
  }

  /* ---------------- Compartilhar: instantâneo via #s= ---------------- */

  let shareDate = null;
  let ownerDate = null;

  function packBits(bits) {
    const bytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j += 1) {
        b = (b << 1) | (bits[i + j] ? 1 : 0);
      }
      bytes.push(b);
    }
    return bytes;
  }

  function unpackBits(bytes, count) {
    const bits = [];
    for (let i = 0; i < count; i += 1) {
      bits.push((bytes[i >> 3] >> (7 - (i % 8))) & 1);
    }
    return bits;
  }

  function b64urlEncode(bytes) {
    let bin = '';
    bytes.forEach(function (x) { bin += String.fromCharCode(x); });
    return window.btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64urlDecode(str) {
    const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    const bin = window.atob(b64 + '==='.slice((b64.length + 3) % 4));
    const bytes = [];
    for (let i = 0; i < bin.length; i += 1) {
      bytes.push(bin.charCodeAt(i));
    }
    return bytes;
  }

  function encodeShare() {
    const tBits = packBits(index.allTaskIds.map(function (id) { return state.tasks[id] === true ? 1 : 0; }));
    const cBits = packBits(data.checkpoint.items.map(function (it) { return state.checkpoint[it.id] === true ? 1 : 0; }));
    const now = new Date();
    const days = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    return tBits.concat(cBits, [(days >> 24) & 255, (days >> 16) & 255, (days >> 8) & 255, days & 255]);
  }

  function decodeShare(raw) {
    try {
      const bytes = b64urlDecode(raw);
      const nTasks = index.allTaskIds.length;
      const nCk = data.checkpoint.items.length;
      const tLen = Math.ceil(nTasks / 8);
      const cLen = Math.ceil(nCk / 8);
      if (bytes.length < tLen + cLen + 4) {
        return null;
      }
      let days = 0;
      for (let i = 0; i < 4; i += 1) {
        days = days * 256 + bytes[tLen + cLen + i];
      }
      const ts = new Date(days * 86400000);
      if (isNaN(ts.getTime())) {
        return null;
      }
      return {
        tasks: unpackBits(bytes.slice(0, tLen), nTasks),
        checkpoint: unpackBits(bytes.slice(tLen, tLen + cLen), nCk),
        date: ts
      };
    } catch (e) {
      return null;
    }
  }

  function applySnapshot(snap) {
    snap.tasks.forEach(function (bit, i) {
      if (bit) {
        state.tasks[index.allTaskIds[i]] = true;
      }
    });
    snap.checkpoint.forEach(function (bit, i) {
      if (bit) {
        state.checkpoint[data.checkpoint.items[i].id] = true;
      }
    });
  }

  function applyShare() {
    const m = /[#&]s=([A-Za-z0-9_-]+)/.exec(window.location.hash || '');
    if (!m) {
      return false;
    }
    const snap = decodeShare(m[1]);
    if (!snap) {
      return false;
    }
    shareDate = snap.date;
    applySnapshot(snap);
    return true;
  }

  function applyLoaded(payload) {
    const cached = readStored();
    if (mode === 'edit' && dirtyLocal && cached) {
      if (cached.updated) {
        const localDate = new Date(cached.updated);
        if (!isNaN(localDate.getTime())) {
          ownerDate = localDate;
        }
      }
      hydrate(cached);
      return true;
    }
    if (payload && typeof payload === 'object') {
      if (mode === 'edit' && storageAvailable) {
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
          clearDirtyLocalProgress();
        } catch (err) {
          storageAvailable = false;
        }
      }
      if (payload.updated) {
        const d = new Date(payload.updated);
        if (!isNaN(d.getTime())) {
          ownerDate = d;
        }
      }
      hydrate(payload);
      return true;
    }
    if (cached) {
      if (cached.updated) {
        const d = new Date(cached.updated);
        if (!isNaN(d.getTime())) {
          ownerDate = d;
        }
      }
      hydrate(cached);
    }
    return false;
  }

  function enterViewModeUi() {
    const banner = document.getElementById('share-banner');
    if (!banner) {
      return;
    }
    banner.classList.toggle('share-banner--owner', mode === 'owner');
    banner.classList.toggle('share-banner--snapshot', mode === 'share');
    banner.removeAttribute('hidden');
    const lead = document.getElementById('share-lead');
    const label = document.getElementById('share-date');
    const exit = document.getElementById('share-exit');

    if (mode === 'owner') {
      if (lead) {
        const name = gistOwner();
        if (!configured()) {
          lead.textContent = 'Nenhum progresso publicado';
        } else {
          lead.textContent = name ? 'Progresso de ' + name : 'Progresso publicado';
        }
      }
      if (label) {
        label.textContent = ownerDate
          ? 'atualizado em ' + ownerDate.toLocaleDateString('pt-BR')
          : 'somente leitura';
      }
      if (exit) {
        exit.remove();
      }
    } else {
      if (label) {
        label.textContent = shareDate
          ? 'instantâneo de ' + shareDate.toLocaleDateString('pt-BR', { timeZone: 'UTC' })
          : 'somente leitura';
      }
      if (exit) {
        exit.addEventListener('click', function () {
          window.location.hash = '';
          window.location.reload();
        });
      }
    }

    disableAllCheckboxes();
  }

  function disableAllCheckboxes() {
    document.querySelectorAll('input[type=checkbox]').forEach(function (cb) {
      cb.disabled = true;
    });
  }

  function copyText(text, btn) {
    const original = btn.textContent;
    btn.dataset.url = text;
    let timer = null;
    const finish = function (message) {
      btn.textContent = message;
      if (timer) {
        window.clearTimeout(timer);
      }
      timer = window.setTimeout(function () { btn.textContent = original; }, 3000);
    };
    const fallback = function () {
      if (fallbackCopy(text)) {
        finish('Copiado!');
      } else {
        finish('Não foi possível copiar');
      }
    };
    if (window.navigator && window.navigator.clipboard && window.navigator.clipboard.writeText) {
      window.navigator.clipboard.writeText(text).then(function () {
        finish('Copiado!');
      }, fallback);
    } else {
      fallback();
    }
  }

  function fallbackCopy(text) {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(area);
      return Boolean(ok);
    } catch (err) {
      return false;
    }
  }

  function shareUrl() {
    return window.location.href.split('#')[0] + '#s=' + b64urlEncode(encodeShare());
  }

  /* ---------------- Índice dos dados ---------------- */

  function buildIndex() {
    const idx = {
      taskIds: {},
      ckptIds: {},
      allTaskIds: [],
      allCkptIds: [],
      stages: [],
      stageByNumber: {},
      blocks: [],
      blockById: {},
      taskMeta: {},
      checkpointByStage: {},
      checkpointMeta: {}
    };
    data.stages.forEach(function (stage, position) {
      const displayNumber = position + 1;
      if (stage.id === 'etapa-8') idx.anthropicStageNumber = stage.number;
      const stageRef = {
        number: stage.number,
        displayNumber: displayNumber,
        title: stage.title,
        period: stage.period || '',
        objective: stage.objective || '',
        blocks: [],
        taskIds: []
      };
      (stage.blocks || []).forEach(function (block) {
        const steps = Array.isArray(block.steps) ? block.steps : [];
        const taskIds = [];
        steps.forEach(function (step) {
          if (step.type === 'task') {
            taskIds.push(step.id);
            idx.taskIds[step.id] = true;
            idx.allTaskIds.push(step.id);
            idx.taskMeta[step.id] = {
              id: step.id,
              text: step.text,
              blockId: block.id,
              stageNumber: stage.number
            };
          }
        });
        const blockRef = {
          id: block.id,
          code: block.code.replace(/^\d+(?=\.)/, String(displayNumber)),
          title: block.title,
          period: block.period || '',
          estimate: block.estimate || '',
          objective: block.objective || '',
          learn: block.learn || '',
          url: block.url || '',
          videoStudy: block.videoStudy,
          extraReadings: block.extraReadings || [],
          adminStudy: block.adminStudy,
          readyWhen: block.readyWhen || '',
          steps: steps,
          taskIds: taskIds,
          stageNumber: stage.number,
          stageTitle: stage.title
        };
        stageRef.blocks.push(blockRef);
        stageRef.taskIds.push.apply(stageRef.taskIds, taskIds);
        idx.blocks.push(blockRef);
        idx.blockById[block.id] = blockRef;
      });
      idx.stages.push(stageRef);
      idx.stageByNumber[stage.number] = stageRef;
    });
    if (data.checkpoint && Array.isArray(data.checkpoint.items)) {
      data.checkpoint.items.forEach(function (item) {
        idx.ckptIds[item.id] = true;
        idx.allCkptIds.push(item.id);
        idx.checkpointMeta[item.id] = item;
        if (!idx.checkpointByStage[item.stage]) {
          idx.checkpointByStage[item.stage] = [];
        }
        idx.checkpointByStage[item.stage].push(item);
      });
    }
    return idx;
  }

  /* ---------------- Utilidades de estado/render ---------------- */

  function currentStage() {
    return index.stageByNumber[uiState.activeStage] || null;
  }

  function firstPendingBlockId(stage) {
    if (!stage) {
      return null;
    }
    for (let i = 0; i < stage.blocks.length; i += 1) {
      const block = stage.blocks[i];
      for (let j = 0; j < block.taskIds.length; j += 1) {
        if (state.tasks[block.taskIds[j]] !== true) {
          return block.id;
        }
      }
    }
    return null;
  }

  function nextPendingTask() {
    if (!index.stages.length) {
      return null;
    }
    const order = index.stages.map(function (stage) { return stage.number; });
    const start = order.indexOf(uiState.activeStage);
    const rotated = start >= 0 ? order.slice(start).concat(order.slice(0, start)) : order;
    for (let i = 0; i < rotated.length; i += 1) {
      const stage = index.stageByNumber[rotated[i]];
      for (let b = 0; b < stage.blocks.length; b += 1) {
        const block = stage.blocks[b];
        for (let s = 0; s < block.steps.length; s += 1) {
          const step = block.steps[s];
          if (step.type === 'task' && state.tasks[step.id] !== true) {
            return { task: step, block: block, stage: stage };
          }
        }
      }
    }
    return null;
  }

  function nextPendingCheckpoint() {
    const items = data.checkpoint && Array.isArray(data.checkpoint.items) ? data.checkpoint.items : [];
    for (let i = 0; i < items.length; i += 1) {
      if (state.checkpoint[items[i].id] !== true) {
        return items[i];
      }
    }
    return null;
  }

  function firstCheckpoint() {
    const items = data.checkpoint && Array.isArray(data.checkpoint.items) ? data.checkpoint.items : [];
    return items.length ? items[0] : null;
  }

  function goToCheckpoint(item) {
    const checkpoint = typeof item === 'string' ? index.checkpointMeta[item] : item;
    if (!checkpoint || !index.stageByNumber[checkpoint.stage]) {
      return;
    }
    closeDrawer(false);
    uiState.view = 'roadmap';
    uiState.activeStage = checkpoint.stage;
    clearSearch(false);
    saveUiState();
    writeUrl(true);
    renderRoute({ focusHeading: false });
    focusCheckpoint(checkpoint.id);
  }

  function focusCheckpoint(checkpointId) {
    const ref = ui.ckptRefs[checkpointId];
    if (ref) {
      if (typeof ref.li.scrollIntoView === 'function') {
        ref.li.scrollIntoView({ block: 'center' });
      }
      (ref.cb.disabled ? ref.li : ref.cb).focus();
    }
  }

  function selectCheckpoint() {
    goToCheckpoint(nextPendingCheckpoint() || firstCheckpoint());
  }

  function nextStudyAction() {
    const task = nextPendingTask();
    if (task) {
      return { kind: 'task', value: task };
    }
    const checkpoint = nextPendingCheckpoint();
    return checkpoint ? { kind: 'checkpoint', value: checkpoint } : null;
  }

  function setDetailsOpen(details, open) {
    if (!details || details.open === open) {
      return;
    }
    details.dataset.suppressToggle = '1';
    details.open = open;
  }

  /* ---------------- Render: sidebar e views estáticas ---------------- */

  function renderOverallRing() {
    if (!ui.overallRingHolder) {
      return;
    }
    ui.overallRingHolder.textContent = '';
    ui.ring = makeRing(index.allTaskIds.length, 'overall-ring');
    ui.overallRingHolder.appendChild(ui.ring.node);
  }

  function renderSidebar() {
    ui.stageNavList.textContent = '';
    index.stages.forEach(function (stage) {
      const count = el('span', { class: 'stage-nav-count' });
      const fill = el('span', { class: 'stage-nav-fill' });
      const link = el('a', {
        class: 'stage-nav-link',
        href: '?etapa=' + stage.number,
        'data-stage': String(stage.number)
      }, [
        el('span', { class: 'stage-nav-head' }, [
          el('span', { class: 'stage-nav-num', text: String(stage.displayNumber) }),
          el('span', { class: 'stage-nav-title', text: stage.title })
        ]),
        el('span', { class: 'stage-nav-meta' }, [
          count,
          el('span', { class: 'stage-nav-bar' }, [fill])
        ])
      ]);
      link.addEventListener('click', function (event) {
        event.preventDefault();
        selectStage(stage.number, true);
      });
      ui.stageNavList.appendChild(el('li', null, [link]));
      ui.stageNavRefs[stage.number] = { link: link, count: count, fill: fill };
    });
  }

  function renderMaterials() {
    const mount = document.getElementById('materials-list');
    if (!mount || !Array.isArray(data.materials)) {
      return;
    }
    mount.textContent = '';
    const list = el('ul', { class: 'material-list' });
    data.materials.forEach(function (material) {
      const href = safeUrl(material.url);
      const li = el('li', { class: 'material' });
      if (href) {
        let domain = '';
        try {
          domain = new URL(href).hostname;
        } catch (err) {
          domain = '';
        }
        li.appendChild(el('a', {
          class: 'material-link',
          href: href,
          target: '_blank',
          rel: 'noopener noreferrer',
          text: material.name
        }));
        li.appendChild(el('span', { class: 'material-domain', text: domain }));
      } else {
        li.appendChild(el('span', { text: material.name }));
      }
      list.appendChild(li);
    });
    mount.appendChild(list);
  }

  function renderStageCheckpoint(stageNumber) {
    const items = index.checkpointByStage[stageNumber] || [];
    if (!items.length) {
      return null;
    }
    const section = el('section', { class: 'stage-checkpoint', 'aria-labelledby': 'checkpoint-stage-title' });
    section.appendChild(el('h3', { id: 'checkpoint-stage-title', text: 'Autoavaliação final' }));
    if (stageNumber === 1 && data.checkpoint && data.checkpoint.intro) {
      section.appendChild(el('p', { class: 'checkpoint-intro', text: data.checkpoint.intro }));
    }
    const list = el('ul', { class: 'ckpt-list' });
    items.forEach(function (item) {
      const checkbox = el('input', { type: 'checkbox', id: item.id });
      checkbox.checked = state.checkpoint[item.id] === true;
      if (viewMode) {
        checkbox.disabled = true;
      }
      const li = el('li', { class: 'ckpt-item', tabindex: '-1' }, [
        checkbox,
        el('label', { class: 'step-label', for: item.id }, [
          el('strong', { text: item.area }),
          ': ' + item.text
        ])
      ]);
      li.classList.toggle('done', checkbox.checked);
      checkbox.addEventListener('change', function () {
        setCkpt(item.id, checkbox.checked);
      });
      ui.ckptRefs[item.id] = { cb: checkbox, li: li };
      list.appendChild(li);
    });
    section.appendChild(list);
    if (stageNumber === 7 && data.checkpoint && data.checkpoint.certification) {
      section.appendChild(el('aside', { class: 'note' }, [
        el('span', { class: 'note-label', text: 'Certificação' }),
        ' ' + data.checkpoint.certification
      ]));
    }
    return section;
  }

  function renderAbout() {
    const mount = document.getElementById('about-content');
    if (!mount) {
      return;
    }
    mount.textContent = '';
    const meta = data.meta || {};
    const body = el('div', { class: 'about-body' });
    if (meta.goal) {
      body.appendChild(el('p', { class: 'about-goal', text: meta.goal }));
    }
    if (meta.goalNote) {
      body.appendChild(el('aside', { class: 'note' }, [
        el('span', { class: 'block-label', text: 'Nota' }),
        ' ' + meta.goalNote
      ]));
    }
    if (Array.isArray(meta.howToUse) && meta.howToUse.length) {
      body.appendChild(el('h3', { text: 'Como utilizar' }));
      body.appendChild(el('ul', null, meta.howToUse.map(function (text) {
        return el('li', { text: text });
      })));
    }
    if (meta.pace) {
      body.appendChild(el('h3', { text: 'Ritmo' }));
      body.appendChild(el('p', { text: meta.pace }));
    }
    if (Array.isArray(data.competencies) && data.competencies.length) {
      body.appendChild(el('h3', { text: 'Competências esperadas' }));
      const dl = el('dl', { class: 'competency-list' });
      data.competencies.forEach(function (competency) {
        dl.appendChild(el('div', { class: 'competency' }, [
          el('dt', { class: 'competency-area', text: competency.area }),
          el('dd', { class: 'competency-expected', text: competency.expected })
        ]));
      });
      body.appendChild(dl);
    }
    mount.appendChild(body);
  }

  /* ---------------- Render: Início (stats) ---------------- */

  function renderHome() {
    if (!ui.homeStageList) {
      return;
    }
    ui.homeStageList.textContent = '';
    index.stages.forEach(function (stage) {
      const fill = el('span', { class: 'stage-row-fill' });
      const count = el('span', { class: 'stage-row-count' });
      const status = el('span', { class: 'stage-row-status' });
      const link = el('a', {
        class: 'stage-row-link',
        href: '?etapa=' + stage.number,
        'data-stage': String(stage.number)
      }, [
        el('span', { class: 'stage-row-num', text: String(stage.displayNumber) }),
        el('span', { class: 'stage-row-main' }, [
          el('span', { class: 'stage-row-title', text: stage.title }),
          el('span', { class: 'stage-row-period', text: stage.period })
        ]),
        el('span', { class: 'stage-row-progress' }, [
          el('span', { class: 'stage-row-bar' }, [fill]),
          count,
          status
        ])
      ]);
      link.addEventListener('click', function (event) {
        event.preventDefault();
        selectStage(stage.number, true);
      });
      ui.homeStageList.appendChild(el('li', { class: 'stage-row' }, [link]));
      ui.homeStageRefs[stage.number] = {
        link: link,
        fill: fill,
        count: count,
        status: status
      };
    });

    ui.homeRoadmap.addEventListener('click', function () {
      selectStage(uiState.activeStage || firstPendingStage() || 1, true);
    });
    ui.homeCheckpointLink.addEventListener('click', function () {
      selectCheckpoint();
    });
    ui.homeContinue.addEventListener('click', function () {
      if (ui.homeNextTaskId) {
        goToTask(ui.homeNextTaskId);
      } else if (ui.homeNextCheckpointId) {
        goToCheckpoint(ui.homeNextCheckpointId);
      } else {
        selectCheckpoint();
      }
    });
  }

  function refreshHome() {
    if (!ui.homeDone) {
      return;
    }
    const overall = progressOf(index.allTaskIds);
    const stageProgress = index.stages.map(function (stage) { return progressOf(stage.taskIds); });
    const completedStages = stageProgress.filter(function (p) {
      return p.total > 0 && p.done === p.total;
    }).length;
    const estimate = remainingEstimate();

    ui.homeDone.textContent = overall.done + '/' + overall.total;
    ui.homePct.textContent = overall.pct + '%';
    ui.homeStages.textContent = completedStages + '/' + index.stages.length;
    ui.homeTime.textContent = estimate.max > 0 ? '≈ ' + formatEstimate(estimate) : formatEstimate(estimate);
    ui.homeTime.title = 'Soma proporcional das faixas de tempo dos blocos com atividades pendentes.';

    ui.homeFill.style.width = overall.pct + '%';
    ui.homeBar.setAttribute('aria-valuemax', String(overall.total));
    ui.homeBar.setAttribute('aria-valuenow', String(overall.done));
    ui.homeBar.setAttribute('aria-valuetext', overall.done + ' de ' + overall.total + ' atividades');
    ui.homeProgressText.textContent = overall.done + ' de ' + overall.total + ' atividades concluídas';

    index.stages.forEach(function (stage) {
      const progress = progressOf(stage.taskIds);
      const ref = ui.homeStageRefs[stage.number];
      if (!ref) {
        return;
      }
      const status = stageStatus(progress);
      ref.fill.style.width = progress.pct + '%';
      ref.count.textContent = progress.done + '/' + progress.total;
      ref.status.textContent = status;
      ref.link.classList.toggle('is-complete', progress.total > 0 && progress.done === progress.total);
      ref.link.classList.toggle('is-progress', progress.done > 0 && progress.done < progress.total);
      ref.link.setAttribute(
        'aria-label',
        'Etapa ' + stage.displayNumber + ' — ' + stage.title + ', ' + progress.done + ' de ' + progress.total + ' atividades, ' + status
      );
    });

    const checkpoint = progressOf(index.allCkptIds, state.checkpoint);
    ui.homeCheckpointCount.textContent = checkpoint.done + ' de ' + checkpoint.total;
    ui.homeCheckpointFill.style.width = checkpoint.pct + '%';
    ui.homeCheckpointBar.setAttribute('aria-valuemax', String(checkpoint.total));
    ui.homeCheckpointBar.setAttribute('aria-valuenow', String(checkpoint.done));
    ui.homeCheckpointBar.setAttribute('aria-valuetext', checkpoint.done + ' de ' + checkpoint.total);

    const next = nextStudyAction();
    ui.homeNextTaskId = next && next.kind === 'task' ? next.value.task.id : null;
    ui.homeNextCheckpointId = next && next.kind === 'checkpoint' ? next.value.id : null;
    if (next && next.kind === 'task') {
      ui.homeNext.textContent = 'Próxima: ' + next.value.block.code + ' · ' + next.value.block.title + ' — ' + next.value.task.text;
      ui.homeContinue.textContent = viewMode ? 'Ver tarefa' : 'Continuar';
    } else if (next && next.kind === 'checkpoint') {
      ui.homeNext.textContent = 'Autoavaliação final: ' + next.value.area + ' — ' + next.value.text;
      ui.homeContinue.textContent = viewMode ? 'Ver checkpoint' : 'Continuar';
    } else {
      ui.homeNext.textContent = 'Tudo concluído — revise o checkpoint final.';
      ui.homeContinue.textContent = 'Revisar checkpoint';
    }

    if (mode === 'edit') {
      ui.homeContext.textContent = 'Seu progresso';
    } else if (mode === 'share') {
      ui.homeContext.textContent = 'Instantâneo compartilhado';
    } else if (!configured()) {
      ui.homeContext.textContent = 'Nenhum progresso publicado';
    } else {
      const name = gistOwner();
      ui.homeContext.textContent = name ? 'Progresso de ' + name : 'Progresso publicado';
    }

    if (mode === 'share' && shareDate) {
      ui.homeUpdated.textContent = 'Instantâneo de ' + shareDate.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
      ui.homeUpdated.setAttribute('datetime', shareDate.toISOString());
    } else if (ownerDate) {
      ui.homeUpdated.textContent = 'Atualizado em ' + formatDateTime(ownerDate);
      ui.homeUpdated.setAttribute('datetime', ownerDate.toISOString());
    } else {
      ui.homeUpdated.textContent = 'Sem atualização registrada';
      ui.homeUpdated.removeAttribute('datetime');
    }
  }

  /* ---------------- Render: etapa ativa ---------------- */

  function renderStageView() {
    const stage = currentStage();
    if (!stage) {
      return;
    }
    ui.stageEyebrow.textContent = 'Etapa ' + stage.displayNumber;
    ui.stageTitle.textContent = stage.title;
    ui.stageObjective.textContent = stage.objective || '';
    ui.stageBar.setAttribute('aria-label', 'Progresso da etapa ' + stage.displayNumber);
    ui.stageBar.setAttribute('aria-valuemax', String(stage.taskIds.length));
    ui.stageBar.setAttribute('aria-valuenow', '0');

    ui.blocksMount.textContent = '';
    ui.blockRefs = {};
    ui.stageDetails = [];
    ui.ckptRefs = {};

    stage.blocks.forEach(function (block) {
      const rendered = renderBlock(block);
      ui.blocksMount.appendChild(rendered.node);
      ui.blockRefs[block.id] = rendered.ref;
      ui.stageDetails.push(rendered.node);
      rendered.node.addEventListener('toggle', function () {
        if (rendered.node.dataset.suppressToggle) {
          delete rendered.node.dataset.suppressToggle;
          return;
        }
        uiState.openBlocks[block.id] = rendered.node.open;
        saveUiState();
        updateToggleAllLabel();
      });
    });
    const checkpoint = renderStageCheckpoint(stage.number);
    if (checkpoint) {
      ui.blocksMount.appendChild(checkpoint);
    }
  }

  function initialOpen(block) {
    if (Object.prototype.hasOwnProperty.call(uiState.openBlocks, block.id)) {
      return uiState.openBlocks[block.id] === true;
    }
    return firstPendingBlockId(currentStage()) === block.id;
  }

  function learnNode(block) {
    const href = safeUrl(block.url);
    if (href) {
      return el('a', {
        class: 'material-link',
        href: href,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: block.learn
      });
    }
    return block.learn ? el('span', { text: block.learn }) : null;
  }

  function taskItem(step) {
    const checkbox = el('input', { type: 'checkbox', id: step.id });
    checkbox.checked = state.tasks[step.id] === true;
    if (viewMode) {
      checkbox.disabled = true;
    }
    checkbox.addEventListener('change', function () {
      setTask(step.id, checkbox.checked);
    });
    const li = el('li', { class: 'task', tabindex: '-1' }, [
      checkbox,
      el('label', { class: 'task-label', for: step.id, text: step.text })
    ]);
    li.classList.toggle('done', checkbox.checked);
    return { li: li, cb: checkbox };
  }

  function noteItem(step) {
    return el('li', { class: 'task-note' }, [
      el('span', { class: 'note-label', text: 'Observação' }),
      ' ' + step.text
    ]);
  }

  function renderBlock(block) {
    const count = el('span', { class: 'block-count', text: '0/0' });
    const metaText = [block.period, block.estimate].filter(Boolean).join(' · ');
    const summary = el('summary', { class: 'block-summary' }, [
      el('span', { class: 'block-chevron', 'aria-hidden': 'true', text: '›' }),
      el('span', { class: 'block-code', text: block.code }),
      el('span', { class: 'block-title', text: block.title }),
      el('span', { class: 'block-meta', text: metaText }),
      count
    ]);

    const body = el('div', { class: 'block-body' });
    if (block.videoStudy) {
      const videoLink = learnNode(block.videoStudy);
      body.appendChild(el('p', { class: 'block-learn' }, [
        el('span', { class: 'block-label', text: 'Playlist' }),
        block.videoStudy.focus,
        videoLink ? ' ' : null,
        videoLink
      ]));
    }

    const learn = learnNode(block);
    if (learn) {
      const readings = [
        el('span', { class: 'block-label', text: block.videoStudy ? 'Complemente no Microsoft Learn' : 'Aprenda' }),
        learn
      ];
      block.extraReadings.forEach(function (reading) {
        readings.push(' · ', learnNode(reading));
      });
      body.appendChild(el('p', { class: 'block-learn' }, readings));
    }
    if (block.objective) {
      body.appendChild(el('p', { class: 'block-objective' }, [
        el('span', { class: 'block-label', text: 'Objetivo' }),
        block.objective
      ]));
    }

    if (block.adminStudy) {
      body.appendChild(el('p', { class: 'block-learn' }, [
        el('span', { class: 'block-label', text: 'Estudo AZ-104' }),
        learnNode(block.adminStudy)
      ]));
      body.appendChild(el('p', { class: 'block-objective', text: block.adminStudy.focus }));
    }

    const list = el('ul', { class: 'task-list' });
    const stepRefs = {};
    const noteRefs = [];
    block.steps.forEach(function (step) {
      if (step.type === 'note') {
        const note = noteItem(step);
        noteRefs.push(note);
        list.appendChild(note);
      } else {
        const ref = taskItem(step);
        stepRefs[step.id] = ref;
        list.appendChild(ref.li);
      }
    });
    body.appendChild(list);

    if (block.readyWhen) {
      body.appendChild(el('p', { class: 'block-ready' }, [
        el('span', { class: 'block-label', text: 'Pronto quando' }),
        block.readyWhen
      ]));
    }

    const details = el('details', { class: 'block', id: 'bloco-' + block.id });
    details.dataset.blockId = block.id;
    details.open = initialOpen(block);
    details.appendChild(summary);
    details.appendChild(body);
    return {
      node: details,
      ref: {
        details: details,
        count: count,
        stepRefs: stepRefs,
        noteRefs: noteRefs,
        taskIds: block.taskIds
      }
    };
  }

  /* ---------------- Progresso e atualização ---------------- */

  function renderContinue() {
    const next = nextStudyAction();
    const nextTask = next && next.kind === 'task' ? next.value : null;
    const nextCheckpoint = next && next.kind === 'checkpoint' ? next.value : null;
    const buttonText = nextCheckpoint
      ? (viewMode ? 'Ver checkpoint' : 'Ir ao checkpoint')
      : (viewMode ? 'Ver tarefa' : 'Ir para a tarefa');

    if (ui.continueBox) {
      ui.continueBox.textContent = '';
      if (nextTask || nextCheckpoint) {
        ui.continueBox.appendChild(el('span', { class: 'continue-label', text: nextTask ? 'Continuar' : 'Checkpoint final' }));
        ui.continueBox.appendChild(el('p', {
          class: 'continue-block',
          text: nextTask ? (nextTask.block.code + ' · ' + nextTask.block.title) : nextCheckpoint.area
        }));
        ui.continueBox.appendChild(el('p', { class: 'continue-task', text: nextTask ? nextTask.task.text : nextCheckpoint.text }));
        const button = el('button', { type: 'button', class: 'btn btn-primary btn-continue', text: buttonText });
        button.addEventListener('click', function () {
          if (nextTask) {
            goToTask(nextTask.task.id);
          } else {
            goToCheckpoint(nextCheckpoint.id);
          }
        });
        ui.continueBox.appendChild(button);
      } else {
        ui.continueBox.appendChild(el('p', { class: 'continue-complete' }, [
          'Roadmap e checkpoint concluídos.'
        ]));
      }
    }

    if (ui.mobileContinue) {
      ui.mobileContinue.textContent = '';
      const copy = el('div', { class: 'continue-copy' }, [
        el('span', { class: 'continue-label', text: nextTask ? 'Continuar' : 'Checkpoint' }),
        el('span', {
          class: 'continue-task',
          text: nextTask ? nextTask.task.text : (nextCheckpoint ? (nextCheckpoint.area + ' — ' + nextCheckpoint.text) : 'Tudo concluído.')
        })
      ]);
      ui.mobileContinue.appendChild(copy);
      const button = el('button', {
        type: 'button',
        class: 'btn btn-continue ' + (next ? 'btn-primary' : 'btn-ghost'),
        text: next ? (viewMode ? 'Ver' : 'Ir') : 'Concluído'
      });
      button.addEventListener('click', function () {
        if (nextTask) {
          goToTask(nextTask.task.id);
        } else if (nextCheckpoint) {
          goToCheckpoint(nextCheckpoint.id);
        }
      });
      button.disabled = !next;
      ui.mobileContinue.appendChild(button);
    }
  }

  function refreshGlobal() {
    const overall = progressOf(index.allTaskIds);
    setRing(ui.ring, overall);
    if (ui.topbarFill) {
      ui.topbarFill.style.width = overall.pct + '%';
    }
    if (ui.topbarText) {
      ui.topbarText.textContent = overall.done + '/' + overall.total + ' · ' + overall.pct + '%';
    }
    if (ui.topbarProgress) {
      ui.topbarProgress.setAttribute('aria-valuemax', String(overall.total));
      ui.topbarProgress.setAttribute('aria-valuenow', String(overall.done));
      ui.topbarProgress.setAttribute('aria-valuetext', overall.done + ' de ' + overall.total + ' atividades');
    }
    if (ui.overallCount) {
      ui.overallCount.textContent = overall.done + ' de ' + overall.total + ' atividades';
    }

    index.stages.forEach(function (stage) {
      const progress = progressOf(stage.taskIds);
      const ref = ui.stageNavRefs[stage.number];
      if (!ref) {
        return;
      }
      ref.count.textContent = progress.done + '/' + progress.total;
      ref.fill.style.width = progress.pct + '%';
      ref.link.classList.toggle('is-complete', progress.total > 0 && progress.done === progress.total);
      ref.link.setAttribute(
        'aria-label',
        'Etapa ' + stage.displayNumber + ' — ' + stage.title + ', ' + progress.done + ' de ' + progress.total + ' atividades'
      );
    });

    if (uiState.view === 'home') {
      refreshHome();
    }
    renderContinue();
  }

  function refreshStage() {
    const stage = currentStage();
    if (!stage) {
      return;
    }
    const progress = progressOf(stage.taskIds);
    if (ui.stageFill) {
      ui.stageFill.style.width = progress.pct + '%';
    }
    if (ui.stageProgressText) {
      ui.stageProgressText.textContent = progress.done + ' de ' + progress.total + ' atividades';
    }
    if (ui.stageBar) {
      ui.stageBar.setAttribute('aria-valuemax', String(progress.total));
      ui.stageBar.setAttribute('aria-valuenow', String(progress.done));
      ui.stageBar.setAttribute('aria-valuetext', progress.done + ' de ' + progress.total);
    }

    const counts = {
      all: progress.total,
      pending: progress.total - progress.done,
      done: progress.done
    };
    Object.keys(ui.filterCounts).forEach(function (key) {
      ui.filterCounts[key].textContent = String(counts[key]);
    });

    stage.blocks.forEach(function (block) {
      const ref = ui.blockRefs[block.id];
      if (!ref) {
        return;
      }
      const blockProgress = progressOf(block.taskIds);
      ref.count.textContent = blockProgress.done + '/' + blockProgress.total;
      ref.details.classList.toggle('block-done', blockProgress.total > 0 && blockProgress.done === blockProgress.total);
      block.taskIds.forEach(function (id) {
        const taskRef = ref.stepRefs[id];
        if (!taskRef) {
          return;
        }
        const done = state.tasks[id] === true;
        taskRef.cb.checked = done;
        taskRef.li.classList.toggle('done', done);
      });
    });

    applyFilters();
  }

  function refreshCheckpoint() {
    const progress = progressOf(index.allCkptIds, state.checkpoint);
    if (ui.homeCheckpointBar) {
      ui.homeCheckpointBar.setAttribute('aria-valuemax', String(progress.total));
      ui.homeCheckpointBar.setAttribute('aria-valuenow', String(progress.done));
      ui.homeCheckpointBar.setAttribute('aria-valuetext', progress.done + ' de ' + progress.total + ' competências');
    }
    if (ui.checkpointNavCount) {
      ui.checkpointNavCount.textContent = progress.done + '/' + progress.total;
    }
    Object.keys(ui.ckptRefs).forEach(function (id) {
      const ref = ui.ckptRefs[id];
      const done = state.checkpoint[id] === true;
      ref.cb.checked = done;
      ref.cb.disabled = viewMode;
      ref.li.classList.toggle('done', done);
    });
  }

  function updateFilterButtons() {
    ui.filterButtons.forEach(function (button) {
      button.setAttribute('aria-pressed', button.dataset.filter === uiState.filter ? 'true' : 'false');
    });
  }

  function updateToggleAllLabel() {
    if (!ui.toggleAll) {
      return;
    }
    const visible = ui.stageDetails.filter(function (details) { return !details.hidden; });
    if (uiState.focus || visible.length === 0) {
      ui.toggleAll.hidden = true;
      return;
    }
    ui.toggleAll.hidden = false;
    const anyClosed = visible.some(function (details) { return !details.open; });
    ui.toggleAll.textContent = anyClosed ? 'Expandir tudo' : 'Recolher tudo';
  }

  function showStageBlocks() {
    ui.blocksMount.hidden = false;
    ui.searchResults.hidden = true;
    ui.viewRoadmap.classList.remove('searching');
    ui.stageEmpty.hidden = false;
  }

  function applyFilters() {
    const query = ui.searchInput ? ui.searchInput.value.trim() : '';
    if (ui.searchClear) {
      ui.searchClear.hidden = !query;
    }
    if (query) {
      renderSearchResults(query);
      return;
    }

    const stage = currentStage();
    if (!stage) {
      return;
    }

    showStageBlocks();
    const focus = uiState.focus;
    const filter = focus ? 'pending' : uiState.filter;
    const currentBlockId = focus ? firstPendingBlockId(stage) : null;
    let visibleBlocks = 0;

    stage.blocks.forEach(function (block) {
      const ref = ui.blockRefs[block.id];
      if (!ref) {
        return;
      }
      let visibleTasks = 0;
      block.steps.forEach(function (step) {
        if (step.type === 'note') {
          return;
        }
        const taskRef = ref.stepRefs[step.id];
        if (!taskRef) {
          return;
        }
        const done = state.tasks[step.id] === true;
        const show = filter === 'all' || (filter === 'pending' && !done) || (filter === 'done' && done);
        taskRef.li.hidden = !show;
        if (show) {
          visibleTasks += 1;
        }
      });

      const showNotes = filter !== 'done' && visibleTasks > 0;
      ref.noteRefs.forEach(function (note) {
        note.hidden = !showNotes;
      });

      const blockVisible = focus ? block.id === currentBlockId : (filter === 'all' || visibleTasks > 0);
      ref.details.hidden = !blockVisible;
      ref.details.classList.toggle('block-current', focus && blockVisible);
      if (blockVisible) {
        visibleBlocks += 1;
      }
      if (focus && blockVisible) {
        setDetailsOpen(ref.details, true);
      }
    });

    ui.viewRoadmap.classList.toggle('focus-mode', focus);
    if (ui.focusNote) {
      ui.focusNote.hidden = !focus;
    }
    if (ui.focusBtn) {
      ui.focusBtn.textContent = focus ? 'Sair do foco' : 'Modo foco';
      ui.focusBtn.setAttribute('aria-pressed', focus ? 'true' : 'false');
    }

    if (ui.stageEmpty) {
      ui.stageEmpty.hidden = visibleBlocks > 0;
      if (visibleBlocks === 0) {
        if (focus) {
          ui.stageEmpty.textContent = 'Nada pendente nesta etapa.';
        } else if (filter === 'done') {
          ui.stageEmpty.textContent = 'Nenhuma atividade concluída nesta etapa.';
        } else {
          ui.stageEmpty.textContent = 'Nenhuma atividade pendente nesta etapa.';
        }
      }
    }

    updateFilterButtons();
    updateToggleAllLabel();
  }

  function renderSearchResults(query) {
    ui.blocksMount.hidden = true;
    ui.searchResults.hidden = false;
    ui.viewRoadmap.classList.add('searching');
    ui.stageEmpty.hidden = true;
    if (ui.toggleAll) {
      ui.toggleAll.hidden = true;
    }
    if (ui.focusNote) {
      ui.focusNote.hidden = true;
    }

    const needle = fold(query);
    const groups = [];
    index.stages.forEach(function (stage) {
      const stageMatch = fold('etapa ' + stage.displayNumber + ' ' + stage.title).indexOf(needle) !== -1;
      stage.blocks.forEach(function (block) {
        const blockMatch = fold(block.code + ' ' + block.title).indexOf(needle) !== -1;
        const tasks = block.steps.filter(function (step) {
          return step.type === 'task' &&
            (stageMatch || blockMatch || fold(step.text).indexOf(needle) !== -1);
        });
        if (tasks.length) {
          groups.push({ stage: stage, block: block, tasks: tasks });
        }
      });
    });

    const checkpointGroups = [];
    index.stages.forEach(function (stage) {
      const stageMatch = fold('etapa ' + stage.displayNumber + ' ' + stage.title).indexOf(needle) !== -1;
      const items = (index.checkpointByStage[stage.number] || []).filter(function (item) {
        return stageMatch || fold(item.area + ' ' + item.text).indexOf(needle) !== -1;
      });
      if (items.length) {
        checkpointGroups.push({ stage: stage, items: items });
      }
    });

    const total = groups.reduce(function (acc, group) { return acc + group.tasks.length; }, 0) +
      checkpointGroups.reduce(function (acc, group) { return acc + group.items.length; }, 0);
    ui.searchResults.textContent = '';
    ui.searchResults.appendChild(el('p', {
      class: 'results-count',
      role: 'status',
      text: total + (total === 1 ? ' resultado encontrado' : ' resultados encontrados')
    }));

    if (total === 0) {
      ui.searchResults.appendChild(el('p', {
        class: 'empty-state',
        text: 'Nenhuma atividade encontrada para “' + query + '”.'
      }));
      return;
    }

    groups.forEach(function (group) {
      const list = el('ul', { class: 'result-list' });
      group.tasks.forEach(function (task) {
        const button = el('button', { type: 'button', class: 'result-item' }, [
          el('span', { class: 'result-code', text: group.block.code }),
          task.text
        ]);
        button.addEventListener('click', function () {
          goToTask(task.id, { fromSearch: true });
        });
        list.appendChild(el('li', null, [button]));
      });
      ui.searchResults.appendChild(el('div', { class: 'result-group' }, [
        el('p', { class: 'result-stage', text: 'Etapa ' + group.stage.displayNumber + ' · ' + group.stage.title }),
        el('p', { class: 'result-block-title', text: group.block.code + ' · ' + group.block.title }),
        list
      ]));
    });
    checkpointGroups.forEach(function (group) {
      const list = el('ul', { class: 'result-list' });
      group.items.forEach(function (item) {
        const button = el('button', { type: 'button', class: 'result-item' }, [
          el('span', { class: 'result-code', text: 'Checkpoint · ' + item.area }),
          item.text
        ]);
        button.addEventListener('click', function () {
          goToCheckpoint(item.id);
        });
        list.appendChild(el('li', null, [button]));
      });
      ui.searchResults.appendChild(el('div', { class: 'result-group' }, [
        el('p', { class: 'result-stage', text: 'Etapa ' + group.stage.displayNumber + ' · ' + group.stage.title }),
        el('p', { class: 'result-block-title', text: 'Autoavaliação final' }),
        list
      ]));
    });
  }

  /* ---------------- Navegação e ações ---------------- */

  function updateViewVisibility() {
    Object.entries(ui.viewSections).forEach(function ([view, section]) {
      if (section) {
        section.hidden = view !== uiState.view;
      }
    });
    if (ui.focusBtn) {
      ui.focusBtn.hidden = uiState.view !== 'roadmap';
    }
    if (ui.mobileContinue) {
      ui.mobileContinue.hidden = uiState.view !== 'roadmap';
    }
  }

  function updateNavActive() {
    Object.keys(ui.stageNavRefs).forEach(function (key) {
      const ref = ui.stageNavRefs[key];
      if (uiState.view === 'roadmap' && Number(key) === uiState.activeStage) {
        ref.link.setAttribute('aria-current', 'true');
      } else {
        ref.link.removeAttribute('aria-current');
      }
    });
    ui.viewLinks.forEach(function (link) {
      if (link.dataset.view === uiState.view) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function focusCurrentHeading() {
    if (uiState.view === 'roadmap') {
      if (ui.stageTitle) {
        ui.stageTitle.focus();
      }
      return;
    }
    const section = ui.viewSections[uiState.view];
    if (section) {
      const heading = section.querySelector('h2');
      if (heading) {
        heading.focus();
      }
    }
  }

  function renderRoute(options) {
    updateViewVisibility();
    updateNavActive();
    if (uiState.view === 'roadmap') {
      renderStageView();
      refreshStage();
    }
    refreshGlobal();
    refreshCheckpoint();
    if (pendingCheckpointFocus) {
      const checkpointId = pendingCheckpointFocus;
      pendingCheckpointFocus = null;
      focusCheckpoint(checkpointId);
    }
    if (options && options.focusHeading) {
      focusCurrentHeading();
    }
  }

  function selectStage(number, push) {
    if (!index.stageByNumber[number]) {
      return;
    }
    closeDrawer(false);
    uiState.activeStage = number;
    uiState.view = 'roadmap';
    clearSearch(false);
    saveUiState();
    writeUrl(push !== false);
    renderRoute({ focusHeading: true });
  }

  function selectView(view, push) {
    if (VIEWS.indexOf(view) === -1) {
      return;
    }
    closeDrawer(false);
    uiState.view = view;
    clearSearch(false);
    writeUrl(push !== false);
    renderRoute({ focusHeading: true });
  }

  function focusTaskInDom(taskId) {
    const meta = index.taskMeta[taskId];
    if (!meta) {
      return;
    }
    const blockRef = ui.blockRefs[meta.blockId];
    if (!blockRef) {
      return;
    }
    setDetailsOpen(blockRef.details, true);
    const taskRef = blockRef.stepRefs[taskId];
    if (!taskRef) {
      return;
    }
    if (typeof taskRef.li.scrollIntoView === 'function') {
      taskRef.li.scrollIntoView({ block: 'center' });
    }
    if (!taskRef.cb.disabled) {
      taskRef.cb.focus();
    } else {
      taskRef.li.focus();
    }
  }

  function goToTask(taskId, options) {
    const meta = index.taskMeta[taskId];
    if (!meta) {
      return;
    }
    if (options && options.fromSearch) {
      uiState.focus = false;
    }
    if (uiState.filter !== 'all' && state.tasks[taskId] === true) {
      uiState.filter = 'all';
    }
    uiState.view = 'roadmap';
    uiState.activeStage = meta.stageNumber;
    uiState.openBlocks[meta.blockId] = true;
    saveUiState();
    clearSearch(false);
    closeDrawer(false);
    writeUrl(true);
    renderRoute({ focusHeading: false });
    focusTaskInDom(taskId);
  }

  function clearSearch(refocus) {
    if (searchTimer) {
      window.clearTimeout(searchTimer);
      searchTimer = null;
    }
    if (!ui.searchInput) {
      return;
    }
    const hadQuery = ui.searchInput.value !== '';
    ui.searchInput.value = '';
    if (ui.searchClear) {
      ui.searchClear.hidden = true;
    }
    if (hadQuery && uiState.view === 'roadmap') {
      applyFilters();
    }
    if (refocus) {
      ui.searchInput.focus();
    }
  }

  function onSearchInput() {
    if (ui.searchClear) {
      ui.searchClear.hidden = !ui.searchInput.value.trim();
    }
    if (searchTimer) {
      window.clearTimeout(searchTimer);
    }
    searchTimer = window.setTimeout(function () {
      searchTimer = null;
      if (uiState.view === 'roadmap') {
        applyFilters();
      }
    }, 120);
  }

  function setFilter(filter) {
    if (FILTERS.indexOf(filter) === -1) {
      return;
    }
    uiState.filter = filter;
    saveUiState();
    applyFilters();
  }

  function setFocus(on) {
    uiState.focus = on;
    saveUiState();
    applyFilters();
  }

  function toggleAllBlocks() {
    const visible = ui.stageDetails.filter(function (details) { return !details.hidden; });
    if (!visible.length) {
      return;
    }
    const expand = visible.some(function (details) { return !details.open; });
    visible.forEach(function (details) {
      setDetailsOpen(details, expand);
      if (details.dataset.blockId) {
        uiState.openBlocks[details.dataset.blockId] = expand;
      }
    });
    saveUiState();
    updateToggleAllLabel();
  }

  function setTask(id, checked) {
    if (viewMode) {
      return;
    }
    if (checked) {
      state.tasks[id] = true;
    } else {
      delete state.tasks[id];
    }
    save();
    refreshGlobal();
    refreshStage();
  }

  function setCkpt(id, checked) {
    if (viewMode) {
      return;
    }
    if (checked) {
      state.checkpoint[id] = true;
    } else {
      delete state.checkpoint[id];
    }
    save();
    refreshCheckpoint();
    refreshGlobal();
  }

  /* ---------------- Drawer mobile ---------------- */

  function openDrawer() {
    if (drawerOpen || window.innerWidth >= 1024) {
      return;
    }
    drawerOpen = true;
    ui.sidebar.classList.add('is-open');
    ui.overlay.hidden = false;
    ui.menuBtn.setAttribute('aria-expanded', 'true');
    ui.menuBtn.setAttribute('aria-label', 'Fechar menu de navegação');
    document.body.classList.add('drawer-open');
    if (ui.main) {
      ui.main.inert = true;
    }
    const first = ui.sidebar.querySelector('a, button');
    if (first) {
      first.focus();
    }
  }

  function closeDrawer(restoreFocus) {
    if (!drawerOpen) {
      return;
    }
    drawerOpen = false;
    ui.sidebar.classList.remove('is-open');
    ui.overlay.hidden = true;
    ui.menuBtn.setAttribute('aria-expanded', 'false');
    ui.menuBtn.setAttribute('aria-label', 'Abrir menu de navegação');
    document.body.classList.remove('drawer-open');
    if (ui.main) {
      ui.main.inert = false;
    }
    if (restoreFocus !== false && ui.menuBtn) {
      ui.menuBtn.focus();
    }
  }

  function trapDrawerFocus(event) {
    const focusable = Array.prototype.slice.call(
      ui.sidebar.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')
    );
    if (!focusable.length) {
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!ui.sidebar.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
      return;
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function onKeydown(event) {
    if (event.key === 'Escape') {
      if (drawerOpen) {
        event.preventDefault();
        closeDrawer(true);
        return;
      }
      if (ui.searchInput && ui.searchInput.value) {
        event.preventDefault();
        clearSearch(true);
        return;
      }
    }
    if (drawerOpen && event.key === 'Tab') {
      trapDrawerFocus(event);
      return;
    }

    const target = event.target;
    const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable);
    if (typing) {
      return;
    }

    if (event.key === '/') {
      event.preventDefault();
      if (uiState.view !== 'roadmap') {
        selectView('roadmap', true);
      }
      ui.searchInput.focus();
    } else if (event.key === 'n') {
      const next = nextPendingTask();
      if (next) {
        event.preventDefault();
        goToTask(next.task.id);
      } else {
        const checkpoint = nextPendingCheckpoint();
        if (checkpoint) {
          event.preventDefault();
          goToCheckpoint(checkpoint.id);
        }
      }
    }
  }

  function onPopState() {
    clearSearch(false);
    applyRouteFromUrl();
    renderRoute({ focusHeading: false });
    closeDrawer(false);
  }

  function openAllDetails() {
    ui.stageDetails.forEach(function (details) {
      setDetailsOpen(details, true);
    });
  }

  /* ---------------- Inicialização ---------------- */

  function initUiRefs() {
    ui.topbarProgress = document.getElementById('topbar-progress');
    ui.topbarFill = document.getElementById('topbar-progress-fill');
    ui.topbarText = document.getElementById('topbar-progress-text');
    ui.saveStatus = document.getElementById('save-status');
    ui.shareBtn = document.getElementById('share-btn');
    ui.menuBtn = document.getElementById('menu-btn');
    ui.overlay = document.getElementById('drawer-overlay');
    ui.sidebar = document.getElementById('sidebar');
    ui.main = document.getElementById('conteudo');
    ui.brandLink = document.getElementById('brand-link');

    ui.overallRingHolder = document.getElementById('overall-ring');
    ui.overallCount = document.getElementById('overall-count');
    ui.continueBox = document.getElementById('continue-box');
    ui.mobileContinue = document.getElementById('mobile-continue');
    ui.focusBtn = document.getElementById('focus-btn');
    ui.focusExit = document.getElementById('focus-exit');
    ui.focusNote = document.getElementById('focus-note');
    ui.stageNavList = document.getElementById('stage-nav-list');
    ui.viewLinks = Array.prototype.slice.call(document.querySelectorAll('.view-link[data-view]'));
    ui.checkpointNavCount = document.getElementById('checkpoint-nav-count');
    ui.checkpointNavLink = document.getElementById('checkpoint-nav-link');
    ui.loginBtn = document.getElementById('login-btn');
    ui.editExit = document.getElementById('edit-exit');

    ui.viewHome = document.getElementById('view-home');
    ui.viewRoadmap = document.getElementById('view-roadmap');
    ui.viewMaterials = document.getElementById('view-materials');
    ui.viewAbout = document.getElementById('view-about');
    ui.viewSections = {
      home: ui.viewHome,
      roadmap: ui.viewRoadmap,
      materials: ui.viewMaterials,
      about: ui.viewAbout
    };

    ui.homeContext = document.getElementById('home-context');
    ui.homeTitle = document.getElementById('home-title');
    ui.homeUpdated = document.getElementById('home-updated');
    ui.homeNext = document.getElementById('home-next');
    ui.homeContinue = document.getElementById('home-continue');
    ui.homeRoadmap = document.getElementById('home-roadmap');
    ui.homeDone = document.getElementById('home-done');
    ui.homePct = document.getElementById('home-pct');
    ui.homeStages = document.getElementById('home-stages');
    ui.homeTime = document.getElementById('home-time');
    ui.homeBar = document.getElementById('home-bar');
    ui.homeFill = document.getElementById('home-fill');
    ui.homeProgressText = document.getElementById('home-progress-text');
    ui.homeStageList = document.getElementById('home-stage-list');
    ui.homeCheckpointCount = document.getElementById('home-checkpoint-count');
    ui.homeCheckpointBar = document.getElementById('home-checkpoint-bar');
    ui.homeCheckpointFill = document.getElementById('home-checkpoint-fill');
    ui.homeCheckpointLink = document.getElementById('home-checkpoint-link');

    ui.stageEyebrow = document.getElementById('stage-eyebrow');
    ui.stageTitle = document.getElementById('stage-title');
    ui.stageObjective = document.getElementById('stage-objective');
    ui.stageBar = document.getElementById('stage-bar');
    ui.stageFill = document.getElementById('stage-fill');
    ui.stageProgressText = document.getElementById('stage-progress-text');
    ui.blocksMount = document.getElementById('stage-blocks');
    ui.searchResults = document.getElementById('search-results');
    ui.stageEmpty = document.getElementById('stage-empty');
    ui.searchInput = document.getElementById('search-input');
    ui.searchClear = document.getElementById('search-clear');
    ui.toggleAll = document.getElementById('toggle-all-blocks');
    ui.filterButtons = Array.prototype.slice.call(document.querySelectorAll('.filter-btn'));
    ui.filterButtons.forEach(function (button) {
      ui.filterCounts[button.dataset.filter] = button.querySelector('.filter-count');
    });

  }

  function bindEvents() {
    ui.brandLink.addEventListener('click', function (event) {
      event.preventDefault();
      selectView('home', true);
    });
    ui.menuBtn.addEventListener('click', function () {
      if (drawerOpen) {
        closeDrawer(true);
      } else {
        openDrawer();
      }
    });
    ui.overlay.addEventListener('click', function () {
      closeDrawer(true);
    });
    ui.shareBtn.addEventListener('click', function () {
      copyText(shareUrl(), ui.shareBtn);
    });
    ui.loginBtn.addEventListener('click', beginLogin);
    ui.checkpointNavLink.addEventListener('click', selectCheckpoint);
    ui.editExit.addEventListener('click', clearOwner);
    ui.focusBtn.addEventListener('click', function () {
      setFocus(!uiState.focus);
    });
    ui.focusExit.addEventListener('click', function () {
      setFocus(false);
    });
    ui.filterButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        setFilter(button.dataset.filter);
      });
    });
    ui.toggleAll.addEventListener('click', toggleAllBlocks);
    ui.searchInput.addEventListener('input', onSearchInput);
    ui.searchClear.addEventListener('click', function () {
      clearSearch(true);
    });
    ui.viewLinks.forEach(function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        selectView(link.dataset.view, true);
      });
    });
    document.addEventListener('keydown', onKeydown);
    window.addEventListener('popstate', onPopState);
    window.addEventListener('beforeprint', openAllDetails);
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024) {
        closeDrawer(false);
      }
    });
  }

  function showDataError() {
    const mount = document.getElementById('conteudo');
    if (mount) {
      mount.textContent = '';
      mount.appendChild(el('p', { class: 'empty-state', text: 'Não foi possível carregar os dados do roadmap.' }));
    }
  }

  function init() {
    // Remove the browser-held PAT used by the previous release during migration.
    try { window.localStorage.removeItem('cloud-infra-roadmap-token'); } catch (err) { /* Storage may be disabled. */ }
    data = window.ROADMAP;
    if (!data || !Array.isArray(data.stages) || data.stages.length === 0) {
      showDataError();
      return Promise.resolve();
    }
    index = buildIndex();
    legacyEditRequested = /[#&]edit(=|&|$)/.test(window.location.hash || '');
    stripLegacyEditToken();

    return fetchSession().then(function (session) {
      authenticatedLogin = session && session.authenticated && typeof session.login === 'string'
        ? session.login
        : null;
    }).catch(function () {
      authenticatedLogin = null;
    }).then(function () {
      mode = hasShareHash() ? 'share' : (authenticatedLogin ? 'edit' : 'owner');
      viewMode = mode !== 'edit';
      dirtyLocal = mode === 'edit' && hasDirtyLocalProgress();
      if (mode === 'share' && applyShare()) {
        viewMode = true;
        return null;
      }
      if (mode === 'share') {
        mode = 'owner';
      }
      return loadProgress().then(applyLoaded);
    }).then(function () {
      loadUiState();
      applyRouteFromUrl();
      if (!index.stageByNumber[uiState.activeStage]) {
        uiState.activeStage = firstPendingStage() || 1;
      }
      writeUrl(false);
      initUiRefs();
      renderOverallRing();
      renderSidebar();
      renderMaterials();
      renderAbout();
      renderHome();
      bindEvents();
      renderRoute({ focusHeading: false });
      updateFooterNote();

      if (viewMode) {
        enterViewModeUi();
        ui.loginBtn.hidden = mode !== 'owner' || !configured();
      } else {
        ui.shareBtn.hidden = false;
        ui.loginBtn.hidden = true;
      }

      if (mode === 'edit') {
        showEditBanner('active', 'Modo edição ativo — suas marcações são salvas na nuvem.');
        if (dirtyLocal) {
          setStatus('error', 'Há alterações locais pendentes. Tentando sincronizar…');
          schedulePush(0);
        }
      } else if (legacyEditRequested && mode === 'owner') {
        showEditBanner('error', 'O link antigo de edição não funciona mais. Entre com sua conta GitHub para editar.');
      }
      showAuthResult();
    });
  }

  let readyPromise = null;
  function start() {
    if (!readyPromise) {
      readyPromise = init();
    }
    return readyPromise;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      window.__ROADMAP_READY__ = start();
    });
  } else {
    window.__ROADMAP_READY__ = start();
  }
})();
