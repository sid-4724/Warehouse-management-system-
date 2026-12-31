// Keep manually entered business text consistent across pages and edit dialogs.
const Capitalization = (() => {
  const textTypes = new Set(['text', 'search', 'tel']);
  let installed = false;

  function allowed(field) {
    if (!field || field.readOnly || field.disabled || field.hasAttribute('data-preserve-case')) return false;
    return field instanceof HTMLTextAreaElement ||
      (field instanceof HTMLInputElement && textTypes.has(field.type));
  }

  function normalize(field) {
    if (!allowed(field)) return;
    const upper = field.value.toUpperCase();
    if (upper === field.value) return;
    const start = field.selectionStart;
    const end = field.selectionEnd;
    field.value = upper;
    if (start !== null && end !== null) field.setSelectionRange(start, end);
  }

  function initialize() {
    if (installed) return;
    installed = true;
    document.addEventListener('input', event => {
      if (!event.isComposing) normalize(event.target);
    }, true);
    document.addEventListener('compositionend', event => normalize(event.target), true);
    document.addEventListener('change', event => normalize(event.target), true);
  }

  return { initialize, normalize };
})();
