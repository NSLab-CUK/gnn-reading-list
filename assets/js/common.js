// Shared by every page: loading YAML, building links, and drawing the header and footer.

import yaml from '../vendor/js-yaml.mjs';

export const $ = (selector) => document.querySelector(selector);
export const $$ = (selector) => [...document.querySelectorAll(selector)];

/** Makes text from the data files safe to place inside HTML. */
export const escapeHtml = (text) =>
  String(text ?? '').replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

let shortcuts = {};

/** Replaces a shortcut such as {cs224w} with its address from data/site.yml. */
const expandUrl = (url) =>
  String(url).replace(/^\{(\w+)\}/, (match, name) => shortcuts[name] ?? match);

const isYouTube = (url) => /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(url);

const isSlides = (url) => /slides.*\.pdf$/i.test(url);

const isColab = (url) => url.startsWith('https://colab.research.google.com/');

const isCode = (url) => /^https:\/\/(github\.com|git\.rwth-aachen\.de)\//.test(url);

// The course schedule page is where NSLab lists all its assignments.
const isAssignment = (url) => /\/(assignments|homework|schedule)\//.test(url);

/** Links to other websites open in a new tab. Links inside this site do not. */
const newTab = (url) => (/^https?:/.test(url) ? ' target="_blank" rel="noopener"' : '');

/** Links to YouTube, slide files, Colab notebooks, code repositories and assignments get a class, which adds an icon in site.css.
    icon (such as book or benchmark) comes from the data files and replaces that choice. */
export const link = (url, label, icon) => {
  const address = expandUrl(url);
  const kind = icon ? escapeHtml(icon) : isYouTube(address) ? 'video' : isSlides(address) ? 'slides' : isColab(address) ? 'colab' : isCode(address) ? 'code' : isAssignment(address) ? 'assignment' : '';
  return `<a${kind ? ` class="${kind}"` : ''} href="${escapeHtml(address)}"${newTab(address)}>${escapeHtml(label)}</a>`;
};

/** Turns a list of {label, url, icon, note} into list items. icon and note are optional. icon can be given once for the whole list. */
export const linkItems = (links, icon) =>
  (links ?? []).map((item) => `<li>${link(item.url, item.label, item.icon ?? icon)}${item.note ? `<small>${escapeHtml(item.note)}</small>` : ''}</li>`).join('');

export async function loadData(file) {
  const response = await fetch(`data/${file}`);
  if (!response.ok) throw new Error(`data/${file} could not be loaded (${response.status}).`);
  try {
    return yaml.load(await response.text());
  } catch (error) {
    throw new Error(`data/${file} has a YAML mistake. ${error.message}`);
  }
}

/** Loads topics.yml and every paper file, and joins them. */
export async function loadLibrary() {
  const stages = await loadData('topics.yml');
  const lists = await Promise.all(stages.map((stage) => loadData(`papers/${stage.papers_file}`)));
  const papers = lists.flat();
  const topics = stages.flatMap((stage) => stage.topics);
  return {
    stages,
    papers,
    topics,
    paperById: new Map(papers.map((paper) => [paper.id, paper])),
    topicById: new Map(topics.map((topic) => [topic.id, topic])),
  };
}

/** Turns a list of paper ids into list items that link to the papers. */
export const paperItems = (ids, library) =>
  ids.map((id) => {
    const paper = library.paperById.get(id);
    return paper ? `<li>${link(paper.link, paper.name)}</li>` : `<li>Unknown paper id: ${escapeHtml(id)}</li>`;
  }).join('');

function drawHeader(site) {
  const current = location.pathname.split('/').pop() || 'index.html';
  const menu = site.menu.map((item) => {
    const active = item.page === current || item.page === `${current}.html`;
    return `<li><a href="${item.page}"${active ? ' aria-current="page"' : ''}>${escapeHtml(item.label)}</a></li>`;
  }).join('');
  $('#site-header').innerHTML = `
    <div class="header-inner">
      <a class="logo" href="${escapeHtml(site.logo_link)}"${newTab(site.logo_link)}><img src="${site.logo}" alt="${escapeHtml(site.logo_alt)}" width="1200" height="270"></a>
      <nav aria-label="Main menu"><ul>${menu}</ul></nav>
    </div>`;
}

function drawFooter(site) {
  const repo = site.repository;
  const repoLinks = repo
    ? `<p>${link(`${repo}/issues/new`, 'Suggest a paper')} · ${link(repo, 'Edit this site')}</p>`
    : '';
  $('#site-footer').innerHTML = `
    <div class="wrap">
      <p>${escapeHtml(site.footer)}</p>
      ${repoLinks}
    </div>`;
}

/** Every page calls this once. It draws the frame, then runs the page's own function. */
export async function startPage(drawPage) {
  try {
    const site = await loadData('site.yml');
    shortcuts = site.url_shortcuts ?? {};
    drawHeader(site);
    drawFooter(site);
    await drawPage(site);
  } catch (error) {
    console.error(error);
    const box = document.createElement('p');
    box.className = 'error';
    box.textContent = error.message;
    $('main').prepend(box);
  }
}
