// Courses page. Content: data/courses.yml, data/resources.yml and data/books-benchmarks.yml

import { $, escapeHtml, link, linkItems, loadData, startPage } from './common.js';

const cell = (links, separator) =>
  links.length ? links.map((item) => link(item.url, item.label)).join(separator) : 'Not a separate topic';

const groupCards = (groups) => groups.map((group) => `
    <article><h3>${escapeHtml(group.group)}</h3><ul>${linkItems(group.links, group.icon)}</ul></article>`).join('');

startPage(async () => {
  const [courses, resources, library] = await Promise.all([
    loadData('courses.yml'),
    loadData('resources.yml'),
    loadData('books-benchmarks.yml'),
  ]);

  $('#course-table').innerHTML = courses.map((row) => `
    <tr>
      <td>${escapeHtml(row.topic)}</td>
      <td>${cell(row.cs224w, '<br>')}</td>
      <td>${cell(row.nslab, ' ')}</td>
    </tr>`).join('');

  $('#videos').innerHTML = groupCards(resources.filter((group) => group.section === 'videos'));
  $('#code').innerHTML = groupCards(resources.filter((group) => group.section === 'code'));
  $('#books').innerHTML = groupCards(library.filter((group) => group.icon === 'book'));
  $('#benchmarks').innerHTML = groupCards(library.filter((group) => group.icon === 'benchmark'));
});
