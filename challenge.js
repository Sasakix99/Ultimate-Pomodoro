/* Reading challenge: credentials stay in memory and are cleared on logout. */
window.ReadingChallenge = (() => {
  const USERS = ['ab', 'moaad'];
  let client, user, code, channel, interval, state;
  let generation = 0, active = false, loading = false, saving = false;
  const el = id => document.getElementById(id);
  const fireMarkup = () => `<svg class="challenge-fire-svg" viewBox="0 0 64 96" aria-hidden="true">
    <path class="fire-halo" fill="#ff500c" d="M32 94C2 91 0 66 13 48c-1 16 6 13 7 3C18 31 42 21 35 1c27 23 14 42 16 48 7-5 5-11 5-11 19 29 8 55-24 56Z"/>
    <path class="fire-outer" fill="#ff7115" d="M32 93C8 93 3 72 16 51c-1 16 8 14 9 2C23 35 41 22 36 7c19 21 10 39 13 48 5-3 7-11 7-11 11 26 1 49-24 49Z"/>
    <path class="fire-middle" fill="#ffbd36" d="M31 91C13 90 12 77 21 61c-1 12 7 10 8 2 0-15 13-21 11-35 13 18 2 33 8 41 8 15-1 23-17 22Z"/>
    <path class="fire-core" fill="#fff2ad" d="M32 90c-11 0-15-9-9-18 2 8 8 3 7-3-1-8 7-13 8-20 8 13-3 20 3 26 5 10 0 15-9 15Z"/>
    <ellipse class="fire-base" cx="32" cy="89" rx="13" ry="4" fill="#fffbe2"/>
    <circle class="fire-ember ember-one" cx="19" cy="41" r="1.6" fill="#ffd272"/>
    <circle class="fire-ember ember-two" cx="45" cy="34" r="1.2" fill="#ff9e38"/>
    <circle class="fire-ember ember-three" cx="34" cy="21" r="1" fill="#fff1b1"/>
  </svg>`;

  function decorateBooks() {
    document.querySelectorAll('.challenge-book').forEach(book => {
      book.innerHTML = fireMarkup() + `<svg class="challenge-book-svg" viewBox="0 0 40 32" aria-hidden="true"><path fill="#252525" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" d="M20 8C15 4 9 3 3 5v21c6-2 12-1 17 3 5-4 11-5 17-3V5c-6-2-12-1-17 3Z"/><path fill="none" stroke="currentColor" stroke-width="1.3" d="M20 8v21M7 10c4-.5 7 .3 10 2M7 15c4-.5 7 .3 10 2M7 20c4-.5 7 .3 10 2M23 12c3-1.7 6-2.5 10-2M23 17c3-1.7 6-2.5 10-2M23 22c3-1.7 6-2.5 10-2"/></svg>`;
      book.classList.add('challenge-book-burning');
    });
  }

  const allowed = () => user && USERS.includes(user.username);
  const dateAt = (iso, offset) => {
    const date = new Date(iso + 'T00:00:00Z');
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  const formatDate = iso => new Date(iso + 'T00:00:00Z').toLocaleDateString('fr-FR', {
    day: 'numeric', month: 'short', timeZone: 'UTC'
  });

  function summarize(days, start, today, length = 30) {
    const done = new Set(days);
    let total = 0, best = 0, run = 0;
    for (let i = 0; i < length; i++) {
      const day = dateAt(start, i);
      if (day > today) break;
      run = done.has(day) ? run + 1 : 0;
      if (done.has(day)) total++;
      best = Math.max(best, run);
    }
    // Today's pending reading does not break yesterday's streak.
    let cursor = today > dateAt(start, length - 1) ? today :
      (done.has(today) ? today : dateAt(today, -1));
    let streak = 0;
    while (cursor >= start && cursor <= dateAt(start, length - 1) && done.has(cursor)) {
      streak++;
      cursor = dateAt(cursor, -1);
    }
    return { total, best, streak };
  }

  function status(message) { el('challengeStatus').textContent = message; }

  function render() {
    if (!state || !allowed() || !active) return;
    const view = state;
    const start = view.starts_on || view.today;
    const end = dateAt(start, 29);
    const finished = view.today > end;
    const cards = el('challengeCards');
    cards.replaceChildren();
    USERS.forEach(username => {
      const participant = view.participants.find(p => p.username === username);
      const days = participant ? participant.days : [];
      const done = new Set(days);
      const stats = summarize(days, start, view.today);
      const mine = username === user.username;
      const card = document.createElement('article');
      card.className = 'challenge-card' + (mine ? ' challenge-card-mine' : '');
      const heading = document.createElement('h3');
      heading.textContent = username + (mine ? ' · toi' : '');
      card.append(heading);
      const heatmap = document.createElement('div');
      heatmap.className = 'challenge-heatmap';
      heatmap.setAttribute('role', 'list');
      heatmap.setAttribute('aria-label', `Lecture de ${username} sur 30 jours`);
      for (let i = 0; i < 30; i++) {
        const day = dateAt(start, i);
        const kind = done.has(day) ? 'done' :
          (view.starts_on && day < view.today ? 'missed' : (day === view.today ? 'today' : 'future'));
        const label = { done: 'validé', missed: 'non validé', today: 'à valider', future: 'à venir' }[kind];
        const cell = document.createElement('span');
        cell.className = `challenge-cell ${kind}` +
          (day === view.today ? ' current-day' : '');
        const mark = document.createElement('span');
        mark.className = 'challenge-cell-mark';
        mark.textContent = kind === 'done' ? '✓' : (kind === 'missed' ? '×' : String(i + 1));
        cell.append(mark);
        cell.title = `Jour ${i + 1} · ${formatDate(day)} · ${label}`;
        cell.setAttribute('role', 'listitem');
        cell.setAttribute('aria-label', cell.title);
        const fire = document.createElement('span');
        fire.className = 'challenge-fire';
        fire.setAttribute('aria-hidden', 'true');
        fire.innerHTML = fireMarkup();
        cell.append(fire);
        heatmap.append(cell);
      }
      card.append(heatmap);
      const counters = document.createElement('div');
      counters.className = 'challenge-counters';
      [['Jours validés', `${stats.total}/30`], ['Réussite', `${Math.round(stats.total / 30 * 100)} %`],
        ['Meilleur streak', `${stats.best} j`]].forEach(([label, value]) => {
        const item = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = value;
        const caption = document.createElement('span');
        caption.textContent = label;
        item.append(strong, caption);
        counters.append(item);
      });
      card.append(counters);
      const streak = document.createElement('p');
      streak.className = 'challenge-streak';
      streak.textContent = `Streak : ${stats.streak} jour${stats.streak > 1 ? 's' : ''}`;
      card.append(streak);
      if (mine) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'challenge-validate';
        button.id = 'btnValidateReading';
        button.disabled = saving || done.has(state.today) || finished || !participant;
        button.textContent = 'Valider';
        button.setAttribute('aria-busy', String(saving));
        button.addEventListener('click', validate);
        card.append(button);
      } else {
        const note = document.createElement('p');
        note.className = 'challenge-peer-status';
        note.textContent = done.has(view.today) ? '✓ Lecture validée aujourd’hui' :
          (finished ? 'Challenge terminé' : 'Lecture du jour en attente');
        card.append(note);
      }
      card.append(window.ChallengeAvatars.create(username, stats.total));
      cards.append(card);
    });
  }

  async function request(validateDay) {
    const { data, error } = await client.rpc('reading_challenge_state', {
      p_username: user.username, p_code: code, p_validate: validateDay
    });
    if (error) throw error;
    return data;
  }

  async function refresh() {
    if (!active || !allowed() || loading || saving) return;
    const version = generation;
    loading = true;
    try {
      const data = await request(false);
      if (version !== generation || !active) return;
      const previous = state;
      const signature = value => JSON.stringify([value.starts_on, value.today, value.participants]);
      const changed = !previous || signature(previous) !== signature(data);
      state = data;
      if (changed || !el('challengeCards').children.length) {
        render();
        if (previous) {
          const count = (value, username) => {
            const participant = value.participants.find(p => p.username === username);
            return summarize(participant ? participant.days : [], value.starts_on || value.today, value.today).total;
          };
          await Promise.all(USERS.map(async username => {
            const from = count(previous, username), to = count(data, username);
            const figure = document.querySelector('.avatar-for-' + username);
            if (figure && to > from) await window.ChallengeAvatars.evolve(figure, username, from, to,
              () => version === generation && active);
          }));
        }
      }
      if (version === generation && active) status('À jour · Une validation par jour, jusqu’à minuit UTC.');
    } catch (error) {
      if (version === generation && active) status('Synchronisation impossible. Nouvelle tentative automatique…');
    } finally { if (version === generation) loading = false; }
  }

  async function validate() {
    if (!active || !allowed() || !state || saving) return;
    const version = ++generation;
    loading = false;
    saving = true;
    render();
    status('Enregistrement de ta lecture…');
    try {
      const data = await request(true);
      if (version !== generation || !active) return;
      state = data;
      render();
      if (data.new_validation) await celebrate(version);
      if (version !== generation || !active) return;
      status('✓ Ta lecture du jour est enregistrée.');
    } catch (error) {
      if (version === generation && active) status('Validation impossible. Réessaie : aucune validation locale n’a été ajoutée.');
    } finally {
      if (version === generation) { saving = false; render(); }
    }
  }

  async function celebrate(version) {
    const card = document.querySelector('.challenge-card-mine');
    if (!card || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cells = [...card.querySelectorAll('.challenge-cell.done')];
    const avatar = card.querySelector('.challenge-avatar');
    const previousLevel = Math.max(0, cells.length - 1);
    if (avatar) {
      window.ChallengeAvatars.populate(avatar, user.username, previousLevel);
      avatar.classList.add('is-charging');
    }
    card.classList.add('celebrating');
    // Replay only successful days: missed and future squares never light up.
    for (const cell of cells) {
      if (version !== generation || !active) return;
      cell.classList.add('replay-lit', 'replay-fire');
      await new Promise(resolve => setTimeout(resolve, Math.max(70, 180 - cells.length * 3)));
      cell.classList.remove('replay-fire');
    }
    if (version !== generation || !active) return;
    card.classList.remove('celebrating');
    const evolution = avatar ? window.ChallengeAvatars.evolve(avatar, user.username, previousLevel, cells.length,
      () => version === generation && active) : Promise.resolve();
    const today = card.querySelector('.challenge-cell.current-day.done');
    if (today) today.classList.add('day-arrival');
    const overlay = el('challengeCelebration');
    const origin = today ? today.getBoundingClientRect() : card.getBoundingClientRect();
    const bounds = overlay.getBoundingClientRect();
    for (let i = 0; i < 65; i++) {
      const piece = document.createElement('i');
      piece.className = 'challenge-confetti';
      piece.style.left = `${origin.left + origin.width / 2 - bounds.left}px`;
      piece.style.top = `${origin.top + origin.height / 2 - bounds.top}px`;
      piece.style.setProperty('--dx', `${(Math.random() - .5) * 650}px`);
      piece.style.setProperty('--dy', `${100 + Math.random() * 320}px`);
      piece.style.setProperty('--spin', `${Math.random() * 1080}deg`);
      piece.style.background = ['#d8ffe7', '#66eea2', '#ffd166', '#ffffff', '#ff8b55'][i % 5];
      piece.style.animationDelay = `${Math.random() * .15}s`;
      overlay.append(piece);
    }
    await Promise.all([evolution, new Promise(resolve => setTimeout(resolve, 1900))]);
    if (version === generation) overlay.replaceChildren();
  }

  function close() {
    active = false;
    generation++;
    loading = saving = false;
    if (interval) clearInterval(interval);
    interval = null;
    if (channel) client.removeChannel(channel).catch(() => {});
    channel = null;
    el('challengeCelebration').replaceChildren();
  }

  function disconnect() {
    close();
    user = code = state = client = null;
    el('tabChallenge').hidden = true;
    el('challengeCards').replaceChildren();
    el('panelChallenge').style.display = 'none';
    status('');
  }

  function connect(dbClient, account, password) {
    disconnect();
    client = dbClient;
    user = { id: account.id, username: account.username };
    code = USERS.includes(user.username) ? password : null;
    el('tabChallenge').hidden = !allowed();
  }

  function open() {
    if (!allowed()) return;
    active = true;
    status('Chargement du challenge…');
    render();
    refresh();
    // Broadcast is only a refresh hint; every read is authenticated by RPC.
    channel = client.channel('reading-challenge-refresh')
      .on('broadcast', { event: 'refresh' }, () => refresh())
      .subscribe(value => { if (value === 'SUBSCRIBED') refresh(); });
    // Recover missed messages, offline periods, and the UTC day rollover.
    interval = setInterval(() => { if (!document.hidden) refresh(); }, 10000);
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  document.addEventListener('DOMContentLoaded', decorateBooks);
  window.addEventListener('online', refresh);
  return { connect, disconnect, open, close };
})();

