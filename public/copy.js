// Copy buttons: a color or a code copies its value, other buttons copy a text field.
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

document.addEventListener('click', async (event) => {
  const source = event.target.closest('[data-value]');
  if (source) {
    const { value } = source.dataset;
    const ok = await copy(value);
    document.querySelector('#copied').textContent = ok ? `${value} kopierad` : `Kunde inte kopiera. Koden är ${value}`;
    return;
  }
  const button = event.target.closest('[data-copy]');
  if (!button) return;
  const field = document.getElementById(button.dataset.copy);
  if (await copy(field.value)) button.textContent = 'Kopierad';
  else field.select(); // no clipboard access: leave the text marked for manual copying
});
