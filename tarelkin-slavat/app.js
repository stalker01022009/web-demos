'use strict';

const $ = id => document.getElementById(id);
const one = s => document.querySelector(s);
const all = s => document.querySelectorAll(s);
const icon = name => '<svg class="i" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"','&quot;');
const currency = new Intl.NumberFormat('ru-RU');
const money = n => currency.format(n) + '\u00a0₽';
const normalize = s => s.toLowerCase().replace(/ё/g, 'е').trim();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width: 470px)');
function searchLabel() { $('query').placeholder = compact.matches ? 'Поиск' : 'Поиск по меню'; }
compact.addEventListener('change',searchLabel);
searchLabel();
const cartKey = 'tarelkin-cart';
const favoriteKey = 'tarelkin-favorites';
const groups = [
  ['Всё меню'], ['Роллы', '2377440'], ['Сеты', '2377494'], ['Горячие роллы', '2377411'],
  ['WOK', '2377528'], ['Мидии', '4991241'], ['Закуски', '2377382']
];
const menu = window.TARELKIN_CATALOG?.products || [];
const byId = new Map(menu.map(p => [p.id, p]));
const featured = [
  '2377440','2377514','2377463','2377406', '2377515','2377434','2377411','2377535',
  '2377455','2377504','2377397','4991241', '2377483','2377417','2377494','2377382'
];
const ordered = [...new Set([...featured, ...groups.flatMap(([c]) => menu.filter(p => p.category === c).map(p => p.id))])]
  .map(id => byId.get(id)).filter(Boolean);

function load(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function persist(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Continue in memory. */ }
}
function readCart() {
  const values = load(cartKey);
  return Object.fromEntries(menu.filter(p => {
    const n = values?.[p.id];
    return Number.isInteger(n) && n > 0 && n <= 99;
  }).map(p => [p.id, values[p.id]]));
}
function readFavorites() {
  const values = load(favoriteKey);
  return new Set(Array.isArray(values) ? values.filter(id => byId.has(id)) : []);
}
let cart = readCart();
let favorites = readFavorites();
let category = 0, pageSize = 16, savedOnly = false, currentDish;
let noticeTimer;
function notice(message) {
  clearTimeout(noticeTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  noticeTimer = setTimeout(() => $('toast').hidden = true, 1800);
}

// Salavat follows Yekaterinburg time regardless of the visitor's time zone.
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Yekaterinburg', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
function hours(now = new Date()) {
  const t = Object.fromEntries(clock.formatToParts(now).map(p => [p.type,p.value]));
  const minutes = Number(t.hour)*60 + Number(t.minute);
  const late = ['Fri','Sat'].includes(t.weekday);
  const open = minutes >= 605 && minutes < (late ? 1320 : 1290);
  all('[data-hours]').forEach(label => {
    label.classList.toggle('open', open);
    label.textContent = open ? 'Открыто до ' + (late ? '22:00' : '21:30') :
      (minutes < 605 ? 'Откроемся в 10:05' : 'Завтра с 10:05');
  });
}
hours();
setInterval(hours, 30000);

const slides = [
  ['rolls','Роллы и WOK','в Салавате','Бесплатная доставка по городу от\u00a01\u00a0000\u00a0₽','Выбрать блюда',0],
  ['sets','Сеты на','компанию','От небольших наборов до сета VIP','Выбрать сет',2],
  ['wok','Горячая','лапша WOK','Удон, соба и фунчоза от\u00a0385\u00a0₽','Выбрать WOK',4]
];
let slide = 0, swipe;
const hero = one('.hero');
function setSlide(index) {
  slide = (index + slides.length) % slides.length;
  const [file, first, second, text, cta] = slides[slide];
  hero.dataset.slide = slide;
  $('cover').srcset = 'assets/' + file + '-sm.webp 960w, assets/' + file + '.webp 1942w';
  $('cover').src = 'assets/' + file + '.webp';
  $('line1').textContent = first;
  $('line2').textContent = second;
  $('tagline').textContent = text;
  one('#choose span').textContent = cta;
  all('#dots button').forEach((el,i) => el.setAttribute('aria-pressed', String(i===slide)));
  if (!reduced.matches) one('.hero-copy').animate([{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:260});
}
$('next').onclick = () => setSlide(slide+1);
$('prev').onclick = () => setSlide(slide-1);
all('#dots button').forEach((el,i) => el.onclick = () => setSlide(i));
hero.addEventListener('touchstart', e => swipe = e.touches.length===1 ? e.touches[0] : null, {passive:true});
hero.addEventListener('touchend', e => {
  if (!swipe) return;
  const dx = swipe.clientX - e.changedTouches[0].clientX;
  if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5*Math.abs(swipe.clientY-e.changedTouches[0].clientY)) setSlide(slide + Math.sign(dx));
  swipe = null;
}, {passive:true});

const types = {'Сеты':'set','Мидии':'round','WOK':'wok','Закуски':'snack'};
const type = p => types[p.category] || '';
const title = p => {
  const name = p.name.replace(/(\d+)шт\./,'$1 шт.');
  return p.category === 'Сеты' && !/сет/i.test(name) ? 'Сет «' + name + '»' : name;
};
const info = p => [p.category, p.weight].filter(Boolean).join(' · ');
const img = (p, lazy = true) => '<img class="' + type(p) + '" src="' + esc(p.image) + '" alt="" decoding="async" ' + (lazy?'loading="lazy"':'') + '>';
const price = p => `<div class="price">${money(p.price)}${p.oldPrice>p.price?'<del>'+money(p.oldPrice)+'</del>':''}</div>`;
const favLabel = p => (favorites.has(p.id) ? 'Убрать из избранного ' : 'В избранное ') + title(p);

function controls(p) {
  const n = cart[p.id] || 0;
  const name = esc(title(p));
  if (!n) return `<button class="pill add" data-change="1" aria-label="В корзину — ${name}">${icon('plus')} В корзину</button>`;
  return `<div class="quantity">
    <button data-change="-1" aria-label="Уменьшить — ${name}">${icon('minus')}</button>
    <span>${n}</span>
    <button data-change="1" aria-label="Добавить — ${name}" ${n===99?'disabled':''}>${icon('plus')}</button>
  </div>`;
}
function productCard(p, i) {
  const discount = p.oldPrice > p.price ? Math.round((1-p.price/p.oldPrice)*100) : 0;
  return `<article class="card" data-id="${p.id}">
    ${discount ? '<span class="tag">−'+discount+'%</span>' : ''}
    <button class="favorite circle" data-fav aria-label="${esc(favLabel(p))}" aria-pressed="${favorites.has(p.id)}">${icon('heart')}</button>
    <button class="product-open" data-open aria-label="Подробнее — ${esc(title(p))}">
      <span class="image">${img(p, i>=4)}</span>
      <span class="card-title">${esc(title(p))}</span>
      <span class="card-meta">${esc(info(p))}</span>
    </button>
    <div class="buy">${price(p)}<div data-qty data-value="${cart[p.id]||0}">${controls(p)}</div></div>
  </article>`;
}
function empty(symbol, heading, tip, action) {
  return `<div class="empty">${icon(symbol)}<h3>${heading}</h3><p>${tip}</p><button class="primary pill" data-reset>${action}</button></div>`;
}

function matches() {
  const q = normalize($('query').value).split(/\s+/);
  const sort = $('sort').value;
  const list = ordered.filter(p => {
    if (category && p.category !== groups[category][0]) return false;
    if (savedOnly && !favorites.has(p.id)) return false;
    const haystack = normalize([title(p), p.description, p.category, p.category === 'WOK'?'вок лапша':''].join(' '));
    return q.every(word => haystack.includes(word));
  });
  if (sort === 'asc') list.sort((a,b) => a.price-b.price);
  if (sort === 'desc') list.sort((a,b) => b.price-a.price);
  if (sort === 'name') list.sort((a,b) => a.name.localeCompare(b.name, 'ru'));
  return list;
}
function render(append=false) {
  const list = matches();
  const host = $('products');
  const start = append ? host.children.length : 0;
  if (!append) host.replaceChildren();
  $('more').hidden = list.length<=pageSize;
  $('position').textContent = 'Показано ' + Math.min(pageSize,list.length) + ' из ' + list.length;
  $('result').textContent = 'Найдено блюд — ' + list.length;
  if (!menu.length) {
    host.innerHTML = '<div class="empty"><h3>Меню не загрузилось</h3><p>Обновите страницу или посмотрите блюда в сообществе.</p><a class="pill primary" href="https://vk.ru/market-88187474">Открыть ВКонтакте</a></div>';
  } else if (!list.length) {
    host.innerHTML = savedOnly && !favorites.size
      ? empty('heart','Здесь будут любимые блюда','Нажмите на сердечко в карточке, чтобы сохранить блюдо.','Перейти в меню')
      : empty('lens','Ничего не нашли','Попробуйте другое название или выберите всё меню.','Сбросить фильтры');
  } else {
    host.insertAdjacentHTML('beforeend', list.slice(start,pageSize).map((p,i) => productCard(p,i+start)).join(''));
  }
}
function filter(index, favoritesMode=false) {
  category = index;
  savedOnly = favoritesMode;
  $('query').value = '';
  pageSize = 16;
  $('saved').setAttribute('aria-pressed',String(savedOnly));
  $('menuTitle').firstChild.textContent = savedOnly ? 'Избранное' : 'Меню';
  $('menu').classList.toggle('saved',savedOnly);
  all('.category').forEach((el,i) => el.setAttribute('aria-pressed',String(!savedOnly && i===index)));
  const active = $('filters').children[index];
  $('filters').scrollTo({left: active.offsetLeft - 20, behavior:reduced.matches?'instant':'smooth'});
  render();
}
function browse(index=0, favoritesMode=false) {
  filter(index, favoritesMode);
  $('menu').scrollIntoView();
}
$('filters').innerHTML = groups.map(([name,id],i) =>
  `<button class="category" aria-pressed="${i===0}">${id && byId.has(id)?'<span class="thumb">'+img(byId.get(id),false)+'</span>':icon('grid')}${name}</button>`
).join('');
all('.category').forEach((el,i) => el.onclick = () => browse(i));
$('choose').onclick = () => filter(slides[slide][5]);
all('[data-menu]').forEach(el => el.onclick = () => filter(0));
$('saved').onclick = () => browse(0,!savedOnly);
$('query').oninput = () => { pageSize = 16; render(); };
$('sort').onchange = e => {
  $('orderLabel').textContent = e.target.selectedOptions[0].text;
  pageSize = 16;
  render();
};
$('loadMore').onclick = e => {
  const start = $('products').children.length;
  pageSize += 16;
  render(true);
  if (!e.detail) $('products').children[start]?.querySelector('[data-open]')?.focus();
};

function refreshFavorites() {
  $('favCount').hidden = !favorites.size;
  $('favCount').textContent = favorites.size;
  $('saved').classList.toggle('has',!!favorites.size);
  all('[data-fav]').forEach(btn => {
    const p = byId.get(btn.closest('[data-id]').dataset.id);
    btn.setAttribute('aria-pressed',String(favorites.has(p.id)));
    btn.setAttribute('aria-label',favLabel(p));
  });
  if (savedOnly) render();
}
function toggleFavorite(p) {
  if (favorites.has(p.id)) favorites.delete(p.id);
  else favorites.add(p.id);
  persist(favoriteKey,[...favorites]);
  refreshFavorites();
  if (!$('product').open) notice(favorites.has(p.id) ? 'Добавлено в избранное' : 'Убрано из избранного');
}
function openDish(p) {
  currentDish = p;
  $('product').dataset.id = p.id;
  $('saveDish').dataset.fav = '';
  $('saveDish').setAttribute('aria-pressed',String(favorites.has(p.id)));
  $('saveDish').setAttribute('aria-label',favLabel(p));
  $('dishPhoto').innerHTML = img(p,false);
  const hasPrint = ['round','snack','wok'].includes(type(p));
  $('dishPhoto').className = hasPrint ? 'dish-photo print' : 'dish-photo';
  $('photoToggle').hidden = !hasPrint;
  $('photoToggle').textContent = 'Фото целиком';
  $('photoToggle').setAttribute('aria-expanded','false');
  $('dishCart').hidden = !cart[p.id];
  $('dishTitle').textContent = title(p);
  $('kind').textContent = info(p);
  $('details').textContent = p.description || '';
  $('details').hidden = !p.description;
  $('origin').href = p.source;
  $('dishPrice').innerHTML = price(p);
  $('dishBuy').innerHTML = controls(p);
  $('product').showModal();
  $('product').scrollTop = 0;
}
$('photoToggle').onclick = () => {
  const full = $('dishPhoto').classList.toggle('full');
  $('dishPhoto').classList.toggle('print',!full);
  $('photoToggle').textContent = full ? 'Свернуть фото' : 'Фото целиком';
  $('photoToggle').setAttribute('aria-expanded',String(full));
  $('product').scrollTop = 0;
};
$('dishCart').onclick = () => {
  $('product').close();
  showStep(0);
};
$('burger').onclick = () => $('navigation').showModal();
all('#navigation a').forEach(el => el.addEventListener('click', () => $('navigation').close()));
all('dialog').forEach(dialog => {
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) dialog.close();
  });
});

const lines = () => menu.filter(p => cart[p.id]);
const subtotal = () => lines().reduce((sum,p) => sum + p.price*cart[p.id],0);
const amount = () => Object.values(cart).reduce((sum,n) => sum+n,0);
const form = $('form');
const fields = form.elements;
const pickup = () => fields.method.value === 'pickup';
const freeFrom = () => Number(fields.zone.value);
const zoneName = () => fields.zone.selectedOptions[0].textContent;
const order = $('order');

function renderCart() {
  const count = amount(), sum = subtotal();
  const amountText = money(sum);
  $('miniTotal').textContent = $('mobileTotal').textContent = $('total').textContent = amountText;
  $('countLabel').textContent = 'Корзина · ' + count;
  one('.floating').hidden = !count;
  all('[data-cart]').forEach(button => {
    if (count) button.dataset.count = count;
    else delete button.dataset.count;
    button.setAttribute('aria-label','Корзина, ' + amountText);
  });
  $('benefit').hidden = !count || pickup();
  $('totals').hidden = !count;
  $('clear').hidden = !count;
  $('clear').textContent = 'Очистить корзину';
  delete $('clear').dataset.confirm;
  if (!count) {
    $('items').innerHTML = empty('bag','Корзина пока пустая','Выберите блюда, которые хотите заказать.','Выбрать блюда');
    return;
  }
  const threshold = freeFrom();
  const area = ({1000:'по городу',1500:'в частный сектор',2000:'в промзону'})[threshold];
  one('#benefit span').textContent = sum >= threshold ? 'Бесплатная доставка ' + area :
    'До бесплатной доставки ' + area + ' ещё ' + money(threshold-sum);
  const bar = one('#benefit progress');
  bar.max = threshold;
  bar.value = Math.min(sum, threshold);
  bar.setAttribute('aria-label','До бесплатной доставки ' + area);
  $('items').innerHTML = lines().map(p => `<div class="row" data-id="${p.id}">
    <div class="image">${img(p)}</div>
    <div class="row-info"><h3>${esc(title(p))}</h3>
      <div class="buy">${controls(p)}<strong class="price">${money(p.price*cart[p.id])}</strong></div>
    </div>
    <button class="remove" data-remove aria-label="Удалить ${esc(title(p))}">${icon('trash')}</button>
  </div>`).join('');
}
function updateButtons() {
  all('.card').forEach(card => {
    const p = byId.get(card.dataset.id);
    const pane = card.querySelector('[data-qty]');
    if (pane.dataset.value !== String(cart[p.id]||0)) {
      pane.innerHTML = controls(p);
      pane.dataset.value = String(cart[p.id]||0);
    }
  });
  if ($('product').open) {
    $('dishBuy').innerHTML = controls(currentDish);
    $('dishCart').hidden = !cart[currentDish.id];
  }
}
function change(p,delta) {
  const n = Math.min(99,Math.max(0,(cart[p.id]||0)+delta));
  if (n) cart[p.id]=n;
  else delete cart[p.id];
  persist(cartKey,cart);
  renderCart();
  updateButtons();
}

document.addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.hasAttribute('data-reset')) {
    if (order.open) order.close();
    browse();
    return;
  }
  const root = btn.closest('[data-id]');
  if (!root) return;
  const p = byId.get(root.dataset.id);
  if (!p) return;
  if (btn.hasAttribute('data-fav')) toggleFavorite(p);
  if (btn.hasAttribute('data-open')) openDish(p);
  if (btn.hasAttribute('data-change') || btn.hasAttribute('data-remove')) {
    const inCart = root.classList.contains('row');
    const delta = Number(btn.dataset.change || -99);
    change(p,delta);
    if (!e.detail) {
      const area = inCart ? one('#items [data-id="'+p.id+'"]') || $('items') : root;
      (area.querySelector('[data-change="'+delta+'"]:enabled') || area.querySelector('[data-change]:enabled,[data-reset]'))?.focus({preventScroll:true});
    }
  }
});

$('clear').onclick = () => {
  if (!$('clear').dataset.confirm) {
    $('clear').textContent = 'Удалить все блюда? Нажмите ещё раз';
    $('clear').dataset.confirm = 'true';
    return;
  }
  cart = {};
  persist(cartKey,cart);
  form.reset();
  $('message').value = '';
  renderCart();
  updateButtons();
};

function deliveryHint() {
  $('addressFields').hidden = pickup();
  fields.address.required = !pickup();
  fields.address.disabled = pickup();
  $('hint').textContent = pickup() ? 'Самовывоз с ул. Губкина, 15А. К оплате за блюда ' + money(subtotal()) + '.' :
    subtotal() >= freeFrom() ? 'Бесплатная доставка. Сумма заказа ' + money(subtotal()) + '.' :
    'Блюда на ' + money(subtotal()) + '. До бесплатной доставки ещё ' + money(freeFrom()-subtotal()) + '. Стоимость доставки уточнит оператор.';
}

const steps = ['cartView','form','review'];
function showStep(i) {
  $('back').hidden = i===0;
  $('orderTitle').textContent = ['Корзина','Оформление','Ваш заказ'][i];
  steps.forEach((id,j) => $(id).hidden = i!==j);
  if (i===0) renderCart();
  if (i===1) deliveryHint();
  if (i===2) {
    delete $('toVK').dataset.manual;
    $('toVK').innerHTML = icon('vk') + ' Скопировать и открыть VK';
    $('message').value = orderText();
    $('copyResult').textContent = '';
  }
  if (!order.open) order.showModal();
  $(steps[i]).querySelector('.scroll').scrollTop = 0;
  if (i>0) $('back').focus({preventScroll:true});
}
all('[data-cart]').forEach(btn => btn.onclick = () => showStep(0));
$('checkout').onclick = () => { if (amount()) showStep(1); };
$('back').onclick = () => showStep($('review').hidden ? 0 : 1);
form.onchange = deliveryHint;
form.oninput = e => e.target.setCustomValidity('');
function phoneDigits() {
  const raw = fields.phone.value.replace(/[^0-9]/g,'');
  return raw.length===10 ? '7'+raw : raw.replace(/^8/,'7');
}
function orderText() {
  const location = pickup() ? 'Самовывоз, Губкина, 15А' :
    'Доставка — ' + zoneName() + '\nАдрес — ' + fields.address.value.trim();
  return [
    'Здравствуйте! Хочу заказать в «Тарелкине».', '',
    ...lines().map(p => title(p) + ' × ' + cart[p.id] + ' — ' + money(p.price*cart[p.id])),
    '', 'Сумма блюд — ' + money(subtotal()), location,
    ...(pickup()?[]:[subtotal() >= freeFrom() ? 'Доставка бесплатная по сумме заказа.' : 'Уточните, пожалуйста, стоимость доставки.']),
    fields.customer.value.trim() + ', +' + phoneDigits(),
    ...(fields.note.value.trim() ? [fields.note.value.trim()] : []),
    '', 'Подтвердите, пожалуйста, итоговую сумму и время.'
  ].join('\n');
}
form.onsubmit = e => {
  e.preventDefault();
  if (!amount()) return showStep(0);
  fields.address.setCustomValidity(!pickup() && fields.address.value.trim().length<4 ? 'Укажите улицу и дом' : '');
  fields.customer.setCustomValidity(fields.customer.value.trim() ? '' : 'Введите имя');
  fields.phone.setCustomValidity(/^7\d{10}$/.test(phoneDigits()) && /^[+\d\s()–-]+$/.test(fields.phone.value) ?
    '' : 'Введите российский номер из 10 цифр или 11 цифр с 8 или +7');
  if (form.reportValidity()) showStep(2);
};
async function copyOrder() {
  try {
    await navigator.clipboard.writeText($('message').value);
    $('copyResult').textContent = 'Скопировано. Вставьте текст в сообщение во ВКонтакте.';
  } catch {
    $('message').focus();
    $('message').select();
    $('copyResult').textContent = 'Выделили текст. Скопируйте его вручную и вставьте в чат.';
  }
}
$('copy').onclick = copyOrder;
// Copy while the document is still active, before the browser opens the chat.
$('toVK').addEventListener('click', e => {
  if ($('toVK').dataset.manual) return;
  const box = $('message');
  box.focus({preventScroll:true});
  box.select();
  let copied = false;
  try { copied = document.execCommand('copy'); } catch { /* use clipboard API below */ }
  if (copied) {
    $('copyResult').textContent = 'Скопировано. Вставьте текст в сообщение во ВКонтакте.';
  } else {
    e.preventDefault();
    copyOrder();
    $('toVK').innerHTML = icon('vk') + ' Открыть чат ВКонтакте';
    $('toVK').dataset.manual = 'true';
  }
});

window.addEventListener('storage', e => {
  if (e.key===favoriteKey || !e.key) {
    favorites = readFavorites();
    refreshFavorites();
  }
  if (e.key===cartKey || !e.key) {
    cart = readCart();
    if (order.open) showStep(0);
    else renderCart();
    updateButtons();
  }
});
render();
refreshFavorites();
renderCart();
