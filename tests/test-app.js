const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const dataSrc = fs.readFileSync(path.join(ROOT, 'data/roadmap.js'), 'utf8');
const scriptSrc = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
const cssSrc = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');

const PROGRESS_KEY = 'cloud-infra-roadmap-v1';
const DIRTY_KEY = 'cloud-infra-roadmap-dirty-v1';
const UI_KEY = 'cloud-infra-roadmap-ui-v1';

let pass = 0, fail = 0;
function t(name, cond) {
  if (cond) { pass++; }
  else { fail++; console.log('FALHOU:', name); }
}

const GIST_ID = 'gist-abc123';
const GIST_USER = 'tester';
const FILE = 'progress.json';

const PAYLOAD = {
  version: 1,
  tasks: { 'e1-b1-s1': true, 'e1-b1-s2': true, 'e2-b1-s1': true },
  checkpoint: { 'ckpt-01': true },
  updated: '2026-10-01T12:00:00.000Z'
};

function config(extra) {
  return Object.assign({ owner: 'Ana', gistUser: GIST_USER, gistId: GIST_ID, gistFile: FILE }, extra || {});
}
function configScript(cfg) {
  return 'window.OWNER_PROGRESS = ' + JSON.stringify(cfg) + ';';
}

function jsonRes(body) {
  return {
    ok: true,
    status: 200,
    json: function () { return Promise.resolve(body); },
    text: function () { return Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)); }
  };
}
function statusRes(status) {
  return {
    ok: status >= 200 && status < 300,
    status: status,
    json: function () { return Promise.resolve({}); },
    text: function () { return Promise.resolve(''); }
  };
}

function makeFetch(store) {
  return function (url, opts) {
    opts = opts || {};
    const method = (opts.method || 'GET').toUpperCase();
    if (url === '/api/session') {
      const authenticated = store.authenticated === true;
      return Promise.resolve(jsonRes({ authenticated: authenticated, login: authenticated ? (store.login || GIST_USER) : null }));
    }
    if (url.indexOf('/api/progress') === 0) {
      if (method === 'GET') {
        return Promise.resolve(jsonRes(store.payload || {}));
      }
      if (method === 'PATCH') {
        if (store.authenticated !== true) {
          return Promise.resolve(statusRes(401));
        }
        const payload = JSON.parse(opts.body);
        store.pushes.push({ files: { [FILE]: { content: JSON.stringify(payload) } } });
        store.payload = payload;
        return Promise.resolve(jsonRes({ ok: true }));
      }
    }
    if (url === '/auth/logout' && method === 'POST') {
      if (store.authenticated !== true) {
        return Promise.resolve(statusRes(401));
      }
      store.authenticated = false;
      return Promise.resolve(jsonRes({ ok: true, revoked: true }));
    }
    return Promise.resolve(statusRes(404));
  };
}

function boot(store, route, cfg, seed, width) {
  const dom = new JSDOM(html, {
    url: 'https://roadmap.local/' + (route || ''),
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole: new VirtualConsole()
  });
  if (width) {
    Object.defineProperty(dom.window, 'innerWidth', { value: width, configurable: true });
  }
  Object.keys(seed || {}).forEach(function (k) {
    dom.window.localStorage.setItem(k, seed[k]);
  });
  dom.window.fetch = makeFetch(store);
  dom.window.eval(dataSrc);
  dom.window.eval(configScript(cfg || {}));
  dom.window.eval(scriptSrc);
  const evt = dom.window.document.createEvent('Event');
  evt.initEvent('DOMContentLoaded', true, true);
  dom.window.document.dispatchEvent(evt);
  return Promise.resolve(dom.window.__ROADMAP_READY__).then(function () { return dom; });
}

function delay(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function dataTotals(roadmap) {
  let blocks = 0, tasks = 0, notes = 0;
  roadmap.stages.forEach(function (stage) {
    blocks += stage.blocks.length;
    stage.blocks.forEach(function (block) {
      block.steps.forEach(function (step) {
        if (step.type === 'task') { tasks++; } else { notes++; }
      });
    });
  });
  return {
    stages: roadmap.stages.length,
    blocks: blocks,
    tasks: tasks,
    notes: notes,
    checkpoint: roadmap.checkpoint.items.length,
    materials: roadmap.materials.length
  };
}

function allDonePayload(roadmap) {
  const tasks = {};
  roadmap.stages.forEach(function (stage) {
    stage.blocks.forEach(function (block) {
      block.steps.forEach(function (step) {
        if (step.type === 'task') {
          tasks[step.id] = true;
        }
      });
    });
  });
  return {
    version: 1,
    tasks: tasks,
    checkpoint: Object.fromEntries(roadmap.checkpoint.items.map(function (item) { return [item.id, true]; })),
    updated: '2026-11-01T12:00:00.000Z'
  };
}

function typeSearch(dom, value) {
  const input = dom.window.document.getElementById('search-input');
  input.value = value;
  input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
}

function click(node) {
  node.click();
}

(async function () {
  /* ================= Visitante: progresso do dono, somente leitura ================= */
  const vStore = { authenticated: false, pushes: [], payload: PAYLOAD };
  const vDom = await boot(vStore, '?etapa=1', config());
  const doc = vDom.window.document;
  const roadmap = vDom.window.ROADMAP;
  const totals = dataTotals(roadmap);

  t('dados: 8 etapas', totals.stages === 8);
  t('dados: 40 blocos', totals.blocks === 40);
  t('dados: 113 atividades', totals.tasks === 113);
  t('dados: 6 observações', totals.notes === 6);
  t('dados: 11 competências no checkpoint', totals.checkpoint === 11);
  t('dados: 15 materiais', totals.materials === 15);

  t('sidebar: 8 etapas', doc.querySelectorAll('.stage-nav-link').length === 8);
  const anthropicLink = doc.querySelector('.stage-nav-link[data-stage="8"]');
  const azureLink = doc.querySelector('.stage-nav-link[data-stage="5"]');
  t('CCDV-F imediatamente antes da AZ-900', anthropicLink.parentElement.nextElementSibling === azureLink.parentElement);
  const anthropicDom = await boot(vStore, '?etapa=5&view=anthropic', config());
  const anthropicDoc = anthropicDom.window.document;
  const anthropicBlocks = anthropicDoc.querySelectorAll('#stage-blocks details.block');
  t('CCDV-F: link antigo abre etapa com nove blocos', /Claude Certified Developer/.test(anthropicDoc.getElementById('stage-title').textContent) && anthropicBlocks.length === 9);
  t('CCDV-F: simulados no bloco de revisão', ['examprepper.co', 'tutorialsdojo.com', 'certprep.pratechlabs.com', 'ccdvprep.org', 'certsafari.com', 'cert-pro-quest.lovable.app'].every(domain => anthropicBlocks[8].querySelector('a[href*="' + domain + '"]')));
  click(anthropicDoc.querySelector('.stage-nav-link[data-stage="5"]'));
  t('AZ-900: endereço anterior preservado', /AZ-900/.test(anthropicDoc.getElementById('stage-title').textContent) && anthropicDom.window.location.search === '?etapa=5');
  anthropicDom.window.close();
  t('sidebar: etapa 1 ativa', doc.querySelector('.stage-nav-link[data-stage="1"]').getAttribute('aria-current') === 'true');
  t('etapa ativa: título da etapa 1', /Setembro: Linux \+ Git/.test(doc.getElementById('stage-title').textContent));
  t('etapa 1: 4 blocos', doc.querySelectorAll('#stage-blocks details.block').length === 4);
  t('etapa 1: 12 atividades', doc.querySelectorAll('#stage-blocks .task input[type=checkbox]').length === 12);
  t('etapa 1: 1 observação não marcável', doc.querySelectorAll('#stage-blocks .task-note').length === 1);
  t('topbar: 3/113 · 2%', doc.getElementById('topbar-progress-text').textContent === '3/113 · 2%');
  t('sidebar: 3 de 113', /3 de 113 atividades/.test(doc.getElementById('overall-count').textContent));
  t('etapa 1: 2 de 12', /2 de 12 atividades/.test(doc.getElementById('stage-progress-text').textContent));
  t('filtro: contagens da etapa', doc.querySelector('[data-count="all"]').textContent === '12' && doc.querySelector('[data-count="pending"]').textContent === '10' && doc.querySelector('[data-count="done"]').textContent === '2');
  t('continua na próxima pendência', /1\.2/.test(doc.getElementById('continue-box').textContent) && /Ubuntu\/WSL/.test(doc.getElementById('continue-box').textContent));
  t('visitante: botão continuar em modo leitura', /Ver tarefa/.test(doc.querySelector('#continue-box .btn-continue').textContent));
  t('visitante: checkboxes desabilitados', [...doc.querySelectorAll('input[type=checkbox]')].every(cb => cb.disabled));
  t('visitante: banner visível', !doc.getElementById('share-banner').hidden);
  t('visitante: banner identifica progresso publicado', doc.getElementById('share-banner').classList.contains('share-banner--owner'));
  t('visitante: banner com nome', /Progresso de Ana/.test(doc.getElementById('share-lead').textContent));
  t('visitante: banner com data', /atualizado em \d{2}\/\d{2}\/\d{4}/.test(doc.getElementById('share-date').textContent));
  t('visitante: sem botão compartilhar', doc.getElementById('share-btn').hidden);
  t('visitante: sem status de salvamento', doc.getElementById('save-status').textContent === '');
  t('visitante: sem sair do snapshot', !doc.getElementById('share-exit'));
  t('visitante: não grava progresso local', vDom.window.localStorage.getItem(PROGRESS_KEY) === null);
  t('visitante: rodapé somente leitura', /somente leitura/.test(doc.getElementById('footer-site').textContent));
  t('URL normalizada com etapa', /etapa=1/.test(vDom.window.location.search));
  t('bloco da próxima pendência aberto', doc.getElementById('bloco-e1-b2').open === true);
  t('bloco concluído fechado por padrão', doc.getElementById('bloco-e1-b1').open === false);

  /* ================= Etapa Azure ================= */
  const azureStore = {
    authenticated: false,
    pushes: [],
    payload: Object.assign({}, PAYLOAD, { tasks: { 'e5-b3-s1': true, 'e5-b3-s2': true } })
  };
  const azureDom = await boot(azureStore, '?etapa=5', config());
  const azureDoc = azureDom.window.document;
  const azureBlocks = azureDoc.getElementById('stage-blocks');
  t('Azure: link direto abre etapa 5', /AZ-900.*AZ-104/.test(azureDoc.getElementById('stage-title').textContent));
  t('Azure: progresso anterior da AZ-900 reaparece na atividade de storage', azureDoc.getElementById('e5-b3-s1').checked);
  t('Azure: conclusão do laboratório não marca o novo estudo conceitual',
    azureDoc.getElementById('e5-b3-s2') === null && !azureDoc.getElementById('e5-b3-s4').checked);
  t('Azure: seis atividades conceituais da AZ-104 e o simulado da AZ-900',
    Array.from(azureBlocks.querySelectorAll('label')).filter(label => label.textContent.startsWith('Conceitos AZ-104')).length === 6 &&
    !/Prática AZ-104|\blabs?\b|laboratórios/.test(azureBlocks.textContent) &&
    /opção no fim de dezembro/.test(azureBlocks.textContent) &&
    /Avaliação de Prática oficial/.test(azureBlocks.textContent));
  const azureStudyLinks = Array.from(azureBlocks.querySelectorAll('.block-learn a'))
    .filter(link => link.closest('.block-learn').textContent.startsWith('Estudo AZ-104'));
  t('Azure: as seis trilhas de administração têm link no bloco correspondente',
    azureStudyLinks.length === 6 &&
    azureStudyLinks[1].href.includes('/az-104-manage-compute-resources/') &&
    azureStudyLinks[5].href.includes('/az-104-manage-identities-governance/'));
  const azureBlockOrder = Array.from(azureBlocks.querySelectorAll('details.block'), block => block.dataset.blockId);
  t('Azure: blocos seguem a ordem dos temas da playlist',
    azureBlockOrder.join(',') === 'e5-b1,e5-b2,e5-b4,e5-b3,e5-b6,e5-b5,e5-b7');
  t('Azure: link da playlist e leituras complementares disponíveis na etapa',
    azureBlocks.querySelector('a[href*="PLGjZwEtPN7j-Q59JYso3L4_yoCjj2syrM"]') !== null &&
    azureBlocks.querySelector('#bloco-e5-b6 a[href*="/describe-monitoring-tools-azure/"]') !== null &&
    azureBlocks.querySelector('#bloco-e5-b5 a[href*="/describe-cost-management-azure/"]') !== null);
  azureDom.window.close();

  /* ================= Sobre / materiais / checkpoint ================= */
  click(doc.querySelector('.view-link[data-view="materials"]'));
  t('materiais: view visível', doc.getElementById('view-materials').hidden === false && doc.getElementById('view-roadmap').hidden === true);
  t('materiais: 15 itens', doc.querySelectorAll('#materials-list .material').length === 15);
  t('materiais: links externos seguros', doc.querySelectorAll('#materials-list a[rel~="noopener"][target="_blank"]').length === 15);
  t('materiais: nav ativa', doc.querySelector('.view-link[data-view="materials"]').getAttribute('aria-current') === 'page');
  t('materiais: URL com view', /view=materials/.test(vDom.window.location.search));

  click(doc.querySelector('.view-link[data-view="about"]'));
  t('sobre: view visível', doc.getElementById('view-about').hidden === false);
  t('sobre: 10 competências', doc.querySelectorAll('#view-about .competency').length === 10);
  t('sobre: como utilizar do PDF', /Não procure o próximo passo/.test(doc.getElementById('view-about').textContent));
  t('sobre: ritmo', /2–3 horas por semana/.test(doc.getElementById('view-about').textContent));

  click(doc.getElementById('checkpoint-nav-link'));
  t('checkpoint: atalho abre etapa relacionada', doc.getElementById('view-roadmap').hidden === false && /Outubro: Redes/.test(doc.getElementById('stage-title').textContent));
  t('checkpoint: competências ficam na etapa', doc.getElementById('ckpt-02') !== null && doc.getElementById('ckpt-03') !== null);
  t('checkpoint: contador independente 1 de 11', doc.getElementById('checkpoint-nav-count').textContent === '1/11');
  t('checkpoint: não soma no geral', /3 de 113/.test(doc.getElementById('overall-count').textContent));
  click(doc.querySelector('.stage-nav-link[data-stage="7"]'));
  t('checkpoint: nota de certificação na etapa final', /AZ-900.*AZ-104/.test(doc.getElementById('stage-blocks').textContent));

  click(doc.getElementById('brand-link'));
  t('marca volta ao Início', doc.getElementById('view-home').hidden === false);
  t('marca limpa etapa e view da URL', !/view=|etapa=/.test(vDom.window.location.search));

  /* ================= Início: stats ================= */
  const hStore = { authenticated: false, pushes: [], payload: PAYLOAD };
  const hDom = await boot(hStore, '', config());
  const hdoc = hDom.window.document;

  t('home é a página padrão', hdoc.getElementById('view-home').hidden === false && hdoc.getElementById('view-roadmap').hidden === true);
  t('home: URL sem etapa/view', !/etapa=|view=/.test(hDom.window.location.search));
  t('home: 3/113 atividades', hdoc.getElementById('home-done').textContent === '3/113');
  t('home: 2%', hdoc.getElementById('home-pct').textContent === '2%');
  t('home: 0/8 etapas', hdoc.getElementById('home-stages').textContent === '0/8');
  t('home: estimativa restante', /54–78 h/.test(hdoc.getElementById('home-time').textContent));
  t('home: contexto do dono', /Progresso de Ana/.test(hdoc.getElementById('home-context').textContent));
  t('home: atualização', /Atualizado em \d{2}\/\d{2}\/\d{4}/.test(hdoc.getElementById('home-updated').textContent));
  t('home: 8 linhas de etapa', hdoc.querySelectorAll('#home-stage-list .stage-row').length === 8);
  t('home: checkpoint 1 de 11', /1 de 11/.test(hdoc.getElementById('home-checkpoint-count').textContent));
  t('home: barra geral em 2%', hdoc.getElementById('home-fill').style.width === '2%');
  t('home: etapa 1 em andamento', hdoc.querySelector('#home-stage-list [data-stage="1"] .stage-row-count').textContent === '2/12' && /Em andamento/.test(hdoc.querySelector('#home-stage-list [data-stage="1"] .stage-row-status').textContent));
  t('home: etapa 3 a fazer', /A fazer/.test(hdoc.querySelector('#home-stage-list [data-stage="3"] .stage-row-status').textContent));
  t('home: próxima atividade', /Ubuntu\/WSL/.test(hdoc.getElementById('home-next').textContent));
  t('home: botão continuar leitura', /Ver tarefa/.test(hdoc.getElementById('home-continue').textContent));

  click(hdoc.getElementById('home-continue'));
  t('home: continuar abre a próxima tarefa', hdoc.getElementById('view-roadmap').hidden === false && hdoc.getElementById('bloco-e1-b2').open === true);
  t('home: continuar foca a tarefa', hdoc.activeElement && hdoc.activeElement.classList.contains('task'));
  click(hdoc.getElementById('brand-link'));
  t('home: marca volta ao Início', hdoc.getElementById('view-home').hidden === false);
  click(hdoc.querySelector('#home-stage-list .stage-row-link[data-stage="2"]'));
  t('home: clique na etapa abre roadmap', hdoc.getElementById('view-roadmap').hidden === false && /Outubro: Redes/.test(hdoc.getElementById('stage-title').textContent));
  click(hdoc.getElementById('brand-link'));
  click(hdoc.getElementById('home-checkpoint-link'));
  t('home: atalho abre competência pendente', hdoc.getElementById('view-roadmap').hidden === false && hdoc.getElementById('ckpt-02') !== null);
  click(hdoc.getElementById('brand-link'));
  hdoc.dispatchEvent(new hDom.window.KeyboardEvent('keydown', { key: '/', bubbles: true }));
  t('home: atalho / abre a busca no roadmap', hdoc.getElementById('view-roadmap').hidden === false && hdoc.activeElement === hdoc.getElementById('search-input'));

  /* ================= Navegação por etapa ================= */
  click(doc.querySelector('.stage-nav-link[data-stage="2"]'));
  t('etapa 2: título', /Outubro: Redes \+ Cisco Packet Tracer/.test(doc.getElementById('stage-title').textContent));
  t('etapa 2: 5 blocos', doc.querySelectorAll('#stage-blocks details.block').length === 5);
  t('etapa 2: nav ativa', doc.querySelector('.stage-nav-link[data-stage="2"]').getAttribute('aria-current') === 'true');
  t('etapa 2: URL', /etapa=2/.test(vDom.window.location.search));
  t('etapa 1: nav inativa', !doc.querySelector('.stage-nav-link[data-stage="1"]').hasAttribute('aria-current'));

  click(doc.querySelector('.stage-nav-link[data-stage="1"]'));
  t('volta para etapa 1', /Setembro: Linux \+ Git/.test(doc.getElementById('stage-title').textContent));

  click(doc.getElementById('toggle-all-blocks'));
  t('expandir tudo: todos abertos', [...doc.querySelectorAll('#stage-blocks details.block')].every(d => d.open));
  t('expandir tudo: rótulo recolher', /Recolher tudo/.test(doc.getElementById('toggle-all-blocks').textContent));
  click(doc.getElementById('toggle-all-blocks'));
  t('recolher tudo: todos fechados', [...doc.querySelectorAll('#stage-blocks details.block')].every(d => !d.open));
  t('recolher tudo: rótulo expandir', /Expandir tudo/.test(doc.getElementById('toggle-all-blocks').textContent));

  /* ================= Filtros ================= */
  click(doc.querySelector('.filter-btn[data-filter="pending"]'));
  t('pendentes: concluída oculta', doc.getElementById('e1-b1-s1').closest('.task').hidden === true);
  t('pendentes: pendente visível', doc.getElementById('e1-b2-s1').closest('.task').hidden === false);
  t('pendentes: bloco concluído oculto', doc.getElementById('bloco-e1-b1').hidden === true);
  t('pendentes: aria-pressed', doc.querySelector('.filter-btn[data-filter="pending"]').getAttribute('aria-pressed') === 'true');

  click(doc.querySelector('.filter-btn[data-filter="done"]'));
  t('concluídas: pendente oculta', doc.getElementById('e1-b2-s1').closest('.task').hidden === true);
  t('concluídas: concluída visível', doc.getElementById('e1-b1-s1').closest('.task').hidden === false);
  t('concluídas: bloco concluído visível', doc.getElementById('bloco-e1-b1').hidden === false);
  t('concluídas: bloco pendente oculto', doc.getElementById('bloco-e1-b2').hidden === true);
  t('concluídas: observação oculta', doc.querySelector('#stage-blocks .task-note').hidden === true);

  click(doc.querySelector('.filter-btn[data-filter="all"]'));
  t('tudo: todas as tarefas visíveis', [...doc.querySelectorAll('#stage-blocks .task')].every(li => !li.hidden));
  t('tudo: todos os blocos visíveis', [...doc.querySelectorAll('#stage-blocks details.block')].every(d => !d.hidden));

  /* ================= Busca ================= */
  typeSearch(vDom, 'VLAN');
  await delay(220);
  t('busca: resultados visíveis', doc.getElementById('search-results').hidden === false && doc.getElementById('stage-blocks').hidden === true);
  t('busca: contagem de resultados', /resultado/.test(doc.querySelector('#search-results .results-count').textContent));
  t('busca: resultados agrupados', doc.querySelectorAll('#search-results .result-item').length > 0);
  t('busca: classe searching', doc.getElementById('view-roadmap').classList.contains('searching'));
  t('busca: botão limpar visível', doc.getElementById('search-clear').hidden === false);

  const firstResult = doc.querySelector('#search-results .result-item');
  click(firstResult);
  t('busca: clique leva à etapa', /Outubro: Redes \+ Cisco Packet Tracer/.test(doc.getElementById('stage-title').textContent));
  t('busca: limpa ao navegar', doc.getElementById('search-input').value === '' && doc.getElementById('search-results').hidden === true);
  t('busca: voltar aos blocos', doc.getElementById('stage-blocks').hidden === false);

  typeSearch(vDom, 'zzzzzz');
  await delay(220);
  t('busca: estado vazio', /Nenhuma atividade encontrada/.test(doc.getElementById('search-results').textContent));
  click(doc.getElementById('search-clear'));
  t('busca: limpar restaura blocos', doc.getElementById('search-results').hidden === true && doc.getElementById('stage-blocks').hidden === false);

  /* ================= Modo foco ================= */
  click(doc.querySelector('.stage-nav-link[data-stage="1"]'));
  click(doc.getElementById('focus-btn'));
  t('foco: classe ativa', doc.getElementById('view-roadmap').classList.contains('focus-mode'));
  t('foco: nota visível', doc.getElementById('focus-note').hidden === false);
  t('foco: aria-pressed', doc.getElementById('focus-btn').getAttribute('aria-pressed') === 'true');
  t('foco: só bloco atual visível', doc.getElementById('bloco-e1-b2').hidden === false && doc.getElementById('bloco-e1-b1').hidden === true);
  t('foco: bloco atual aberto', doc.getElementById('bloco-e1-b2').open === true);
  click(doc.getElementById('focus-exit'));
  t('foco: sair remove classe', !doc.getElementById('view-roadmap').classList.contains('focus-mode'));
  t('foco: nota oculta', doc.getElementById('focus-note').hidden === true);
  t('foco: blocos voltam', doc.getElementById('bloco-e1-b1').hidden === false);

  /* ================= Continuar ================= */
  click(doc.querySelector('#continue-box .btn-continue'));
  t('continuar: abre bloco da pendência', doc.getElementById('bloco-e1-b2').open === true);
  t('continuar: foca a tarefa', doc.activeElement && doc.activeElement.classList.contains('task'));
  t('continuar: permanece na etapa 1', /Setembro: Linux \+ Git/.test(doc.getElementById('stage-title').textContent));

  /* ================= Persistência da interface ================= */
  click(doc.querySelector('.stage-nav-link[data-stage="2"]'));
  click(doc.getElementById('focus-btn'));
  click(doc.querySelector('.filter-btn[data-filter="pending"]'));
  const savedUi = JSON.parse(vDom.window.localStorage.getItem(UI_KEY));
  t('ui: etapa salva', savedUi.activeStage === 2);
  t('ui: foco salvo', savedUi.focus === true);
  t('ui: filtro salvo', savedUi.filter === 'pending');

  const againDom = await boot(
    { authenticated: false, pushes: [], payload: PAYLOAD },
    '?view=roadmap',
    config(),
    { [UI_KEY]: JSON.stringify(savedUi) }
  );
  const againDoc = againDom.window.document;
  t('ui: etapa restaurada', /Outubro: Redes \+ Cisco Packet Tracer/.test(againDoc.getElementById('stage-title').textContent));
  t('ui: foco restaurado', againDoc.getElementById('view-roadmap').classList.contains('focus-mode'));
  t('ui: filtro restaurado', againDoc.querySelector('.filter-btn[data-filter="pending"]').getAttribute('aria-pressed') === 'true');

  const drawerDom = await boot(
    { authenticated: false, pushes: [], payload: PAYLOAD },
    '',
    config(),
    {},
    800
  );
  const drawerDoc = drawerDom.window.document;
  t('mobile continue: oculto na home', drawerDoc.getElementById('mobile-continue').hidden === true);
  click(drawerDoc.querySelector('.stage-nav-link[data-stage="1"]'));
  t('mobile continue: visível no roadmap', drawerDoc.getElementById('mobile-continue').hidden === false);
  click(drawerDoc.querySelector('.view-link[data-view="materials"]'));
  t('mobile continue: oculto em materiais', drawerDoc.getElementById('mobile-continue').hidden === true);
  click(drawerDoc.querySelector('.stage-nav-link[data-stage="1"]'));
  click(drawerDoc.getElementById('menu-btn'));
  t('drawer: abre no mobile', drawerDoc.getElementById('sidebar').classList.contains('is-open') && drawerDoc.getElementById('drawer-overlay').hidden === false);
  t('drawer: aria-expanded', drawerDoc.getElementById('menu-btn').getAttribute('aria-expanded') === 'true');
  click(drawerDoc.getElementById('drawer-overlay'));
  t('drawer: overlay fecha', !drawerDoc.getElementById('sidebar').classList.contains('is-open') && drawerDoc.getElementById('drawer-overlay').hidden === true);
  click(drawerDoc.getElementById('menu-btn'));
  drawerDoc.dispatchEvent(new drawerDom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  t('drawer: Escape fecha', !drawerDoc.getElementById('sidebar').classList.contains('is-open'));
  click(drawerDoc.getElementById('menu-btn'));
  click(drawerDoc.querySelector('.stage-nav-link[data-stage="3"]'));
  t('drawer: selecionar etapa fecha', !drawerDoc.getElementById('sidebar').classList.contains('is-open') && /Novembro: GNS3/.test(drawerDoc.getElementById('stage-title').textContent));

  const openDom = await boot(
    { authenticated: false, pushes: [], payload: PAYLOAD },
    '?etapa=1',
    config(),
    { [UI_KEY]: JSON.stringify({ version: 1, activeStage: 1, openBlocks: { 'e1-b1': true, 'e1-b3': true }, filter: 'all', focus: false }) }
  );
  const openDoc = openDom.window.document;
  t('ui: blocos abertos restaurados', openDoc.getElementById('bloco-e1-b1').open === true && openDoc.getElementById('bloco-e1-b3').open === true);

  /* ================= Edição (sessão no servidor) ================= */
  const eStore = { authenticated: true, pushes: [], payload: PAYLOAD };
  const eDom = await boot(eStore, '?etapa=1', config());
  const edoc = eDom.window.document;

  t('edit: sem credencial na URL', eDom.window.location.hash === '');
  t('edit: checkboxes habilitados', !edoc.getElementById('e1-b1-s1').disabled);
  t('edit: botão compartilhar visível', edoc.getElementById('share-btn').hidden === false);
  t('edit: banner ativo', !edoc.getElementById('edit-banner').hidden && /edit-banner--active/.test(edoc.getElementById('edit-banner').className));
  t('edit: botão sair visível', edoc.getElementById('edit-exit').hidden === false);
  t('edit: carrega progresso do gist', /3 de 113/.test(edoc.getElementById('overall-count').textContent));
  t('edit: rodapé sincronizado', /sincronizado/.test(edoc.getElementById('footer-site').textContent));

  click(edoc.querySelector('.stage-nav-link[data-stage="2"]'));
  t('edit: navegação sem credencial na URL', eDom.window.location.hash === '' && /etapa=2/.test(eDom.window.location.search));
  t('edit: continua editável após navegar', !edoc.getElementById('e2-b1-s1').disabled);
  click(edoc.querySelector('.stage-nav-link[data-stage="1"]'));

  const cb = edoc.getElementById('e1-b2-s1');
  cb.checked = true;
  cb.dispatchEvent(new eDom.window.Event('change', { bubbles: true }));
  t('edit: progresso atualiza na hora', /4 de 113/.test(edoc.getElementById('overall-count').textContent));
  await delay(1500);
  t('edit: envio ao gist registrado', eStore.pushes.length === 1);
  const pushed = eStore.pushes.length ? JSON.parse(eStore.pushes[0].files[FILE].content) : {};
  t('edit: payload enviado contém a marcação', pushed.tasks && pushed.tasks['e1-b2-s1'] === true && pushed.tasks['e1-b1-s1'] === true);
  t('edit: payload com versão/updated', pushed.version === 1 && typeof pushed.updated === 'string');
  t('edit: status salvo', /Salvo/.test(edoc.querySelector('.action-status').textContent));

  click(edoc.querySelector('.stage-nav-link[data-stage="2"]'));
  const ck = edoc.getElementById('ckpt-02');
  ck.checked = true;
  ck.dispatchEvent(new eDom.window.Event('change', { bubbles: true }));
  t('edit: checkpoint não mexe no geral', /4 de 113/.test(edoc.getElementById('overall-count').textContent));

  click(edoc.getElementById('share-btn'));
  const shareUrl = edoc.getElementById('share-btn').dataset.url || '';
  t('share: link com hash', /#s=[A-Za-z0-9_-]+$/.test(shareUrl));
  const shareHash = shareUrl.slice(shareUrl.indexOf('#'));

  click(edoc.getElementById('edit-exit'));
  await delay(50);
  t('edit: sair volta ao modo de visitante', eStore.authenticated === false && edoc.getElementById('login-btn').hidden === false);

  const homeEditStore = { authenticated: true, pushes: [], payload: PAYLOAD };
  const homeEditDom = await boot(homeEditStore, '', config());
  const hedoc = homeEditDom.window.document;
  t('home edit: view Início', hedoc.getElementById('view-home').hidden === false);
  t('home edit: contexto pessoal', /Seu progresso/.test(hedoc.getElementById('home-context').textContent));
  t('home edit: botão continuar edição', /Continuar/.test(hedoc.getElementById('home-continue').textContent));

  /* ================= Sessão anônima e acesso de edição ================= */
  const anonymousDom = await boot({ authenticated: false, pushes: [], payload: PAYLOAD }, '?etapa=1#edit=legacy-secret', config(), { 'cloud-infra-roadmap-token': 'legacy-secret' });
  t('sessão: visitante somente leitura', anonymousDom.window.document.getElementById('e1-b1-s1').disabled);
  t('sessão: fragmento legado removido', anonymousDom.window.location.hash === '');
  t('sessão: botão de login aparece', anonymousDom.window.document.getElementById('login-btn').hidden === false);
  t('sessão: remove token antigo do navegador', anonymousDom.window.localStorage.getItem('cloud-infra-roadmap-token') === null);

  /* ================= Sem configuração ================= */
  const uDom = await boot({ authenticated: false, pushes: [], payload: null }, '?etapa=1', {});
  const udoc = uDom.window.document;
  t('sem config: padrão somente leitura', udoc.getElementById('e1-b1-s1').disabled);
  t('sem config: 0 de 113', /0 de 113/.test(udoc.getElementById('overall-count').textContent));
  t('sem config: banner de progresso público', /Progresso publicado/.test(udoc.getElementById('share-lead').textContent));
  t('sem config: sem botão compartilhar', udoc.getElementById('share-btn').hidden);

  /* ================= Snapshot (#s=) ================= */
  const sStore = { authenticated: false, pushes: [], payload: PAYLOAD };
  const sDom = await boot(sStore, '?etapa=2' + shareHash, config());
  const sdoc = sDom.window.document;
  t('share: banner visível', !sdoc.getElementById('share-banner').hidden);
  t('share: banner identifica instantâneo', sdoc.getElementById('share-banner').classList.contains('share-banner--snapshot'));
  t('share: banner com data', /instantâneo de \d{2}\/\d{2}\/\d{4}/.test(sdoc.getElementById('share-date').textContent));
  t('share: checkboxes desabilitados', [...sdoc.querySelectorAll('input[type=checkbox]')].every(c => c.disabled));
  t('share: replica progresso', /4 de 113/.test(sdoc.getElementById('overall-count').textContent));
  t('share: replica checkpoint', sdoc.getElementById('ckpt-02').checked === true);
  t('share: sem botão compartilhar', sdoc.getElementById('share-btn').hidden);
  t('share: botão sair presente', !!sdoc.getElementById('share-exit'));
  t('share: não grava progresso do visitante', sDom.window.localStorage.getItem(PROGRESS_KEY) === null);

  const bsDom = await boot({ authenticated: false, pushes: [], payload: PAYLOAD }, '?etapa=1#s=zz', config());
  t('share inválido cai em leitura', bsDom.window.document.getElementById('e1-b1-s1').disabled);

  const homeShareDom = await boot(sStore, shareHash, config());
  const hsdoc = homeShareDom.window.document;
  t('home share: view Início', hsdoc.getElementById('view-home').hidden === false);
  t('home share: contexto de instantâneo', /Instantâneo compartilhado/.test(hsdoc.getElementById('home-context').textContent));
  t('home share: stats do snapshot', hsdoc.getElementById('home-done').textContent === '4/113');

  /* ================= URL direta: etapa e view ================= */
  const routeDom = await boot({ authenticated: false, pushes: [], payload: PAYLOAD }, '?etapa=4', config());
  t('rota: abre etapa 4', /Novembro e dezembro: Docker \+ Kubernetes/.test(routeDom.window.document.getElementById('stage-title').textContent));
  t('rota: URL mantém etapa', /etapa=4/.test(routeDom.window.location.search));

  const viewDom = await boot({ authenticated: false, pushes: [], payload: PAYLOAD }, '?view=checkpoint', config());
  t('rota legada: checkpoint abre etapa pendente', /Outubro: Redes/.test(viewDom.window.document.getElementById('stage-title').textContent));
  t('rota legada: view checkpoint removida da URL', !/view=checkpoint/.test(viewDom.window.location.search));

  /* ================= Tudo concluído ================= */
  const doneStore = { authenticated: false, pushes: [], payload: allDonePayload(roadmap) };
  const doneDom = await boot(doneStore, '?etapa=1', config());
  const ddoc = doneDom.window.document;
  t('tudo concluído: 113/113 · 100%', ddoc.getElementById('topbar-progress-text').textContent === '113/113 · 100%');
  t('tudo concluído: mensagem de conclusão', /Roadmap e checkpoint concluídos/.test(ddoc.getElementById('continue-box').textContent));
  t('tudo concluído: filtro pendente vazio', (function () {
    click(ddoc.querySelector('.filter-btn[data-filter="pending"]'));
    return /Nenhuma atividade pendente nesta etapa/.test(ddoc.getElementById('stage-empty').textContent) && ddoc.getElementById('stage-empty').hidden === false;
  })());

  const homeDoneDom = await boot(doneStore, '', config());
  const hddoc = homeDoneDom.window.document;
  t('home concluída: 113/113', hddoc.getElementById('home-done').textContent === '113/113');
  t('home concluída: 100%', hddoc.getElementById('home-pct').textContent === '100%');
  t('home concluída: 7/8 etapas', hddoc.getElementById('home-stages').textContent === '8/8');
  t('home concluída: 0 h restantes', hddoc.getElementById('home-time').textContent === '0 h');
  t('home concluída: revisar checkpoint concluído', /Revisar checkpoint/.test(hddoc.getElementById('home-continue').textContent));

  /* ================= CSS ================= */
  t('css esconde [hidden]', /\[hidden\][^}]*display:\s*none\s*!important/s.test(cssSrc));
  t('css trava overflow-x', /overflow-x:\s*clip/.test(cssSrc));
  t('css modo foco esconde filtros', /\.focus-mode\s+\.filter-group/.test(cssSrc));
  t('css respeita movimento reduzido', /prefers-reduced-motion:\s*reduce/.test(cssSrc));
  t('html com cache-busting', /style\.css\?v=/.test(html) && /script\.js\?v=/.test(html));

  console.log(`\nRESULTADO: ${pass} passou, ${fail} falhou`);
  process.exit(fail ? 1 : 0);
})();
