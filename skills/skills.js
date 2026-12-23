'use strict';
const articles = [...document.querySelectorAll('article')];
const search = document.querySelector('input[type=search]');
const filters = document.querySelectorAll('[data-filter]');
const empty = document.querySelector('#empty');
const dialog = document.querySelector('dialog');
const detail = document.querySelector('#detail');
const statusText = dialog.querySelector('[role=status]');

function filter(group = document.querySelector('[aria-pressed=true]').dataset.filter) {
  const query = search.value.trim().toLowerCase();
  for (const button of filters) button.setAttribute('aria-pressed', button.dataset.filter === group);
  for (const card of articles) {
    const matches = (card.textContent + card.dataset.name).toLowerCase().includes(query);
    card.hidden = !matches || (group !== 'All' && group !== card.dataset.group);
  }
  empty.hidden = articles.some(card => !card.hidden);
}
filters.forEach(button => button.addEventListener('click', () => filter(button.dataset.filter)));
search.addEventListener('input', () => filter());
empty.querySelector('button').addEventListener('click', () => {
  search.value = '';
  filter('All');
  search.focus();
});

function showDetail(autoplay = false) {
  const name = location.hash.slice(1);
  const card = articles.find(item => item.dataset.name === name);
  if (!card && name !== 'reel') {
    dialog.close();
    return;
  }
  const title = card ? card.querySelector('h2').textContent : 'Last train · Showreel';
  document.querySelector('#title').textContent = title;
  detail.replaceChildren();
  if (card) {
    detail.append(card.querySelector('template').content.cloneNode(true));
  } else {
    const reel = document.createElement('div');
    reel.className = 'showreel';
    const note = document.createElement('p');
    note.textContent = 'Ten original animated examples with a custom score. Each scene illustrates a technique from the collection.';
    reel.append(note);
    detail.append(reel);
  }
  const video = document.createElement('video');
  video.controls = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.poster = card ? card.querySelector('img').src : 'media/frames.webp';
  video.src = 'media/' + (card ? card.dataset.video : 'reel') + '.mp4';
  video.setAttribute('aria-label', title + ' — illustrated example');
  detail.firstElementChild.prepend(video);
  dialog.showModal();
  dialog.scrollTop = 0;
  if (autoplay) video.play().catch(() => { /* Native controls remain available. */ });
}

for (const link of document.querySelectorAll('.open, .install, .reel')) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState({ skill: true }, '', link.hash);
    showDetail(!link.classList.contains('install'));
  });
}
window.addEventListener('popstate', () => showDetail());
window.addEventListener('hashchange', () => {
  if (!dialog.open) showDetail();
});
dialog.querySelector('.close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right ||
      event.clientY < r.top || event.clientY > r.bottom) dialog.close();
});
dialog.addEventListener('close', () => {
  detail.querySelector('video')?.pause();
  detail.replaceChildren();
  statusText.textContent = '';
  if (history.state?.skill) history.back();
  else if (location.hash === '#reel' || articles.some(card => '#' + card.dataset.name === location.hash)) {
    history.replaceState(null, '', location.pathname + location.search);
  }
});

detail.addEventListener('click', async event => {
  const button = event.target.closest('.copy');
  if (!button) return;
  const block = button.closest('.snippet').lastElementChild;
  const label = button.querySelector('span');
  try {
    await navigator.clipboard.writeText(block.textContent);
    label.textContent = 'Copied';
    statusText.textContent = 'Copied to clipboard';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(block);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    label.textContent = 'Select and copy';
    statusText.textContent = 'Text selected. Use your device’s copy command.';
  }
  setTimeout(() => { label.textContent = 'Copy'; }, 2000);
});
showDetail();
