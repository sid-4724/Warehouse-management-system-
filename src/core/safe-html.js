const SafeHTML = (() => {
  const text = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function set(element, html) {
    const options = {
      FORBID_TAGS:['script','iframe','object','embed','base','meta','link'],
      FORBID_ATTR:['srcdoc'], ALLOW_DATA_ATTR:true
    };
    // A <tr> sanitized without its table context loses its row and cell tags.
    // Keep the context while sanitizing, then move only the cleaned rows.
    if (element.tagName === 'TBODY') {
      const holder = document.createElement('div');
      holder.innerHTML = DOMPurify.sanitize('<table><tbody>' + String(html ?? '') + '</tbody></table>', options);
      const cleanBody = holder.querySelector('tbody');
      element.replaceChildren(...(cleanBody ? cleanBody.childNodes : []));
      return;
    }
    element.innerHTML = DOMPurify.sanitize(String(html ?? ''), options);
  }
  return {text,set};
})();
