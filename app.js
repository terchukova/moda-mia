/* Moda Mia: автономный интерфейс учебного интернет-магазина. Без сборки и API. */
(() => {
  'use strict';
  const products = window.MODA_PRODUCTS;
  const categories = window.MODA_CATEGORIES;
  const main = document.querySelector('#main');
  const modal = document.querySelector('#modal');
  const KEY = 'moda-mia-v1';
  const icons = {
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
    bag:'<path d="M5 7h14l1 14H4L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',
    arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>',
    truck:'<path d="M1 4h13v13H1zM14 9h5l3 4v4h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    leaf:'<path d="M20 3C7 2 2 7 4 15c7 5 16-1 16-12Z"/><path d="m3 21 11-12"/>',
    return:'<path d="M5 8h10a6 6 0 0 1 0 12h-3M5 8l5-5M5 8l5 5"/>',
    menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
    close:'<path d="m5 5 14 14M19 5 5 19"/>',
    check:'<path d="m4 12 5 5L20 6"/>',
    filter:'<path d="M3 6h18M6 12h12M9 18h6"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="1"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    mail:'<rect x="2" y="4" width="20" height="16" rx="1"/><path d="m3 5 9 8 9-8"/>',
    spark:'<path d="m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7L12 2Z"/>',
    pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
    logout:'<path d="M9 21H4V3h5M16 17l5-5-5-5M21 12H9"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.arrow}</svg>`;
  const money = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const product = id => products.find(p => p.id === id);
  const byCategory = id => categories.find(c => c.id === id)?.name || 'Каталог';

  // Список цветов для фильтра (уникальные значения из каталога)
  const COLOR_LIST = [...new Set(products.map(p => p.color))];

  let state = {cart:[],favorites:[],promo:false,promoCode:'',lastOrder:null,subscribed:false,users:[],session:null,orders:{}};

  // Учебный хеш пароля (работает и на file://). НЕ для продакшена!
  function hashPassword(password) {
    let h = 0;
    const s = 'moda-mia-salt::' + password;
    for (let i = 0; i < s.length; i++) {
      h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    }
    return Promise.resolve('h' + Math.abs(h).toString(16));
  }

  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    state.cart = (Array.isArray(raw.cart) ? raw.cart : []).filter(i => product(i.id)?.sizes.includes(i.size) && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 10);
    state.favorites = [...new Set(Array.isArray(raw.favorites) ? raw.favorites.filter(id => product(id)) : [])];
    state.promo = raw.promo === true;
    state.promoCode = typeof raw.promoCode === 'string' ? raw.promoCode : (state.promo ? 'MIA10' : '');
    state.subscribed = raw.subscribed === true;
    state.lastOrder = raw.lastOrder && typeof raw.lastOrder.number === 'string' && Number.isFinite(raw.lastOrder.total) ? raw.lastOrder : null;
    state.users = (Array.isArray(raw.users) ? raw.users : []).filter(u =>
      u && typeof u.id === 'string' && typeof u.email === 'string' &&
      typeof u.passHash === 'string' && typeof u.name === 'string');
    state.session = raw.session && state.users.some(u => u.id === raw.session.userId) ? raw.session : null;
    state.orders = raw.orders && typeof raw.orders === 'object' ? raw.orders : {};
  } catch (_) { /* Сайт работает и при недоступном localStorage. */ }

  let storageWarned = false;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (_) { if (!storageWarned) {storageWarned = true;toast('Браузер не сохраняет данные. Корзина работает до закрытия страницы.');} }
    counters();
  }
  function counters() {
    for (const [id,count] of [['cart-count',state.cart.reduce((a,i)=>a+i.qty,0)],['fav-count',state.favorites.length]]) {
      const el = document.getElementById(id); el.textContent = count; el.hidden = count === 0;
    }
  }
  let toastTimer;
  function toast(message) {
    const el = document.querySelector('#toast'); el.textContent = message; el.classList.add('visible');
    clearTimeout(toastTimer); toastTimer = setTimeout(()=>el.classList.remove('visible'),3500);
  }
  let modalTrigger = null;
  function showModal(content) {
    modalTrigger = document.activeElement;
    modal.innerHTML = `<div class="modal-body"><button class="modal-close" data-action="close-modal" aria-label="Закрыть окно">${icon('close')}</button>${content}</div>`;
    if (!modal.open) modal.showModal();
    document.body.classList.add('modal-open');
  }
  function closeModal() { modal.close(); }
  modal.addEventListener('close',()=>{document.body.classList.remove('modal-open');if(modalTrigger?.isConnected)modalTrigger.focus();});
  modal.addEventListener('click',e=>{if(e.target===modal)closeModal();});
  function crumbs(name,extra='') { return `<div class="breadcrumbs"><a href="#/">Главная</a><span>/</span>${extra}${esc(name)}</div>`; }
  function pageHead(title,description='',eyebrow='MODA MIA') {return `<div class="page-head"><span class="eyebrow">${eyebrow}</span><h1>${title}</h1>${description?`<p>${description}</p>`:''}</div>`;}
  function heartButton(id) {const active=state.favorites.includes(id);return `<button class="favorite-btn${active?' active':''}" data-action="favorite" data-id="${id}" aria-label="${active?'Убрать из избранного':'В избранное'}" aria-pressed="${active}">${icon('heart')}</button>`;}
  function card(p) { return `<article class="product-card"><div class="product-image"><a href="#/product/${p.id}" aria-label="${esc(p.name)}"><img src="assets/${p.image}" alt="${esc(p.name+' — '+p.color)}" loading="lazy" style="object-position:${p.position||'center'}"></a>${p.badge?`<span class="badge${p.oldPrice?' sale':''}">${p.badge}</span>`:''}${heartButton(p.id)}<button class="quick-add" data-action="quick" data-id="${p.id}">${icon('bag')} Быстрый просмотр</button></div><div class="product-info"><a class="product-name" href="#/product/${p.id}">${p.name}</a><span class="product-color"><i class="color-dot" style="background:${p.hex}"></i>${p.color}</span><div class="price">${money(p.price)}${p.oldPrice?`<del>${money(p.oldPrice)}</del>`:''}</div></div></article>`; }

  function home() {
    return `<section class="hero"><div class="hero-copy"><span class="eyebrow">Осень / Зима 2026 · Новая коллекция</span><h1>Ваш стиль.<br><em>Ваша история.</em></h1><p>Вещи, которые становятся частью вас.<br>Для больших планов и маленьких<br>счастливых моментов.</p><a class="btn" href="#/catalog">Открыть коллекцию ${icon('arrow')}</a><div class="hero-footnote">ОСТАВАЙТЕСЬ СОБОЙ. МЕНЯЙТЕ ОБРАЗЫ.</div></div><div class="hero-visual"><img src="assets/hero.png" alt="Образ Moda Mia: пальто оттенка кэмел, светлый трикотаж и бордовая сумка" fetchpriority="high"><span class="hero-number">THE AUTUMN EDIT / 01</span><a href="#/lookbook" class="hero-caption">${icon('spark')}<span>Красота простых вещей<small>The everyday collection</small></span></a></div></section>
    <div class="benefits"><div>${icon('truck')}<span>Бесплатная доставка от 10 000 ₽</span></div><div>${icon('leaf')}<span>Продуманные детали и фактуры</span></div><div>${icon('return')}<span>Поможем подобрать ваш размер</span></div></div>
    <section class="section container"><div class="section-head"><div><span class="eyebrow">Соберите свой гардероб</span><h2>В вашем стиле</h2></div><a class="text-link" href="#/catalog">Вся коллекция ${icon('arrow')}</a></div><div class="category-grid">${[
      ['dresses','Платья','Для особенных моментов','dress-black.jpg'],['outerwear','Верхняя одежда','Согревающая классика','hero.png'],['knitwear','Трикотаж','Объятия в каждой петле','sweater.jpg'],['bottoms','Брюки и костюмы','Ваш повседневный ритм','trousers.jpg']
    ].map(([id,name,sub,img])=>`<a class="category-card" href="#/catalog?category=${id}"><img src="assets/${img}" alt="${name}" loading="lazy"><div class="category-overlay"><div><h3>${name}</h3><small>${sub}</small></div>${icon('arrow')}</div></a>`).join('')}</div></section>
    <section class="section container" style="padding-top:10px"><div class="section-head"><div><span class="eyebrow">Выбор Moda Mia</span><h2>В центре внимания</h2></div><a class="text-link" href="#/catalog?new=1">Все новинки ${icon('arrow')}</a></div><div class="product-grid">${products.slice(0,4).map(card).join('')}</div></section>
    <section class="editorial-section"><img src="assets/collection.jpg" alt="Палитра базового гардероба: светлые рубашки и натуральные оттенки" loading="lazy"><div class="editorial-copy"><span class="eyebrow">Философия Moda Mia</span><h2>Меньше лишнего.<br>Больше вас.</h2><p>Мы верим в гардероб, в котором каждая вещь на своём месте. В спокойные оттенки, выразительные детали и свободу быть разной.</p><a class="text-link" href="#/about">Ближе к бренду ${icon('arrow')}</a></div></section>
    <section class="newsletter"><span class="eyebrow">Письма с вдохновением</span><h2>Будем ближе</h2><p>Новые коллекции, идеи образов и немного красивого в вашей почте.</p><form id="newsletter-form"><label class="sr-label" for="newsletter-email" hidden>Ваш email</label><input id="newsletter-email" name="email" type="email" placeholder="Ваш email" aria-label="Ваш email" required maxlength="120"><button type="submit" aria-label="Подписаться">${icon('arrow')}</button></form><p class="note">Демонстрационная подписка: email не отправляется и не сохраняется.</p></section>`;
  }
  let preserveScroll = false;
  function routeInfo() {const h=location.hash.slice(1)||'/';const [path,q='']=h.split('?');return {path,params:new URLSearchParams(q)};}
  function catalogGo(key,value) {const {params}=routeInfo();if(value)params.set(key,value);else params.delete(key);preserveScroll=true;const next='/catalog'+(params.size?'?'+params:'');if(location.hash.slice(1)===next)render();else location.hash=next;}

  function filtered(params) {
    let list=products.filter(p=>
      (!params.get('category')||params.get('category')==='all'||p.category===params.get('category'))&&
      (!params.get('size')||p.sizes.includes(params.get('size')))&&
      (!params.get('max')||p.price<=Number(params.get('max')))&&
      (!params.get('color')||p.color===params.get('color'))&&
      (!params.get('new')||p.new)&&
      (!params.get('sale')||p.oldPrice)&&
      (!params.get('q')||(p.name+' '+p.color+' '+byCategory(p.category)+' '+p.description+' '+p.material).toLowerCase().includes(params.get('q').toLowerCase()))
    );
    if(params.get('sort')==='price-up')list.sort((a,b)=>a.price-b.price);
    if(params.get('sort')==='price-down')list.sort((a,b)=>b.price-a.price);
    if(params.get('sort')==='new')list.sort((a,b)=>(b.new?1:0)-(a.new?1:0));
    if(params.get('sort')==='name')list.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
    return list;
  }

  function catalog(params) {
    const list=filtered(params);const cat=params.get('category')||'all';
    const color=params.get('color')||'';
    return `<div class="container">${crumbs('Каталог')}<div class="page-head"><span class="eyebrow">The everyday collection</span><div class="title-row"><h1>${params.get('new')?'Новая коллекция':'Ваша новая история'}</h1><span class="count-label">${products.length} моделей</span></div><p>Найдите вещи, с которыми хочется проводить каждый день.</p></div><div class="category-tabs">${categories.map(c=>`<button class="chip${cat===c.id?' active':''}" data-action="category" data-value="${c.id}">${c.name}</button>`).join('')}</div>
    <div class="catalog-layout"><aside class="filters" id="catalog-filters" aria-label="Фильтры каталога"><div class="filter-title"><strong>Фильтры</strong><button data-action="reset-filters">Сбросить</button></div><div class="filter-group"><h3>Подборка</h3><label class="filter-row"><input type="checkbox" data-filter="new" ${params.get('new')?'checked':''}>Новинки</label><label class="filter-row"><input type="checkbox" data-filter="sale" ${params.get('sale')?'checked':''}>Специальная цена</label></div><div class="filter-group"><h3>Размер</h3><div class="filter-sizes">${['XS','S','M','L','XL'].map(s=>`<button data-action="filter-size" data-value="${s}" class="${params.get('size')===s?'active':''}" aria-pressed="${params.get('size')===s}">${s}</button>`).join('')}</div></div><div class="filter-group"><h3>Цвет</h3><div class="filter-sizes" style="gap:8px">${COLOR_LIST.map(c=>`<button data-action="filter-color" data-value="${esc(c)}" class="${color===c?'active':''}" aria-pressed="${color===c}" title="${esc(c)}" style="width:auto;padding:0 10px;font-size:10px">${esc(c)}</button>`).join('')}</div></div><div class="filter-group"><h3>Цена, ₽</h3><select aria-label="Максимальная цена" data-filter="max">${[['','Любая цена'],['5000','До 5 000 ₽'],['8000','До 8 000 ₽'],['10000','До 10 000 ₽']].map(([v,t])=>`<option value="${v}" ${params.get('max')===v?'selected':''}>${t}</option>`).join('')}</select></div><div class="filter-group"><p class="muted" style="font-size:10px">Не уверены в размере?</p><button class="text-button" data-action="sizes" style="margin-top:10px">Таблица размеров ↗</button></div></aside><div><div class="catalog-toolbar"><span>Найдено товаров: <strong>${list.length}</strong></span><button class="mobile-filter-button" data-action="toggle-filters">${icon('filter')} Фильтры</button><label>Сортировать: <select aria-label="Сортировка" data-filter="sort">${[['','По умолчанию'],['new','Сначала новинки'],['price-up','Сначала дешевле'],['price-down','Сначала дороже'],['name','По названию']].map(([v,t])=>`<option value="${v}" ${params.get('sort')===v?'selected':''}>${t}</option>`).join('')}</select></label></div>${params.get('q')?`<div class="search-tag">Поиск: «${esc(params.get('q'))}» <button data-action="clear-search" aria-label="Очистить поиск">×</button></div>`:''}${list.length?`<div class="product-grid catalog-products">${list.map(card).join('')}</div>`:empty('Ничего не найдено','Попробуйте другой запрос или измените фильтры.','Сбросить фильтры','#/catalog','search')}</div></div></div>`;
  }
  function sizeButtons(p) {return ['XS','S','M','L','XL'].map(s=>`<button type="button" class="size-btn" data-action="select-size" data-size="${s}" ${p.sizes.includes(s)?'':'disabled'} aria-pressed="false" aria-label="Размер ${s}${p.sizes.includes(s)?'':' — нет в наличии'}">${s}</button>`).join('');}
  function detail(id) {
    const p=product(id);if(!p)return notFound();
    return `<div class="container">${crumbs(p.name,'<a href="#/catalog">Каталог</a><span>/</span>')}<div class="product-page"><div class="product-gallery"><div class="product-thumbs"><button class="thumb active" aria-label="Основное фото" data-action="image-fit"><img src="assets/${p.image}" alt="${p.name}"></button><button class="thumb" aria-label="Рассмотреть деталь" data-action="image-zoom"><img src="assets/${p.image}" alt="Увеличение фотографии" style="object-position:50% 25%"></button></div><div class="main-product-image"><img src="assets/${p.image}" alt="${p.name}, ${p.color}" style="object-position:${p.position||'center'}" data-action="image-zoom">${p.badge?`<span class="badge">${p.badge}</span>`:''}</div></div><div class="product-details" data-product="${p.id}"><span class="eyebrow">${byCategory(p.category)} · Moda Mia</span><h1>${p.name}</h1><span class="availability">В наличии · ${p.fit}</span><div class="price">${money(p.price)}${p.oldPrice?`<del>${money(p.oldPrice)}</del>`:''}</div><div class="product-color-label">Цвет: <strong>${p.color}</strong></div><div class="color-swatch" title="${p.color}"><span style="background:${p.hex}"></span></div><div class="size-heading"><span>Выберите размер</span><button class="text-button" data-action="sizes">Таблица размеров</button></div><div class="sizes">${sizeButtons(p)}</div><p class="size-hint" aria-live="polite">Нажмите на подходящий размер</p><div class="purchase-row"><button class="btn" data-action="add-cart" data-id="${p.id}">Добавить в корзину ${icon('bag')}</button>${heartButton(p.id)}</div><div class="delivery-note">${icon('truck')}Доставка бесплатно от 10 000 ₽ после скидки</div><details open><summary>Об этой вещи</summary><p>${p.description}</p></details><details><summary>Состав и уход</summary><p>${p.material}. Щадящая чистка; следуйте обозначениям на ярлыке. Характеристики в учебном каталоге приведены для демонстрации.</p></details><details><summary>Доставка и оплата</summary><p>В демонстрационной версии доступны курьерская доставка и пункт выдачи. Заказ сохраняется только в вашем браузере; реальная оплата не производится. <a class="text-link" href="#/delivery">Подробнее</a></p></details></div></div><section class="section" style="padding-top:20px"><div class="section-head"><div><span class="eyebrow">Продолжите знакомство</span><h2>Вам может понравиться</h2></div></div><div class="product-grid">${products.filter(x=>x.id!==p.id).slice(0,4).map(card).join('')}</div></section></div>`;
  }

  // Промокоды: MIA10 — 10%, WELCOME15 — 15%
  const PROMOS = {MIA10:10, WELCOME15:15};
  function promoPercent() { return state.promo ? (PROMOS[state.promoCode] || 0) : 0; }
  function totals(delivery='courier') {
    const count=state.cart.reduce((a,i)=>a+i.qty,0);
    const subtotal=state.cart.reduce((a,i)=>a+product(i.id).price*i.qty,0);
    const discount=state.promo?Math.round(subtotal*(promoPercent()/100)):0;
    const shipping=count===0||subtotal-discount>=10000?0:delivery==='pickup'?190:390;
    return {count,subtotal,discount,shipping,total:subtotal-discount+shipping};
  }
  function summary(checkout=false,delivery='courier') {const t=totals(delivery);return `<div class="summary-box"><h2>Ваш заказ</h2><div class="summary-row"><span>Товары (${t.count})</span><span>${money(t.subtotal)}</span></div>${t.discount?`<div class="summary-row"><span>Скидка ${esc(state.promoCode)} (${promoPercent()}%)</span><span>−${money(t.discount)}</span></div>`:''}<div class="summary-row"><span>Доставка</span><span>${t.shipping?money(t.shipping):'Бесплатно'}</span></div>${!checkout?`<form class="promo-form" id="promo-form"><input name="promo" placeholder="Промокод" aria-label="Промокод" value="${state.promo?esc(state.promoCode):''}" maxlength="20"><button type="submit" aria-label="Применить промокод">${icon('arrow')}</button></form><p class="${state.promo?'promo-success':'promo-hint'}">${state.promo?`Промокод ${esc(state.promoCode)} применён: скидка ${promoPercent()}%`:'Попробуйте промокод MIA10 (10%) или WELCOME15 (15%)'}</p>`:''}<div class="summary-row total"><strong>Итого</strong><strong>${money(t.total)}</strong></div>${!checkout?`<a href="#/checkout" class="btn full">Оформить заказ ${icon('arrow')}</a><p class="muted">Демонстрационная покупка<br>Без списания средств</p>`:`<p class="muted">Все суммы рассчитываются автоматически.<br>Оплата в этой версии не подключена.</p>`}</div>`;}
  function empty(title,desc,label,href,ico='bag') {return `<div class="empty-state">${icon(ico)}<h2>${title}</h2><p>${desc}</p><a class="btn" href="${href}">${label} ${icon('arrow')}</a></div>`;}
  function cart() {
    return `<div class="container">${crumbs('Корзина')}${pageHead('Ваша корзина',state.cart.length?'Почти ваши. Осталось совсем немного.':'Здесь будут вещи, которые вам понравились.','СОБРАНО С ЛЮБОВЬЮ')}${!state.cart.length?empty('Начнём с вдохновения?','В корзине пока нет товаров. Посмотрите коллекцию и найдите своё.','Перейти в каталог','#/catalog'):`<div class="cart-layout"><div>${state.cart.map((i,index)=>{const p=product(i.id);return `<article class="cart-line"><img src="assets/${p.image}" alt="${p.name}" style="object-position:${p.position||'center'}"><div><a href="#/product/${p.id}"><h3>${p.name}</h3></a><p>${p.color} · Размер ${i.size}</p><p>Артикул MM-${String(products.indexOf(p)+1).padStart(3,'0')}</p><div class="quantity" aria-label="Количество"><button data-action="quantity" data-index="${index}" data-delta="-1" aria-label="Уменьшить количество ${p.name}" ${i.qty===1?'disabled':''}>−</button><span>${i.qty}</span><button data-action="quantity" data-index="${index}" data-delta="1" aria-label="Увеличить количество ${p.name}" ${i.qty>=10?'disabled':''}>+</button></div></div><div class="cart-line-right"><div class="price">${money(p.price*i.qty)}</div><button class="remove-btn" data-action="remove-cart" data-index="${index}">Удалить</button></div></article>`;}).join('')}<a class="text-link continue-link" href="#/catalog">Продолжить покупки ${icon('arrow')}</a></div><div>${summary()}</div></div>`}</div>`;
  }
  function favorites() {return `<div class="container">${crumbs('Избранное')}${pageHead('Только любимое','Сохраните то, что откликнулось. Вернуться к любимым вещам всегда приятно.','ВАША ЛИЧНАЯ ПОДБОРКА')}${state.favorites.length?`<div class="product-grid section" style="padding-top:10px">${products.filter(p=>state.favorites.includes(p.id)).map(card).join('')}</div>`:empty('Любимое найдётся','Нажимайте на сердечко рядом с вещью, чтобы сохранить её здесь.','Найти своё','#/catalog','heart')}</div>`;}
  function checkout() {
    if(!state.cart.length)return `<div class="container">${crumbs('Оформление заказа')}${empty('Корзина пока пуста','Добавьте хотя бы один товар, чтобы перейти к оформлению.','Перейти в каталог','#/catalog')}</div>`;
    return `<div class="container">${crumbs('Оформление заказа','<a href="#/cart">Корзина</a><span>/</span>')}${pageHead('Последний штрих','','ОФОРМЛЕНИЕ ЗАКАЗА')}<div class="demo-notice">${icon('info')}<span>Учебный магазин: заказ не отправляется продавцу, деньги не списываются. Для показа используйте вымышленные данные.</span></div><div class="checkout-layout"><form id="checkout-form" class="checkout-form"><section><h2><span class="step-number">1</span>Контактные данные</h2><div class="form-grid"><label class="field">Имя и фамилия *<input name="name" autocomplete="name" placeholder="Как к вам обращаться" required minlength="2" maxlength="80"></label><label class="field">Телефон *<input name="phone" type="tel" autocomplete="tel" placeholder="+7 (___) ___-__-__" required maxlength="22" inputmode="tel"></label><label class="field wide">Email *<input name="email" type="email" autocomplete="email" placeholder="you@example.com" required maxlength="120"></label></div><button type="button" class="text-button" style="margin-top:15px;color:var(--muted)" data-action="demo-form">Заполнить пример для демонстрации</button></section><section><h2><span class="step-number">2</span>Способ получения</h2><label class="radio-card"><div><input type="radio" name="delivery" value="courier" checked><span>Курьерская доставка<small>До указанного адреса · 3–5 дней</small></span></div><span>390 ₽</span></label><label class="radio-card"><div><input type="radio" name="delivery" value="pickup"><span>Пункт выдачи<small>Учебный ПВЗ · 2–4 дня</small></span></div><span>190 ₽</span></label><p class="promo-hint" style="margin-bottom:18px">От 10 000 ₽ после скидки — бесплатно. Сроки приведены для демонстрации.</p><div class="form-grid"><label class="field">Город *<input name="city" placeholder="Ваш город" required maxlength="80"></label><label class="field">Адрес / адрес пункта выдачи *<input name="address" placeholder="Улица, дом" required maxlength="160"></label><label class="field wide">Комментарий к заказу<textarea name="comment" rows="3" placeholder="Пожелания к получению заказа" maxlength="500"></textarea></label></div></section><section><h2><span class="step-number">3</span>Оплата</h2><label class="radio-card"><div><input type="radio" checked name="payment" value="demo"><span>При получении<small>Демонстрационный сценарий, без оплаты</small></span></div>${icon('lock')}</label><label class="agreement"><input name="agreement" type="checkbox" required><span>Я ознакомлен(а) с <a href="#/privacy" target="_blank" rel="noopener" style="text-decoration:underline">описанием обработки данных</a> и понимаю, что это учебный заказ.</span></label><button type="submit" class="btn full">Подтвердить учебный заказ ${icon('arrow')}</button></section></form><div id="checkout-summary">${summary(true)}</div></div></div>`;
  }
  function success() {
    const o=state.lastOrder;if(!o)return `<div class="container">${empty('Здесь появится ваш заказ','Оформите учебную покупку, чтобы увидеть подтверждение.','Перейти в каталог','#/catalog')}</div>`;
    return `<div class="success-page"><div class="success-icon">${icon('check')}</div><span class="eyebrow">Всё получилось</span><h1>Спасибо за ваш выбор!</h1><p>Учебный заказ успешно сформирован. Этот экран демонстрирует завершение покупки в магазине Moda Mia.</p><div class="order-info"><div class="summary-row"><span>Номер заказа</span><strong>${esc(o.number)}</strong></div><div class="summary-row"><span>Дата</span><span>${esc(o.date)}</span></div><div class="summary-row"><span>Товаров</span><span>${o.count}</span></div><div class="summary-row"><span>Способ получения</span><span>${o.delivery==='pickup'?'Пункт выдачи':'Курьер'}</span></div><div class="summary-row total"><strong>Итого</strong><strong>${money(o.total)}</strong></div></div><p>Данные никуда не отправлены. Реальный заказ и платёж не создаются.</p><a class="btn" href="#/catalog">Вернуться к коллекции ${icon('arrow')}</a><br><a class="text-link" style="margin-top:22px" href="#/presentation">К презентации проекта</a></div>`;
  }
  function about() {return `<div class="container">${crumbs('О бренде')}<section class="story-hero"><img src="assets/collection.jpg" alt="Гардероб в спокойных натуральных оттенках"><div class="story-copy"><span class="eyebrow">История, в которой вы главная</span><h1>Одежда.<br>Настроение.<br>Вы.</h1><p>Moda Mia — о свободе выбирать себя. Сегодня — собранную и решительную. Завтра — мягкую и мечтательную. Мы собрали коллекцию, которая оставляет место вашему характеру.</p></div></section><div class="values"><div><span>01</span><h3>Личный стиль</h3><p>Гардероб не должен диктовать правила. Сочетайте вещи, пробуйте новые пропорции и находите то, что нравится именно вам.</p></div><div><span>02</span><h3>Красота деталей</h3><p>Фактура ткани, линия плеча, оттенок пуговицы. Именно небольшие детали делают привычный образ особенным.</p></div><div><span>03</span><h3>Каждый день</h3><p>Для прогулки без маршрута, важной встречи или кофе с подругой. Любимые вещи живут вместе с вами.</p></div></div><div class="demo-notice">${icon('info')}<span>Moda Mia представлен как учебная концепция магазина. Каталог, цены и условия используются для демонстрации технического проекта сайта.</span></div><div style="text-align:center;padding:25px 0 60px"><a class="btn" href="#/catalog">Знакомство с коллекцией ${icon('arrow')}</a></div></div>`;}
  function delivery() {return `<div class="container">${crumbs('Доставка и оплата')}${pageHead('Продумано до мелочей','Всё о том, как выбранные вещи могут оказаться у вас.','ДОСТАВКА И ОПЛАТА')}<div class="info-layout"><section class="info-panel">${icon('truck')}<h2>Удобное получение</h2><p>Выберите подходящий вариант при оформлении заказа.</p><table class="table"><thead><tr><th>Способ</th><th>Срок</th><th>Стоимость</th></tr></thead><tbody><tr><td>Курьер</td><td>3–5 дней</td><td>390 ₽</td></tr><tr><td>Пункт выдачи</td><td>2–4 дня</td><td>190 ₽</td></tr><tr><td>От 10 000 ₽</td><td>По способу</td><td>Бесплатно</td></tr></tbody></table><p>Бесплатная доставка рассчитывается по стоимости товаров после применения промокода.</p></section><section class="info-panel">${icon('lock')}<h2>Простое оформление</h2><p>В учебной версии показан сценарий оплаты при получении. Банковские реквизиты не запрашиваются.</p><ul><li>Выберите модель и размер.</li><li>Проверьте количество в корзине.</li><li>Примените промокод MIA10 или WELCOME15, если хотите.</li><li>Заполните пример контактных данных.</li><li>Получите подтверждение учебного заказа.</li></ul></section><section class="info-panel">${icon('return')}<h2>Подбор размера</h2><p>Сравните свои мерки с размерной таблицей перед выбором. Наличие размера отмечено прямо на странице товара.</p><button class="text-link" style="margin-top:20px" data-action="sizes">Открыть таблицу размеров ${icon('arrow')}</button></section><section class="info-panel">${icon('info')}<h2>О демонстрации</h2><p>Сроки, тарифы и ассортимент условные. Сайт не является действующим магазином: реальной доставки, оплаты или передачи заказа нет. Полноценный запуск потребует серверной части, подключения платёжного сервиса и юридических документов продавца.</p></section></div></div>`;}
  function lookbook() {return `<div class="container">${crumbs('Образы')}${pageHead('Вдохновение на каждый день','Два настроения. Множество способов быть собой.','MODA MIA · STYLE STORIES')}<div class="lookbook-grid"><article class="lookbook-card"><img src="assets/hero.png" alt="Спокойный городской образ с пальто кэмел"><div class="look-copy"><span class="eyebrow">Образ 01 / Тихая элегантность</span><h2>Город в вашем ритме</h2><p>Пальто Aria, светлый трикотаж и тёмные брюки. Тёплая палитра, чистые линии и выразительный бордовый акцент.</p><a class="text-link" href="#/product/coat-aria">Рассмотреть пальто ${icon('arrow')}</a></div></article><article class="lookbook-card"><img src="assets/look.jpg" alt="Голубой тренч в городском образе"><div class="look-copy"><span class="eyebrow">Образ 02 / Лёгкость движения</span><h2>Немного небесного</h2><p>Голубой тренч, мягкий пояс и лаконичные аксессуары. Образ, с которым даже привычный маршрут становится прогулкой.</p><a class="text-link" href="#/product/trench-milano">Рассмотреть тренч ${icon('arrow')}</a></div></article></div></div>`;}
  function contacts() {return `<div class="container">${crumbs('Обратная связь')}${pageHead('Давайте поговорим','Вопрос о размере, образе или работе сайта — начните с сообщения.','НА СВЯЗИ')}<div class="info-layout"><div class="info-panel">${icon('mail')}<h2>Мы рядом</h2><p>В этом проекте форма показывает взаимодействие покупателя с магазином: обязательные поля, проверку email и подтверждение заполнения.</p><p style="margin-top:18px">Это локальная демонстрация. Сообщение не отправляется и не сохраняется; используйте вымышленные данные.</p><a class="text-link" href="#/delivery" style="margin-top:25px">Вопросы о доставке ${icon('arrow')}</a></div><form id="contact-form" class="contact-form"><div class="form-grid"><label class="field">Имя *<input name="name" required minlength="2" maxlength="80" placeholder="Ваше имя"></label><label class="field">Email *<input name="email" type="email" required maxlength="120" placeholder="you@example.com"></label><label class="field wide">Тема<select name="topic"><option>Подбор размера</option><option>Вопрос о товаре</option><option>Доставка</option><option>Работа сайта</option></select></label><label class="field wide">Сообщение *<textarea name="message" required minlength="5" maxlength="1000" rows="6" placeholder="Чем мы можем помочь?"></textarea></label></div><button class="btn full" type="submit">Проверить сообщение ${icon('arrow')}</button><p class="contact-note">Учебная форма без отправки.</p></form></div></div>`;}
  function privacy() {return `<div class="container">${crumbs('Обработка данных')}${pageHead('Прозрачно и понятно','','О ДАННЫХ В УЧЕБНОМ ПРОЕКТЕ')}<div class="prose"><h2>Какие данные сохраняются</h2><p>В localStorage браузера сохраняются идентификаторы товаров в корзине и избранном, выбранные размеры и количество, состояние промокода и обезличенное подтверждение последнего учебного заказа (номер, дата, сумма, количество, способ доставки). После обновления страницы эти данные позволяют продолжить демонстрацию.</p><h2>Аккаунт пользователя</h2><p>При регистрации в localStorage сохраняются имя, email и хеш пароля (учебный, не криптостойкий). Пароль в открытом виде не хранится. Эти данные не отправляются на сервер. Не используйте реальный пароль от других сервисов.</p><h2>Какие данные не сохраняются</h2><p>Имя, телефон, email, адрес и комментарии из форм заказа не записываются в хранилище и не отправляются на сервер. Форма подписки хранит только факт демонстрационного нажатия. Для проверки форм используйте вымышленные данные. Банковские реквизиты сайт не запрашивает.</p><h2>Как очистить данные</h2><p>На странице «Презентация проекта» есть кнопка сброса демонстрационных данных. Можно также удалить данные сайта средствами браузера. Сайт не подключает аналитику, рекламу или сторонние виджеты. Все фотографии и шрифты включены в файлы проекта.</p><h2>Границы этой версии</h2><p>Это описание работы учебного интерфейса, а не юридическая политика действующего магазина. Для коммерческого запуска потребуются отдельные правовые документы, серверная обработка и меры защиты персональных данных.</p><a class="text-link" href="#/presentation">Управление демонстрацией ${icon('arrow')}</a></div></div>`;}

  // ===== НОВЫЕ ЭКРАНЫ РЕГИСТРАЦИИ =====
  function login() {
    return `<div class="container">${crumbs('Вход')}
    ${pageHead('С возвращением','Войдите, чтобы видеть историю заказов.','ЛИЧНЫЙ КАБИНЕТ')}
    <form id="login-form" class="contact-form" style="max-width:420px">
      <div class="form-grid" style="grid-template-columns:1fr">
        <label class="field">Email *<input name="email" type="email" required maxlength="120" autocomplete="email" placeholder="you@example.com"></label>
        <label class="field">Пароль *<input name="password" type="password" required minlength="8" maxlength="72" autocomplete="current-password" placeholder="Минимум 8 символов"></label>
      </div>
      <button class="btn full" type="submit" style="margin-top:20px">Войти ${icon('arrow')}</button>
      <p class="contact-note">Нет аккаунта? <a href="#/register" style="text-decoration:underline">Зарегистрироваться</a></p>
    </form></div>`;
  }

  function register() {
    return `<div class="container">${crumbs('Регистрация')}
    ${pageHead('Создайте аккаунт','Это учебная регистрация: данные остаются в вашем браузере.','НОВЫЙ ПОКУПАТЕЛЬ')}
    <div class="demo-notice">${icon('info')}<span>Пароль хранится только как учебный хеш в localStorage. Не используйте реальный пароль от других сервисов.</span></div>
    <form id="register-form" class="contact-form" style="max-width:420px">
      <div class="form-grid" style="grid-template-columns:1fr">
        <label class="field">Имя *<input name="name" required minlength="2" maxlength="80" autocomplete="name" placeholder="Как к вам обращаться"></label>
        <label class="field">Email *<input name="email" type="email" required maxlength="120" autocomplete="email" placeholder="you@example.com"></label>
        <label class="field">Пароль *<input name="password" type="password" required minlength="8" maxlength="72" autocomplete="new-password" placeholder="Минимум 8 символов"></label>
        <label class="field">Повторите пароль *<input name="password2" type="password" required minlength="8" maxlength="72" autocomplete="new-password" placeholder="Ещё раз"></label>
      </div>
      <label class="agreement"><input name="agreement" type="checkbox" required><span>Согласен(а) с <a href="#/privacy" target="_blank" rel="noopener" style="text-decoration:underline">описанием обработки данных</a>.</span></label>
      <button class="btn full" type="submit">Создать аккаунт ${icon('arrow')}</button>
      <p class="contact-note">Уже есть аккаунт? <a href="#/login" style="text-decoration:underline">Войти</a></p>
    </form></div>`;
  }

  function account() {
    if (!state.session) return `<div class="container">${crumbs('Личный кабинет')}
      ${empty('Вы не вошли','Войдите или создайте учебный аккаунт.','Войти','#/login','user')}</div>`;
    const u = state.users.find(x => x.id === state.session.userId);
    if (!u) { state.session = null; save(); return account(); }
    const list = state.orders[u.id] || [];
    return `<div class="container">${crumbs('Личный кабинет')}
    ${pageHead('Здравствуйте, ' + esc(u.name),'','ВАШ АККАУНТ')}
    <div class="info-layout">
      <section class="info-panel">${icon('user')}<h2>Профиль</h2>
        <div class="summary-row"><span>Имя</span><strong>${esc(u.name)}</strong></div>
        <div class="summary-row"><span>Email</span><span>${esc(u.email)}</span></div>
        <div class="summary-row"><span>Регистрация</span><span>${esc(new Date(u.createdAt).toLocaleDateString('ru-RU'))}</span></div>
        <button class="btn outline" data-action="logout" style="margin-top:20px">Выйти ${icon('logout')}</button>
        <button class="btn outline" data-action="open-change-password" style="margin-top:12px;width:100%">Сменить пароль</button>
        <button class="btn outline" data-action="open-delete-account" style="margin-top:12px;width:100%;border-color:#b03a3a;color:#b03a3a">Удалить аккаунт</button>
      </section>
      <section class="info-panel">${icon('bag')}<h2>Учебные заказы</h2>
        ${list.length ? list.map(o => `<div class="summary-row"><span>${esc(o.number)} · ${esc(o.date)}</span><strong>${money(o.total)}</strong></div>`).join('')
          : '<p>Пока нет оформленных учебных заказов.</p>'}
      </section>
    </div></div>`;
  }
  // ===== КОНЕЦ НОВЫХ ЭКРАНОВ =====

  function presentation() {
    const screens=[['Главная страница','Фирменный стиль, баннер, категории, подборка товаров.','#/'],['Каталог','Категории, фильтры, поиск и сортировка.','#/catalog'],['Карточка товара','Описание, цена, выбор размера и покупка.','#/product/coat-aria'],['Избранное','Сохранённые модели для будущей покупки.','#/favorites'],['Корзина','Состав заказа, количество, промокод и итог.','#/cart'],['Оформление заказа','Контактные данные и способ получения.','#/checkout'],['Подтверждение','Завершение демонстрационного заказа.','#/success'],['Образы','Редакционная подача новой коллекции.','#/lookbook'],['Регистрация','Создание учебного аккаунта.','#/register'],['Личный кабинет','Профиль и история заказов.','#/account'],['Мобильная версия','Адаптивный сайт в рамке смартфона.','#/mobile']];
    return `<div class="container">${crumbs('Презентация проекта')}${pageHead('Moda Mia. В деталях.','Материал для демонстрации и скриншотов к курсовой работе.','ТЕХНИЧЕСКИЙ ПРОЕКТ САЙТА')}<section class="presentation-intro"><div><h2>От первого взгляда<br>до оформления заказа</h2><p>Разработка технического проекта сайта для магазина женской одежды «Moda Mia». Интерактивный прототип с полным пользовательским сценарием покупки.</p></div><div><button class="btn full" data-action="seed-demo">Подготовить сайт для показа ${icon('spark')}</button><button class="btn outline" data-action="reset-demo">Сбросить демонстрационные данные</button></div></section><div class="demo-notice">${icon('info')}<span>Кнопка подготовки добавит примеры в корзину, избранное и подтверждение заказа. После этого можно открыть любой экран и сделать скриншот. Содержимое демонстрационной корзины будет заменено.</span></div><div class="screen-links">${screens.map(([name,desc,url],i)=>`<a class="screen-link" href="${url}"><span>${String(i+1).padStart(2,'0')}</span><div><h3>${name}</h3><p>${desc}</p>${icon('arrow')}</div></a>`).join('')}</div><div class="presentation-tech"><div><h2>Как показать проект</h2><ol><li>Нажмите «Подготовить сайт для показа».</li><li>Покажите главную страницу и каталог.</li><li>В каталоге измените размер, цену, цвет или сортировку.</li><li>В карточке товара выберите размер и добавьте вещь в корзину.</li><li>Примените MIA10 или WELCOME15 и измените количество.</li><li>На оформлении нажмите «Заполнить пример для демонстрации», отметьте согласие и подтвердите заказ.</li><li>Сделайте скриншоты нужных экранов. Для телефона откройте «Мобильная версия» или сам сайт на смартфоне.</li></ol></div><div><h2>Техническая структура</h2><div class="arch-flow"><span>HTML5 · структура страниц</span><b>↓</b><span>CSS3 · стиль и адаптивные сетки</span><b>↓</b><span>JavaScript · каталог, фильтры, расчёты</span><b>↓</b><span>localStorage · корзина, избранное, аккаунты</span></div></div></div><div class="presentation-tech"><div><h2>Что реализовано</h2><p>10 моделей, 4 категории, 5 размеров. Поиск по названию, цвету, категории, описанию и составу. Фильтрация по размеру, цене, цвету, новизне и скидке. Сортировка, включая «Сначала новинки». Избранное. Корзина с количеством. Промокоды MIA10 (10%) и WELCOME15 (15%). Доставка по порогу суммы. Проверка обязательных полей и подтверждение учебного заказа. Регистрация и вход с учебным хешированием пароля, личный кабинет с историей заказов, сменой пароля и удалением аккаунта.</p></div><div><h2>Границы проекта</h2><p>Готовый автономный интерфейс для учебной демонстрации. Сервер, административная панель, реальные платежи и передача заказов не входят в эту версию. Аутентификация клиентская, демонстрационная: пароли хранятся в виде учебного хеша в localStorage, что не подходит для продакшена. Товарные данные — демонстрационные. Фотографии включены локально; сведения об источниках находятся в файле CREDITS.md.</p></div></div></div>`;
  }
  function mobile() {return `<div class="container">${crumbs('Мобильная версия')}${pageHead('В вашем ритме','Интерактивный экран: можно листать страницу, открыть каталог и добавить товар.','АДАПТИВНАЯ ВЕРСИЯ')}<div class="mobile-preview-box"><iframe title="Мобильная версия Moda Mia" src="index.html#/"></iframe></div></div>`;}
  function notFound() {return `<div class="container">${empty('Страница не найдена','Возможно, адрес изменился. Все вещи доступны в каталоге.','Открыть каталог','#/catalog','search')}</div>`;}
  function render() {
    const scroll=window.scrollY;const {path,params}=routeInfo();closeMobile();if(modal.open)closeModal();
    const map={'/':home,'/catalog':()=>catalog(params),'/cart':cart,'/favorites':favorites,'/checkout':checkout,'/success':success,'/about':about,'/delivery':delivery,'/lookbook':lookbook,'/contacts':contacts,'/privacy':privacy,'/presentation':presentation,'/mobile':mobile,'/login':login,'/register':register,'/account':account};
    main.innerHTML=path.startsWith('/product/')?detail(path.split('/')[2]):(map[path]||notFound)();
    const title=main.querySelector('h1')?.textContent||'Ваш стиль. Ваша история.';
    document.title='Moda Mia — '+title;
    document.querySelectorAll('[data-icon]').forEach(e=>{e.innerHTML=icon(e.dataset.icon);});
    counters();
    document.querySelector('#account-link')?.classList.toggle('active', !!state.session);
    if(preserveScroll){window.scrollTo({top:scroll,left:0,behavior:'instant'});preserveScroll=false;}else window.scrollTo({top:0,left:0,behavior:'instant'});
  }
  function closeMobile(){document.querySelector('#mobile-nav').hidden=true;document.querySelector('[data-action="menu"]').setAttribute('aria-expanded','false');}
  function sizesModal(){showModal(`<h2 id="modal-title">Найдите свой размер</h2><p>Сравните мерки с таблицей. Все значения указаны в сантиметрах; это базовая размерная сетка учебного каталога.</p><table class="table"><thead><tr><th>Размер</th><th>РФ</th><th>Грудь</th><th>Талия</th><th>Бёдра</th></tr></thead><tbody>${[['XS','40–42','80–84','60–64','86–90'],['S','42–44','84–88','64–68','90–94'],['M','44–46','88–92','68–72','94–98'],['L','46–48','92–96','72–76','98–102'],['XL','48–50','96–100','76–80','102–106']].map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table><p>Измеряйте обхваты без натяжения ленты. У моделей свободного кроя посадка может отличаться.</p>`);}
  function quick(id) {const p=product(id);if(!p)return;showModal(`<h2 id="modal-title">Ближе к деталям</h2><div class="quick-preview" data-product="${p.id}"><img src="assets/${p.image}" alt="${p.name}"><div><h3>${p.name}</h3><p class="muted" style="font-size:11px">${p.color}</p><div class="price">${money(p.price)}</div><span style="font-size:11px">Выберите размер</span><div class="sizes">${sizeButtons(p)}</div><p class="size-hint" aria-live="polite"></p><button class="btn" data-action="add-cart" data-id="${p.id}">Добавить в корзину</button><a class="text-link" style="margin-top:15px;font-size:10px" href="#/product/${p.id}">Все подробности ${icon('arrow')}</a></div></div>`);}
  function addToCart(id,size) {const p=product(id);if(!p||!p.sizes.includes(size))return;const item=state.cart.find(i=>i.id===id&&i.size===size);if(item){if(item.qty>=10){toast('Максимум 10 единиц одной модели и размера.');return;}item.qty++;}else state.cart.push({id,size,qty:1});save();if(modal.open)closeModal();toast(`${p.name}, ${size} — в корзине`);}
  function seedDemo(){state.cart=[{id:'coat-aria',size:'M',qty:1},{id:'trousers-rosa',size:'S',qty:1}];state.favorites=['coat-aria','poncho-luna','dress-aurora'];state.promo=false;state.promoCode='';state.lastOrder={number:'MM-DEMO-001',date:new Date().toLocaleDateString('ru-RU'),count:2,total:17580,delivery:'courier'};save();toast('Готово: корзина, избранное и пример заказа заполнены.');}

  document.addEventListener('click',e=>{
    const target=e.target.closest('[data-action]');if(!target)return;const a=target.dataset.action;if(a==='skip'){e.preventDefault();main.focus();return;}
    if(a==='menu'){const nav=document.querySelector('#mobile-nav');nav.hidden=!nav.hidden;target.setAttribute('aria-expanded',String(!nav.hidden));}
    if(a==='search'){showModal(`<h2 id="modal-title">Найдите что-то своё</h2><form class="search-form" id="search-form"><input name="query" aria-label="Поиск по каталогу" placeholder="Пальто, платье, молочный…" required maxlength="80" autocomplete="off"><button class="btn" type="submit">Найти</button></form><div class="search-suggestions"><a href="#/catalog?category=dresses">Платья</a><a href="#/catalog?category=outerwear">Верхняя одежда</a><a href="#/catalog?new=1">Новинки</a></div>`);modal.querySelector('input').focus();}
    if(a==='close-modal')closeModal();if(a==='sizes')sizesModal();
    if(a==='favorite'){const id=target.dataset.id;state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];save();document.querySelectorAll(`[data-action="favorite"][data-id="${id}"]`).forEach(el=>{const active=state.favorites.includes(id);el.classList.toggle('active',active);el.setAttribute('aria-pressed',String(active));el.setAttribute('aria-label',active?'Убрать из избранного':'В избранное');});if(routeInfo().path==='/favorites'){preserveScroll=true;render();}toast(state.favorites.includes(id)?'Сохранено в избранном':'Удалено из избранного');}
    if(a==='category')catalogGo('category',target.dataset.value==='all'?'':target.dataset.value);
    if(a==='filter-size')catalogGo('size',routeInfo().params.get('size')===target.dataset.value?'':target.dataset.value);
    if(a==='filter-color')catalogGo('color',routeInfo().params.get('color')===target.dataset.value?'':target.dataset.value);
    if(a==='reset-filters'){location.hash='/catalog';if(routeInfo().params.size===0)render();}
    if(a==='clear-search')catalogGo('q','');
    if(a==='toggle-filters')document.querySelector('#catalog-filters').classList.toggle('open');
    if(a==='quick')quick(target.dataset.id);
    if(a==='select-size'){const group=target.closest('[data-product]');group.querySelectorAll('.size-btn').forEach(b=>{b.classList.toggle('selected',b===target);b.setAttribute('aria-pressed',String(b===target));});group.dataset.size=target.dataset.size;const hint=group.querySelector('.size-hint');hint.textContent='Выбран размер '+target.dataset.size;hint.style.color='';}
    if(a==='add-cart'){const group=target.closest('[data-product]');if(!group.dataset.size){const hint=group.querySelector('.size-hint');hint.textContent='Сначала выберите размер';hint.style.color='var(--wine)';group.querySelector('.size-btn:not([disabled])')?.focus();return;}addToCart(target.dataset.id,group.dataset.size);}
    if(a==='image-zoom')document.querySelector('.main-product-image')?.classList.toggle('zoom');
    if(a==='image-fit')document.querySelector('.main-product-image')?.classList.remove('zoom');
    if(a==='quantity'){const i=state.cart[Number(target.dataset.index)];if(i){i.qty=Math.max(1,Math.min(10,i.qty+Number(target.dataset.delta)));save();preserveScroll=true;render();}}
    if(a==='remove-cart'){state.cart.splice(Number(target.dataset.index),1);save();preserveScroll=true;render();toast('Товар удалён из корзины');}
    if(a==='demo-form'){const form=document.querySelector('#checkout-form');for(const [key,value] of Object.entries({name:'Тестовый покупатель',phone:'+7 (000) 000-00-00',email:'demo@example.test',city:'Демо-город',address:'Учебная улица, дом 1',comment:'Пример для демонстрации сайта'}))form.elements[key].value=value;toast('Пример заполнен. Отметьте согласие и подтвердите учебный заказ.');}
    if(a==='seed-demo')seedDemo();
    if(a==='reset-demo')showModal(`<h2 id="modal-title">Начать с чистого листа?</h2><p>Будут удалены только демонстрационные корзина, избранное, промокод и подтверждение заказа в этом браузере.</p><button class="btn full" data-action="confirm-reset">Сбросить данные</button>`);
    if(a==='confirm-reset'){state={cart:[],favorites:[],promo:false,promoCode:'',lastOrder:null,subscribed:false,users:[],session:null,orders:{}};save();closeModal();toast('Демонстрационные данные сброшены.');}
    if(a==='logout'){state.session=null;save();toast('Вы вышли из аккаунта');location.hash='/';}

    // ===== СМЕНА ПАРОЛЯ И УДАЛЕНИЕ АККАУНТА =====
    if(a==='open-change-password'){
      showModal(`<h2 id="modal-title">Сменить пароль</h2>
        <form id="change-password-form" class="contact-form" style="max-width:380px">
          <div class="form-grid" style="grid-template-columns:1fr">
            <label class="field">Старый пароль *<input name="old" type="password" required minlength="8" maxlength="72" autocomplete="current-password"></label>
            <label class="field">Новый пароль *<input name="new" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label>
            <label class="field">Повторите новый *<input name="new2" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label>
          </div>
          <button class="btn full" type="submit" style="margin-top:18px">Сохранить ${icon('arrow')}</button>
          <p class="contact-note">Учебный пароль. Не используйте реальные пароли.</p>
        </form>`);
      modal.querySelector('input').focus();
    }
    if(a==='open-delete-account'){
      showModal(`<h2 id="modal-title">Удалить аккаунт?</h2>
        <p>Будут удалены профиль, история учебных заказов и сессия. Корзина и избранное останутся.</p>
        <button class="btn full" data-action="confirm-delete-account" style="border-color:#b03a3a;background:#b03a3a">Удалить аккаунт</button>
        <button class="btn outline full" data-action="close-modal" style="margin-top:12px">Отмена</button>`);
    }
    if(a==='confirm-delete-account'){
      if(state.session){
        const uid=state.session.userId;
        state.users=state.users.filter(u=>u.id!==uid);
        delete state.orders[uid];
        state.session=null;
        save();
      }
      closeModal();toast('Аккаунт удалён');location.hash='/';
    }
    // ===== КОНЕЦ =====
  });

  document.addEventListener('change',e=>{
    if(e.target.matches('[data-filter]')){const el=e.target;catalogGo(el.dataset.filter,el.type==='checkbox'?(el.checked?'1':''):el.value);}
    if(e.target.matches('input[name="delivery"]'))document.querySelector('#checkout-summary').innerHTML=summary(true,e.target.value);
  });

  document.addEventListener('submit',e=>{
    const form=e.target;
    if(form.id==='search-form'){e.preventDefault();const q=form.elements.query.value.trim();if(!q)return;closeModal();location.hash='/catalog?q='+encodeURIComponent(q);}
    if(form.id==='newsletter-form'){e.preventDefault();state.subscribed=true;save();form.reset();toast('Подписка показана. Email не отправлен и не сохранён.');}
    if(form.id==='contact-form'){e.preventDefault();showModal(`<h2 id="modal-title">Форма заполнена верно</h2><p>Проверка обязательных полей выполнена. В учебной версии сообщение не отправляется и не сохраняется.</p><button class="btn full" data-action="close-modal">Понятно</button>`);form.reset();}

    // Промокоды: MIA10 (10%) и WELCOME15 (15%)
    if(form.id==='promo-form'){
      e.preventDefault();
      const code=form.elements.promo.value.trim().toUpperCase();
      if(!code){state.promo=false;state.promoCode='';save();preserveScroll=true;render();return;}
      if(PROMOS[code]!==undefined){state.promo=true;state.promoCode=code;save();preserveScroll=true;render();toast(`Промокод ${code} применён: скидка ${PROMOS[code]}%`);}
      else toast('Промокод не найден. Для примера используйте MIA10 или WELCOME15.');
    }

    // ===== РЕГИСТРАЦИЯ И ВХОД =====
    if(form.id==='register-form'){
      e.preventDefault();
      const f=form.elements;
      const email=f.email.value.trim().toLowerCase();
      if(state.users.some(u=>u.email===email)){
        f.email.setCustomValidity('Этот email уже зарегистрирован');
        f.email.reportValidity();return;
      }
      f.email.setCustomValidity('');
      if(f.password.value!==f.password2.value){
        f.password2.setCustomValidity('Пароли не совпадают');
        f.password2.reportValidity();return;
      }
      f.password2.setCustomValidity('');
      if(!form.reportValidity())return;
      hashPassword(f.password.value).then(hash=>{
        const user={id:'u-'+Date.now().toString(36),name:f.name.value.trim(),email,passHash:hash,createdAt:new Date().toISOString()};
        state.users.push(user);state.session={userId:user.id};
        save();toast('Аккаунт создан. Добро пожаловать!');location.hash='/account';
      });
    }
    if(form.id==='login-form'){
      e.preventDefault();
      const f=form.elements;
      const email=f.email.value.trim().toLowerCase();
      hashPassword(f.password.value).then(hash=>{
        const user=state.users.find(u=>u.email===email&&u.passHash===hash);
        if(!user){toast('Неверный email или пароль');return;}
        state.session={userId:user.id};save();
        toast('Вы вошли как '+user.name);location.hash='/account';
      });
    }
    // ===== КОНЕЦ =====

    // ===== СМЕНА ПАРОЛЯ =====
    if(form.id==='change-password-form'){
      e.preventDefault();
      if(!state.session){closeModal();return;}
      const u=state.users.find(x=>x.id===state.session.userId);
      if(!u){closeModal();return;}
      const f=form.elements;
      hashPassword(f.old.value).then(oldHash=>{
        if(oldHash!==u.passHash){f.old.setCustomValidity('Старый пароль неверен');f.old.reportValidity();return;}
        f.old.setCustomValidity('');
        if(f.new.value!==f.new2.value){f.new2.setCustomValidity('Новые пароли не совпадают');f.new2.reportValidity();return;}
        f.new2.setCustomValidity('');
        hashPassword(f.new.value).then(newHash=>{
          u.passHash=newHash;save();closeModal();
          toast('Пароль обновлён');
          preserveScroll=true;render();
        });
      });
    }
    // ===== КОНЕЦ =====

    if(form.id==='checkout-form'){
      e.preventDefault();const phone=form.elements.phone;const digits=phone.value.replace(/\D/g,'');
      if(!/^[78]\d{10}$/.test(digits)){phone.setCustomValidity('Введите 11 цифр, начиная с 7 или 8. Для примера: +7 (000) 000-00-00');phone.reportValidity();return;}phone.setCustomValidity('');
      if(!form.reportValidity())return;if(!state.cart.length){toast('В корзине нет товаров');location.hash='/catalog';return;}
      const delivery=form.elements.delivery.value;const t=totals(delivery);
      state.lastOrder={number:'MM-'+Date.now().toString().slice(-8),date:new Date().toLocaleDateString('ru-RU'),total:t.total,count:t.count,delivery};
      if(state.session){
        const uid=state.session.userId;
        state.orders[uid]=state.orders[uid]||[];
        state.orders[uid].unshift({number:state.lastOrder.number,date:state.lastOrder.date,total:state.lastOrder.total,count:state.lastOrder.count,delivery});
      }
      state.cart=[];state.promo=false;state.promoCode='';save();location.hash='/success';
    }
  });
  document.addEventListener('input',e=>{if(e.target.name==='phone')e.target.setCustomValidity('');});
  window.addEventListener('hashchange',render);
  window.addEventListener('storage',e=>{if(e.key===KEY&&routeInfo().path==='/mobile')counters();});
  render();
})();