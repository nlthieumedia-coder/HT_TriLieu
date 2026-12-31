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
