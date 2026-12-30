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
matchMedia('(max-width: 1000px)').addEventListener('change', () => setMenu(false));

// Keep the mobile shortcuts out of the way of the main actions.
const shortcuts = $('.mobile-actions');
const hero = $('.hero');
const pricing = $('#price');
function updateShortcuts() {
  if (innerWidth > 760) {
    shortcuts.classList.remove('visible');
    return;
  }
  const belowCover = hero.getBoundingClientRect().bottom <= 30;
  const beforePrices = pricing.getBoundingClientRect().top > innerHeight * 0.6;
  shortcuts.classList.toggle('visible', belowCover && beforePrices);
}
addEventListener('scroll', updateShortcuts, {passive: true});
addEventListener('resize', updateShortcuts);
updateShortcuts();

// The cover and full-screen viewer share the same list of photographs.
const scenes = $$('.scene');
const dots = $$('[data-scene]');
const prints = $$('[data-jump]');
const viewer = $('#viewer');
const photo = $('#full-photo');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const wrap = n => (n + scenes.length) % scenes.length;
let sceneIndex = 0;
let photoIndex = 0;

function showScene(index) {
  sceneIndex = wrap(index);
  scenes.forEach((image, n) => {
    image.classList.toggle('selected', n === sceneIndex);
    image.setAttribute('aria-hidden', n !== sceneIndex);
    dots[n].setAttribute('aria-pressed', n === sceneIndex);
  });
  const title = dots[sceneIndex].dataset.title;
  $('#scene-title').textContent = title;
  $('.window').setAttribute('aria-label', 'Открыть фото целиком. ' + title);
}
function showPhoto(index) {
  if (viewer.classList.contains('leaving')) return;
  photoIndex = wrap(index);
  const scene = scenes[photoIndex];
  photo.src = scene.src;
  photo.alt = scene.alt;
  viewer.querySelector('figcaption').textContent =
    dots[photoIndex].dataset.title + ' · ' + (photoIndex + 1) + ' из ' + scenes.length;
  prints.forEach((print, n) => print.setAttribute('aria-pressed', n === photoIndex));
  if (!viewer.open) viewer.showModal();
  else if (!reduceMotion.matches) {
    photo.classList.remove('changed');
    void photo.offsetWidth;
    photo.classList.add('changed');
  }
}
function closePhoto() {
  if (viewer.classList.contains('leaving')) return;
  function finish() {
    viewer.close();
    viewer.classList.remove('leaving');
  }
  if (reduceMotion.matches) return finish();
  viewer.classList.add('leaving');
  Promise.allSettled(viewer.getAnimations().map(anim => anim.finished)).then(finish);
}

function bindGallery(root, step) {
  root.querySelector('.prev').addEventListener('click', () => step(-1));
  root.querySelector('.next').addEventListener('click', () => step(1));
  root.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
    if (event.target.closest('.dots')) dots[sceneIndex].focus({preventScroll:true});
    if (event.target.closest('.thumbs')) prints[photoIndex].focus({preventScroll:true});
  });
  let start;
  root.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  root.addEventListener('touchcancel', () => {start = null}, {passive:true});
  root.addEventListener('touchend', event => {
    if (!start || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (event.cancelable) event.preventDefault();
      step(dx < 0 ? 1 : -1);
    }
    start = null;
  }, {passive:false});
}
dots.forEach((dot, n) => dot.addEventListener('click', () => showScene(n)));
prints.forEach((print, n) => print.addEventListener('click', () => showPhoto(n)));
$$('[data-open]').forEach(button => button.addEventListener('click', () => showPhoto(Number(button.dataset.open))));
$('.window').addEventListener('click', () => showPhoto(sceneIndex));
viewer.querySelector('.close').addEventListener('click', closePhoto);
viewer.addEventListener('cancel', event => {event.preventDefault(); closePhoto()});
viewer.addEventListener('click', event => {if (event.target === viewer) closePhoto()});
bindGallery($('.album'), delta => showScene(sceneIndex + delta));
bindGallery(viewer, delta => showPhoto(photoIndex + delta));
showScene(0);

// A single firing is optional. The number of guests affects the split, not the bill.
const hourlyRate = 2000;
const firing = 4000;
const hours = $('#hours');
const guests = $('#guests');
const tub = $('#chan');
const day = $('#day');
const time = $('#time');
const money = value => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₽';
const clamp = field => Math.min(+field.max, Math.max(+field.min, Math.round(+field.value)));
const total = () => clamp(hours) * hourlyRate + (tub.checked ? firing : 0);
const duration = () => clamp(hours) + ' ч';
const party = () => clamp(guests) + (clamp(guests) === 1 ? ' гость' : clamp(guests) < 5 ? ' гостя' : ' гостей');
function resetFeedback() {
  $('.request .feedback').replaceChildren();
}
function calculate() {
  const count = clamp(hours);
  const people = clamp(guests);
  const amount = total();
  for (const input of [hours, guests]) {
    const current = clamp(input);
    input.closest('.stepper').querySelector('[data-step="-1"]').disabled = current === +input.min;
    input.closest('.stepper').querySelector('[data-step="1"]').disabled = current === +input.max;
  }
  $('#sum').value = money(amount);
  $('#share').value = people > 1 ? (amount % people ? '≈ ' : '') + money(Math.round(amount/people)) + ' с человека' : '';
  $('#detail').textContent = duration() + ' × ' + money(hourlyRate) + (tub.checked ? ' + ' + money(firing) : '');
  $('#reheat').hidden = !tub.checked || count <= 4;
  $('#selection').textContent = [duration(), party(), tub.checked ? 'с чаном' : 'без чана'].join(', ');
  $('#estimate').textContent = money(amount);
  resetFeedback();
}
for (const input of [hours, guests]) {
  const normalize = () => {input.value = clamp(input); calculate()};
  input.addEventListener('input', calculate);
  input.addEventListener('blur', normalize);
  input.addEventListener('keydown', event => {if (event.key === 'Enter') input.blur()});
  input.closest('.stepper').querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => {
      input.value = clamp(input) + Number(button.dataset.step);
      normalize();
    });
  });
}
tub.addEventListener('change', calculate);
$('#with-tub').addEventListener('click', () => {tub.checked = true; calculate()});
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
dateLimits();
[day, time].forEach(field => {
  field.addEventListener('input', () => {resetFeedback(); dateLimits()});
  field.addEventListener('focus', dateLimits);
});

async function copyText(feedback, text, confirmation) {
  try {
    await navigator.clipboard.writeText(text);
    feedback.textContent = confirmation;
  } catch {
    const field = document.createElement('textarea');
    field.readOnly = true;
    field.setAttribute('aria-label', 'Текст для копирования');
    field.value = text;
    feedback.textContent = 'Скопируйте выделенный текст';
    feedback.append(field);
    field.focus();
    field.select();
  }
}
$('[data-copy]').addEventListener('click', () => {
  resetFeedback();
  dateLimits();
  if (!day.reportValidity() || !time.reportValidity()) return;
  const when = (day.value ? ' на ' + day.value.split('-').reverse().join('.') : '') +
               (time.value ? ' к ' + time.value : '');
  const message = 'Здравствуйте! Хотим забронировать баню «Жемчужина»' + when +
    '. ' + party() + ', ' + duration() + (tub.checked ? ' с горячим чаном.' : ' без чана.') +
    ' По расчёту ' + money(total()) + '. ' +
    (tub.checked && clamp(hours) > 4 ? 'Понадобится ли ещё одна топка? ' : '') +
    (day.value && time.value ? 'Это время свободно?' : 'Подскажите, пожалуйста, свободное время.');
  copyText($('.request .feedback'), message, 'Текст скопирован. Отправьте его администратору.');
});
$('[data-address]').addEventListener('click', () => {
  copyText($('.contact-copy .feedback'), 'Республика Башкортостан, Салават, ул. Нуриманова, 26К', 'Адрес скопирован');
});