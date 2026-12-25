// Remembers which papers the visitor has read. Saved in the visitor's own browser only.

const KEY = 'gnn-roadmap-read';

function load() {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
  } catch {
    return new Set();
  }
}

const read = load();

export const isRead = (id) => read.has(id);

export function setRead(id, value) {
  if (value) read.add(id);
  else read.delete(id);
  save();
}

/** The text of an export file. Titles are only there to make the file readable. */
export function exportText(papers) {
  const list = papers.filter((paper) => isRead(paper.id)).map(({ id, title }) => ({ id, title }));
  return JSON.stringify({ about: 'GNN Reading List: papers marked as read', exported: new Date().toISOString(), read: list }, null, 2);
}

/** Marks the papers of an export file as read. Papers that are already marked stay marked. */
export function importText(text, papers) {
  let items;
  try {
    items = JSON.parse(text).read;
  } catch {
    items = null;
  }
  if (!Array.isArray(items)) throw new Error('This file is not an export from the GNN Reading List. Nothing was changed.');
  const known = new Set(papers.map((paper) => paper.id));
  const ids = [...new Set(items.map((item) => item?.id))];
  const found = ids.filter((id) => known.has(id));
  const added = found.filter((id) => !isRead(id));
  for (const id of added) read.add(id);
  save();
  return { added: added.length, already: found.length - added.length, unknown: ids.length - found.length };
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify([...read]));
  } catch {
    // Private browsing can block storage. The page still works without it.
  }
}
