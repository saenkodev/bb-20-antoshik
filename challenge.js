(() => {
  const days = globalThis.RunningNovemberChallenge;
  if (!days) return;

  const { summarize, dayFormat, utcDate } = globalThis.RunningAnalytics;
  const number = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const detailNumber = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const byId = (id) => document.getElementById(id);
  const activities = days.flatMap(({ activity }) => activity ? [activity] : []);
  const stats = summarize(activities);
  const dayButtons = [];
  const reportExtensions = ['mp4', 'm4v', 'mov', 'webm'];
  let selectedDay = days.length - 1;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function metric(label, value, unit) {
    const pair = element('div');
    const result = element('dd', value);
    if (unit && value !== '—') result.append(' ', element('span', unit));
    pair.append(element('dt', label), result);
    return pair;
  }

  const dateLabel = (date) => dayFormat.format(utcDate(date));
  const km = (meters, format = number) => meters > 0 ? format.format(meters / 1000) : '—';
  const pulse = (value) => value === null ? '—' : Math.round(value);
  const pace = ({ meters, seconds }) => meters && seconds ? seconds / meters * 1000 : null;

  function clock(seconds, includeHours = false) {
    if (seconds === null) return '—';
    const rounded = Math.round(seconds);
    const minutes = Math.floor(rounded / 60);
    const secs = String(rounded % 60).padStart(2, '0');
    if (includeHours && minutes >= 60) {
      return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${secs}`;
    }
    return `${minutes}:${secs}`;
  }

  function renderTotals() {
    byId('streak-value').textContent = stats.days;
    byId('streak-track').append(...days.map(({ activity }) => element('span', undefined, activity ? 'complete' : '')));
    const minutes = Math.round(stats.seconds / 60);
    byId('totals').append(
      metric('Дистанция', km(stats.meters), 'км'),
      metric('Время бега', minutes ? `${Math.floor(minutes / 60)} ч ${minutes % 60} мин` : '—'),
      metric('Средний темп', clock(stats.pace), 'мин/км'),
      metric('Средний пульс', pulse(stats.heartRate), 'уд/мин'),
    );
  }

  function showDay(index) {
    selectedDay = index;
    const { date, activity } = days[index];
    for (const [position, button] of dayButtons.entries()) {
      button.setAttribute('aria-pressed', String(position === index));
    }
    byId('day-date').textContent = `День ${index + 1} · ${dateLabel(date)}`;
    byId('day-title').textContent = activity?.name ?? 'В Garmin нет пробежки за этот день';
    byId('day-metrics').replaceChildren();
    if (activity) {
      byId('day-metrics').append(
        metric('Дистанция', km(activity.meters, detailNumber), 'км'),
        metric('Время', clock(activity.seconds, true)),
        metric('Темп', clock(pace(activity)), 'мин/км'),
        metric('Пульс', pulse(activity.heartRate), 'уд/мин'),
      );
    }
  }

  function renderChart() {
    const maxMeters = Math.max(0, ...activities.map((activity) => activity.meters ?? 0));
    const step = Math.max(1000, Math.ceil(maxMeters / 3000) * 1000);
    const grid = element('div', undefined, 'chart-grid');
    const axis = element('div', undefined, 'axis');
    const lines = element('div', undefined, 'chart-lines');
    axis.setAttribute('aria-hidden', 'true');
    lines.setAttribute('aria-hidden', 'true');
    for (let tick = 3; tick >= 0; tick -= 1) {
      axis.append(element('span', `${tick * step / 1000}${tick === 3 ? ' км' : ''}`));
      lines.append(element('span'));
    }

    const bars = element('div', undefined, 'days');
    for (const [index, { date, activity }] of days.entries()) {
      const meters = activity?.meters ?? 0;
      const button = element('button', undefined, 'day-button');
      const caption = `${dateLabel(date)}${meters ? ` · ${km(meters, detailNumber)} км` : ''}`;
      button.type = 'button';
      button.title = caption;
      button.setAttribute('aria-label', caption);
      button.setAttribute('aria-controls', 'selected-day');
      button.style.setProperty('--height', `${meters / (step * 3) * 100}%`);
      button.append(element('span', undefined, 'day-column'), element('span', index + 1, 'day-number'));
      button.addEventListener('click', () => showDay(index));
      dayButtons.push(button);
      bars.append(button);
    }
    grid.append(axis, lines, bars);
    byId('chart').append(grid);
  }

  function renderBlocks() {
    const ranges = [[0, 7], [7, 14], [14, 21], [21, 22]];
    const blocks = ranges.map(([start, end]) => ({
      label: end - start === 1 ? `${end} ноября · финиш` : `${start + 1}–${end} ноября`,
      meters: summarize(days.slice(start, end).flatMap(({ activity }) => activity ? [activity] : [])).meters,
    }));
    const maxMeters = Math.max(1, ...blocks.map(({ meters }) => meters));
    for (const [index, { label, meters }] of blocks.entries()) {
      const row = element('li');
      const heading = element('div', undefined, 'block-label');
      heading.append(element('span', label), element('strong', `${number.format(meters / 1000)} км`));
      const track = element('div', undefined, 'track');
      track.setAttribute('aria-hidden', 'true');
      const fill = element('span', undefined, index === blocks.length - 1 ? 'finish' : '');
      fill.style.width = `${meters / maxMeters * 100}%`;
      track.append(fill);
      row.append(heading, track);
      byId('blocks').append(row);
    }
  }

  function dayLink(text, index, className) {
    const link = element('a', text, className);
    link.href = '#selected-day';
    link.addEventListener('click', () => {
      showDay(index);
      const scroller = byId('chart-scroll');
      const bar = dayButtons[index].getBoundingClientRect();
      const viewport = scroller.getBoundingClientRect();
      if (bar.left < viewport.left || bar.right > viewport.right) {
        scroller.scrollLeft += (bar.left + bar.right - viewport.left - viewport.right) / 2;
      }
    });
    return link;
  }

  function renderHighlights() {
    const longest = activities.filter(({ meters }) => meters).sort((a, b) => b.meters - a.meters)[0];
    const fastest = activities.filter((activity) => pace(activity) !== null).sort((a, b) => pace(a) - pace(b))[0];
    const finale = days.at(-1).activity;
    const highlights = [
      ['Самая длинная', longest, longest && `${km(longest.meters, detailNumber)} км`],
      ['Лучший темп', fastest, fastest && `${clock(pace(fastest))} мин/км`],
      ['Финиш', finale, finale && `${km(finale.meters, detailNumber)} км`],
    ];
    for (const [label, activity, value] of highlights) {
      if (!activity) continue;
      const item = element('li');
      const index = days.findIndex(({ date }) => date === activity.date);
      const link = dayLink(undefined, index, 'highlight');
      link.append(element('span', label, 'highlight-label'), element('span', dateLabel(activity.date), 'highlight-date'), element('strong', value));
      item.append(link);
      byId('highlights').append(item);
    }
    if (activities.length === 0) byId('highlights').append(element('li', 'В выгрузке нет пробежек челленджа.'));
  }

  function reportStem(index) {
    return `${String(index + 1).padStart(2, '0')}`;
  }

  function resetVideo(video) {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }

  function loadPreviewFrame(video, path) {
    return new Promise((resolve) => {
      const events = new AbortController();
      const { signal } = events;
      const timeout = setTimeout(() => finish(false), 6000);

      function finish(loaded) {
        clearTimeout(timeout);
        events.abort();
        resolve(loaded);
      }

      function checkFrame() {
        if (!video.seeking && video.readyState >= 2 && video.videoWidth > 0) finish(true);
      }

      video.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(video.duration) && video.duration > 0) {
          video.currentTime = Math.min(1, video.duration / 3);
        }
      }, { signal });
      video.addEventListener('loadeddata', checkFrame, { signal });
      video.addEventListener('seeked', checkFrame, { signal });
      video.addEventListener('error', () => {
        if (video.error) finish(false);
      }, { signal });
      video.src = path;
    });
  }

  async function paintPreview(video, canvas, index) {
    const context = canvas.getContext('2d');
    if (!context) return false;

    try {
      for (const extension of reportExtensions) {
        if (!await loadPreviewFrame(video, `${reportStem(index)}.${extension}`)) continue;

        const ratio = Math.min(video.videoWidth / canvas.width, video.videoHeight / canvas.height);
        const width = canvas.width * ratio;
        const height = canvas.height * ratio;
        const left = (video.videoWidth - width) / 2;
        const top = (video.videoHeight - height) / 2;
        context.drawImage(video, left, top, width, height, 0, 0, canvas.width, canvas.height);
        canvas.hidden = false;
        return true;
      }
      return false;
    } finally {
      resetVideo(video);
    }
  }

  function renderGallery(openReport) {
    const gallery = byId('run-gallery');
    const decoder = document.createElement('video');
    decoder.muted = true;
    decoder.playsInline = true;
    decoder.preload = 'auto';
    let queue = Promise.resolve();

    const observer = new IntersectionObserver((entries) => {
      for (const { target: card, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(card);
        const index = Number(card.dataset.day) - 1;
        const canvas = card.querySelector('.run-preview');
        const status = card.querySelector('.run-card-status');
        queue = queue.then(() => paintPreview(decoder, canvas, index)).then((loaded) => {
          status.hidden = loaded;
        }).catch(() => {
          status.hidden = false;
        });
      }
    }, { rootMargin: '200px 0px' });

    for (const [index, { date, activity }] of days.entries()) {
      const card = element('button', undefined, 'run-card');
      card.type = 'button';
      card.dataset.day = index + 1;
      card.setAttribute('aria-haspopup', 'dialog');

      const preview = element('canvas', undefined, 'run-preview');
      preview.width = 384;
      preview.height = 480;
      preview.setAttribute('aria-hidden', 'true');
      preview.hidden = true;

      const top = element('span', undefined, 'run-card-top');
      const status = element('span', 'Без превью', 'run-card-status');
      status.hidden = true;
      top.append(element('span', dateLabel(date), 'run-card-date'), status);

      const play = element('span', undefined, 'run-card-play');
      play.setAttribute('aria-hidden', 'true');
      play.append(element('span', undefined, 'play-icon'));

      const copy = element('span', undefined, 'run-card-copy');
      copy.append(element('span', activity?.name ?? 'Видеоотчёт дня', 'run-card-name'));
      if (activity) {
        const details = element('span', undefined, 'run-card-stats');
        const runPace = pace(activity);
        if (activity.meters) details.append(element('span', `${km(activity.meters, detailNumber)} км`, 'run-card-key'));
        if (runPace !== null) details.append(element('span', `${clock(runPace)} мин/км`));
        if (activity.seconds) details.append(element('span', clock(activity.seconds, true)));
        if (activity.heartRate) details.append(element('span', `${pulse(activity.heartRate)} уд/мин`));
        if (details.childElementCount) copy.append(details);
      }

      card.append(preview, top, play, copy);
      card.addEventListener('click', () => {
        showDay(index);
        openReport(index);
      });
      gallery.append(card);
      observer.observe(card);
    }
  }

  function setupVideoReports() {
    const dialog = byId('video-dialog');
    const player = byId('report-player');
    const status = byId('video-status');
    const help = byId('video-help');
    let reportRequest;

    function clearPlayer() {
      resetVideo(player);
      player.hidden = true;
    }

    function openReport(index) {
      reportRequest?.abort();
      clearPlayer();
      reportRequest = new AbortController();
      const { signal } = reportRequest;
      const filename = reportStem(index);
      let nextExtension = 0;

      byId('video-date').textContent = `День ${index + 1} · ${dateLabel(days[index].date)}`;
      byId('video-file').textContent = `${filename}.mp4`;
      help.hidden = true;

      function tryNextFile() {
        if (!dialog.open || signal.aborted) return;
        const extension = reportExtensions[nextExtension++];
        player.hidden = true;
        status.hidden = false;
        if (extension) {
          status.textContent = 'Загружаю видео…';
          player.src = `${filename}.${extension}`;
        } else {
          clearPlayer();
          status.textContent = 'Видео за этот день пока недоступно.';
          help.hidden = false;
        }
      }

      player.addEventListener('loadedmetadata', () => {
        if (!dialog.open) return;
        player.hidden = false;
        status.hidden = true;
      }, { signal });
      player.addEventListener('error', () => {
        if (player.error) tryNextFile();
      }, { signal });

      dialog.showModal();
      tryNextFile();
    }

    byId('open-video').addEventListener('click', () => openReport(selectedDay));
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      reportRequest?.abort();
      clearPlayer();
    });
    return openReport;
  }

  renderTotals();
  renderChart();
  renderBlocks();
  renderHighlights();
  const openReport = setupVideoReports();
  renderGallery(openReport);
  showDay(selectedDay);
  for (const id of ['challenge', 'journal-link', 'streak']) byId(id).hidden = false;
  byId('empty-state').hidden = true;
})();
