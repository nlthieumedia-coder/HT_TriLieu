const expertField = document.querySelector('#expertSlug');
const modalityField = document.querySelector('#modality');
if (expertField && modalityField) {
  const syncModes = () => {
    const allowed = expertField.selectedOptions[0]?.dataset.modes?.split(' ');
    for (const option of modalityField.options) {
      option.disabled = Boolean(allowed && !allowed.includes(option.value));
    }
    if (modalityField.selectedOptions[0]?.disabled) {
      modalityField.value = [...modalityField.options].find((option) => !option.disabled)?.value ?? '';
    }
  };
  expertField.addEventListener('change', syncModes);
  syncModes();
}

const contactMode = document.querySelector('#contactMode');
const contact = document.querySelector('#contact');
if (contactMode && contact) {
  const syncContact = () => {
    const email = contactMode.value === 'email';
    contact.type = email ? 'email' : 'tel';
    contact.autocomplete = email ? 'email' : 'tel';
    contact.inputMode = email ? 'email' : 'tel';
  };
  contactMode.addEventListener('change', syncContact);
  syncContact();
}

if (/^\/theo-doi\/TL-[A-F0-9]{16}$/.test(window.location.pathname)) {
  const key = window.location.hash.slice(1);
  if (/^[a-f0-9]{64}$/.test(key)) {
    window.history.replaceState(null, '', window.location.pathname);
    const unlock = document.querySelector('[data-tracking-unlock]');
    if (unlock) {
      unlock.elements.accessKey.value = key;
      unlock.requestSubmit();
    }
  }
}

for (const block of document.querySelectorAll('.tracking-link')) {
  const input = block.querySelector('[data-tracking-url]');
  const button = block.querySelector('[data-copy-tracking]');
  const status = block.querySelector('[data-copy-status]');
  input.value = new URL(input.value, window.location.origin).href;
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = 'Đã sao chép liên kết.';
    } catch {
      input.focus();
      input.select();
      status.textContent = 'Đã chọn liên kết. Bạn có thể sao chép thủ công.';
    }
  });
}
