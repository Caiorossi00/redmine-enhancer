// ==UserScript==
// @name         Redmine Enhancer
// @namespace    https://github.com/Caiorossi00/redmine-enhancer
// @version      1.2.0
// @description  Melhorias na página Minhas tarefas do Redmine
// @match        */redmine/my/page*
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  const CACHE_KEY = 'redmine-enhancer:tasks';
  const SORT_KEY = 'redmine-enhancer:sort';
  const CACHE_TTL_MS = 10 * 60 * 1000;
  const MAX_CONCURRENT_REQUESTS = 5;
  const LOADING_TEXT = '…';
  const EMPTY_TEXT = '-';

  const STATUS_CLASSES = {
    'aguardando desenvolvimento': 'status-waiting-dev',
    'em desenvolvimento': 'status-info',
    'aguardando back-end': 'status-waiting-backend',
    'aguardando front-end': 'status-waiting-frontend',
    'aguardando analise dba': 'status-waiting-dba',
    'aguardando liberacao p/ testes': 'status-waiting-release',
    'aguardando teste': 'status-waiting-test',
    'aguardando finalizacao': 'status-waiting-finish',
  };

  function getTasks() {
    const container = document.querySelector('.mypage-box');
    const table = container?.querySelector('table.list.issues');

    if (!table) {
      console.log('[Redmine Enhancer] Tabela não encontrada');
      return [];
    }

    const rows = [...table.querySelectorAll('tbody tr.issue')];

    return rows.map((row) => {
      const subject = row.querySelector('.subject');
      const link = subject?.querySelector('a');

      return {
        row,
        id: Number(row.id.replace('issue-', '')),
        project: row.querySelector('.project')?.textContent.trim(),
        tracker: row.querySelector('.tracker')?.textContent.trim(),
        subject: link?.textContent.trim(),
        status: subject?.textContent
          .replace(link?.textContent || '', '')
          .trim()
          .replace(/^\(|\)$/g, ''),
        url: link?.href,
      };
    });
  }

  async function getTaskDetails(url) {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Erro ao consultar ${url}: ${response.status}`);
    }

    const html = await response.text();
    const documentPage = new DOMParser().parseFromString(html, 'text/html');

    const subject = documentPage.querySelector('.subject h3');
    const priority = documentPage.querySelector('td.priority');
    const startDate = documentPage.querySelector('td.start-date');

    if (!subject && !priority && !startDate) {
      throw new Error(`Dados da tarefa não encontrados em ${url}`);
    }

    return {
      subject: subject?.textContent.trim(),
      priority: priority?.textContent.trim(),
      startDate: startDate?.textContent.trim(),
    };
  }

  function readCache() {
    try {
      return JSON.parse(sessionStorage.getItem(CACHE_KEY)) || {};
    } catch {
      return {};
    }
  }

  function writeCache(cache) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (error) {
      console.warn('[Redmine Enhancer] Não foi possível salvar o cache:', error);
    }
  }

  function readSort() {
    try {
      return JSON.parse(localStorage.getItem(SORT_KEY));
    } catch {
      return null;
    }
  }

  function writeSort(sort) {
    try {
      localStorage.setItem(SORT_KEY, JSON.stringify(sort));
    } catch (error) {
      console.warn('[Redmine Enhancer] Não foi possível salvar a ordenação:', error);
    }
  }

  function isCacheValid(entry, task) {
    return (
      Boolean(entry) && entry.status === task.status && Date.now() - entry.savedAt < CACHE_TTL_MS
    );
  }

  async function loadTasks(tasks, { ignoreCache = false } = {}) {
    const storedCache = readCache();
    const cache = {};
    const pending = [];

    tasks.forEach((task) => {
      const entry = storedCache[task.id];

      if (!ignoreCache && isCacheValid(entry, task)) {
        cache[task.id] = entry;
        renderTaskDetails(task, entry.details);
      } else {
        pending.push(task);
      }
    });

    writeCache(cache);

    async function worker() {
      while (pending.length > 0) {
        const task = pending.shift();

        try {
          const details = await getTaskDetails(task.url);

          renderTaskDetails(task, details);
          cache[task.id] = { status: task.status, savedAt: Date.now(), details };
          writeCache(cache);
        } catch (error) {
          console.error(`[Redmine Enhancer] Erro na tarefa ${task.id}:`, error);
          renderTaskError(task);
        }
      }
    }

    await Promise.all(Array.from({ length: MAX_CONCURRENT_REQUESTS }, worker));
  }

  function renderTaskDetails(task, details) {
    const { row } = task;
    const subjectCell = row.querySelector('td.subject');
    const subjectLink = subjectCell?.querySelector('a');

    if (subjectLink && details.subject) {
      subjectLink.textContent = details.subject;

      [...subjectCell.childNodes].forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          node.remove();
        }
      });
    }

    const priorityIndicator = document.createElement('span');
    priorityIndicator.className = `priority-indicator ${getPriorityClass(details.priority)}`;

    row
      .querySelector('td.priority-column')
      .replaceChildren(priorityIndicator, details.priority || EMPTY_TEXT);
    row.querySelector('td.start-date-column').textContent = details.startDate || EMPTY_TEXT;
  }

  function renderTaskError(task) {
    task.row.querySelectorAll('td.priority-column, td.start-date-column').forEach((cell) => {
      if (cell.textContent === LOADING_TEXT) {
        cell.textContent = EMPTY_TEXT;
        cell.title = 'Não foi possível carregar os dados desta tarefa';
      }
    });
  }

  function addStyles() {
    const style = document.createElement('style');

    style.textContent = `
        .mypage-box table.list.issues {
          width: 100%;
          table-layout: auto;
          border-collapse: separate;
          border-spacing: 0;
        }

        .mypage-box table.list.issues th,
        .mypage-box table.list.issues td {
          padding: 12px 14px;
          vertical-align: middle;
        }

        .mypage-box table.list.issues thead th {
          font-weight: 600;
        }

        .mypage-box table.list.issues tbody tr {
          transition: background-color 0.15s ease;
        }

        .mypage-box table.list.issues tbody tr:hover {
          background-color: #f1f5f9;
        }

        .mypage-box table.list.issues td.subject {
          width: 450px;
          min-width: 450px;
          max-width: 450px;
          white-space: normal;
          overflow-wrap: anywhere;
          line-height: 1.5;
        }

        .mypage-box table.list.issues td.subject a {
          white-space: normal;
          font-weight: 500;
        }

        .mypage-box table.list.issues th.priority-column,
        .mypage-box table.list.issues td.priority-column,
        .mypage-box table.list.issues th.status-column,
        .mypage-box table.list.issues td.status-column,
        .mypage-box table.list.issues th.start-date-column,
        .mypage-box table.list.issues td.start-date-column,
        .mypage-box table.list.issues th.id,
        .mypage-box table.list.issues td.id,
        .mypage-box table.list.issues th.project,
        .mypage-box table.list.issues td.project,
        .mypage-box table.list.issues th.tracker,
        .mypage-box table.list.issues td.tracker {
          width: 1%;
          white-space: nowrap;
        }

        .priority-indicator {
          display: inline-block;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          margin-right: 8px;
        }

        .priority-high {
          background-color: #dc2626;
        }

        .priority-normal {
          background-color: #2563eb;
        }

        .priority-low {
          background-color: #16a34a;
        }

        .status-badge {
          display: inline-block;
          padding: 4px 9px;
          border-radius: 5px;
          font-size: 12px;
          font-weight: 500;
          white-space: nowrap;
        }

        .status-success {
          background-color: #dcfce7;
          color: #166534;
        }

        .status-warning {
          background-color: #fef3c7;
          color: #92400e;
        }

        .status-info {
          background-color: #dbeafe;
          color: #1e40af;
        }

        .status-danger {
          background-color: #fee2e2;
          color: #991b1b;
        }

        .status-default {
          background-color: #f1f5f9;
          color: #475569;
        }

        .status-waiting-dev {
          background-color: #facc15;
          color: #422006;
        }

        .status-waiting-backend {
          background-color:rgb(136, 93, 210);
          color: #ffffff;
        }

        .status-waiting-frontend {
          background-color: #db2777;
          color: #ffffff;
        }

        .status-waiting-dba {
          background-color: #c2410c;
          color: #ffffff;
        }

        .status-waiting-release {
          background-color: #22d3ee;
          color: #083344;
        }

        .status-waiting-test {
          background-color: #a3e635;
          color: #1a2e05;
        }

        .status-waiting-finish {
          background-color:rgb(47, 166, 91);
          color: #ffffff;
        }

        .start-date-column {
          white-space: nowrap;
          color: #64748b;
          font-size: 13px;
        }

        .enhancer-refresh {
          margin-bottom: 8px;
          cursor: pointer;
        }

        .enhancer-refresh:disabled {
          cursor: default;
          opacity: 0.6;
        }

        .mypage-box table.list.issues th.sortable {
          cursor: pointer;
          user-select: none;
          white-space: nowrap;
        }

        .mypage-box table.list.issues th.sortable::after {
          content: ' ↕';
          color: #94a3b8;
          font-size: 11px;
        }

        .mypage-box table.list.issues th.sortable[data-sort-direction="asc"]::after {
          content: ' ↑';
          color: #000000;
        }

        .mypage-box table.list.issues th.sortable[data-sort-direction="desc"]::after {
          content: ' ↓';
          color: #000000;
        }
      `;

    document.head.appendChild(style);
  }

  function normalizeText(text) {
    return (text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function getStatusClass(status) {
    const knownClass = STATUS_CLASSES[normalizeText(status)];

    if (knownClass) {
      return knownClass;
    }

    const value = status?.toLowerCase() || '';

    if (
      value.includes('concluído') ||
      value.includes('concluido') ||
      value.includes('fechado') ||
      value.includes('finalizado')
    ) {
      return 'status-success';
    }

    if (value.includes('aguardando') || value.includes('pendente')) {
      return 'status-warning';
    }

    if (value.includes('andamento') || value.includes('desenvolvimento')) {
      return 'status-info';
    }

    if (value.includes('cancelado') || value.includes('rejeitado') || value.includes('impedido')) {
      return 'status-danger';
    }

    return 'status-default';
  }

  function getPriorityClass(priority) {
    const value = priority?.toLowerCase() || '';

    if (value.includes('alta') || value.includes('urgente') || value.includes('imediata')) {
      return 'priority-high';
    }

    if (value.includes('baixa')) {
      return 'priority-low';
    }

    return 'priority-normal';
  }

  function buildTableUI(tasks) {
    const table = document.querySelector('.mypage-box table.list.issues');
    const headerRow = table?.querySelector('thead tr');

    if (!table || !headerRow || headerRow.querySelector('.enhancer-column')) {
      return null;
    }

    const columns = [
      { label: 'Prioridade', className: 'priority-column' },
      { label: 'Status', className: 'status-column' },
      { label: 'Início', className: 'start-date-column' },
    ];

    columns.forEach((column) => {
      const th = document.createElement('th');
      th.textContent = column.label;
      th.className = `enhancer-column ${column.className}`;

      if (column.className === 'priority-column') {
        headerRow.insertBefore(th, headerRow.firstChild);
      } else {
        headerRow.appendChild(th);
      }
    });

    tasks.forEach((task) => {
      const { row } = task;

      const priorityCell = document.createElement('td');
      priorityCell.className = 'priority-column';
      priorityCell.textContent = LOADING_TEXT;

      const statusCell = document.createElement('td');
      statusCell.className = 'status-column';

      const statusBadge = document.createElement('span');
      statusBadge.className = `status-badge ${getStatusClass(task.status)}`;
      statusBadge.textContent = task.status || EMPTY_TEXT;
      statusCell.appendChild(statusBadge);

      const startDateCell = document.createElement('td');
      startDateCell.className = 'start-date-column';
      startDateCell.textContent = LOADING_TEXT;

      row.insertBefore(priorityCell, row.firstChild);
      row.append(statusCell, startDateCell);
    });

    return enableTableSorting(table, headerRow);
  }

  function addRefreshButton(onRefresh) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'enhancer-refresh';
    button.title = 'Buscar novamente os dados das tarefas, ignorando o cache';
    button.addEventListener('click', onRefresh);

    document.querySelector('.mypage-box table.list.issues').before(button);

    return button;
  }

  function enableTableSorting(table, headerRow) {
    const headers = [...headerRow.querySelectorAll('th')];
    const tbody = table.querySelector('tbody');

    if (!tbody) {
      return () => {};
    }

    const priorityOrder = {
      baixa: 1,
      normal: 2,
      alta: 3,
      urgente: 4,
      imediata: 5,
    };

    function getCellValue(row, index) {
      const value = row.cells[index]?.textContent.trim() || '';

      return value === EMPTY_TEXT || value === LOADING_TEXT ? '' : value;
    }

    function compareValues(a, b, header, direction) {
      const valueA = a.trim();
      const valueB = b.trim();

      if (!valueA && !valueB) return 0;
      if (!valueA) return 1;
      if (!valueB) return -1;

      const columnClass = header.className;

      if (columnClass.includes('priority-column')) {
        const priorityA = priorityOrder[valueA.toLowerCase()];
        const priorityB = priorityOrder[valueB.toLowerCase()];

        if (priorityA !== undefined && priorityB !== undefined) {
          return (priorityA - priorityB) * direction;
        }
      }

      if (columnClass.includes('start-date-column')) {
        const parseDate = (value) => {
          const [day, month, year] = value.split('/').map(Number);
          return new Date(year, month - 1, day).getTime();
        };

        return (parseDate(valueA) - parseDate(valueB)) * direction;
      }

      if (header.classList.contains('id')) {
        return (Number(valueA) - Number(valueB)) * direction;
      }

      return (
        valueA.localeCompare(valueB, 'pt-BR', {
          numeric: true,
          sensitivity: 'base',
        }) * direction
      );
    }

    function applySort() {
      const columnIndex = headers.findIndex((item) => item.dataset.sortDirection);

      if (columnIndex === -1) {
        return;
      }

      const header = headers[columnIndex];
      const direction = header.dataset.sortDirection === 'asc' ? 1 : -1;

      [...tbody.querySelectorAll('tr.issue')]
        .map((row, index) => ({ row, index, value: getCellValue(row, columnIndex) }))
        .sort((a, b) => compareValues(a.value, b.value, header, direction) || a.index - b.index)
        .forEach(({ row }) => tbody.appendChild(row));
    }

    const savedSort = readSort();

    headers.forEach((header) => {
      const columnKey = ['priority-column', 'id', 'status-column', 'start-date-column'].find(
        (className) => header.classList.contains(className),
      );

      if (!columnKey) {
        return;
      }

      header.classList.add('sortable');
      header.title = 'Clique para ordenar';

      if (savedSort?.column === columnKey && ['asc', 'desc'].includes(savedSort.direction)) {
        header.dataset.sortDirection = savedSort.direction;
      }

      header.addEventListener('click', (event) => {
        event.preventDefault();

        const directionName = header.dataset.sortDirection === 'asc' ? 'desc' : 'asc';

        headers.forEach((item) => {
          delete item.dataset.sortDirection;
        });

        header.dataset.sortDirection = directionName;
        writeSort({ column: columnKey, direction: directionName });
        applySort();
      });
    });

    applySort();

    return applySort;
  }

  async function init() {
    const tasks = getTasks();

    if (tasks.length === 0) {
      return;
    }

    addStyles();

    const applySort = buildTableUI(tasks);

    if (!applySort) {
      return;
    }

    async function load(options) {
      refreshButton.disabled = true;
      refreshButton.textContent = 'Carregando…';

      await loadTasks(tasks, options);
      applySort();

      refreshButton.disabled = false;
      refreshButton.textContent = '↻ Atualizar';
    }

    const refreshButton = addRefreshButton(() => load({ ignoreCache: true }));

    await load();
  }

  init();
})();
