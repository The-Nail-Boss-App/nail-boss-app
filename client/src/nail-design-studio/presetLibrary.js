import { layoutKey, templateSettings } from './presentation';

function validate(entries, single, requireIds = true) {
  if (!Array.isArray(entries) || entries.some(item => !item || typeof item.name !== 'string' ||
      !templateSettings(item.settings, single) ||
      (requireIds && (typeof item.id !== 'string' || !item.id))) ||
      (requireIds && new Set(entries.map(item => item.id)).size !== entries.length)) {
    throw new Error('Invalid saved layouts');
  }
  return entries;
}

function legacyEntries(source, single) {
  const [v1, v2] = source;
  if (v2 !== null) return validate(JSON.parse(v2), single);
  return validate(JSON.parse(v1 ?? '[]'), single, false)
    .map(item => ({ ...item, id: item.id ?? crypto.randomUUID() }));
}

function openLibrary() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open('anitaset-layouts', 1);
    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(new Error('Close other tabs and retry'));
    };
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = () => {
      if (blocked) request.transaction.abort();
      else request.result.createObjectStore('libraries');
    };
    request.onsuccess = () => {
      if (blocked) request.result.close();
      else resolve(request.result);
    };
  });
}

// All decisions use the latest committed scope in one read/write transaction.
// Only the completed transaction may change the visible library or clear a draft.
function transact(db, single, key, marker, action) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('libraries', navigator.locks ? 'readwrite' : 'readonly');
    const store = tx.objectStore('libraries');
    const request = store.get(key);
    let result, failure;
    tx.onabort = () => reject(failure || tx.error);
    tx.oncomplete = () => resolve(result);
    request.onsuccess = () => {
      try {
        const source = [localStorage.getItem(layoutKey(single)), localStorage.getItem(key)];
        let record = request.result;
        if (record === undefined) {
          // The marker protects against accidentally re-importing deleted
          // layouts after a missing database. Never initialize on mutation.
          if (action || localStorage.getItem(marker) !== null) throw new Error('Missing library');
          record = { source, entries: legacyEntries(source, single) };
          validate(record.entries, single);
          if (navigator.locks) store.add(record, key);
        }
        const { entries, source: imported } = record;
        validate(entries, single);
        if (!Array.isArray(imported) || imported.length !== 2 ||
            imported.some(value => value !== null && typeof value !== 'string')) throw new Error('Invalid import');
        result = { entries };
        if (source.some((value, i) => value !== imported[i])) {
          if (!action?.review || action.review.some((value, i) => value !== source[i])) {
            const older = legacyEntries(source, single);
            if (source[0] !== imported[0] && source[0] !== null && source[1] !== null) {
              older.push(...legacyEntries([source[0], null], single));
            }
            result.conflict = { source, older };
            return;
          }
          store.put({ entries, source }, key);
          return;
        }
        if (!action || action.review) return;
        if (action.target && !entries.some(item => item.id === action.target.id)) {
          result.notice = 'That layout changed. Review the current list before deleting.';
          return;
        }
        if (!action.target && entries.some(item => item.name.toLowerCase() === action.label.toLowerCase())) {
          result.notice = 'That name is in use. Choose another name to keep both layouts.';
          return;
        }
        result.entries = action.target ? entries.filter(item => item.id !== action.target.id)
          : [...entries, { id: crypto.randomUUID(), name: action.label, settings: action.settings }];
        validate(result.entries, single);
        store.put({ entries: result.entries, source }, key);
        result.changed = true;
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
  });
}

export function presetLibrary(single, action) {
  const key = layoutKey(single).replace('.v1', '.v2');
  const marker = key + '.indexed';
  const run = async () => {
    if (action && (!navigator.locks || localStorage.getItem(marker) !== '1')) throw new Error('Reload layouts');
    const db = await openLibrary();
    try {
      const result = await transact(db, single, key, marker, action);
      // Publish the marker after import and before enabling any edits.
      if (!action && navigator.locks && localStorage.getItem(marker) !== '1') localStorage.setItem(marker, '1');
      return result;
    } finally { db.close(); }
  };
  return navigator.locks ? navigator.locks.request(key, run) : run();
}
