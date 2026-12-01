(() => {
  const dayFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const monthFormat = new Intl.DateTimeFormat('ru-RU', { month: 'long', timeZone: 'UTC' });
  const shortMonthFormat = new Intl.DateTimeFormat('ru-RU', { month: 'short', timeZone: 'UTC' });

  function utcDate(date) {
    return new Date(`${date}T00:00:00Z`);
  }

  function monday(date) {
    const day = utcDate(date);
    day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
    return day.toISOString().slice(0, 10);
  }

  function monthsInRange(from, through) {
    const months = [];
    const date = utcDate(`${from.slice(0, 7)}-01`);
    while (date.toISOString().slice(0, 10) <= through) {
      const month = monthFormat.format(date);
      months.push({
        id: date.toISOString().slice(0, 7),
        label: month[0].toUpperCase() + month.slice(1),
        short: shortMonthFormat.format(date).replace('.', ''),
      });
      date.setUTCMonth(date.getUTCMonth() + 1);
    }
    return months;
  }

  function groupBy(activities, key) {
    const groups = new Map();
    for (const activity of activities) {
      const id = key(activity);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(activity);
    }
    return groups;
  }

  function summarize(activities) {
    let seconds = 0;
    let meters = 0;
    let pacedMeters = 0;
    let pacedSeconds = 0;
    let heartRateSum = 0;
    let heartRateSeconds = 0;
    const dates = new Set();
    for (const activity of activities) {
      dates.add(activity.date);
      seconds += activity.seconds ?? 0;
      meters += activity.meters ?? 0;
      if (activity.meters && activity.seconds) {
        pacedMeters += activity.meters;
        pacedSeconds += activity.seconds;
      }
      if (activity.heartRate && activity.seconds) {
        heartRateSum += activity.heartRate * activity.seconds;
        heartRateSeconds += activity.seconds;
      }
    }

    return {
      count: activities.length,
      seconds,
      meters,
      pace: pacedMeters ? pacedSeconds / pacedMeters * 1000 : null,
      heartRate: heartRateSeconds ? heartRateSum / heartRateSeconds : null,
      days: dates.size,
      weeks: new Set([...dates].map(monday)).size,
    };
  }

  globalThis.RunningAnalytics = { utcDate, dayFormat, monthsInRange, groupBy, summarize };
})();
