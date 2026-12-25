// Concepts page. Content: data/concepts.yml and data/properties.yml

import katex from '../vendor/katex/katex.mjs';
import { $, escapeHtml, link, loadData, startPage } from './common.js';
import { startDepthDemo } from './depth-demo.js';

const equation = (latex) => katex.renderToString(latex, { displayMode: true, throwOnError: false });

/** Escapes text and draws the maths written between dollar signs. */
const mathText = (text) => String(text ?? '').split('$').map((part, i) => (
  i % 2 ? katex.renderToString(part, { throwOnError: false }) : escapeHtml(part))).join('');

// Every left side gets the width of the widest one, so the = signs line up down the whole table.
const WIDEST_LEFT = '\\operatorname{diam}(G)';
const alignedEquation = (lines) => equation(`\\begin{aligned}${lines.map((line) => {
  const [left, right] = line.split('&');
  return `\\hphantom{${WIDEST_LEFT}}\\mathllap{${left}}&${right}`;
}).join('\\\\')}\\end{aligned}`);

startPage(async () => {
  startDepthDemo();
  $('#properties-note').innerHTML = mathText($('#properties-note').textContent);

  const [concepts, properties, stages] = await Promise.all([
    loadData('concepts.yml'),
    loadData('properties.yml'),
    loadData('topics.yml'),
  ]);
  const topicName = new Map(stages.flatMap((stage) => stage.topics).map((topic) => [topic.id, topic.name]));

  $('#vocabulary').innerHTML = concepts.map((concept) => `
    <article>
      <h3>${escapeHtml(concept.name)}</h3>
      <p>${mathText(concept.text)}</p>
      ${concept.equation ? `<div class="equation">${equation(concept.equation)}</div>` : ''}
      <p class="hint">Papers: ${link(`papers.html#${concept.topic}`, topicName.get(concept.topic))}</p>
    </article>`).join('');

  $('#properties').innerHTML = properties.map((property) => `
    <tr>
      <td><strong>${escapeHtml(property.name)}</strong><small>${mathText(property.measures)}</small></td>
      <td class="equation">${alignedEquation(property.equation)}</td>
      <td>${mathText(property.example)}</td>
      <td>${mathText(property.why)}</td>
    </tr>`).join('');
});
