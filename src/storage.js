// Keeps the cafe on this device, and moves it in and out as a file.

const KEY = 'cat-cafe:cafe';

export function loadSaved() {
  try {
    const text = localStorage.getItem(KEY);
    return text ? JSON.parse(text) : null;
  } catch { return null; }
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}

// Used before a cafe that will not open is replaced, so it is never simply lost.
export function setAside() {
  try {
    const text = localStorage.getItem(KEY);
    if (text) localStorage.setItem(`${KEY}:set-aside`, text);
  } catch { /* storage is not available */ }
}

export function loadSetAside() {
  try { return JSON.parse(localStorage.getItem(`${KEY}:set-aside`)); } catch { return null; }
}

export async function exportFile(state) {
  const file = new File([JSON.stringify(state)], 'my-cat-cafe.json', { type: 'application/json' });
  // On an iPad the share sheet is the reliable way to reach the Files app.
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  return true;
}
