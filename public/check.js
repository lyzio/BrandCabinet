// "Try it yourself": live contrast between any two colors of the theme (WCAG 2).
const box = document.querySelector('#check');
const [fg, bg] = box.querySelectorAll('select');
const sample = box.querySelector('.mock');
const result = box.querySelector('output');

const luminance = (hex) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
  const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
}, 0);

function update() {
  const [high, low] = [luminance(fg.value), luminance(bg.value)].sort((a, b) => b - a);
  const value = (high + 0.05) / (low + 0.05);
  sample.style.color = fg.value;
  sample.style.background = bg.value;
  const text = value >= 7 ? 'Mycket bra (AAA)' : value >= 4.5 ? 'Bra för all text (AA)'
    : value >= 3 ? 'Bara stor text och ikoner' : 'Svårläst';
  result.textContent = `Kontrast ${(Math.floor(value * 10) / 10).toFixed(1).replace('.', ',')}:1. ${text}.`;
}

fg.addEventListener('change', update);
bg.addEventListener('change', update);
update();
