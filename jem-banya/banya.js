'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const header = $('.site-head');
const menu = $('.menu');
function setMenu(open) {
  header.classList.toggle('active', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}
menu.addEventListener('click', event => {
  const opening = !header.classList.contains('active');
  setMenu(opening);
  if (opening && event.detail === 0) $('#navigation a').focus();
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('active')) {
    setMenu(false);
    menu.focus();
  }
});
matchMedia('(max-width: 900px)').addEventListener('change', () => setMenu(false));

// Keep the mobile shortcuts out of the way of the main actions.
const shortcuts = $('.mobile-actions');
const hero = $('.hero');
const pricing = $('#price');
function updateShortcuts() {
  const belowCover = hero.getBoundingClientRect().bottom <= 30;
  const beforePrices = pricing.getBoundingClientRect().top > innerHeight * 0.6;
  shortcuts.classList.toggle('visible', belowCover && beforePrices);
}
addEventListener('scroll', updateShortcuts, {passive: true});
addEventListener('resize', updateShortcuts);
updateShortcuts();

// The cover and the full-size viewer both use the same five originals.
const thumbs = $$('[data-scene]');
const scenes = $$('.scene');
const viewer = $('#viewer');
const photo = $('#full-photo');
const wrap = index => (index + thumbs.length) % thumbs.length;
let sceneIndex = 0;
let photoIndex = 0;

function showScene(index) {
  sceneIndex = wrap(index);
  thumbs.forEach((thumb, n) => {
    thumb.setAttribute('aria-pressed', String(n === sceneIndex));
    scenes[n].classList.toggle('selected', n === sceneIndex);
  });
  $('#current').textContent = String(sceneIndex + 1).padStart(2, '0');
  $('.track').style.setProperty('--progress', (sceneIndex + 1) * 100 / thumbs.length + '%');
  $('#scene-title').textContent = thumbs[sceneIndex].dataset.title;
}

function showPhoto(index) {
  photoIndex = wrap(index);
  const thumb = thumbs[photoIndex];
  const image = thumb.querySelector('img');
  photo.src = image.src;
  photo.alt = image.alt;
  viewer.querySelector('figcaption').textContent =
    thumb.dataset.title + ' · ' + (photoIndex + 1) + ' из ' + thumbs.length;
  if (!viewer.open) viewer.showModal();
}

function controls(root, step) {
  root.querySelector('.prev').addEventListener('click', () => step(-1));
  root.querySelector('.next').addEventListener('click', () => step(1));
  root.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      step(event.key === 'ArrowRight' ? 1 : -1);
      if (event.target.closest('.thumbs')) thumbs[sceneIndex].focus({preventScroll: true});
    }
  });
  let start;
  root.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  root.addEventListener('touchend', event => {
    if (!start || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) step(dx < 0 ? 1 : -1);
    start = null;
  }, {passive: true});
}
thumbs.forEach((thumb, n) => thumb.addEventListener('click', () => showScene(n)));
$$('[data-open]').forEach(button => {
  button.addEventListener('click', () => showPhoto(Number(button.dataset.open)));
});
controls(hero, delta => showScene(sceneIndex + delta));
controls(viewer, delta => showPhoto(photoIndex + delta));
$$('dialog').forEach(dialog => {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right ||
                    event.clientY < box.top || event.clientY > box.bottom;
    if (dialog === viewer || outside) dialog.close();
  });
});

// Rental estimate. The optional tub is charged once, not hourly.
const hourlyRate = 2000;
const firing = 4000;
const hours = $('#hours');
const tub = $('#chan');
const booking = $('#booking');
const day = $('#day');
const time = $('#time');
const money = value => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₽';
const duration = () => Math.min(+hours.max, Math.max(+hours.min, Math.round(+hours.value)));
const total = () => money(duration() * hourlyRate + (tub.checked ? firing : 0));
const selection = () => duration() + ' ч, ' + (tub.checked ? 'с горячим чаном' : 'без чана');

function resetFeedback() {
  $$('.feedback').forEach(el => el.replaceChildren());
}
function calculate() {
  const count = duration();
  $('#minus').disabled = count <= +hours.min;
  $('#plus').disabled = count >= +hours.max;
  $('#sum').value = total();
  $('#detail').textContent = count + ' ч × ' + money(hourlyRate) + (tub.checked ? ' + ' + money(firing) : '');
  $('#reheat').hidden = tub.checked === false || count <= 4;
  $('#selection').textContent = selection();
  $('#estimate').textContent = total();
  resetFeedback();
}
function setHours(value) {
  hours.value = value;
  hours.value = duration();
  calculate();
}
$('#plus').addEventListener('click', () => setHours(duration() + 1));
$('#minus').addEventListener('click', () => setHours(duration() - 1));
hours.addEventListener('input', calculate);
hours.addEventListener('blur', () => setHours(duration()));
hours.addEventListener('keydown', event => {
  if (event.key === 'Enter') hours.blur();
});
tub.addEventListener('change', calculate);
calculate();

// Guests can prepare a message locally. Only the administrator confirms the booking.
const salavat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Yekaterinburg', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
function dateLimits() {
  const parts = Object.fromEntries(salavat.formatToParts(new Date()).map(({type, value}) => [type, value]));
  const today = [parts.year, parts.month, parts.day].join('-');
  const now = [parts.hour, parts.minute].join(':');
  day.min = today;
  time.min = day.value === today ? now : '';
}
$$('[data-book]').forEach(button => {
  button.addEventListener('click', event => {
    if (!booking.showModal) return;
    event.preventDefault();
    dateLimits();
    calculate();
    booking.showModal();
  });
});
[day, time].forEach(field => field.addEventListener('input', () => {
  resetFeedback();
  dateLimits();
}));
$('.edit').addEventListener('click', () => booking.close());

async function copyRequest(button) {
  const feedback = button.nextElementSibling;
  resetFeedback();
  dateLimits();
  if (!day.validity.valid || !time.validity.valid) {
    if (!booking.open) booking.showModal();
    if (day.reportValidity()) time.reportValidity();
    return;
  }
  const dateText = day.value ? ' на ' + day.value.split('-').reverse().join('.') : '';
  const timeText = time.value ? ' к ' + time.value : '';
  const message = 'Здравствуйте! Хотим забронировать баню «Жемчужина»' +
    dateText + timeText + '. Продолжительность — ' + selection() +
    '. По расчёту ' + total() + '. ' +
    (tub.checked && duration() > 4 ? 'Подскажите, понадобится ли ещё одна топка? ' : '') +
    (day.value && time.value ? 'Это время свободно?' : 'Подскажите, пожалуйста, свободное время.');
  try {
    await navigator.clipboard.writeText(message);
    feedback.textContent = 'Текст скопирован. Отправьте его администратору.';
  } catch {
    const field = document.createElement('textarea');
    field.readOnly = true;
    field.setAttribute('aria-label', 'Текст заявки');
    field.value = message;
    feedback.textContent = 'Скопируйте этот текст для администратора';
    feedback.append(field);
    field.focus();
    field.select();
  }
}
$$('[data-copy]').forEach(button => button.addEventListener('click', () => copyRequest(button)));

