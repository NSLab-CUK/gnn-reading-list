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
  try {
    localStorage.setItem(KEY, JSON.stringify([...read]));
  } catch {
    // Private browsing can block storage. The page still works without it.
  }
}
