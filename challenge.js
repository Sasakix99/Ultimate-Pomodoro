/* Reading challenge: credentials stay in memory and are cleared on logout. */
window.ReadingChallenge = (() => {
  const USERS = ['ab', 'moaad'];
  let client, user, code, channel, interval, state;
  let generation = 0, active = false, loading = false, saving = false;
  let testMode = false, testDay = 8, testState = null;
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

  function plantMarkup(count) {
    const n = Math.max(0, Math.min(30, count));
    let drawing;
    if (n === 0) {
      drawing = '<ellipse cx="80" cy="136" rx="7" ry="4.5" fill="#cfc3a2" transform="rotate(-22 80 136)"/><path d="m76 135 7 1" stroke="#7c7159" fill="none"/>';
    } else if (n < 9) {
      const top = 128 - n * 7;
      drawing = `<path d="M80 139Q75 ${top + 20} 80 ${top}" fill="none" stroke="#a9c8ac" stroke-width="${1.8 + n / 6}" stroke-linecap="round"/>`;
      for (let i = 0; i < Math.min(6, n + 1); i++) {
        const side = i % 2 ? 1 : -1;
        const y = top + 8 + Math.floor(i / 2) * 15;
        const reach = 10 + n * 1.2 - Math.floor(i / 2) * 2;
        drawing += `<path d="M80 ${y + 6}Q${80 + side * reach * 1.4} ${y + 5} ${80 + side * reach} ${y - 11}Q${80 + side * 2} ${y - 10} 80 ${y + 6}" fill="${i % 2 ? '#91b99a' : '#c1d9bf'}"/>`;
      }
      drawing += '<ellipse cx="80" cy="139" rx="5" ry="2" fill="#b7ab8d"/>';
    } else {
      const growth = (n - 9) / 21;
      const cy = 77 - growth * 23;
      const r = 17 + growth * 14;
      const trunk = 3 + growth * 4;
      drawing = `<path d="M${80 - trunk} 139Q79 110 ${78 - trunk / 2} ${cy}h${trunk}Q81 110 ${80 + trunk} 139Z" fill="#adab99"/>`;
      const tufts = [[-1.05,.25,.8], [1.05,.18,.84], [-.65,-.6,.88], [.65,-.62,.92], [0,-1.03,.86], [0,.28,1.05], [0,-.3,1.1]];
      tufts.forEach(([x, y, scale], i) => {
        drawing += `<circle cx="${80 + x * r}" cy="${cy + y * r}" r="${r * scale}" fill="${['#658971','#83a48b','#9ebda0','#adc9ad','#c5dbc1','#89aa90','#b4cdb0'][i]}"/>`;
      });
      drawing += `<path d="M80 116V${cy + 1}M80 ${cy + 30}l${-r * .7} ${-r * .8}M80 ${cy + 18}l${r * .7} ${-r * .75}" stroke="#b9b8a3" stroke-width="${2 + growth}" fill="none" stroke-linecap="round"/>`;
    }
    return `<svg class="challenge-plant-svg" viewBox="0 0 160 160" aria-hidden="true"><ellipse cx="80" cy="143" rx="40" ry="3" fill="#ffffff08"/><path d="M46 140h68" stroke="#ffffff30" stroke-linecap="round"/><g class="plant-living">${drawing}</g></svg>`;
  }

  const plantStage = n => n === 0 ? 'Une graine, un début.' : n < 3 ? 'La graine germe.' :
    n < 6 ? 'Une jeune pousse.' : n < 9 ? 'La plante prend racine.' : n < 15 ? 'Un petit arbuste.' :
      n < 23 ? 'L’arbre grandit.' : n < 30 ? 'Des racines solides.' : 'Une habitude devenue arbre.';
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
    const view = testMode ? testState : state;
    const start = view.starts_on || view.today;
    const end = dateAt(start, 29);
    const finished = view.today > end;
    el('challengePeriod').textContent = testMode
      ? `MODE TEST · Jour ${testDay}/30 · Simulation locale, aucune donnée enregistrée.` : state.starts_on
      ? `${formatDate(start)} – ${formatDate(end)} · 30 jours · UTC`
      : '30 jours ensemble · Le premier « Valider » lance le défi pour vous deux.';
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
        cell.textContent = kind === 'done' ? '✓' : (kind === 'missed' ? '×' : String(i + 1));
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
        button.disabled = saving || (!testMode && (done.has(state.today) || finished || !participant));
        button.textContent = saving ? (testMode ? 'Animation…' : 'Enregistrement…') : testMode
          ? '▶ Jouer l’animation' : done.has(state.today)
          ? '✓ Lecture validée aujourd’hui' : finished ? 'Challenge terminé' : 'Valider ma lecture du jour';
        button.addEventListener('click', () => testMode ? simulate() : validate());
        const actions = document.createElement('div');
        actions.className = 'challenge-actions';
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.id = 'btnChallengeTest';
        toggle.className = 'challenge-test-toggle';
        toggle.textContent = testMode ? 'Quitter le test' : 'Mode test';
        toggle.disabled = saving;
        toggle.setAttribute('aria-pressed', String(testMode));
        toggle.addEventListener('click', toggleTest);
        actions.append(button, toggle);
        card.append(actions);
        if (testMode) {
          const label = document.createElement('label');
          label.className = 'challenge-test-controls';
          label.textContent = 'Jour à simuler ';
          const input = document.createElement('input');
          input.type = 'number';
          input.min = '1'; input.max = '30'; input.step = '1'; input.value = String(testDay);
          input.id = 'challengeTestDay'; input.disabled = saving;
          input.addEventListener('change', () => {
            testDay = Math.max(1, Math.min(30, Math.round(Number(input.value) || 1)));
            prepareTest(); render();
          });
          label.append(input, document.createTextNode(' / 30'));
          card.append(label);
        }
      } else {
        const note = document.createElement('p');
        note.className = 'challenge-peer-status';
        note.textContent = done.has(view.today) ? '✓ Lecture validée aujourd’hui' :
          (finished ? 'Challenge terminé' : 'Lecture du jour en attente');
        card.append(note);
      }
      const plant = document.createElement('figure');
      plant.className = 'challenge-plant';
      plant.setAttribute('aria-label', `${username} : ${stats.total} jours validés. ${plantStage(stats.total)}`);
      const visual = document.createElement('div');
      visual.className = 'challenge-plant-visual';
      visual.innerHTML = plantMarkup(stats.total);
      const caption = document.createElement('figcaption');
      const plantTitle = document.createElement('span');
      plantTitle.className = 'challenge-plant-title';
      plantTitle.textContent = plantStage(stats.total);
      const plantDays = document.createElement('span');
      plantDays.className = 'challenge-plant-days';
      plantDays.textContent = `${stats.total} / 30 jours de lecture`;
      caption.append(plantTitle, plantDays);
      plant.append(visual, caption);
      card.append(plant);
      cards.append(card);
    });
  }

  function prepareTest() {
    const start = dateAt(state.today, 1 - testDay);
    testState = {
      starts_on: start, today: state.today,
      participants: USERS.map(username => ({ username,
        days: Array.from({ length: testDay - 1 }, (_, i) => dateAt(start, i))
      }))
    };
  }

  function toggleTest() {
    if (saving || !state) return;
    generation++;
    loading = false;
    testMode = !testMode;
    if (testMode) prepareTest();
    else testState = null;
    render();
    status(testMode ? 'Simulation uniquement : choisis un jour puis joue l’animation.' : 'Retour aux vraies validations.');
    if (!testMode) refresh();
  }

  async function simulate() {
    if (!testMode || saving || !active) return;
    const version = ++generation;
    loading = false;
    saving = true;
    prepareTest();
    testState.participants.find(p => p.username === user.username).days.push(testState.today);
    render();
    status(`Simulation du jour ${testDay}… Aucune validation enregistrée.`);
    try { await celebrate(version); }
    finally {
      if (version === generation) {
        saving = false; render();
        status('Test terminé · Tu peux rejouer ou changer de jour. Aucune donnée enregistrée.');
      }
    }
  }

  async function request(validateDay) {
    const { data, error } = await client.rpc('reading_challenge_state', {
      p_username: user.username, p_code: code, p_validate: validateDay
    });
    if (error) throw error;
    return data;
  }

  async function refresh() {
    if (!active || !allowed() || loading || saving || testMode) return;
    const version = generation;
    loading = true;
    try {
      const data = await request(false);
      if (version !== generation || !active || testMode) return;
      state = data;
      render();
      status('À jour · Une validation par jour, jusqu’à minuit UTC.');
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
    const plant = card.querySelector('.challenge-plant-visual');
    if (plant) plant.innerHTML = plantMarkup(Math.max(0, cells.length - 1));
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
    if (plant) { plant.innerHTML = plantMarkup(cells.length); plant.classList.add('plant-growing'); }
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
    await new Promise(resolve => setTimeout(resolve, 1900));
    if (version === generation) overlay.replaceChildren();
  }

  function close() {
    active = false;
    generation++;
    loading = saving = false;
    testMode = false;
    testState = null;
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

