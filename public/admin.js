// Keeps each color picker and its code field in step.
for (const box of document.querySelectorAll('.hex')) {
  const [picker, field] = box.querySelectorAll('input');
  picker.addEventListener('input', () => { field.value = picker.value.toUpperCase(); });
  field.addEventListener('input', () => {
    if (/^#[0-9a-f]{6}$/i.test(field.value)) picker.value = field.value;
  });
}
