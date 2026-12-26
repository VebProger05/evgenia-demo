(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => document.querySelectorAll(selector);
  const number = (n) => String(n).padStart(2, '0');
  const wrap = (index, length) => (index + length) % length;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const menu = $('#navigation');
  const viewer = $('#viewer');
  const booking = $('#booking');

  $('#openMenu').addEventListener('click', () => menu.showModal());
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => menu.close()));
  $$('dialog').forEach(dialog => {
    const outside = event => {
      const rect = dialog.getBoundingClientRect();
      return event.clientX < rect.left || event.clientX > rect.right ||
             event.clientY < rect.top || event.clientY > rect.bottom;
    };
    let startedOutside = false;
    dialog.addEventListener('pointerdown', event => { startedOutside = outside(event); });
    dialog.addEventListener('click', event => {
      if (event.target.closest('[data-close]') || (startedOutside && outside(event))) dialog.close();
      startedOutside = false;
    });
  });

  function listenForSwipe(element, move) {
    let start;
    element.addEventListener('touchstart', event => {
      start = event.touches.length === 1 && !event.target.closest('a,button,video') ? event.touches[0] : null;
    }, {passive: true});
    element.addEventListener('touchcancel', () => { start = null; });
    element.addEventListener('touchend', event => {
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.clientX;
      const dy = event.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > 1.6 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
    }, {passive: true});
  }

  // Keep the first portrait visible until the chosen slide is decoded.
  const portraits = ['evgeniy', 'smile', 'garden', 'portrait'].map((id, index) => {
    const image = index ? new Image() : $('.hero-photo');
    image.dataset.picture = id;
    if (index) {
      image.alt = '';
      image.className = 'hero-photo';
      image.fetchPriority = 'low';
      image.src = 'images/' + id + '.webp';
      $('.backdrop').append(image);
    }
    return image;
  });
  let portraitIndex = 0;
  async function changePortrait(direction) {
    portraitIndex = wrap(portraitIndex + direction, portraits.length);
    const image = portraits[portraitIndex];
    try { await image.decode(); } catch {
      if (!image.naturalWidth) return;
    }
    if (image !== portraits[portraitIndex]) return;
    portraits.forEach(picture => picture.classList.toggle('active', picture === image));
    $('#current').textContent = number(portraitIndex + 1);
    $('.counter b i').style.width = (portraitIndex + 1) * 100 / portraits.length + '%';
  }
  $$('[data-slide]').forEach(button => {
    button.addEventListener('click', () => changePortrait(Number(button.dataset.slide)));
  });
  listenForSwipe($('.hero'), changePortrait);

  const videos = [
    ['voice', 'Живой вокал', '0:33'],
    ['wedding', 'Выездная церемония', '0:44'],
    ['party', 'Поёт весь зал', '0:37'],
    ['dance', 'На танцполе', '1:49'],
    ['stage', 'Вечерняя программа', '3:22'],
    ['song', 'С микрофоном в зале', '1:01'],
    ['show', 'Новогоднее шоу', '0:45']
  ];
  const photos = [
    ['loft', 'У дверей в лофте'],
    ['anniversary', 'Юбилей в кругу близких'],
    ['fun', 'В красном кресле'],
    ['garden', 'Портрет в синем смокинге'],
    ['newlyweds', 'С молодожёнами'],
    ['welcome', 'Встреча гостей'],
    ['smile', 'Евгений в кресле'],
    ['mic', 'Перед началом вечера'],
    ['sofa', 'Студийный портрет'],
    ['mascot', 'Новогодний праздник'],
    ['portrait', 'Евгений Селезнёв'],
    ['selfie', 'Селфи на празднике'],
    ['red', 'За спинкой кресла'],
    ['evgeniy', 'Вечерний портрет']
  ];
  const reels = $('.reels');
  reels.innerHTML = videos.map(([id, title, time]) => `
    <button class="reel" data-video="${id}" aria-label="Посмотреть видео «${title}», ${time}">
      <img src="media/${id}.webp" loading="lazy" alt="">
      <span class="play"><svg class="ico"><use href="#play"/></svg></span>
      <span class="reel-info"><span>${title}</span><small>${time}</small></span>
    </button>`).join('');

  function moveReels(direction) {
    const [first, second] = reels.children;
    const step = second.offsetLeft - first.offsetLeft;
    const end = reels.scrollWidth - reels.clientWidth;
    let left = Math.round(reels.scrollLeft / step) * step + direction * step;
    if (direction === 1 && reels.scrollLeft >= end - 2) left = 0;
    else if (direction === -1 && reels.scrollLeft <= 2) left = end;
    reels.scrollTo({left, behavior: reducedMotion.matches ? 'instant' : 'smooth'});
  }
  $$('[data-page]').forEach(button => {
    button.addEventListener('click', () => moveReels(Number(button.dataset.page)));
  });
  reels.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    const index = [...reels.children].indexOf(event.target);
    if (index < 0) moveReels(direction);
    else {
      const next = reels.children[wrap(index + direction, reels.children.length)];
      next.focus({preventScroll: true});
      next.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth'});
    }
  });

  // Only the video currently open in the viewer has an MP4 source.
  const stage = $('.stage');
  const viewerTitle = $('#viewer-title');
  viewerTitle.setAttribute('aria-live', 'polite');
  let collection;
  let current;
  function clearStage() {
    const player = stage.querySelector('video');
    if (player) {
      player.pause();
      player.removeAttribute('src');
      player.load();
    }
    stage.replaceChildren();
  }
  function showMedia(index) {
    clearStage();
    current = wrap(index, collection.length);
    const [id, title] = collection[current];
    const isVideo = collection === videos;
    viewerTitle.textContent = title;
    $('#view-index').textContent = (isVideo ? 'Видео ' : 'Фото ') + number(current + 1) + ' / ' + number(collection.length);
    if (!viewer.open) viewer.showModal();

    if (isVideo) {
      const player = document.createElement('video');
      player.controls = true;
      player.playsInline = true;
      player.setAttribute('aria-label', title);
      player.poster = 'media/' + id + '.webp';
      player.src = 'media/' + id + '.mp4';
      player.addEventListener('error', () => {
        if (!player.isConnected) return;
        const link = document.createElement('a');
        link.href = player.src;
        link.textContent = 'Открыть видео в отдельной вкладке';
        link.target = '_blank';
        link.rel = 'noopener';
        stage.replaceChildren(link);
      }, {once: true});
      stage.append(player);
      player.play().catch(() => { /* The browser may require a tap on Play. */ });
    } else {
      const photo = new Image();
      photo.alt = title;
      photo.src = 'images/' + id + '.webp';
      stage.append(photo);
    }
  }

  $$('[data-photo], [data-video]').forEach(button => {
    button.addEventListener('click', () => {
      collection = button.dataset.video ? videos : photos;
      showMedia(collection.findIndex(([id]) => id === (button.dataset.video || button.dataset.photo)));
    });
  });
  $$('[data-skip]').forEach(button => {
    button.addEventListener('click', () => showMedia(current + Number(button.dataset.skip)));
  });
  viewer.addEventListener('keydown', event => {
    if (event.target.matches('video') || event.defaultPrevented) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showMedia(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  listenForSwipe(stage, direction => {
    if (collection === photos) showMedia(current + direction);
  });
  viewer.addEventListener('close', () => { if (!viewer.open) clearStage(); });

  const form = $('#request');
  const result = $('#result');
  const message = $('#message');
  const status = $('#status');
  const share = $('#share');
  const channels = $('#contact .channels').cloneNode(true);
  $('#sendHelp').after(channels);
  const telegram = channels.querySelector('[data-channel="telegram"]');
  const telegramProfile = telegram.href;
  function prepareDraft() {
    const text = message.value.trim();
    telegram.href = text ? telegramProfile + '?text=' + encodeURIComponent(text) : telegramProfile;
  }
  const giftNote = 'Хочу обсудить именную песню в подарок.';
  const date = form.elements.date;
  const today = new Date();
  date.min = [today.getFullYear(), number(today.getMonth()+1), number(today.getDate())].join('-');

  function showStep(preview) {
    form.hidden = preview;
    result.hidden = !preview;
    booking.scrollTop = 0;
    status.textContent = '';
    $('#bookTitle').focus({preventScroll: true});
  }
  $$('[data-order]').forEach(button => {
    button.addEventListener('click', () => {
      if (menu.open) menu.close();
      if (button.dataset.order) form.elements.event.value = button.dataset.order;
      const note = form.elements.note;
      if (button.dataset.gift && !note.value.includes(giftNote)) note.value = [note.value.trim(), giftNote].filter(Boolean).join('\n');
      else if (!button.dataset.gift && note.value === giftNote) note.value = '';
      booking.showModal();
      showStep(false);
    });
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(form);
    const kind = {Свадьба:'свадьбу', Корпоратив:'корпоратив', Юбилей:'юбилей', Другое:'праздник'}[values.get('event')];
    const place = values.get('place').trim();
    const when = date.valueAsDate?.toLocaleDateString('ru-RU', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
    const guests = values.get('guests');
    const note = values.get('note').trim();
    const details = [place && 'Место — ' + place + '.', guests && 'Гостей — ' + guests + '.', note].filter(Boolean);
    message.value = [
      'Евгений, здравствуйте! Планируем ' + kind + (when ? ' на ' + when : '') + '.',
      ...details,
      when ? 'Подскажите, пожалуйста, свободны ли вы в эту дату и сколько будет стоить проведение?' : 'Подскажите, пожалуйста, сколько будет стоить проведение и какие даты у вас свободны?'
    ].join('\n');
    share.hidden = !navigator.share || !!(navigator.canShare && !navigator.canShare({text: message.value}));
    prepareDraft();
    showStep(true);
  });
  $('#back').addEventListener('click', () => showStep(false));
  message.addEventListener('input', () => { status.textContent = ''; prepareDraft(); });

  $('#copyMessage').addEventListener('click', async () => {
    if (!message.value.trim()) { status.textContent = 'Сначала введите текст сообщения.'; return; }
    let copied = false;
    try {
      await navigator.clipboard.writeText(message.value);
      copied = true;
    } catch {
      message.focus();
      message.select();
      message.setSelectionRange(0, message.value.length);
      try { copied = document.execCommand('copy'); } catch { /* Keep the text selected. */ }
    }
    status.textContent = copied ? 'Текст скопирован. Вставьте его в переписку с Евгением.' : 'Выделенный текст можно скопировать вручную.';
  });
  share.addEventListener('click', async () => {
    status.textContent = '';
    if (!message.value.trim()) { status.textContent = 'Сначала введите текст сообщения.'; return; }
    try { await navigator.share({text: message.value}); }
    catch (error) {
      if (error.name !== 'AbortError') status.textContent = 'Скопируйте текст и вставьте его в мессенджер.';
    }
  });
})();
