const SafeHTML = (() => {
  const text = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function set(element, html) {
    element.innerHTML = DOMPurify.sanitize(String(html ?? ''), {
      FORBID_TAGS:['script','iframe','object','embed','base','meta','link'],
      FORBID_ATTR:['srcdoc'], ALLOW_DATA_ATTR:true
    });
  }
  return {text,set};
})();
