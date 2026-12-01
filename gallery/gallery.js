'use strict';
// Enhance the static sheet in place. No manifest fetches (including on file://).
const sheet = document.querySelector('#cards');
const cards = Array.from(sheet.children);
const first = document.querySelector('#first');
const second = document.querySelector('#second');
const controls = document.querySelector('#controls');
const pairMode = controls.querySelector('[value="pair"]');
const views = {
  desktop: ['', 'desktop session'], list: ['-list', 'session list'], mobile: ['-phone', 'mobile session'],
};
const nameOf = card => card.querySelector('h3').textContent;
for (const card of cards) {
  for (const select of [first, second]) select.add(new Option(nameOf(card), card.dataset.id));
}
second.selectedIndex = 1;

function update() {
  const compare = pairMode.checked;
  const view = controls.querySelector('[name="view"]:checked').value;
  const [suffix, label] = views[view];
  const pair = [cards[first.selectedIndex], cards[second.selectedIndex]];
  document.querySelector('#pair').hidden = !compare;
  sheet.classList.toggle('paired', compare);
  sheet.classList.toggle('portrait', view === 'mobile');
  for (const select of [first, second]) {
    const other = select === first ? second : first;
    for (const option of select.options) option.disabled = option.value === other.value;
  }
  // DOM order matches reading order, including when the second plate precedes the first alphabetically.
  const order = compare ? [...pair, ...cards.filter(card => !pair.includes(card))] : cards;
  for (const [index, card] of order.entries()) {
    if (sheet.children[index] !== card) sheet.insertBefore(card, sheet.children[index]);
    card.hidden = compare && !pair.includes(card);
    card.querySelector('.compare').hidden = compare;
    const link = card.querySelector('.frame');
    const url = `../previews/${card.dataset.id}${suffix}.jpg`;
    if (link.getAttribute('href') !== url) {
      link.setAttribute('href', url);
      link.querySelector('img').setAttribute('src', url);
    }
    link.querySelector('img').alt = `${nameOf(card)} — ${label}, full size`;
  }
  document.querySelector('#status').textContent = compare
    ? `${pair.map(nameOf).join(' and ')} · ${label} comparison`
    : `${cards.length} layouts · ${label} previews`;
}
// Keep this history entry's pair/view when returning from a full-size JPEG.
// Browsers differ on when (and whether) they restore native form values on Back.
function remember() {
  update();
  history.replaceState({ mode: pairMode.checked ? 'pair' : 'all',
    view: controls.querySelector('[name="view"]:checked').value, first: first.value, second: second.value }, '');
}
function restore() {
  const state = history.state;
  if (state && Object.hasOwn(views, state.view) && ['pair', 'all'].includes(state.mode)
      && state.first !== state.second && [state.first, state.second].every(id => cards.some(c => c.dataset.id === id))) {
    controls.querySelector(`[value="${state.mode}"]`).checked = true;
    controls.querySelector(`[value="${state.view}"]`).checked = true;
    first.value = state.first;
    second.value = state.second;
  }
  update();
}
controls.addEventListener('change', remember);
sheet.addEventListener('click', event => {
  const button = event.target.closest('.compare');
  if (!button) return;
  const id = button.closest('.card').dataset.id;
  if (second.value === id) second.value = first.value;
  first.value = id;
  pairMode.checked = true;
  remember();
  second.focus();
});
restore();
window.addEventListener('pageshow', () => setTimeout(restore, 0));
controls.hidden = false;
for (const links of sheet.querySelectorAll('.other-views')) links.hidden = true;
