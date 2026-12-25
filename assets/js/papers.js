// Reading list: search, filters and progress. Content: data/topics.yml and data/papers/

import { $, $$, escapeHtml, link, linkItems, loadLibrary, startPage } from './common.js';
import { exportText, importText, isRead, setRead } from './progress.js';

const RANK = { essential: 1, recommended: 2, optional: 3 };
const LABEL = { essential: 'Essential', recommended: 'Recommended', optional: 'Optional' };
const filters = { text: '', priority: 'all', unread: false };

function paperRow(paper) {
  const fullTitle = paper.title !== paper.name ? `<cite>${escapeHtml(paper.title)}</cite>. ` : '';
  const support = (paper.support ?? []).map((item) => link(item.url, item.label, item.icon)).join('');
  return `<li data-paper="${escapeHtml(paper.id)}">
    <label><input type="checkbox" aria-label="Mark ${escapeHtml(paper.name)} as read"></label>
    <div>
      ${link(paper.link, paper.name)}
      <p>${escapeHtml(paper.note)}</p>
      <p class="hint">${fullTitle}${escapeHtml(paper.authors)}, ${escapeHtml(paper.venue)}</p>
      ${support ? `<p class="support">${support}</p>` : ''}
    </div>
    <span class="priority ${paper.priority}">${LABEL[paper.priority]}</span>
  </li>`;
}

/** Links to the topics to learn first, and to those whose ideas are used. */
function relatedTopics(topic, topicById) {
  const list = (label, reasons) => {
    const links = Object.entries(reasons ?? {}).map(([id, why]) =>
      `<a href="#${id}" title="${escapeHtml(why)}">${escapeHtml(topicById.get(id).name)}</a>`).join(', ');
    return links && `<p class="hint">${label}: ${links}</p>`;
  };
  return list('Learn first', topic.needs) + list('Also uses ideas from', topic.uses);
}

function topicBlock(topic, papers, topicById) {
  const rows = papers
    .filter((paper) => paper.topic === topic.id)
    .sort((a, b) => RANK[a.priority] - RANK[b.priority])
    .map(paperRow).join('');
  return `<section class="topic" id="${topic.id}">
    <div>
      <h3>${escapeHtml(topic.name)}</h3>
      <p>${escapeHtml(topic.about)}</p>
      ${relatedTopics(topic, topicById)}
      <ul class="materials">${linkItems(topic.materials)}</ul>
    </div>
    <ul class="papers">${rows}</ul>
  </section>`;
}

function drawList({ stages, papers, topicById }) {
  $('#paper-list').innerHTML = stages.map((stage, index) => `
    <section class="stage" id="stage-${index + 1}">
      <h2>${escapeHtml(stage.name)}</h2>
      <p>${escapeHtml(stage.goal)}</p>
      ${stage.topics.map((topic) => topicBlock(topic, papers, topicById)).join('')}
    </section>`).join('');

  $('#toc').innerHTML = `<ul>${stages.map((stage, index) => `
    <li><a href="#stage-${index + 1}">${escapeHtml(stage.name)}</a>
      <ul>${stage.topics.map((topic) => `<li><a href="#${topic.id}">${escapeHtml(topic.name)}</a></li>`).join('')}</ul>
    </li>`).join('')}</ul>`;

  $('#topic-jump').insertAdjacentHTML('beforeend', stages.map((stage) => `
    <optgroup label="${escapeHtml(stage.name)}">
      ${stage.topics.map((topic) => `<option value="${topic.id}">${escapeHtml(topic.name)}</option>`).join('')}
    </optgroup>`).join(''));
}

/** Marks the stage and topic at the top of the window in the table of contents. */
function markPosition() {
  const topics = $$('.topic:not([hidden])');
  const passed = topics.filter((topic) => topic.getBoundingClientRect().top <= 160);
  const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  const topic = (atEnd && window.scrollY > 0 ? topics : passed).at(-1) ?? topics[0];
  const current = topic ? [topic.id, topic.closest('.stage').id] : [];
  for (const item of $$('#toc a')) {
    if (current.includes(item.hash.slice(1))) item.setAttribute('aria-current', 'true');
    else item.removeAttribute('aria-current');
  }
}

function matches(paper, topic) {
  if (filters.priority !== 'all' && paper.priority !== filters.priority) return false;
  if (filters.unread && isRead(paper.id)) return false;
  const text = [paper.name, paper.title, paper.authors, paper.venue, paper.note, topic.name].join(' ').toLowerCase();
  return filters.text.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

function showProgress(papers) {
  const count = (list) => ({ done: list.filter((paper) => isRead(paper.id)).length, all: list.length });
  const fill = (bar, { done, all }) => Object.assign(bar, { max: all, value: done });

  const total = count(papers);
  $('#progress-text').innerHTML = `<b>${total.done} of ${total.all}</b> papers read (${Math.floor((100 * total.done) / total.all)}%)`;
  fill($('#progress-bar'), total);
  $('#export').disabled = total.done === 0;

  for (const priority of Object.keys(LABEL)) {
    const part = count(papers.filter((paper) => paper.priority === priority));
    const button = $(`button[data-priority="${priority}"]`);
    button.querySelector('b').textContent = `${part.done} of ${part.all} read`;
    fill(button.querySelector('progress'), part);
  }
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function applyFilters(library) {
  let shown = 0;
  for (const row of $$('[data-paper]')) {
    const paper = library.paperById.get(row.dataset.paper);
    row.hidden = !matches(paper, library.topicById.get(paper.topic));
    row.classList.toggle('done', isRead(paper.id));
    row.querySelector('input').checked = isRead(paper.id);
    if (!row.hidden) shown += 1;
  }
  // Hide a topic or a stage when nothing inside it matches.
  for (const block of $$('.topic, .stage')) block.hidden = !block.querySelector('[data-paper]:not([hidden])');
  for (const item of $$('#toc a')) item.parentElement.hidden = document.getElementById(item.hash.slice(1)).hidden;
  markPosition();

  for (const button of $$('[data-priority]')) button.setAttribute('aria-pressed', button.dataset.priority === filters.priority);
  $('#unread').setAttribute('aria-pressed', filters.unread);

  showProgress(library.papers);
  $('#count').textContent = shown
    ? `Showing ${shown} of ${library.papers.length} papers.`
    : 'Nothing matches. Clear the search or choose All.';
}

function clearFilters() {
  Object.assign(filters, { text: '', priority: 'all', unread: false });
  $('#search').value = '';
}

startPage(async () => {
  const library = await loadLibrary();
  drawList(library);

  /** Opens the topic or stage named in the address, for example papers.html#over-smoothing. */
  const openTopic = () => {
    const id = location.hash.slice(1);
    const block = id && document.getElementById(id);
    if (!block || !block.matches('.topic, .stage')) return;
    clearFilters();
    applyFilters(library);
    block.scrollIntoView();
  };

  $('#search').addEventListener('input', (event) => {
    filters.text = event.target.value.trim();
    applyFilters(library);
  });
  $('#filters').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.id === 'unread') filters.unread = !filters.unread;
    // A second click on the same priority shows all papers again.
    else filters.priority = button.dataset.priority === filters.priority ? 'all' : button.dataset.priority;
    applyFilters(library);
  });
  $('#topic-jump').addEventListener('change', (event) => {
    const id = event.target.value;
    event.target.value = '';
    if (location.hash === `#${id}`) openTopic();
    else location.hash = id;
  });
  $('#paper-list').addEventListener('change', (event) => {
    setRead(event.target.closest('[data-paper]').dataset.paper, event.target.checked);
    applyFilters(library);
  });
  $('#export').addEventListener('click', () => {
    download(`gnn-reading-list-${new Date().toISOString().slice(0, 10)}.json`, exportText(library.papers));
    $('#progress-note').textContent = 'Exported. Use Import to load this file in another browser.';
  });
  $('#import').addEventListener('click', () => $('#import-file').click());
  $('#import-file').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    try {
      const { added, already, unknown } = importText(await file.text(), library.papers);
      $('#progress-note').textContent = `Imported. Newly marked as read: ${added}. Already marked: ${already}.${unknown ? ` Not in this list: ${unknown}.` : ''}`;
    } catch (error) {
      $('#progress-note').textContent = error.message;
    }
    event.target.value = ''; // so that the same file can be chosen again
    applyFilters(library);
  });
  // The table of contents only moves the page, so the chosen filters stay on.
  $('#toc').addEventListener('click', (event) => {
    const item = event.target.closest('a');
    if (!item) return;
    event.preventDefault();
    history.replaceState(null, '', item.hash);
    document.getElementById(item.hash.slice(1)).scrollIntoView();
    markPosition();
  });
  window.addEventListener('scroll', markPosition, { passive: true });
  window.addEventListener('resize', markPosition);
  window.addEventListener('hashchange', openTopic);

  applyFilters(library);
  openTopic();
});
