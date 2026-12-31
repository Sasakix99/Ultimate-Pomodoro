/* Original character art: Imagegen. One distinct frame for every validated level. */
window.ChallengeAvatars = (() => {
  const STAGES = Object.freeze([
  {
    "name": "Initiation",
    "hair": "Afro naturel",
    "outfit": "plain charcoal tunic, thin belt, simple boots"
  },
  {
    "name": "Éveil",
    "hair": "Afro arrondi",
    "outfit": "one emerald collar stitch"
  },
  {
    "name": "Étincelle",
    "hair": "Afro libre",
    "outfit": "new charcoal wrist wraps and green hem"
  },
  {
    "name": "Souffle",
    "hair": "Afro sculpté",
    "outfit": "double stitched green belt"
  },
  {
    "name": "Ancrage",
    "hair": "Afro haut et dégradé",
    "outfit": "reinforced fitted cuffs"
  },
  {
    "name": "Concentration",
    "hair": "Twists courts",
    "outfit": "short shoulder drape, slim waist sash"
  },
  {
    "name": "Discipline",
    "hair": "Mini twists",
    "outfit": "green forearm bands and fitted vest seams"
  },
  {
    "name": "Impulsion",
    "hair": "Twists définis",
    "outfit": "layered fitted waistcoat"
  },
  {
    "name": "Harmonie",
    "hair": "Twists avec raie",
    "outfit": "braided emerald belt and double cuffs"
  },
  {
    "name": "Résonance",
    "hair": "Twists attachés",
    "outfit": "asymmetric half cape and fitted bracers"
  },
  {
    "name": "Adepte",
    "hair": "Coils et dégradé",
    "outfit": "first small shoulder panels and rune buckle"
  },
  {
    "name": "Clarté",
    "hair": "Cornrows droits",
    "outfit": "high collar and engraved bracers"
  },
  {
    "name": "Vigilance",
    "hair": "Cornrows courbés",
    "outfit": "asymmetric fitted shoulder guard"
  },
  {
    "name": "Élan",
    "hair": "Cornrows en zigzag",
    "outfit": "short split coat tails and green sash"
  },
  {
    "name": "Ascension",
    "hair": "Tresses en chignon",
    "outfit": "paired leather shoulder panels"
  },
  {
    "name": "Maîtrise",
    "hair": "Départ de locks",
    "outfit": "rune-etched fitted chest vest"
  },
  {
    "name": "Rayonnement",
    "hair": "Locks courtes séparées",
    "outfit": "double layered waistcoat and broad belt"
  },
  {
    "name": "Catalyse",
    "hair": "Locks courtes denses",
    "outfit": "engraved forearm guards and longer coat tails"
  },
  {
    "name": "Gardien",
    "hair": "Locks au menton",
    "outfit": "strong tailored shoulder mantle"
  },
  {
    "name": "Incantation",
    "hair": "Locks sur le côté",
    "outfit": "diagonal green chest straps and armored cuffs"
  },
  {
    "name": "Enchanteur",
    "hair": "Locks aux épaules",
    "outfit": "fitted long coat with emerald lining"
  },
  {
    "name": "Souveraineté",
    "hair": "Locks mi-attachées",
    "outfit": "high collar and light layered pauldrons"
  },
  {
    "name": "Vortex",
    "hair": "Locks et dégradé",
    "outfit": "split flowing cape, reinforced green bracers"
  },
  {
    "name": "Transcendance",
    "hair": "Locks attachées en arrière",
    "outfit": "ornate fitted rune vest, long split coat"
  },
  {
    "name": "Arcaniste",
    "hair": "Locks en demi-chignon",
    "outfit": "layered shoulder armor and twin belt buckles"
  },
  {
    "name": "Archimage",
    "hair": "Locks en queue haute",
    "outfit": "regal emerald-lined mantle and sculpted bracers"
  },
  {
    "name": "Éclipse",
    "hair": "Locks longues libres",
    "outfit": "dark articulated shoulder armor and silver-green clasps"
  },
  {
    "name": "Apothéose",
    "hair": "Locks longues avec bijoux",
    "outfit": "long dramatic split cape and luminous fitted rune seams"
  },
  {
    "name": "Légende",
    "hair": "Locks mi-attachées et bijoux",
    "outfit": "regal high collar, layered pauldrons and green sash"
  },
  {
    "name": "Avatar",
    "hair": "Locks en chignon haut",
    "outfit": "ornate tailored master-mage coat, runic silver fittings"
  },
  {
    "name": "Éveil suprême",
    "hair": "Locks longues, ornées et mi-attachées",
    "outfit": "ultimate fitted obsidian archmage robes, emerald lining, elegant gold-green armor accents, magnificent long split cape"
  }
].map(Object.freeze));
  const SHEETS = [
    { min: 0, max: 10, suffix: '00-10' },
    { min: 11, max: 20, suffix: '11-20' },
    { min: 21, max: 30, suffix: '21-30' }
  ];
  const USERS = ['ab', 'moaad'];
  const ASSET_VERSION = 'mages-v1';
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function describe(username, count) {
    if (!USERS.includes(username)) throw new RangeError('Unknown challenge participant');
    const level = Math.max(0, Math.min(30, Math.floor(Number(count) || 0)));
    const sheet = SHEETS.find(s => level >= s.min && level <= s.max);
    const frame = level - sheet.min;
    return {
      username, level, name: STAGES[level].name,
      hair: username === 'ab' ? STAGES[level].hair : 'Coupes variées, barbe soignée',
      outfit: STAGES[level].outfit,
      image: 'assets/challenge/' + username + '-' + sheet.suffix + (username === 'moaad' ? '-v4' : sheet.min > 0 ? '-v3' : '') + '.png?v=' + ASSET_VERSION,
      frame, column: frame % 4, row: Math.floor(frame / 4),
      energy: (level + 3) / 33
    };
  }

  function part(tag, className) {
    const node = document.createElement(tag);
    node.className = className;
    return node;
  }

  function populate(figure, username, count) {
    const d = describe(username, count);
    figure.replaceChildren();
    figure.setAttribute('data-username', username);
    figure.setAttribute('data-level', String(d.level));
    figure.setAttribute('aria-label', username + ' : ' + d.level + ' lectures validées, ' + d.name);
    const scene = part('div', 'avatar-scene');
    scene.setAttribute('aria-hidden', 'true');
    scene.style.setProperty('--energy', String(d.energy));
    scene.style.setProperty('--level', String(d.level));
    scene.append(part('div', 'avatar-halo'), part('div', 'avatar-orbit orbit-back'));
    const levitation = part('div', 'avatar-levitation');
    const art = part('div', 'avatar-art');
    art.style.backgroundImage = 'url("' + d.image + '")';
    art.style.backgroundPosition = (d.column / 3 * 100) + '% ' + (d.row / 2 * 100) + '%';
    levitation.append(art);
    scene.append(levitation, part('div', 'avatar-orbit orbit-front'), part('div', 'avatar-ground'), part('div', 'avatar-charge-flash'));
    const particles = part('div', 'avatar-particles');
    for (let i = 0; i < 10; i++) {
      const spark = part('i', 'avatar-spark');
      spark.style.setProperty('--i', String(i));
      spark.style.setProperty('--x', (12 + (i * 37 % 77)) + '%');
      spark.style.setProperty('--drift', ((i % 2 ? 1 : -1) * (8 + i * 2)) + 'px');
      particles.append(spark);
    }
    scene.append(particles);
    const caption = document.createElement('figcaption');
    const rank = part('span', 'avatar-rank');
    rank.textContent = d.name + ' · ' + d.level + ' / 30';
    const detail = part('span', 'avatar-detail');
    detail.textContent = 'Grimoire des arcanes';
    caption.append(rank, detail);
    figure.append(scene, caption);
    return d;
  }

  function create(username, count) {
    const figure = part('figure', 'challenge-avatar avatar-for-' + username);
    populate(figure, username, count);
    return figure;
  }

  async function evolve(figure, username, from, to, isCurrent = () => true) {
    if (!isCurrent()) return;
    if (reducedMotion() || to <= from) { populate(figure, username, to); return; }
    populate(figure, username, from);
    figure.classList.add('is-charging');
    await wait(750);
    if (!isCurrent()) return;
    populate(figure, username, to);
    figure.classList.add('is-transforming');
    await wait(1200);
    if (!isCurrent()) return;
    figure.classList.remove('is-charging', 'is-transforming');
  }

  return Object.freeze({ create, populate, evolve, describe, stages: STAGES });
})();


