const $ = (selector) => document.querySelector(selector);
const calendars = {
  mao: { name: '毛选日历', quotes: maoQuotes },
  famous: { name: '名人名言', quotes: famousQuotes },
  folk: { name: '民谣日历', quotes: folkQuotes },
};
const requested = new URLSearchParams(location.search).get('series');
const series = Object.hasOwn(calendars, requested) ? requested : 'folk';
const { name: title, quotes } = calendars[series];
const folk = series === 'folk';
const isPoster = series !== 'mao';
document.title = `${title} · 每日一读`;
const storageKey = `${isPoster ? series : 'maoxuan'}.favorites`;
for (const [id, calendar] of Object.entries(calendars)) {
  if (series === id) continue;
  const link = document.createElement('a');
  link.href = `?series=${id}`;
  link.textContent = `切换至${calendar.name}`;
  $('#series').append(link);
}
if (isPoster) {
  document.body.classList.add('poster-page', series);
  $('.masthead h1').textContent = title;
  $('summary').setAttribute('aria-label', `${title}，切换系列`);
  $('meta[name="theme-color"]').content = folk ? '#09090b' : '#f3f6f7';
  $('article').className = 'poster';
  $('header').remove();
  $('article img').remove();
  $('.seal').remove();
  $('.masthead').hidden = false;
  $('.masthead').append($('#library'));
  const library = folk ? '歌词集' : '语录集';
  $('#library').append(library);
  $('#library').title = `${library}与收藏`;
  $('#library').setAttribute('aria-label', $('#library').title);
  $('#collection').setAttribute('aria-label', library);
  if (folk) {
    const soundscape = document.createElement('div');
    soundscape.className = 'soundscape';
    soundscape.ariaHidden = 'true';
    $('.poster').prepend(soundscape);
    $('.mark path').setAttribute(
      'd',
      'M1 12h4v6H1zM7 6h4v16H7zM13 1h4v26h-4zM19 9h4v12h-4zM25 5h4v13h-4z',
    );
    $('#all').textContent = '全部歌词';
    $('#reference').title = '查看歌曲';
    $('#listen').hidden = false;
    const picker = $('#date-picker');
    picker.hidden = false;
    picker.min = dayISO(firstFolkDay);
    picker.onchange = () => {
      if (picker.value && picker.validity.valid) showFolkDay(picker.valueAsNumber / dayMs);
      else picker.value = dayISO(selectedDay);
    };
    $('#next span').textContent = '下一天';
    $('#next path').setAttribute('d', 'M5 5v14l12-7zM20 5v14');
    $('#library path').setAttribute(
      'd',
      'M3 6h10M3 11h10M3 16h6M18 17V4l4 2M18 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    );
  }
  $('article').append($('nav'));
  const menu = $('details');
  menu.append($('#series'));
  document.addEventListener('click', (event) => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') menu.open = false;
  });
  $('#source').hidden = true;
  $('#reference').hidden = false;
} else {
  $('meta[name="theme-color"]').content = '#eee9df';
  $('.calendar img').src = 'yanan.webp';
}
let favorites = new Set();
try {
  favorites = new Set(JSON.parse(localStorage.getItem(storageKey)));
} catch {
  // In private sessions the calendar can still be read without storage.
}

let today;
let current;
let calendarDay;
let selectedDay;
let midnightTimer;
let messageTimer;

function displayDate(day, festival = '') {
  const date = new Date(day * dayMs);
  const iso = dayISO(day);
  $('#day').dateTime = iso;
  $('#day').textContent = isPoster ? iso.slice(5).replace('-', '.') : iso.slice(-2);
  $('#month').textContent = `${date.getUTCFullYear()}年${date.getUTCMonth() + 1}月`;
  const weekday = '日一二三四五六'[date.getUTCDay()];
  const label = folk ? `${date.getUTCFullYear()} · 周${weekday}` : `星期${weekday}`;
  const detail = festival || lunarDate(day);
  $('#weekday').textContent = detail ? `${label} · ${detail}` : label;
}

function showFolkDay(day) {
  selectedDay = day;
  const { index, festival } = folkYear(day).get(day);
  $('#date-picker').value = dayISO(day);
  displayDate(day, festival);
  showQuote(index);
}

function refreshDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  // Use local calendar components so a daylight-saving change never skips a quote.
  const dayNumber = Date.UTC(year, month, day) / dayMs;
  if (dayNumber !== calendarDay) {
    calendarDay = dayNumber;
    if (folk) {
      today = Math.max(firstFolkDay, dayNumber);
      showFolkDay(today);
    } else {
      today = dayNumber % quotes.length;
      displayDate(dayNumber);
      showQuote(today);
    }
    if ($('#excerpt').open) $('#excerpt').close();
    if ($('#collection').open) showEntries($('#saved').ariaPressed === 'true');
  }
  clearTimeout(midnightTimer);
  midnightTimer = setTimeout(refreshDate, new Date(year, month, day + 1) - now);
}

function quoteKey(index) {
  return quotes[index][0].replaceAll('\n', '');
}

function byline(index) {
  const [, name, work] = quotes[index];
  return isPoster ? `${name}《${work}》` : `《${name}》`;
}

function updateSaveButton() {
  const saved = favorites.has(quoteKey(current));
  $('#save').setAttribute('aria-pressed', saved);
  if (isPoster) $('#save span').textContent = saved ? '已收藏' : '收藏';
}

function renderLyric(target, index) {
  const [chinese, , , , original] = quotes[index];
  target.classList.toggle('bilingual', !!original);
  if (!original) {
    target.textContent = chinese;
    return;
  }
  const lead = document.createElement('span');
  lead.lang = 'en';
  lead.textContent = original;
  const translation = document.createElement('span');
  translation.className = 'translation';
  translation.textContent = chinese.replaceAll('\n', ' ');
  target.replaceChildren(lead, translation);
  target.style.setProperty('--characters', original.length);
}

function showQuote(index) {
  current = index;
  const [text, author, work, trackId, , art] = quotes[index];
  const lines = text.split('\n');
  $('section').classList.toggle('long-quote', lines.length === 4);
  const columns = Math.max(
    !isPoster && lines.length === 3 ? 14 : 0,
    ...lines.map((line) => line.length),
  );
  $('blockquote').style.setProperty('--columns', columns);
  if (folk) renderLyric($('blockquote'), index);
  else $('blockquote').textContent = text;
  if (isPoster) {
    const poster = $('.poster');
    if (!folk) {
      poster.classList.toggle(
        'night',
        ['moon', 'stars', 'street', 'window', 'camp', 'snow'].includes(art),
      );
    }
    poster.style.setProperty('--wide', `url(art/${art}.webp)`);
    poster.style.setProperty('--tall', `url(art/${art}-tall.webp)`);
    $('blockquote').style.setProperty('--lines', lines.length);
    $('#reference strong').textContent = author;
    $('#reference span').textContent = folk ? work : `《${work}》`;
    if (folk) {
      const [wave, { tint }] = Object.entries(folkWaves).find(([, group]) =>
        group.scenes.includes(art),
      );
      poster.style.setProperty('--wave', `url(art/${wave}.webp)`);
      document.body.style.setProperty('--tint', tint);
      const listen = $('#listen');
      listen.href = `https://open.spotify.com/track/${trackId}`;
      listen.title = `在 Spotify 收听${byline(index)}`;
      listen.setAttribute('aria-label', listen.title);
    }
    $('#today').hidden = folk ? selectedDay === today : current === today;
  } else {
    const date = work;
    $('#source').textContent =
      `——${byline(index)}${date.slice(0, 4)}年${Number(date.slice(4, 6))}月`;
    $('#source').href =
      `https://www.marxists.org/chinese/maozedong/marxist.org-chinese-mao-${date}.htm`;
  }
  updateSaveButton();
  $('output').textContent = '';
}

$('#reference').onclick = () => {
  const [, , , edition, passage] = quotes[current];
  const english = folk ? !!passage : typeof edition === 'number';
  const link = $('#excerpt a');
  $('#work').textContent = byline(current);
  const original = $('#original');
  const quote = quoteKey(current);
  if (folk) renderLyric(original, current);
  else original.textContent = quote;
  link.hidden = false;
  if (!folk && english) {
    const excerpt = document.createElement('p');
    excerpt.lang = 'en';
    excerpt.textContent = passage;
    original.append(excerpt);
  }
  if (folk) {
    $('#edition').textContent = english ? '英文歌词 · 中文试译' : '中文歌词节选';
    link.textContent = '在 Spotify 收听 ↗';
    link.href = $('#listen').href;
  } else if (english) {
    $('#edition').textContent = '英文选段 · Project Gutenberg';
    link.href = `https://www.gutenberg.org/cache/epub/${edition}/pg${edition}.txt`;
  } else if (!passage) {
    $('#edition').textContent = '维基文库';
    link.href = `https://zh.wikisource.org/zh-hans/${edition}`;
  } else {
    // Preserve the source edition's punctuation when highlighting the quote.
    const pattern = new RegExp(quote.match(/\p{L}+/gu).join('\\P{L}*'), 'u');
    const match = passage.match(pattern);
    original.textContent = passage;
    if (match) {
      const mark = document.createElement('mark');
      mark.textContent = match[0];
      original.replaceChildren(
        passage.slice(0, match.index),
        mark,
        passage.slice(match.index + match[0].length),
      );
    }
    $('#edition').textContent = `选自《${edition}》`;
    link.hidden = true;
  }
  $('#excerpt').showModal();
  original.scrollTop = 0;
  original.querySelector('mark')?.scrollIntoView({ block: 'nearest' });
};

function datedEntries() {
  const days = folkYear(selectedDay);
  const dates = new Map();
  // A common year has one fewer slot than the library. Keep that favorite reachable too.
  for (const [day, { index }] of days) dates.set(index, day);
  if (dates.size < quotes.length) {
    const nextYear = folkYear(days.keys().next().value + days.size);
    for (const [day, { index }] of nextYear) {
      if (!dates.has(index)) dates.set(index, day);
    }
  }
  return dates;
}

function showEntries(savedOnly) {
  $('#all').setAttribute('aria-pressed', !savedOnly);
  $('#saved').setAttribute('aria-pressed', savedOnly);
  const entries = $('#entries');
  entries.replaceChildren();
  const list = folk ? datedEntries() : quotes.map((_, i) => [(today + i) % quotes.length]);
  for (const [index, day] of list) {
    const key = quoteKey(index);
    if (savedOnly && !favorites.has(key)) continue;
    const entry = document.createElement('button');
    if (folk) renderLyric(entry, index);
    else entry.textContent = key;
    if (current === index) entry.setAttribute('aria-current', 'true');
    const source = document.createElement('small');
    const label = folk
      ? [day === today && '今日', dayISO(day), folkYear(day).get(day).festival]
          .filter(Boolean)
          .join(' · ')
      : index === today
        ? '今日'
        : '';
    source.textContent = `${label ? `${label} · ` : ''}${byline(index)}`;
    entry.append(source);
    entry.onclick = () => {
      if (folk) showFolkDay(day);
      else showQuote(index);
      $('#collection').close();
    };
    entries.append(entry);
  }
  if (!entries.childElementCount) {
    const empty = document.createElement('p');
    empty.textContent = `点击日历下方的爱心，收藏喜欢的${folk ? '歌词' : '语录'}。`;
    entries.append(empty);
  }
  entries.scrollTop = 0;
}

$('#save').onclick = () => {
  const key = quoteKey(current);
  const saving = !favorites.has(key);
  if (saving) favorites.add(key);
  else favorites.delete(key);
  updateSaveButton();
  const status = $('output');
  status.textContent = saving ? '已收藏' : '已取消收藏';
  try {
    localStorage.setItem(storageKey, JSON.stringify([...favorites]));
  } catch {
    status.textContent = '无法存储，更改仅在本页有效';
  }
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => (status.textContent = ''), 1600);
};
$('#today').onclick = () => (folk ? showFolkDay(today) : showQuote(today));
$('#next').onclick = () => {
  if (folk) showFolkDay(selectedDay + 1);
  else showQuote((current + 1) % quotes.length);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (folk) {
      $('.soundscape').animate(
        [{ transform: 'scale(0.84)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }],
        { duration: 560, easing: 'ease-out' },
      );
    }
    $('section').animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'none' },
      ],
      240,
    );
    $('#next svg').animate([{ transform: 'rotate(-180deg)' }, { transform: 'rotate(0)' }], 300);
  }
};
$('#library').onclick = () => {
  showEntries(false);
  $('#collection').showModal();
};
$('#all').onclick = () => showEntries(false);
$('#saved').onclick = () => showEntries(true);
$('#close').onclick = () => $('#collection').close();

refreshDate();
window.addEventListener('pageshow', refreshDate);
document.addEventListener('visibilitychange', refreshDate);
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js');
}
