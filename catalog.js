/* Catalogue : thèmes, sons, jeux (60), animations annexes, schémas d'édition. Partagé serveur + navigateur. */
(function () {
  function emojiImg(e) {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 200 200"><rect width="200" height="200" fill="#fff4d6"/><text x="100" y="140" font-size="130" text-anchor="middle">' + e + '</text></svg>');
  }

  const TEAMS = [
    { n: 'Rouges', e: '🔴', c: '#ef4444' }, { n: 'Bleus', e: '🔵', c: '#3b82f6' }, { n: 'Verts', e: '🟢', c: '#22c55e' },
    { n: 'Jaunes', e: '🟡', c: '#eab308' }, { n: 'Violets', e: '🟣', c: '#a855f7' }, { n: 'Oranges', e: '🟠', c: '#f97316' },
    { n: 'Roses', e: '🌸', c: '#ec4899' }, { n: 'Turquoise', e: '🐬', c: '#14b8a6' }, { n: 'Marrons', e: '🟤', c: '#a16207' }, { n: 'Gris', e: '⚪', c: '#94a3b8' }, { n: 'Noirs', e: '⚫', c: '#334155' }, { n: 'Lime', e: '🍏', c: '#84cc16' }
  ];
  /* avatars au choix, rangés par famille (icône, nom, liste) ; AVATARS = tous, à la suite */
  const AV_CATS = [['😀', 'Têtes', '😀 😎 🥳 🤩 😜 🤠 😂 😍 😇 🤓 🧐 😏 😴 🤪 🥸 🤗 😱 🤯 🥶 🥵 🤑 😈 🤫 🙃 😋 🥰 😤 🤭 😬'], ['🦊', 'Animaux', '🦊 🐯 🐼 🐸 🐙 🦁 🐵 🐧 🐶 🐱 🐭 🐹 🐰 🐻 🐨 🐮 🐷 🐔 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🐝 🦋 🐞 🐢 🐍 🦎 🦖 🐬 🐳 🦈 🐡 🦀 🦞 🐊 🐘 🦒 🦘 🦥 🦦 🦔 🦩 🦜 🦚 🐓'], ['👻', 'Personnages', '👻 🦄 👽 🤖 👾 🎃 💀 🤡 👹 🐲 🧛 🧟 🧙 🧚 🧜 🧞 🦸 🦹 🥷 🕵️ 👮 👷 🧑‍🚀 🧑‍🍳 🧑‍🎤 🧑‍🚒 🏴‍☠️ 👸 🤴 🎅 🤶 🧝 ⛄ 🗿'], ['🍕', 'Miam', '🍕 🍔 🍟 🌭 🌮 🥐 🥨 🧀 🥓 🍿 🍩 🍪 🎂 🧁 🍫 🍭 🍦 🍓 🍒 🍉 🍍 🍌 🥝 🥑 🌶️ 🌽 🥕 🍄 ☕ 🧃 🍣 🥞'], ['⚽', 'Sport et loisirs', '⚽ 🏀 🏉 🎾 🏐 🎳 🏓 🥊 🥋 ⛷️ 🏂 🏄 🚴 🏃 🧗 🎣 🎯 🎮 🎲 🎨 🎸 🎹 🥁 🎷 🎤 🎧 💃 🕺 🏆 🥇'], ['🚀', 'Voyage', '🚀 🏎️ 🏍️ 🚜 🚒 🚓 🚂 🚁 ✈️ ⛵ 🛸 🚲 🛵 🏝️ 🏔️ 🏰 🎡 🗼 🧭 ⛺'], ['🌈', 'Symboles', '⚡ 🔥 👑 🌈 🍀 ⭐ 🌟 💎 ❤️ 💜 💙 💚 🖤 💥 🌙 ☀️ ❄️ 🌊 🌵 🌴 🌻 🌹 🌸 🎁 🎈 💣 🔔 🧨 💡']].map((x) => [x[0], x[1], x[2].split(' ')]);
  const AVATARS = [].concat(...AV_CATS.map((x) => x[2]));

  /* ---------- Styles de soirée ----------
     fam : famille de mise en page — k « Kermesse » (tickets), f « Plein feux » (barres), s « Grand soir » (arches)
     g fond · p panneau · i texte sur panneau · a bouton · b accent sur le fond · r six couleurs de réponse · m motif · d police de titre (facultative) */
  const THEME_CATS = [['base', 'Pour toutes les soirées'], ['anniv', 'Anniversaires et famille'], ['fete', 'Fêtes de l\'année'], ['amb', 'Ambiances'], ['voy', 'Vacances et voyages'], ['jeu', 'Sport et jeux'], ['pro', 'Entreprise']];
  const TH = (id, name, emoji, cat, fam, g, p, i, a, b, r, m, d) => ({ id, name, emoji, cat, fam, g, p, i, a, b, r: r.split(' ').map((x) => '#' + x), m, d: d || '' });
  const THEMES = [
    TH('kermesse', 'Kermesse', '🎪', 'base', 'k', '#1B3FB8', '#FFFFFF', '#14204A', '#FFC629', '#FFC629', 'FFC629 FFFFFF FF9A82 9AD7FF C9F0B8 E3C8FF', 'confetti'),
    TH('pleinfeux', 'Plein feux', '🔦', 'base', 'f', '#0B0E11', '#171D22', '#F2F5F7', '#FFB21A', '#FFB21A', 'FFB21A 7FD1FF FF8F7A F2F5F7 B8E986 D9B8FF', 'etincelle'),
    TH('grandsoir', 'Grand soir', '🎭', 'base', 's', '#4B0F28', '#FFFFFF', '#3B0A1E', '#7A1F3D', '#F0C26E', 'F9D3DC F0C26E C6DDD0 E9E2F5 F7C9A9 CFE3F5', 'etincelle'),
    TH('anniv', 'Anniversaire', '🎂', 'anniv', 'k', '#C2256A', '#FFFFFF', '#3D0B25', '#FFD23F', '#FFD23F', 'FFD23F FFFFFF 8FE3E0 FFB199 D6C2FF C3F0A8', 'ballon', 'Fredoka'),
    TH('annivchic', 'Anniversaire chic', '🥂', 'anniv', 's', '#14323A', '#FFFFFF', '#10262C', '#14323A', '#F2C0A2', 'F2C0A2 E3ECEE BFD9D2 F0D37A E6CDE0 C9D8F0', 'bulle'),
    TH('kids', 'Anniversaire enfants', '🦄', 'anniv', 'k', '#5B3BC4', '#FFFFFF', '#2A1A66', '#FFD84D', '#FFD84D', 'FFD84D 8CE8C8 FF9FC2 9ED4FF FFFFFF FFBE85', 'etoile', 'Fredoka'),
    TH('bebe', 'Naissance, baby shower', '🍼', 'anniv', 'k', '#2B699F', '#FFFFFF', '#173A5A', '#FFD3E0', '#FFE9A8', 'FFFFFF FFD3E0 BFE6FF FFE9A8 D3F0D0 E3D6FF', 'nuage', 'Fredoka'),
    TH('mariage', 'Mariage', '💍', 'anniv', 's', '#EFE4E9', '#FFFFFF', '#3F2130', '#8F3F5A', '#8F3F5A', 'F0BFCD E8D49A C5DCCB D3CCEB F3CDB0 C5DCEC', 'feuille'),
    TH('depart', 'Retraite, départ', '🧳', 'anniv', 's', '#1F4B43', '#FFFFFF', '#12322C', '#1F4B43', '#F4D58D', 'F4D58D DDEBE4 F3BFA8 CFE0F2 E5D3EC C4E0B4', 'feuille'),
    TH('noel', 'Noël', '🎄', 'fete', 's', '#14463A', '#FFFFFF', '#10322A', '#A3202B', '#F3D27A', 'F3D27A F6C9C4 FFFFFF BFE0CC D5E4F3 E9D4B8', 'flocon'),
    TH('nouvelan', 'Jour de l\'an', '🎆', 'fete', 's', '#10173F', '#FFFFFF', '#10173F', '#3A2F8F', '#F7D774', 'F7D774 D9DCF5 F4B9CF B9E3E6 FFD0A8 D0EBC0', 'etincelle'),
    TH('valentin', 'Saint-Valentin', '💘', 'fete', 's', '#8E1237', '#FFFFFF', '#4A0D1F', '#8E1237', '#FFC9D6', 'FFC9D6 FFFFFF FF9DB0 FFE1B8 E8D0F0 D3E8E0', 'coeur'),
    TH('paques', 'Pâques', '🐣', 'fete', 'k', '#2E6B3A', '#FFFFFF', '#183D20', '#FFE680', '#FFE680', 'FFE680 FFFFFF F5B8DC B7E6FF D9C6FF FFC79A', 'fleur', 'Fredoka'),
    TH('carnaval', 'Carnaval', '🎊', 'fete', 'k', '#6A1B9A', '#FFFFFF', '#33094D', '#FFD60A', '#FFD60A', 'FFD60A FF9EC9 9BF0D0 FFFFFF 9FD2FF FFB88A', 'confetti'),
    TH('tricolore', '14 juillet, bal populaire', '🇫🇷', 'fete', 'k', '#12307F', '#FFFFFF', '#0E1F52', '#D81E34', '#FFB4B4', 'FFFFFF FFB4B4 BFD2FF FFD97A C8EBD0 E6D2FF', 'etoile'),
    TH('halloween', 'Halloween', '🎃', 'fete', 'f', '#140B1C', '#23152F', '#F7EEFF', '#FF8A1F', '#FF8A1F', 'FF8A1F C9A2FF 9BE36B F5EBDD FF9DAF 8FD8E8', 'chauvesouris', 'Creepster'),
    TH('disco', 'Disco', '🪩', 'amb', 'f', '#1A0B3B', '#2B1759', '#FFFFFF', '#FF6FC3', '#FFD23F', 'FF6FC3 FFD23F 6FE3FF FFFFFF B6F28A FFA98A', 'etincelle'),
    TH('neon', 'Néon', '💜', 'amb', 'f', '#07101A', '#12202E', '#EAFBFF', '#00E0C0', '#00E0C0', '00E0C0 FF7DC8 FFE45C 8FB4FF FF9E7A C6F07A', 'eclair'),
    TH('annees80', 'Années 80', '📼', 'amb', 'f', '#22093F', '#371460', '#FFF3FF', '#3FE0E8', '#FF8AC4', '3FE0E8 FF8AC4 FFE04D FFFFFF B9A2FF 9BF0A8', 'losange', 'Audiowide'),
    TH('karaoke', 'Karaoké', '🎤', 'amb', 'f', '#2A0A1E', '#431433', '#FFF1F6', '#FF8596', '#FFD166', 'FF8596 FFD166 8FE0FF FFFFFF C8B0FF A8EDB6', 'note'),
    TH('rock', 'Rock', '🎸', 'amb', 'f', '#121212', '#232323', '#F5F5F5', '#FF6A5E', '#FF6A5E', 'FF6A5E F5F5F5 FFC24B 9FB4C4 D5A6FF A8E08A', 'eclair'),
    TH('elegant', 'Noir et or', '✨', 'amb', 's', '#14120D', '#FFFFFF', '#2A2414', '#5E4A12', '#E3C15A', 'E3C15A F1EBD8 CDBB8A FFFFFF E8C9B0 CFD8D0', 'etincelle'),
    TH('blanc', 'Soirée blanche', '🤍', 'amb', 's', '#EDF0F6', '#FFFFFF', '#1E293B', '#334155', '#334155', 'CBD5E6 F0DDE4 E0D6F5 CBE6E1 F2E2BE D6DEE4', 'plume'),
    TH('plage', 'Plage et été', '🏖️', 'voy', 'k', '#0A6780', '#FFFFFF', '#063B4A', '#FFE08A', '#FFE08A', 'FFE08A FFFFFF FFAE8F A9F0E1 C9DCFF FFC9E2', 'vague'),
    TH('hawai', 'Hawaï', '🌺', 'voy', 'k', '#0B6B5E', '#FFFFFF', '#063F37', '#FF9F6B', '#FFF08A', 'FFB083 FFF08A FFC2DA FFFFFF A9E8F5 CDF0A0', 'fleur'),
    TH('fiesta', 'Fiesta', '🌮', 'voy', 'k', '#A32A12', '#FFFFFF', '#4F1306', '#FFD84D', '#FFD84D', 'FFD84D 8EE6C0 FFB7A0 FFFFFF A8D8FF F0B6E4', 'losange'),
    TH('western', 'Western', '🤠', 'voy', 's', '#4A2A14', '#FFFFFF', '#3A200E', '#7A3E12', '#F2C474', 'F2C474 F3E3CB E39B6B C9D3B4 D8C2B0 B9D0DA', 'etoile', 'Rye'),
    TH('pirate', 'Pirates', '🏴‍☠️', 'voy', 'f', '#0B2230', '#143447', '#F1F6F8', '#F4C542', '#F4C542', 'F4C542 9ADCF5 FF9E85 F1F6F8 A9E3BE D7BCF5', 'ancre'),
    TH('espace', 'Espace', '🚀', 'voy', 'f', '#0A0A26', '#1A1A45', '#F2F6FF', '#8FD6FF', '#8FD6FF', '8FD6FF FFD27A E3B8FF FFFFFF FF9E9E A6F0C6', 'etoile', 'Audiowide'),
    TH('foot', 'Sport, soirée match', '⚽', 'jeu', 'k', '#14622F', '#FFFFFF', '#0B3A1B', '#FFE04D', '#FFE04D', 'FFFFFF FFE04D BFF0C8 FFC3A0 B9DCFF E6CCFF', 'ballonfoot'),
    TH('loto', 'Loto associatif', '🎱', 'jeu', 'k', '#A8231C', '#FFFFFF', '#4D0E0A', '#FFD54A', '#FFD54A', 'FFFFFF FFD54A FFB9A8 BDE3FF C9EFC4 E4CFFF', 'boule'),
    TH('casino', 'Casino', '🎰', 'jeu', 's', '#0B4A2D', '#FFFFFF', '#08301D', '#8C1D2F', '#F2CC5A', 'F2CC5A FFFFFF F4A9A9 BFE3CD D3D6F2 EFC7A0', 'pique'),
    TH('gaming', 'Gaming', '🎮', 'jeu', 'f', '#0B0F14', '#18202A', '#F0FFF6', '#4BF08A', '#4BF08A', '4BF08A FF8AD8 7FC8FF FFE45C FF9E7A C4A8FF', 'manette', 'Audiowide'),
    TH('oktober', 'Fête de la bière', '🍻', 'jeu', 'k', '#1D4E89', '#FFFFFF', '#102C4E', '#FFC845', '#FFC845', 'FFC845 FFFFFF F5A98A A9D8FF CDEBB0 E8CDF5', 'losange'),
    TH('entreprise', 'Entreprise (sobre)', '🏢', 'pro', 'f', '#EEF2F7', '#FFFFFF', '#14202E', '#0B5ED7', '#0B5ED7', 'A9CCFF FFCF8A A8E0C4 D8C4FF FFB9AE C9D3DE', '')
  ];
  /* trois couleurs vives par style, pour les fonds animés et les formes : l'écriture reste lisible dessus (contraste vérifié plus bas) */
  const PEP = { kermesse:'E0246E 7B2FF7 008F8F', pleinfeux:'B4530A 1D4ED8 BE185D', grandsoir:'B3124F 6D28D9 B4530A', anniv:'7C3AED E0500C 0884AC', annivchic:'0F7F76 9D3E66 1E5FA0', kids:'E11D8F 0B8F8A 2563EB', bebe:'D6418A 6D5AE0 148C92', mariage:'F7BCD0 F7E19A D3C3F7', depart:'0F8A5F B4531A 2563B0', noel:'C01F2E 0B7A4B A3660A', nouvelan:'7C2AE8 D61F7A 1D66E0', valentin:'E11D48 B021B0 E04A1A', paques:'0F9560 D0337F 2F6FE8', carnaval:'E11D74 0B8F95 E0500C', tricolore:'D81E34 2457E0 5A6FE0', halloween:'7E22CE C2410C 3F7D20', disco:'C026D3 2563EB E11D74', neon:'0E7C86 A21CAF 4338CA', annees80:'C026D3 0E7490 E0357B', karaoke:'BE123C 7C3AED B4530A', rock:'B91C1C 7A2A12 9A3412', elegant:'8A6410 5A3F10 9A7420', blanc:'CFDCFF F7CDE3 C6EFE2', plage:'0B8FA0 E0601A 2F6FE8', hawai:'D9307A 0F9560 E0560A', fiesta:'E0500C C01F6B 0B8468', western:'B04A12 8A2A1A 7A6A14', pirate:'0E6F8F 9A1F2B 1F4EAA', espace:'6D28D9 1D4ED8 BE185D', foot:'1C9444 0B7A6A 5A8A14', loto:'E0480C B01866 C0650A', casino:'0F8F4E A31D2F 8A6410', gaming:'0E8F5A 6D28D9 0E7490', oktober:'2F72D9 0B7A98 B4600A', entreprise:'C6DBFF E0EAF8 CFE0FF' };
  /* calcul des couleurs dérivées (contraste garanti) */
  const _hx = (h) => [1, 3, 5].map((k) => parseInt(h.substr(k, 2), 16)), _lu = (h) => { const q = _hx(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]; };
  const contrast = (a, b) => (Math.max(_lu(a), _lu(b)) + 0.05) / (Math.min(_lu(a), _lu(b)) + 0.05);
  const mix = (a, b, t) => '#' + _hx(a).map((v, k) => Math.round(v + (_hx(b)[k] - v) * t).toString(16).padStart(2, '0')).join('');
  const onOf = (h, ink) => (contrast('#FFFFFF', h) >= 4.5 ? '#FFFFFF' : contrast(ink, h) >= 4.5 ? ink : '#111111');
  const readable = (h, bg, min) => { const to = _lu(bg) > 0.4 ? '#000000' : '#FFFFFF'; let c = h; for (let k = 0; k < 20 && contrast(c, bg) < min; k++) c = mix(h, to, (k + 1) / 20); return c; };
  const styleVars = (t) => {
    const dark = _lu(t.g) < 0.4, ink = _lu(t.i) < 0.4 ? t.i : t.g, fg = dark ? '#FFFFFF' : t.i, pd = _lu(t.p) < 0.4, v = {};
    const host = t.fam === 'f' ? (dark ? mix(t.g, '#FFFFFF', 0.1) : t.g) : mix(t.g, '#FFFFFF', dark ? 0.86 : 0.25);
    Object.assign(v, { g: t.g, g2: mix(t.g, dark ? '#FFFFFF' : '#000000', 0.07), g3: mix(t.g, '#000000', dark ? 0.14 : 0.035), gl: mix(t.g, dark ? '#FFFFFF' : '#000000', 0.22), fg, p: t.p, p2: mix(t.p, t.i, pd ? 0.1 : 0.06), pl: mix(t.p, t.i, pd ? 0.2 : 0.15), i: t.i, im: readable(mix(t.i, t.p, 0.3), t.p, 4.6), a: t.a, on: onOf(t.a, ink), ab: readable(t.a, mix(t.p, t.i, pd ? 0.1 : 0.06), 4.6), b: readable(t.b, t.g, 4.6), onb: onOf(readable(t.b, t.g, 4.6), ink), k: ink, hg: host, hf: t.fam === 'f' ? fg : t.i });
    t.r.forEach((c, k) => { v['r' + k] = c; });
    const vb = readable(t.b, t.g, 4.6), safe = (c) => { let q = c; for (let k = 0; k < 40 && (contrast(q, fg) < 5 || contrast(q, vb) < 3); k++) q = mix(c, dark ? '#000000' : '#FFFFFF', (k + 1) / 40); return q; };
    (PEP[t.id] || PEP.kermesse).split(' ').forEach((c, k) => { v['x' + (k + 1)] = safe('#' + c); });
    /* anciens noms utilisés par toutes les pages */
    return Object.assign(v, { gf: v.fg, gb: v.b, bg: t.g, bgs: t.g, ac: t.a, ac2: v.b, on2: v.on, on3: v.onb, card: t.p, line: v.gl, dfont: t.d ? '\'' + t.d + '\'' : 'var(--hf0)' });
  };
  THEMES.forEach((t) => { t.v = styleVars(t); t.dark = _lu(t.g) < 0.4 ? 1 : 0; });

  const EMOJI_CATS = [
    { id: 'fete', name: '🎉 Fête', list: ['🎉','🎊','🥳','🎈','🎁','🎂','🍾','🥂','🎆','🎇','✨','🪩','💃','🕺','🎶','🎵','🎤','🎧','🪅','🎀','👑','💎','🏆','🥇','⭐','🌟','💫','🔥'] },
    { id: 'visages', name: '😀 Visages', list: ['😀','😂','🤣','😍','🥰','😎','🤩','😜','🤪','😮','😱','🥹','😭','😅','😉','😘','🤗','🤔','🙄','😴','🤯','🥵','🥶','🤠','😈','👻','💀','🤡'] },
    { id: 'mains', name: '👏 Gestes', list: ['👏','🙌','👍','👎','🙏','💪','🤘','🤙','✌️','🤞','👌','🫶','🤝','👋','🫡','🖐️','☝️','🤟','💅','🙋'] },
    { id: 'coeurs', name: '❤️ Cœurs', list: ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','💖','💗','💓','💘','💝','💞','💕','💋','😘','🌹','💐','💍'] },
    { id: 'sport', name: '⚽ Sport', list: ['⚽','🏀','🏈','⚾','🎾','🏐','🏉','🥊','🏓','🏸','⛳','🏒','🏆','🥇','🥈','🥉','🏅','🎯','🚴','🏊','🏃','🤾','🏄','🎳','🥅','📣','🚩','⏱️'] },
    { id: 'musique', name: '🎸 Musique', list: ['🎸','🥁','🎹','🎷','🎺','🎻','🪗','🎤','🎧','🎼','🎵','🎶','📻','🪘','🎙️','🔊','💃','🕺'] },
    { id: 'food', name: '🍕 Food & boissons', list: ['🍕','🍔','🌭','🍟','🌮','🥨','🍿','🍰','🧁','🍩','🍪','🍫','🍭','🍦','🍉','🍓','🍺','🍻','🍷','🥂','🍾','🍹','🍸','🥃','☕','🧀','🥐','🥖'] },
    { id: 'animaux', name: '🦄 Animaux', list: ['🦄','🐶','🐱','🐼','🦁','🐯','🐵','🦊','🐻','🐸','🐧','🦉','🦋','🐝','🐢','🐙','🦈','🐬','🐘','🦒','🐓','🐷','🦖','🐉'] },
    { id: 'noel', name: '🎄 Noël', list: ['🎄','🎅','🤶','🦌','⛄','❄️','🎁','🔔','🕯️','⭐','🧦','🍪','🥛','🛷','🧣','🌟'] },
    { id: 'nouvelan', name: '🎆 Nouvel an', list: ['🎆','🎇','🥂','🍾','🕛','🎊','🎉','✨','🪩','🥳','🍀','🧨','🌠','🎵','💃','🔥','🎁','🍇'] },
    { id: 'halloween', name: '🎃 Halloween', list: ['🎃','👻','🦇','🕸️','🕷️','💀','☠️','🧛','🧟','🧙','🔮','🍬','🌕','😈','🪦','🩸'] },
    { id: 'saisons', name: '🌴 Été & nature', list: ['🌴','☀️','🌊','🏖️','🍹','🕶️','🌺','🌻','🌈','🌙','⭐','⚡','🌸','🍀','🌷','🐚','⛱️','🍉','🌋','❄️'] },
    { id: 'divers', name: '🚀 Divers', list: ['🚀','🛸','👽','🤖','🎮','🕹️','👾','💣','🧨','🎭','🎰','🎲','🃏','💰','🪙','🔔','⏰','📸','🔦','💡','🔑','🚨','📢','🏴‍☠️'] },
    { id: 'magie', name: '🔮 Mystère & magie', list: ['🔮','🧙','🧙‍♀️','🪄','🎩','🧿','🕵️','🔍','🗝️','📜','🧞','🧚','🧛','👻','💀','🕯️','🌙','⭐','🪐','🃏','🎴','🧪','⚗️','🐉','🦉','🕸️','🪬','☄️'] },
    { id: 'objets', name: '💡 Objets & idées', list: ['💡','📖','📚','✏️','📝','📌','📎','🔔','📣','📢','🎤','🎧','📷','🎥','📺','📱','💻','⌚','⏰','⏳','🧭','🗺️','🔑','🔒','💎','💰','🎁','🛎️'] },
    { id: 'symboles', name: '❓ Symboles', list: ['❓','❗','💬','💭','🗯️','✅','❌','⚠️','🔥','💥','✨','🌟','💫','⚡','🌈','♻️','🔝','🆕','🆒','🎯','🏁','🚩','➕','♾️','💯','🔟','🔊','🔔'] },
    { id: 'pro', name: '🏆 Trophées & défis', list: ['🏆','🥇','🥈','🥉','🏅','🎖️','👑','🎯','🎲','🎰','🧩','♟️','🪀','🎳','🏹','🥊','🏋️','🧗','🤹','🎪','🎭','🎨','🎬','🎼','🕺','💃','🪩','🍾'] },
  ];
  const SOUNDS = [
    { id: 'applause', name: 'Applaudissements', emoji: '👏' }, { id: 'fanfare', name: 'Fanfare', emoji: '🎺' },
    { id: 'tada', name: 'Ta-da !', emoji: '🎉' }, { id: 'drum', name: 'Roulement de tambour', emoji: '🥁' },
    { id: 'buzzer', name: 'Buzzer', emoji: '🚫' }, { id: 'ding', name: 'Ding', emoji: '🔔' },
    { id: 'airhorn', name: 'Corne de brume', emoji: '📯' }, { id: 'sad', name: 'Trombone triste', emoji: '😢' },
    { id: 'whoosh', name: 'Whoosh', emoji: '💨' }, { id: 'countdown', name: 'Décompte', emoji: '⏱️' },
    { id: 'cash', name: 'Tiroir-caisse', emoji: '💰' }, { id: 'laser', name: 'Laser', emoji: '🔫' },
    { id: 'champagne', name: 'Bouchon de champagne', emoji: '🍾' }, { id: 'fireworks', name: 'Feu d\'artifice', emoji: '🎆' },
    { id: 'newyear', name: 'Cloches minuit', emoji: '🕛' }, { id: 'whistle', name: 'Coup de sifflet', emoji: '🧑‍⚖️' },
    { id: 'goal', name: 'But !', emoji: '⚽' }, { id: 'charge', name: 'Charge !', emoji: '🎺' },
    { id: 'harp', name: 'Harpe magique', emoji: '🪄' }, { id: 'sparkle', name: 'Étincelles', emoji: '✨' },
    { id: 'levelup', name: 'Niveau supérieur', emoji: '🆙' }, { id: 'coin', name: 'Pièce', emoji: '🪙' },
    { id: 'correct', name: 'Bonne réponse', emoji: '✅' }, { id: 'wrong', name: 'Mauvaise réponse', emoji: '❌' },
    { id: 'boing', name: 'Boing', emoji: '🦘' }, { id: 'pop', name: 'Pop', emoji: '🫧' },
    { id: 'siren', name: 'Sirène', emoji: '🚨' }, { id: 'bell', name: 'Cloche', emoji: '🛎️' },
    { id: 'sleigh', name: 'Grelots de Noël', emoji: '🔔' }, { id: 'spooky', name: 'Mystère', emoji: '👻' },
    { id: 'heartbeat', name: 'Battement de cœur', emoji: '💓' }, { id: 'kiss', name: 'Bisou', emoji: '😘' },
    { id: 'gong', name: 'Gong', emoji: '🥁' }, { id: 'swoosh', name: 'Glissando', emoji: '🎹' },
    { id: 'boo', name: 'Huées', emoji: '👎' }, { id: 'cheer', name: 'Hourra', emoji: '🙌' },
    { id: 'rimshot', name: 'Ba-dum-tss', emoji: '🥁' }, { id: 'jingle', name: 'Jingle fête', emoji: '🎊' },
    { id: 'robot', name: 'Robot', emoji: '🤖' }, { id: 'alarm', name: 'Alarme', emoji: '⏰' }
  ];

  const CATS = [
    { id: 'votes', name: 'Votes et questions', emoji: '🗳️' },
    { id: 'music', name: 'Musique', emoji: '🎵' },
    { id: 'fun', name: 'Défis et ambiance', emoji: '🎭' },
    { id: 'duels', name: 'Duels et équipes', emoji: '⚔️' }
  ];

  // ---------- Schémas d'édition d'une manche ----------
  const T = (k, l, extra) => Object.assign({ k, l, t: 'text' }, extra || {});
  const S = {
    choice: [T('q', 'Question'), { k: 'opts', l: 'Réponses (une par ligne)', t: 'list' }, { k: 'correct', l: 'Bonne réponse', t: 'pick', of: 'opts' }, { k: 'img', l: 'Image (facultatif)', t: 'img' }, { k: 'pts', l: 'Points', t: 'num' }, { k: 'theme', l: 'Thème (ex. Cinéma, Sport…)', t: 'text' }, { k: 'level', l: 'Niveau', t: 'sel', o: ['—', 'Facile', 'Moyen', 'Difficile'], v: ['', 'facile', 'moyen', 'difficile'] }],
    tf: [T('q', 'Affirmation'), { k: 'correct', l: 'Réponse', t: 'sel', o: ['Vrai', 'Faux'] }, { k: 'theme', l: 'Thème (ex. Cinéma, Sport…)', t: 'text' }, { k: 'level', l: 'Niveau', t: 'sel', o: ['—', 'Facile', 'Moyen', 'Difficile'], v: ['', 'facile', 'moyen', 'difficile'] }],
    ab: [T('q', 'Événement à situer'), { k: 'correct', l: 'Réponse', t: 'sel', o: ['Avant', 'Après'] }, { k: 'theme', l: 'Thème (ex. Cinéma, Sport…)', t: 'text' }, { k: 'level', l: 'Niveau', t: 'sel', o: ['—', 'Facile', 'Moyen', 'Difficile'], v: ['', 'facile', 'moyen', 'difficile'] }],
    clue: [{ k: 'clues', l: 'Indices (un par ligne, du plus difficile au plus facile)', t: 'list' }, { k: 'opts', l: 'Propositions (une par ligne)', t: 'list' }, { k: 'correct', l: 'Bonne réponse', t: 'pick', of: 'opts' }],
    flash: [T('q', 'Question'), { k: 'img', l: 'Image qui s\'affiche brièvement', t: 'img' }, { k: 'opts', l: 'Réponses (une par ligne)', t: 'list' }, { k: 'correct', l: 'Bonne réponse', t: 'pick', of: 'opts' }],
    text: [T('q', 'Question'), { k: 'answers', l: 'Réponses acceptées (une par ligne)', t: 'list' }, { k: 'img', l: 'Image (facultatif)', t: 'img' }, { k: 'pts', l: 'Points', t: 'num' }, { k: 'theme', l: 'Thème (ex. Cinéma, Sport…)', t: 'text' }, { k: 'level', l: 'Niveau', t: 'sel', o: ['—', 'Facile', 'Moyen', 'Difficile'], v: ['', 'facile', 'moyen', 'difficile'] }],
    emoji: [T('q', 'Émojis'), { k: 'answers', l: 'Réponses acceptées (une par ligne)', t: 'list' }, T('hint', 'Indice (facultatif)')],
    gap: [T('q', 'Phrase avec ___ à la place du trou'), { k: 'answers', l: 'Mots acceptés (un par ligne)', t: 'list' }],
    photo: [{ k: 'img', l: 'Photo mystère', t: 'img' }, T('q', 'Question (facultatif)'), { k: 'answers', l: 'Réponses acceptées (une par ligne)', t: 'list' }],
    number: [T('q', 'Question'), { k: 'answer', l: 'Bonne valeur', t: 'num' }, T('unit', 'Unité (facultatif)'), { k: 'theme', l: 'Thème (ex. Cinéma, Sport…)', t: 'text' }, { k: 'level', l: 'Niveau', t: 'sel', o: ['—', 'Facile', 'Moyen', 'Difficile'], v: ['', 'facile', 'moyen', 'difficile'] }],
    vote: [T('q', 'Question'), { k: 'opts', l: 'Choix (un par ligne)', t: 'list' }],
    voteP: [T('q', 'Question (les invités votent pour un invité)')],
    truth: [T('q', 'Question'), { k: 'opts', l: 'Choix (un par ligne — vide = noms des mariés)', t: 'list' }, { k: 'correct', l: 'Bonne réponse (vide = tu la donnes en direct)', t: 'pick', of: 'opts', opt: 1 }],
    who: [T('q', 'Phrase / citation'), { k: 'who', l: 'Qui l\'a dite ? (nom, facultatif — sinon tu choisis en direct)', t: 'text', opt: 1 }],
    ord: [T('q', 'Consigne'), { k: 'items', l: 'Éléments dans le BON ordre (un par ligne)', t: 'list' }],
    bluff: [T('q', 'Question / mot étrange'), T('truth', 'Vraie réponse')],
    prompt: [T('q', 'Consigne ou thème')],
    top5: [T('q', 'Question de sondage'), { k: 'items', l: 'Réponses « texte = points » (une par ligne)', t: 'list' }],
    song: [T('q', 'Indice (ex. Années 90)'), { k: 'answers', l: 'Titre sur la 1re ligne, artiste sur la 2e (puis autres réponses acceptées)', t: 'list' }, { k: 'audio', l: 'Extrait audio (facultatif)', t: 'audio' }],
    songs: [T('t', 'Titre – artiste')],
    lyrics: [T('title', 'Titre'), { k: 'lyrics', l: 'Paroles (fournies par toi)', t: 'area' }, { k: 'audio', l: 'Musique (facultatif)', t: 'audio' }, { k: 'secs', l: 'Secondes par ligne', t: 'num' }],
    words: [{ k: 'words', l: 'Mots à trouver (un par ligne)', t: 'list' }],
    hang: [T('word', 'Mot à deviner'), T('hint', 'Indice (facultatif)')],
    aov: [T('a', '🔥 Action : le défi si l\'invité choisit Action'), T('v', '💬 Vérité : la question si l\'invité choisit Vérité')],
    card: [T('word', 'Mot ou expression'), { k: 'forbid', l: 'Mots interdits (un par ligne, facultatif)', t: 'list' }],
    pb: [{ k: 'cats', l: 'Catégories (une par ligne)', t: 'list' }, T('letter', 'Lettre (vide = au hasard)')],
    pair: [T('a', 'Mot des civils'), T('b', 'Mot de l\'imposteur (facultatif)'), { k: 'theme', l: 'Thème (ex. Cinéma, Sport…)', t: 'text' }, { k: 'level', l: 'Niveau', t: 'sel', o: ['—', 'Facile', 'Moyen', 'Difficile'], v: ['', 'facile', 'moyen', 'difficile'] }],
    bid: [T('title', 'Défi à relever'), T('desc', 'Détail (facultatif)')],
    step: [T('q', 'Énigme'), T('a', 'Réponse'), T('hint', 'Indice (facultatif)')],
    draw: [T('word', 'Mot à dessiner')],
    race: [T('q', 'Épreuve')],
    kb: [T('song', 'Chanson imposée (ou « libre »)')],
    sub: [T('q', 'Consigne'), { k: 'truth', l: 'Vraie réponse (bluff, facultatif)', t: 'text', opt: 1 }],
    duel: [{ k: 'kind', l: 'Jeu du duel', t: 'sel', o: ['Pierre-feuille-ciseaux', 'Morpion', 'Bataille'], v: ['pfc', 'morpion', 'bataille'] }],
    survey: [T('q', 'Question'), { k: 'kind', l: 'Type de réponse', t: 'sel', o: ['Étoiles (1 à 5)', 'Texte libre', 'Oui / Non'], v: ['stars', 'text', 'yesno'] }],
    none: []
  };

  const TIME = (d) => ({ k: 'time', l: 'Temps par manche (s)', t: 'num', d: d || 20 });
  const PTS = (d) => ({ k: 'pts', l: 'Points par manche', t: 'num', d: d || 10 });
  const TEAMSW = { k: 'teams', l: 'Jouer par équipes', t: 'bool', d: true };

  function Q(q, opts, correct, extra) { return Object.assign({ q, opts, correct }, extra || {}); }
  const lines = (s) => s.split('|');

  const G = [];
  const TF = { k: 'timeForce', l: '⏱ Temps imposé par manche (s) — 0 = selon la question', t: 'num', d: 0 };
  function g(key, name, emoji, cat, lvl, mode, desc, o) { const x = Object.assign({ key, name, emoji, cat, lvl, mode, desc, schema: 'none', cfgf: [], cfg: {}, fixed: {}, sample: [] }, o); if (['choice', 'tf', 'ab', 'number'].includes(x.schema)) { x.cfgf = x.cfgf.concat([{ k: 'fTheme', l: '🎯 Jouer seulement ce thème (vide = tous)', t: 'text' }, { k: 'fLevel', l: '🎚 Jouer seulement ce niveau', t: 'sel', o: ['Tous', 'Facile', 'Moyen', 'Difficile'], v: ['', 'facile', 'moyen', 'difficile'] }, { k: 'ptsEasy', l: '⭐ Points d\'une question FACILE (0 = points par défaut)', t: 'num', d: 0 }, { k: 'ptsMid', l: '⭐ Points d\'une question MOYENNE (0 = par défaut)', t: 'num', d: 0 }, { k: 'ptsHard', l: '⭐ Points d\'une question DIFFICILE (0 = par défaut)', t: 'num', d: 0 }, { k: 'nTotal', l: '🎲 Nombre total de questions à tirer au hasard (0 = toutes) — réparties selon les % ci-dessous', t: 'num', d: 0 }, { k: 'pctEasy', l: '… % de questions FACILES', t: 'num', d: 50 }, { k: 'pctMid', l: '… % de questions MOYENNES', t: 'num', d: 30 }, { k: 'pctHard', l: '… % de questions DIFFICILES', t: 'num', d: 20 }, { k: 'nEasy', l: '🎲 Ou fixer précisément : nombre de questions FACILES (0 = désactivé)', t: 'num', d: 0 }, { k: 'nMid', l: '🎲 … nombre de questions MOYENNES', t: 'num', d: 0 }, { k: 'nHard', l: '🎲 … nombre de questions DIFFICILES', t: 'num', d: 0 }, { k: 'order', l: '↕ Ordre des questions', t: 'sel', o: ['Comme saisi', 'Du plus facile au plus difficile', 'Mélangé'], v: ['', 'level', 'mix'] }, { k: 'series', l: '📊 Série : nombre de questions à enchaîner avant le point sur le score (0 = pas de pause)', t: 'num', d: 0 }, { k: 'breakSecs', l: '⏱ Durée du point sur le score en mode auto (s)', t: 'num', d: 12 }]); x.cfg = Object.assign({ series: 0, breakSecs: 12, fTheme: '', fLevel: '', order: '', nEasy: 0, nMid: 0, nHard: 0, ptsEasy: 0, ptsMid: 0, ptsHard: 0 }, x.cfg); } if (['choice', 'vote', 'perform', 'text', 'submitvote', 'reflex', 'number', 'petitbac', 'duel', 'draw', 'top5', 'order', 'match', 'imposter', 'bid'].includes(x.mode) && !(x.cfgf || []).some((f) => ['rounds', 'manches', 'nbRounds'].includes(f.k))) { x.cfgf = x.cfgf.concat([{ k: 'nbRounds', l: '🔢 Nombre de manches (0 = toutes celles du contenu)', t: 'num', d: 0 }]); x.cfg = Object.assign({ nbRounds: 0 }, x.cfg); }
  if ((x.cfgf || []).some((f) => f.k === 'time') && ['vote', 'perform', 'draw', 'submitvote', 'petitbac', 'match', 'order', 'text', 'choice', 'number', 'bid'].includes(x.mode) && !(x.cfgf || []).some((f) => f.k === 'times')) x.cfgf = x.cfgf.concat([{ k: 'times', l: '⏱ Temps manche par manche (s), ex : 30, 20, 15 — la dernière valeur se répète. Vide = le même temps partout', t: 'text', d: '' }]);
  const GEN = ['motmele', 'actionverite', 'chainemots', 'timesup', 'escape', 'imposteur', 'menteur', 'duel', 'course', 'pendu', 'memorysoiree', 'memorygeant', 'bingomusical', 'loto', 'karaoke', 'tapotage', 'reflexe', 'chrono', 'loup', 'chaises', 'morpion', 'pfc', 'bataillecartes'];
  if (GEN.includes(key)) { const has = (k) => (x.cfgf || []).some((f) => f.k === k); const add = [];
    if (!has('nbRounds') && !has('rounds') && !has('manches') && key !== 'bombe') add.push({ k: 'nbRounds', l: '🔢 Nombre de manches (1 = une seule partie)', t: 'num', d: 1 });
    if (!has('times')) add.push({ k: 'times', l: '⏱ Temps manche par manche (s), ex : 60, 45, 30 — la dernière valeur se répète. Vide = temps par défaut du jeu', t: 'text', d: '' });
    if (add.length) x.cfgf = x.cfgf.concat(add); }
  if ((x.cfgf || []).some((f) => f.k === 'time') && !(x.cfgf || []).some((f) => f.k === 'timeForce')) x.cfgf = x.cfgf.concat([TF]); G.push(x); }

  // ===== 🗳️ Votes et questions (24)
  g('quiz', 'Quiz', '🧠', 'votes', 1, 'choice', 'Question à choix multiples, plus on répond vite, plus on gagne de points.', {
    schema: 'choice', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10 },
    sample: [Q('Quelle est la capitale de l\'Australie ?', lines('Sydney|Canberra|Melbourne|Perth'), 1), Q('Combien de joueurs sur le terrain dans une équipe de football ?', lines('9|10|11|12'), 2),
      Q('Qui a peint La Joconde ?', lines('Michel-Ange|Léonard de Vinci|Raphaël|Botticelli'), 1), Q('Quel est le plus grand océan du monde ?', lines('Atlantique|Indien|Arctique|Pacifique'), 3), Q('Combien de cœurs possède une pieuvre ?', lines('1|2|3|4'), 2)]
  });
  g('quizcine', 'Quiz cinéma', '🎬', 'votes', 1, 'choice', 'Questions sur le cinéma, du grand classique au dernier blockbuster.', {
    schema: 'choice', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10 },
    sample: [Q('Quel film a remporté l\'Oscar du meilleur film en 1998 avec 11 statuettes ?', lines('Titanic|Gladiator|Forrest Gump|Braveheart'), 0),
      Q('Qui réalise Pulp Fiction ?', lines('Martin Scorsese|Quentin Tarantino|Steven Spielberg|David Fincher'), 1),
      Q('Dans quel film entend-on « Je suis ton père » ?', lines('Star Wars : L\'Empire contre-attaque|Matrix|Retour vers le futur|Alien'), 0),
      Q('Quel acteur joue Jack dans Titanic ?', lines('Brad Pitt|Tom Cruise|Leonardo DiCaprio|Johnny Depp'), 2),
      Q('Quel studio a créé Toy Story ?', lines('DreamWorks|Pixar|Illumination|Blue Sky'), 1),
      Q('Dans quelle ville se déroule le film Amélie Poulain ?', lines('Lyon|Marseille|Paris|Bordeaux'), 2)]
  });
  g('quizgeo', 'Quiz géographie', '🌍', 'votes', 1, 'choice', 'Capitales, fleuves, montagnes : fais le tour du monde.', {
    schema: 'choice', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10 },
    sample: [Q('Quel est le plus long fleuve de France ?', lines('La Seine|La Loire|Le Rhône|La Garonne'), 1),
      Q('Quelle est la capitale du Canada ?', lines('Toronto|Montréal|Ottawa|Vancouver'), 2),
      Q('Quel est le plus haut sommet d\'Europe occidentale ?', lines('Le Mont Blanc|Le Cervin|L\'Etna|Le Mont Rose'), 0),
      Q('Dans quel pays se trouve la ville de Marrakech ?', lines('Tunisie|Égypte|Maroc|Algérie'), 2),
      Q('Quel est le plus grand pays du monde par la superficie ?', lines('Canada|Chine|États-Unis|Russie'), 3),
      Q('Quelle mer sépare l\'Europe de l\'Afrique ?', lines('Mer Noire|Mer Méditerranée|Mer Rouge|Mer Baltique'), 1)]
  });
  g('quizsport', 'Quiz sport', '🏅', 'votes', 1, 'choice', 'Foot, tennis, rugby, Jeux olympiques… les questions des sportifs.', {
    schema: 'choice', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10 },
    sample: [Q('Tous les combien d\'années ont lieu les Jeux olympiques d\'été ?', lines('2 ans|3 ans|4 ans|5 ans'), 2),
      Q('Combien de joueurs composent une équipe de rugby à XV sur le terrain ?', lines('13|15|11|17'), 1),
      Q('Quel pays a gagné la Coupe du monde de football en 1998 ?', lines('Brésil|Italie|France|Allemagne'), 2),
      Q('Dans quel sport utilise-t-on un volant ?', lines('Squash|Tennis|Badminton|Ping-pong'), 2),
      Q('Quelle est la distance d\'un marathon ?', lines('32,195 km|42,195 km|45 km|40 km'), 1),
      Q('Combien de sets faut-il gagner pour remporter un match de tennis masculin en Grand Chelem ?', lines('2|3|4|5'), 1)]
  });
  g('quizanimaux', 'Quiz animaux', '🦁', 'votes', 1, 'choice', 'Des questions sur la faune, des plus mignonnes aux plus étonnantes.', {
    schema: 'choice', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10 },
    sample: [Q('Quel est le plus grand animal terrestre ?', lines('La girafe|L\'éléphant d\'Afrique|Le rhinocéros|L\'hippopotame'), 1),
      Q('Combien de pattes a une araignée ?', lines('6|8|10|12'), 1),
      Q('Quel animal est le plus rapide sur terre ?', lines('Le lion|Le guépard|L\'antilope|Le cheval'), 1),
      Q('Comment s\'appelle le petit du kangourou ?', lines('Le poulain|Le joey|Le faon|Le lionceau'), 1),
      Q('Quel mammifère est capable de voler ?', lines('L\'écureuil volant|La chauve-souris|Le colibri|Le pangolin'), 1),
      Q('Quel animal produit le miel ?', lines('La guêpe|Le frelon|L\'abeille|Le bourdon'), 2)]
  });
  g('quizhistoire', 'Quiz histoire', '🏰', 'votes', 1, 'choice', 'De l\'Antiquité à nos jours : testez vos souvenirs d\'école.', {
    schema: 'choice', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10 },
    sample: [Q('En quelle année a eu lieu la prise de la Bastille ?', lines('1689|1789|1799|1815'), 1),
      Q('Qui était le premier président de la Ve République ?', lines('Georges Pompidou|Charles de Gaulle|François Mitterrand|Valéry Giscard d\'Estaing'), 1),
      Q('Quelle civilisation a construit les pyramides de Gizeh ?', lines('Les Romains|Les Grecs|Les Égyptiens|Les Mayas'), 2),
      Q('En quelle année l\'homme a-t-il marché sur la Lune pour la première fois ?', lines('1959|1969|1979|1989'), 1),
      Q('Quel roi de France était surnommé le Roi-Soleil ?', lines('Louis XIV|Louis XVI|François Ier|Henri IV'), 0),
      Q('Quelle guerre a eu lieu de 1914 à 1918 ?', lines('La Guerre de Cent Ans|La Première Guerre mondiale|La Seconde Guerre mondiale|La guerre de Crimée'), 1)]
  });
  g('quizgourmand', 'Quiz gastronomie', '🍷', 'votes', 1, 'choice', 'Fromages, vins, spécialités : le quiz des gourmands.', {
    schema: 'choice', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10 },
    sample: [Q('De quel pays vient la pizza ?', lines('Espagne|Grèce|Italie|France'), 2),
      Q('Quel ingrédient principal compose le guacamole ?', lines('Le concombre|L\'avocat|Le poivron|La courgette'), 1),
      Q('Dans quelle ville est née la bouillabaisse ?', lines('Nice|Marseille|Toulouse|Lyon'), 1),
      Q('Avec quel fruit fait-on le cidre ?', lines('La poire|La pomme|Le raisin|La cerise'), 1),
      Q('Quel fromage est utilisé traditionnellement sur une pizza margherita ?', lines('Le cheddar|La mozzarella|Le comté|Le roquefort'), 1),
      Q('Que fabrique-t-on avec des fèves de cacao ?', lines('Le café|Le chocolat|Le thé|Le sucre'), 1)]
  });
  g('quizscience', 'Quiz sciences', '🔬', 'votes', 1, 'choice', 'Physique, chimie, corps humain et espace.', {
    schema: 'choice', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10 },
    sample: [Q('Quelle est la planète la plus proche du Soleil ?', lines('Vénus|Mercure|Mars|Terre'), 1),
      Q('Combien d\'os possède un adulte ?', lines('106|206|306|406'), 1),
      Q('Quel gaz respirent principalement les êtres humains pour vivre ?', lines('L\'azote|Le dioxyde de carbone|L\'oxygène|L\'hélium'), 2),
      Q('À quelle température l\'eau bout-elle au niveau de la mer ?', lines('90 °C|100 °C|110 °C|120 °C'), 1),
      Q('Quel est le symbole chimique de l\'or ?', lines('Or|Ag|Au|Fe'), 2),
      Q('Quelle planète est surnommée la planète rouge ?', lines('Jupiter|Saturne|Mars|Mercure'), 2)]
  });
  g('ordrechrono', 'Ordre chronologique', '⏳', 'votes', 2, 'order', 'Remets les événements dans l\'ordre chronologique, le plus vite possible.', {
    schema: 'ord', cfgf: [TIME(30), PTS(10)], cfg: { time: 30, pts: 10 },
    sample: [{ q: 'Du plus ancien au plus récent', items: lines('La Révolution française|La Première Guerre mondiale|La chute du mur de Berlin|L\'arrivée de l\'euro') }, { q: 'Dans l\'ordre d\'apparition', items: lines('Le téléphone fixe|La télévision|Internet|Le smartphone') }, { q: 'Du plus petit au plus grand nombre d\'habitants', items: lines('Monaco|Luxembourg|Belgique|France|Allemagne') }]
  });
  g('quidenous', 'Qui de nous… ?', '👉', 'votes', 2, 'vote', 'Tout le monde vote pour l\'invité qui correspond le mieux. L\'élu gagne des points (et la gloire).', {
    schema: 'voteP', cfgf: [TIME(25), PTS(10)], cfg: { time: 25, pts: 10 }, fixed: { optsFrom: 'players', scoring: 'elected' },
    sample: [{ q: 'Qui de nous est le plus susceptible d\'arriver en retard à son propre mariage ?' }, { q: 'Qui de nous gagnerait au loto et disparaîtrait sans prévenir ?' }, { q: 'Qui de nous s\'endormirait en premier ce soir ?' }, { q: 'Qui de nous chante faux avec le plus de conviction ?' }]
  });
  g('majorite', 'Majorité', '📊', 'votes', 3, 'vote', 'Gagne des points si tu votes comme la majorité du groupe. Lis la salle !', {
    schema: 'vote', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10 }, fixed: { scoring: 'majority' },
    sample: [{ q: 'Le meilleur plat de fête ?', opts: lines('Raclette|Barbecue|Fruits de mer|Pizza') }, { q: 'La meilleure décennie pour la musique ?', opts: lines('Années 70|Années 80|Années 90|Années 2000') }, { q: 'Le meilleur moment d\'une soirée ?', opts: lines('L\'apéro|Le repas|La danse|La fin de nuit') }]
  });
  g('tupreferes', 'Tu préfères… ?', '🤔', 'votes', 1, 'vote', 'Un dilemme, deux choix, et on découvre comment la salle se répartit. Pas de points.', {
    schema: 'vote', cfgf: [TIME(20)], cfg: { time: 20, pts: 0 }, fixed: { scoring: 'none' },
    sample: [{ q: 'Tu préfères…', opts: lines('Ne plus jamais manger de fromage|Ne plus jamais manger de chocolat') }, { q: 'Tu préfères…', opts: lines('Voyager dans le passé|Voyager dans le futur') }, { q: 'Tu préfères…', opts: lines('Savoir parler toutes les langues|Savoir jouer de tous les instruments') }]
  });
  g('leplusproche', 'Le plus proche', '🎯', 'votes', 2, 'number', 'Chacun propose un nombre : le plus proche de la bonne valeur gagne.', {
    schema: 'number', cfgf: [TIME(25), PTS(10)], cfg: { time: 25, pts: 10, scoring: 'closest' },
    sample: [{ q: 'En quelle année a été achevée la tour Eiffel ?', answer: 1889 }, { q: 'Combien d\'os compte le corps d\'un adulte ?', answer: 206 }, { q: 'Hauteur de l\'Everest en mètres ?', answer: 8849 }]
  });
  g('ordre', 'Remettre dans l\'ordre', '🔢', 'votes', 1, 'order', 'Remets les éléments dans le bon ordre, le plus vite possible.', {
    schema: 'ord', cfgf: [TIME(30), PTS(10)], cfg: { time: 30, pts: 10 },
    sample: [{ q: 'Du plus proche au plus lointain du Soleil', items: lines('Mercure|Vénus|Terre|Mars|Jupiter') }, { q: 'Du plus petit au plus grand', items: lines('Fourmi|Souris|Chat|Cheval|Éléphant') }]
  });
  g('bluff', 'Bluff', '🃏', 'votes', 2, 'submitvote', 'Invente une fausse réponse crédible, puis tout le monde vote pour la vraie. Les bluffeurs marquent !', {
    schema: 'bluff', cfgf: [TIME(40), { k: 'votetime', l: 'Temps de vote (s)', t: 'num', d: 20 }, PTS(10)], cfg: { time: 40, votetime: 20, pts: 10 }, fixed: { kind: 'text', vote: true },
    sample: [{ q: 'Que signifie le mot « pétrichor » ?', truth: 'L\'odeur de la terre après la pluie' }, { q: 'Qu\'est-ce que la « sérendipité » ?', truth: 'Une découverte faite par hasard' }, { q: 'Un « gastrolâtre » est quelqu\'un qui…', truth: 'Fait de la bonne chère son idole' }]
  });
  g('avantapres', 'Avant ou après', '⏳', 'votes', 1, 'choice', 'Cet événement a-t-il eu lieu avant ou après l\'autre ?', {
    schema: 'ab', cfgf: [TIME(12), PTS(10)], cfg: { time: 12, pts: 10 }, fixed: { opts: ['Avant', 'Après'] },
    sample: [{ q: 'Le premier iPhone (2007) est sorti… YouTube (2005)', correct: 1 }, { q: 'La Seconde Guerre mondiale a commencé… les Jeux de Paris de 1924', correct: 1 }, { q: 'L\'euro en pièces et billets (2002) est apparu… la Coupe du monde 1998', correct: 1 }]
  });
  g('emojis', 'Devine en émojis', '😜', 'votes', 1, 'text', 'Trouve le film, la chanson ou l\'expression cachés derrière les émojis.', {
    schema: 'emoji', cfgf: [TIME(30), PTS(10)], cfg: { time: 30, pts: 10, big: true },
    sample: [{ q: '🦁👑', answers: ['Le Roi Lion', 'Roi Lion'] }, { q: '🧊❄️👸', answers: ['La Reine des neiges', 'Reine des neiges'] }, { q: '🚢💔🌊', answers: ['Titanic'] }, { q: '🕷️🧑', answers: ['Spider-Man', 'Spiderman'] }]
  });
  g('quiestce', 'Qui est-ce ?', '🕵️', 'votes', 1, 'choice', 'Des indices tombent un à un : moins il y en a, plus on gagne de points.', {
    schema: 'clue', cfgf: [TIME(40), PTS(20), { k: 'clueEvery', l: 'Un indice toutes les (s)', t: 'num', d: 8 }], cfg: { time: 40, pts: 20, clueEvery: 8 }, fixed: { q: 'Qui est-ce ?' },
    sample: [{ clues: lines('Je suis né en 1879|J\'ai reçu un prix Nobel de physique|Ma théorie est celle de la relativité|On me voit tirer la langue sur une célèbre photo'), opts: lines('Newton|Einstein|Galilée|Curie'), correct: 1 },
      { clues: lines('Je suis un mammifère|Je vis dans l\'océan|Je saute hors de l\'eau|On me dit très intelligent'), opts: lines('Requin|Dauphin|Thon|Pieuvre'), correct: 1 }]
  });
  g('intrus', 'L\'intrus', '🧩', 'votes', 1, 'choice', 'Quel élément n\'a rien à faire dans la liste ?', {
    schema: 'choice', cfgf: [TIME(15), PTS(10)], cfg: { time: 15, pts: 10 }, fixed: { q: 'Quel est l\'intrus ?' },
    sample: [{ q: 'Quel est l\'intrus ?', opts: lines('Pomme|Poire|Carotte|Banane'), correct: 2 }, { q: 'Quel est l\'intrus ?', opts: lines('Paris|Rome|Madrid|Sydney'), correct: 3 }, { q: 'Quel est l\'intrus ?', opts: lines('Guitare|Violon|Harpe|Tambour'), correct: 3 }]
  });
  g('photomystere', 'Photo mystère, zoom', '🔍', 'votes', 1, 'text', 'Une photo qui se dévoile peu à peu : le plus rapide à la reconnaître gagne le plus.', {
    schema: 'photo', cfgf: [TIME(30), PTS(15)], cfg: { time: 30, pts: 15, zoom: true },
    sample: [{ img: emojiImg('🐘'), q: 'Quel animal ?', answers: ['Éléphant', 'Elephant'] }, { img: emojiImg('🚲'), q: 'Quel objet ?', answers: ['Vélo', 'Velo', 'Bicyclette'] }]
  });
  g('motmele', 'Mot mêlé', '🔤', 'votes', 1, 'wordsearch', 'Une grille de lettres, des mots cachés : tape-les dès que tu les repères.', {
    schema: 'words', cfgf: [{ k: 'time', l: 'Durée (s)', t: 'num', d: 180 }, PTS(10)], cfg: { time: 180, pts: 10 },
    sample: [{ words: lines('FETE|MUSIQUE|DANSE|GATEAU|CHAMPAGNE|COCKTAIL') }]
  });
  g('pendu', 'Pendu', '✏️', 'votes', 1, 'hangman', 'Trouvez le mot lettre par lettre. Chaque erreur ajoute un trait au dessin : quand il est fini, c\'est perdu !', {
    schema: 'hang', cfgf: [{ k: 'how', l: 'Façon de jouer', t: 'sel', re: 1, o: ['Tous ensemble : chacun son tour donne une lettre', 'En équipes : elles jouent l\'une après l\'autre, un dessin chacune', 'Libre : tout le monde propose en même temps'], v: ['tour', 'equipes', 'libre'] }, { k: 'secs', l: 'Temps pour donner une lettre (s)', t: 'num', d: 15, when: (o) => o.how !== 'libre' }, { k: 'late', l: 'Temps écoulé = une erreur (sinon, on passe au joueur suivant)', t: 'bool', d: false, when: (o) => o.how !== 'libre' }, { k: 'lives', l: 'Erreurs autorisées', t: 'num', d: 7 }, { k: 'pts', l: 'Points par lettre trouvée', t: 'num', d: 2 }], cfg: { how: 'tour', secs: 15, late: false, lives: 7, pts: 2 },
    sample: [{ word: 'ANNIVERSAIRE', hint: 'On le fête une fois par an' }, { word: 'CONFETTI', hint: 'Ça se lance' }, { word: 'GUIRLANDE', hint: 'Décoration' }]
  });
  g('roue', 'Roue de la fortune', '🎡', 'votes', 1, 'fortune', 'Tourne la roue, choisis une lettre et devine la phrase cachée. Seul celui qui trouve garde sa cagnotte !', {
    schema: 'hang', cfgf: [{ k: 'how', l: 'Façon de jouer', t: 'sel', o: ['Chacun pour soi, à tour de rôle', 'En équipes, l\'une après l\'autre'], v: ['tour', 'equipes'] }, { k: 'nb', l: 'Nombre d\'énigmes (0 = toutes celles de la liste)', t: 'num', d: 4 }, { k: 'secs', l: 'Temps pour jouer (s)', t: 'num', d: 15 }, { k: 'vowel', l: 'Prix d\'une voyelle', t: 'num', d: 5 }, { k: 'bonus', l: 'Points en plus pour qui trouve', t: 'num', d: 10 }, { k: 'cases', l: 'Cases de la roue', t: 'list', help: 'Une case par ligne : un nombre de points, « Passe » ou « Tout perdu ».' }], cfg: { how: 'tour', nb: 4, secs: 15, vowel: 5, bonus: 10, cases: ['2', '3', 'Passe', '5', '4', '8', 'Tout perdu', '3', '6', '2', '10', '4'] },
    sample: [{ word: 'Joyeux anniversaire', hint: 'Une fête' }, { word: 'Tous en piste', hint: 'Une expression de soirée' }, { word: 'La tarte aux pommes', hint: 'Un dessert' }, { word: 'Le petit chaperon rouge', hint: 'Un conte' }, { word: 'Un éléphant dans un magasin de porcelaine', hint: 'Une expression' }, { word: 'La galette des rois', hint: 'Une tradition' }, { word: 'Une partie de pétanque', hint: 'Un jeu' }, { word: 'Le train de nuit', hint: 'Un moyen de transport' }, { word: 'Faire la grasse matinée', hint: 'Un plaisir du dimanche' }, { word: 'Le pont d\'Avignon', hint: 'Un lieu' }, { word: 'Une boule de neige', hint: 'En hiver' }, { word: 'La clé sous la porte', hint: 'Une expression' }, { word: 'Un feu d\'artifice', hint: 'Une soirée d\'été' }, { word: 'Le marchand de sable', hint: 'Un personnage' }, { word: 'Une raclette entre amis', hint: 'Un repas' }, { word: 'Chercher midi à quatorze heures', hint: 'Une expression' }]
  });
  g('boites', 'À prendre ou à laisser', '📦', 'fun', 1, 'boxes', 'Une boîte pour le candidat, une échelle de sommes, et un banquier rusé tenu par Animo. Prendre l\'offre ou continuer ?', {
    schema: 'none', cfgf: [{ k: 'how', l: 'Qui décide ?', t: 'sel', o: ['Un candidat tiré au sort : les autres tiennent les boîtes et conseillent', 'Toute la salle vote'], v: ['candidat', 'salle'] }, { k: 'nb', l: 'Nombre de boîtes (des candidats virtuels tiennent celles en trop)', t: 'sel', o: ['12 : partie courte', '16', '20', '24 : partie longue'], v: [12, 16, 20, 24] }, { k: 'banker', l: 'Caractère du banquier', t: 'sel', re: 1, o: ['Le Malin', 'Le Radin', 'Le Généreux', 'Le Provocateur', 'Le Colérique', 'Le Charmeur', 'Le Stressé', 'Le Mystérieux', 'Surprise'], v: ['malin', 'radin', 'genereux', 'provocateur', 'colerique', 'charmeur', 'stresse', 'mysterieux', 'surprise'], desc: ['Il calcule juste et cherche tes faiblesses. Ses offres sont correctes, mais il baisse dès que tu perds une grosse somme.', 'Il compte chaque centime et propose toujours trop peu. À prendre seulement si tu as vraiment peur.', 'Il a le cœur sur la main et propose souvent plus que raisonnable. C\'est justement ce qui rend son offre difficile à refuser.', 'Il se moque de toi pour te faire craquer. Il propose des miettes quand tu perds, mais il double la mise si tu lui tiens tête.', 'Il s\'énerve à chaque refus et baisse son offre de rage. Mieux vaut accepter tôt, ou tenir jusqu\'à la fin.', 'Il te couvre de compliments. Ses premières offres sont belles, les dernières beaucoup moins : il compte sur ta confiance.', 'Il panique tant que les grosses sommes sont en jeu et paie cher pour en finir. Dès qu\'elles tombent, il respire et propose beaucoup moins.', 'Personne ne le comprend. Ses offres peuvent être ridicules ou énormes, sans logique, et il adore échanger les boîtes.', 'Un banquier est tiré au sort. La salle découvre son caractère au premier appel.'] }, { k: 'talk', l: 'Discuter avec celui qui tient la boîte avant de l\'ouvrir', t: 'bool', d: true }, { k: 'voice', l: 'Le banquier et les candidats virtuels parlent à voix haute sur l\'écran', t: 'bool', d: true }, { k: 'parties', l: 'Nombre de parties (un nouveau candidat à chaque fois)', t: 'num', d: 1 }, { k: 'secs', l: 'Temps pour choisir une boîte (s)', t: 'num', d: 20 }, { k: 'chat', l: 'Temps pour discuter (s)', t: 'num', d: 45, when: (o) => o.talk !== false }, { k: 'think', l: 'Temps pour répondre au banquier (s)', t: 'num', d: 40 }, { k: 'pts', l: 'Points pour la plus grosse somme', t: 'num', d: 30 }], cfg: { how: 'candidat', nb: 16, banker: 'malin', talk: true, voice: true, parties: 1, secs: 20, chat: 45, think: 40, pts: 30 }
  });
  g('memereponse', 'Même réponse', '👯', 'votes', 2, 'match', 'Réponds comme les autres ! Tu marques si quelqu\'un d\'autre a écrit la même chose.', {
    schema: 'prompt', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10 },
    sample: [{ q: 'Citez un fruit rouge' }, { q: 'Un animal de la ferme' }, { q: 'Une couleur' }, { q: 'Un métier qui commence par P' }]
  });
  g('photobebe', 'Photo bébé', '👶', 'votes', 2, 'vote', 'Qui est ce bébé ? Les invités ajoutent leur photo depuis leur téléphone, on devine.', {
    schema: 'none', cfgf: [TIME(25), PTS(10)], cfg: { time: 25, pts: 10 }, auto: 'photos', fixed: { optsFrom: 'players', scoring: 'truth', photoKind: 'bebe' }
  });
  g('maries', 'Les mariés', '💍', 'votes', 3, 'vote', 'Qui a dit ça ? Les invités devinent la réponse du couple, tu la donnes en direct.', {
    schema: 'truth', cfgf: [{ k: 'a', l: 'Prénom du premier', t: 'text', d: 'Marie' }, { k: 'b', l: 'Prénom du second', t: 'text', d: 'Paul' }, TIME(20), PTS(10)], cfg: { a: 'Marie', b: 'Paul', time: 20, pts: 10 }, fixed: { scoring: 'truth' },
    sample: [{ q: 'Qui a fait le premier pas ?' }, { q: 'Qui est le plus bordélique ?' }, { q: 'Qui s\'endort le premier devant un film ?' }, { q: 'Qui cuisine le mieux ?' }]
  });
  g('vraifaux', 'Vrai ou faux express', '✅', 'votes', 1, 'choice', 'Des affirmations en rafale : vrai ou faux ? Vite !', {
    schema: 'tf', cfgf: [TIME(8), PTS(5)], cfg: { time: 8, pts: 5 }, fixed: { opts: ['Vrai', 'Faux'] },
    sample: [{ q: 'Les poissons rouges ont une mémoire de 3 secondes.', correct: 1 }, { q: 'Le miel ne se périme jamais.', correct: 0 }, { q: 'La Grande Muraille est visible à l\'œil nu depuis la Lune.', correct: 1 }, { q: 'Un jour sur Vénus dure plus longtemps qu\'une année vénusienne.', correct: 0 }, { q: 'Les chauves-souris sont aveugles.', correct: 1 }]
  });
  g('justenombre', 'Le juste nombre', '🎲', 'votes', 2, 'number', 'Seul le nombre exact rapporte gros. Sinon, le plus proche touche un lot de consolation.', {
    schema: 'number', cfgf: [TIME(25), PTS(20)], cfg: { time: 25, pts: 20, scoring: 'exact' },
    sample: [{ q: 'Combien de touches sur un piano standard ?', answer: 88 }, { q: 'Combien de cases sur un échiquier ?', answer: 64 }, { q: 'Combien de jours compte une année bissextile ?', answer: 366 }]
  });
  g('top5', 'Top 5 sondage', '📋', 'votes', 3, 'top5', 'Retrouve les réponses les plus citées du sondage. Chaque réponse du top rapporte ses points.', {
    schema: 'top5', cfgf: [TIME(30)], cfg: { time: 30 },
    sample: [{ q: 'Citez un plat que l\'on mange à Noël', items: lines('Dinde = 40|Foie gras = 30|Bûche = 20|Huîtres = 10|Saumon = 5') }, { q: 'Citez un sport d\'équipe', items: lines('Football = 40|Rugby = 25|Basket = 15|Handball = 10|Volley = 10') }]
  });
  g('imageeclair', 'Image éclair', '⚡', 'votes', 2, 'choice', 'L\'image s\'affiche une fraction de seconde. Qu\'as-tu vu ?', {
    schema: 'flash', cfgf: [TIME(15), PTS(10), { k: 'flash', l: 'Image visible (s)', t: 'num', d: 2 }], cfg: { time: 15, pts: 10, flash: 2 },
    sample: [{ q: 'Quel animal ?', img: emojiImg('🦒'), opts: lines('Girafe|Zèbre|Chameau|Cerf'), correct: 0 }, { q: 'Quel fruit ?', img: emojiImg('🍍'), opts: lines('Mangue|Ananas|Papaye|Melon'), correct: 1 }, { q: 'Quel véhicule ?', img: emojiImg('🚁'), opts: lines('Avion|Hélicoptère|Ballon|Fusée'), correct: 1 }]
  });
  g('calcul', 'Calcul mental express', '➗', 'votes', 1, 'text', 'Des calculs en rafale : le plus rapide à donner le bon résultat gagne le plus.', {
    schema: 'none', cfgf: [{ k: 'count', l: 'Nombre de calculs', t: 'num', d: 6 }, { k: 'level', l: 'Difficulté (1 à 3)', t: 'num', d: 2 }, TIME(15), PTS(10)], cfg: { count: 6, level: 2, time: 15, pts: 10, big: true }, auto: 'calc'
  });
  g('textetrous', 'Texte à trous', '📝', 'votes', 2, 'text', 'Complète la phrase ou le proverbe avec le mot manquant.', {
    schema: 'gap', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10 },
    sample: [{ q: 'Qui ne risque rien n\'a ___', answers: ['rien'] }, { q: 'Petit à petit, l\'oiseau fait son ___', answers: ['nid'] }, { q: 'L\'habit ne fait pas le ___', answers: ['moine'] }]
  });
  g('memorysoiree', 'Memory de la soirée', '🖼️', 'votes', 2, 'memory', 'Un memory avec les photos des invités ! Retrouve les paires chacun votre tour.', {
    schema: 'none', cfgf: [{ k: 'pairs', l: 'Nombre de paires', t: 'num', d: 8 }, PTS(10)], cfg: { pairs: 8, pts: 10, photos: true }
  });

  // ===== 🎵 Musique (4)
  g('blindtest', 'Blind test DJ', '🎧', 'music', 1, 'text', 'Le DJ lance le morceau : au buzzer ou en écrivant, il faut trouver le titre ou l\'artiste.', {
    schema: 'song', cfgf: [{ k: 'src', l: 'Qui lance la musique ?', t: 'sel', o: ['Moi, à la main', 'Mon logiciel de DJ (VirtualDJ, Serato…)', 'Un dossier de musiques de mon PC'], v: ['', 'vdj', 'pc'], re: 1 }, { k: 'suite', l: 'Après la réponse, le morceau continue pendant (s)', t: 'num', d: 30 }, { k: 'from', l: 'Dossier du PC : commencer le morceau', t: 'sel', o: ['Au début', 'À 30 secondes', 'À 1 minute', 'À un endroit au hasard'], v: ['', '30', '60', 'rnd'], when: (c) => c.src === 'pc' }, { k: 'nbVdj', l: 'Nombre de morceaux', t: 'num', d: 10, when: (c) => c.src === 'vdj' }, { k: 'deck', l: 'Platine utilisée', t: 'sel', o: ['Platine 1', 'Platine 2', 'Platine principale'], v: ['1', '2', 'master'], when: (c) => c.src === 'vdj' && (typeof window === 'undefined' || !window._H || !window._H.dj || window._H.dj().cmd) }, { k: 'vdjNext', l: 'VirtualDJ : à chaque manche', t: 'sel', o: ['Je charge le morceau, Animo le lance', 'Animo passe au suivant (Automix)'], v: ['', 'auto'], when: (c) => c.src === 'vdj' && (typeof window === 'undefined' || !window._H || !window._H.dj || window._H.dj().cmd) }, TIME(25), PTS(10)], cfg: { src: '', suite: 30, time: 25, pts: 10, early: true },
    sample: [{ q: 'Le roi de la pop', answers: ['Billie Jean', 'Michael Jackson'] }, { q: 'Groupe suédois des années 70', answers: ['Dancing Queen', 'ABBA'] }, { q: 'Hymne disco de 1978', answers: ['Stayin\' Alive', 'Bee Gees'] }]
  });
  g('bingomusical', 'Bingo musical', '🎶', 'music', 1, 'bingo', 'Chaque invité a une grille de titres. Le DJ joue, tu coches, et tu cries BINGO !', {
    schema: 'songs', cfgf: [{ k: 'src', l: 'Qui lance la musique ?', t: 'sel', o: ['Moi, à la main', 'Mon logiciel de DJ : le titre joué se coche tout seul', 'Un dossier de musiques de mon PC'], v: ['', 'vdj', 'pc'], re: 1 }, PTS(30)], cfg: { src: '', pts: 30 },
    sample: ['Billie Jean – Michael Jackson', 'Dancing Queen – ABBA', 'Stayin\' Alive – Bee Gees', 'Wonderwall – Oasis', 'Mr. Brightside – The Killers', 'September – Earth, Wind & Fire', 'I Will Survive – Gloria Gaynor', 'Sweet Dreams – Eurythmics', 'Don\'t Stop Me Now – Queen', 'Africa – Toto', 'Single Ladies – Beyoncé', 'Uptown Funk – Bruno Mars'].map(t => ({ t }))
  });
  g('loto', 'Loto (boules et cartons)', '🎱', 'fun', 1, 'loto', 'Chacun choisit ses 15 numéros sur un vrai carton de 3 lignes. Boules de 1 à 90 : quine, double quine, carton plein.', {
    schema: 'none', cfgf: [{ k: 'mode', l: 'Cartons', t: 'sel', o: ['Sur les téléphones', 'Cartons papier (je tire juste les boules)'], v: ['online', 'real'] }, { k: 'maxCards', l: 'Cartons max par joueur', t: 'num', d: 6 }, { k: 'claim', l: 'Les gagnants', t: 'sel', o: ['Appuient sur « Quine ! » (vérifié)', 'Sont détectés automatiquement'], v: ['button', 'auto'] }, { k: 'mark', l: 'Les numéros', t: 'sel', o: ['Se cochent à la main', 'Se cochent tout seuls'], v: ['manual', 'auto'] }, { k: 'every', l: 'Tirage automatique toutes les N s (0 = à la main)', t: 'num', d: 0 }, { k: 'voice', l: 'Annonce vocale des boules (écran)', t: 'sel', o: ['Oui', 'Non'], v: ['on', 'off'] }, { k: 'pts', l: 'Points de la quine (×1,5 double, ×2,5 plein)', t: 'num', d: 20 }],
    cfg: { mode: 'online', maxCards: 6, claim: 'button', mark: 'manual', every: 0, voice: 'on', pts: 20, prizes: ['Un apéro offert 🍹', 'Un panier garni 🧺', 'Le gros lot 🎁'] }
  });
  g('karaokebattle', 'Karaoké battle', '🎤', 'music', 3, 'perform', 'Deux chanteurs s\'affrontent, le public vote sur son téléphone pour désigner le gagnant.', {
    schema: 'kb', cfgf: [{ k: 'time', l: 'Durée de passage (s)', t: 'num', d: 60 }, PTS(30)], cfg: { kind: 'kbattle', time: 60, pts: 30 },
    sample: [{ song: 'Chanson libre' }, { song: 'Chanson libre' }]
  });
  g('karaoke', 'Karaoké avec paroles', '🎙️', 'music', 1, 'karaoke', 'Les paroles défilent sur l\'écran géant. Applaudimètre à la fin !', {
    schema: 'lyrics', cfgf: [{ k: 'secs', l: 'Secondes par ligne', t: 'num', d: 3 }], cfg: { secs: 3 },
    sample: [{ title: 'Au clair de la lune', lyrics: 'Au clair de la lune,\nMon ami Pierrot,\nPrête-moi ta plume\nPour écrire un mot.\nMa chandelle est morte,\nJe n\'ai plus de feu.\nOuvre-moi ta porte,\nPour l\'amour de Dieu.', secs: 3 }]
  });

  // ===== 🎭 Défis et ambiance (20)
  g('actionverite', 'Action ou vérité', '😈', 'fun', 1, 'perform', 'Un invité tiré au sort choisit : action ou vérité ?', {
    schema: 'aov', cfgf: [PTS(10), { k: 'time', l: 'Temps du défi (s)', t: 'num', d: 45 }, { k: 'rounds', l: 'Nombre de tours (0 = automatique : une carte par tour, 12 maximum)', t: 'num', d: 0 }], cfg: { kind: 'aov', pts: 10, time: 45, rounds: 0 },
    sample: [{ type: 0, q: 'Fais ton meilleur pas de danse pendant 20 secondes' }, { type: 0, q: 'Imite un animal choisi par le public' }, { type: 0, q: 'Chante le refrain de ta chanson préférée' }, { type: 1, q: 'Quelle est ta plus grande honte en soirée ?' }, { type: 1, q: 'Quelle chanson écoutes-tu en cachette ?' }, { type: 1, q: 'Quel est ton plus vieux mensonge ?' }]
  });
  g('dessine', 'Dessine et devine', '✏️', 'fun', 2, 'draw', 'Un invité dessine sur son téléphone, l\'écran géant montre tout en direct, les autres devinent.', {
    schema: 'draw', cfgf: [TIME(75), PTS(15)], cfg: { time: 75, pts: 15 },
    sample: ['Guitare', 'Pizza', 'Éléphant', 'Tour Eiffel', 'Vélo', 'Fantôme'].map(word => ({ word }))
  });
  g('mime', 'Défi mime', '🤫', 'fun', 2, 'perform', 'Un invité mime le mot reçu sur son téléphone, interdiction de parler.', {
    schema: 'card', cfgf: [TIME(60), PTS(10)], cfg: { kind: 'mime', time: 60, pts: 10 },
    sample: ['Faire du vélo', 'Cuisiner une omelette', 'Chanter sous la douche', 'Un robot', 'Pêcher un poisson'].map(word => ({ word }))
  });
  g('motinterdit', 'Mot interdit', '🚷', 'fun', 2, 'perform', 'Fais deviner un mot sans prononcer les mots interdits. Le public surveille !', {
    schema: 'card', cfgf: [TIME(60), PTS(10)], cfg: { kind: 'taboo', time: 60, pts: 10 },
    sample: [{ word: 'Pizza', forbid: lines('fromage|Italie|pâte') }, { word: 'Plage', forbid: lines('sable|mer|soleil') }, { word: 'Anniversaire', forbid: lines('gâteau|bougie|cadeau') }]
  });
  g('imposteur', 'L\'imposteur', '🥸', 'fun', 3, 'imposter', 'Tout le monde reçoit un mot… sauf l\'imposteur qui a un mot proche. Donne un indice, débusque-le !', {
    schema: 'pair', cfgf: [{ k: 'turns', l: 'Chacun découvre sa carte à son tour (les autres ne voient rien) — sinon tout le monde en même temps', t: 'bool', d: true }, { k: 'turnSecs', l: 'Temps par joueur pour donner son indice à voix haute (s)', t: 'num', d: 20 }, { k: 'clue', l: 'Temps pour les indices (s) — si « à son tour » est décoché', t: 'num', d: 40, adv: true }, { k: 'talk', l: 'Temps de débat (s)', t: 'num', d: 90 }, { k: 'vote', l: 'Temps de vote (s)', t: 'num', d: 30 }, PTS(15)], cfg: { turns: true, turnSecs: 20, clue: 40, talk: 90, vote: 30, pts: 15 },
    sample: [{ a: 'Chat', b: 'Chien' }, { a: 'Café', b: 'Thé' }, { a: 'Plage', b: 'Piscine' }]
  });
  g('tapotage', 'Course de tapotage', '👆', 'fun', 2, 'reflex', 'Tape sur ton écran le plus vite possible pendant le temps imparti !', {
    schema: 'none', cfgf: [{ k: 'tapTime', l: 'Durée (s)', t: 'num', d: 10 }, { k: 'rounds', l: 'Nombre de manches', t: 'num', d: 2 }, PTS(15)], cfg: { pts: 15, tapTime: 10, rounds: 2 }, fixed: { kind: 'tap' }, auto: 'reflex'
  });
  g('reflexe', 'Réflexe', '⚡', 'fun', 1, 'reflex', 'Attends le signal vert… et tape le plus vite ! Si tu tapes trop tôt, tu es éliminé.', {
    schema: 'none', cfgf: [{ k: 'rounds', l: 'Nombre de manches', t: 'num', d: 3 }, PTS(10)], cfg: { pts: 10, rounds: 3 }, fixed: { kind: 'react' }, auto: 'reflex'
  });
  g('chrono', 'Chrono mental', '⏱️', 'fun', 1, 'reflex', 'Arrête le chrono pile sur le temps demandé, sans le voir !', {
    schema: 'none', cfgf: [{ k: 'target', l: 'Temps à viser (s)', t: 'num', d: 10 }, { k: 'rounds', l: 'Nombre de manches', t: 'num', d: 3 }, PTS(10)], cfg: { pts: 10, target: 10, rounds: 3 }, fixed: { kind: 'stop' }, auto: 'reflex'
  });
  g('memorygeant', 'Memory géant', '🃏', 'fun', 1, 'memory', 'Un grand memory sur l\'écran géant, joué à tour de rôle depuis les téléphones.', {
    schema: 'none', cfgf: [{ k: 'pairs', l: 'Nombre de paires', t: 'num', d: 12 }, PTS(10)], cfg: { pairs: 12, pts: 10, photos: false }
  });
  g('plusoumoins', 'Plus ou moins', '↕️', 'fun', 1, 'number', 'Trouve le nombre mystère : l\'appli te dit si c\'est plus grand ou plus petit. Le premier gagne !', {
    schema: 'number', cfgf: [TIME(45), PTS(20)], cfg: { time: 45, pts: 20, hint: true },
    sample: [{ q: 'Trouve le nombre entre 1 et 100', answer: 42 }, { q: 'Trouve le nombre entre 1 et 1000', answer: 777 }]
  });
  g('loup', 'Loup-garou express', '🐺', 'fun', 4, 'werewolf', 'Version express : les loups dévorent la nuit, le village débat et vote le jour. Rôles secrets sur téléphone.', {
    schema: 'none', cfgf: [{ k: 'turns', l: 'Chacun découvre son rôle à son tour (les autres ne voient rien)', t: 'bool', d: true }, { k: 'turnSecs', l: 'Temps pour mémoriser son rôle (s)', t: 'num', d: 8 }, { k: 'night', l: 'Durée de la nuit (s)', t: 'num', d: 25 }, { k: 'day', l: 'Durée du débat (s)', t: 'num', d: 90 }, PTS(20)], cfg: { turns: true, turnSecs: 8, night: 25, day: 90, vote: 30, pts: 20 }
  });
  g('mensonge', 'Mensonge ou vérité', '🤥', 'fun', 3, 'vote', 'Un invité raconte une histoire. Vraie ou inventée ? Le public vote, l\'invité dévoile la vérité.', {
    schema: 'prompt', cfgf: [TIME(30), PTS(10)], cfg: { time: 30, pts: 10 }, fixed: { scoring: 'truth', opts: ['Vérité', 'Mensonge'] },
    sample: [{ q: 'Histoire n°1 : un invité raconte son souvenir le plus fou' }, { q: 'Histoire n°2 : une anecdote de voyage' }]
  });
  g('chainemots', 'Chaîne de mots', '🔗', 'fun', 2, 'chain', 'Chaque mot doit commencer par la dernière lettre du précédent. Plus le mot est long, plus il rapporte.', {
    schema: 'prompt', cfgf: [{ k: 'time', l: 'Durée (s)', t: 'num', d: 120 }, { k: 'start', l: 'Mot de départ', t: 'text', d: 'soirée' }], cfg: { time: 120, start: 'soirée', pts: 1 },
    sample: []
  });
  g('quiadit', 'Qui a dit ça ?', '💬', 'fun', 3, 'vote', 'Une phrase, un auteur parmi les invités : devine qui l\'a dite.', {
    schema: 'who', cfgf: [TIME(25), PTS(10)], cfg: { time: 25, pts: 10 }, fixed: { optsFrom: 'players', scoring: 'truth' },
    sample: [{ q: '« Je ne danse jamais… sauf quand personne ne regarde. »' }, { q: '« Je vais juste rester cinq minutes. » (3h plus tard)' }]
  });
  g('defiphoto', 'Défi photo', '📸', 'fun', 3, 'submitvote', 'Prends la photo qui correspond au défi. Tout le monde vote pour la meilleure !', {
    schema: 'sub', cfgf: [TIME(90), { k: 'votetime', l: 'Temps de vote (s)', t: 'num', d: 25 }, PTS(5)], cfg: { time: 90, votetime: 25, pts: 5 }, fixed: { kind: 'photo', vote: true },
    sample: [{ q: 'Une photo de groupe où tout le monde fait la même grimace' }, { q: 'L\'objet le plus bizarre que tu trouves autour de toi' }]
  });
  g('devinequi', 'Devine qui c\'est', '🧒', 'fun', 3, 'vote', 'Photos d\'enfance des invités : à toi de retrouver qui se cache derrière.', {
    schema: 'none', cfgf: [TIME(25), PTS(10)], cfg: { time: 25, pts: 10 }, auto: 'photos', fixed: { optsFrom: 'players', scoring: 'truth', photoKind: 'enfance' }
  });
  g('menteur', 'Le menteur du groupe', '🎭', 'fun', 4, 'imposter', 'Un menteur ne connaît pas le thème et doit bluffer. Le groupe doit le démasquer.', {
    schema: 'pair', cfgf: [{ k: 'turns', l: 'Chacun découvre sa carte à son tour (les autres ne voient rien) — sinon tout le monde en même temps', t: 'bool', d: true }, { k: 'turnSecs', l: 'Temps par joueur pour donner son indice à voix haute (s)', t: 'num', d: 20 }, { k: 'clue', l: 'Temps pour les indices (s) — si « à son tour » est décoché', t: 'num', d: 40, adv: true }, { k: 'talk', l: 'Temps de débat (s)', t: 'num', d: 90 }, { k: 'vote', l: 'Temps de vote (s)', t: 'num', d: 30 }, PTS(15)], cfg: { turns: true, turnSecs: 20, clue: 40, talk: 90, vote: 30, pts: 15 }, fixed: { liar: true },
    sample: [{ a: 'Plage' }, { a: 'Restaurant' }, { a: 'Cinéma' }]
  });
  g('encheres', 'Enchères amusantes', '🔨', 'fun', 2, 'bid', 'Mise des points sur un défi : le plus offrant doit le réaliser ! Réussi, il gagne la mise ; raté, il la perd.', {
    schema: 'bid', cfgf: [TIME(30)], cfg: { time: 30 },
    sample: [{ title: 'Chanter une chanson devant tout le monde' }, { title: 'Faire 10 pompes' }, { title: 'Parler avec l\'accent belge pendant une minute' }]
  });
  g('chaises', 'Chaises musicales', '🪑', 'fun', 3, 'chairs', 'La musique s\'arrête : assieds-toi vite ! Il y a toujours une chaise de moins.', {
    schema: 'none', cfgf: [PTS(30)], cfg: { pts: 30 }
  });
  g('dessincollectif', 'Dessin collectif', '🎨', 'fun', 2, 'submitvote', 'Tout le monde dessine le même thème sur son téléphone, la fresque s\'affiche sur l\'écran géant.', {
    schema: 'sub', cfgf: [TIME(90), { k: 'vote', l: 'Voter pour le meilleur dessin', t: 'bool', d: true }, { k: 'votetime', l: 'Temps de vote (s)', t: 'num', d: 25 }, PTS(10)], cfg: { time: 90, vote: true, votetime: 25, pts: 10 }, fixed: { kind: 'draw' },
    sample: [{ q: 'Dessinez votre animal fétiche' }, { q: 'Dessinez la soirée de vos rêves' }]
  });

  // ===== ⚔️ Duels et équipes (12)
  g('corde', 'Tir à la corde', '🪢', 'duels', 2, 'rope', 'Deux camps tapent sur leur téléphone : la corde bouge en direct sur l\'écran. Marche avec ou sans équipes.', {
    schema: 'none', cfgf: [{ k: 'manches', l: 'Nombre de manches (3 = deux manches gagnantes)', t: 'num', d: 3 }, { k: 'secs', l: 'Durée maximale d\'une manche (s)', t: 'num', d: 25 }, PTS(15)], cfg: { manches: 3, secs: 25, pts: 15 }
  });
  g('chevaux', 'Course de chevaux', '🐎', 'fun', 2, 'horses', 'Chacun choisit son cheval, puis le fait avancer en tapant ou en répondant juste. La course se voit sur l\'écran.', {
    schema: 'choice', cfgf: [{ k: 'how', l: 'Comment avancer', t: 'sel', o: ['En tapant sur le téléphone', 'En répondant juste aux questions'], v: ['tap', 'quiz'] }, { k: 'nb', l: 'Nombre de chevaux (2 à 8)', t: 'num', d: 5 }, { k: 'secs', l: 'En tapant : durée environ de la course (s)', t: 'num', d: 25 }, { k: 'quizN', l: 'Avec questions : nombre de questions environ', t: 'num', d: 5 }, { k: 'time', l: 'Avec questions : temps par question (s)', t: 'num', d: 12 }, { k: 'pts', l: 'Points du cheval gagnant (la moitié pour le 2e)', t: 'num', d: 15 }], cfg: { how: 'tap', nb: 5, secs: 25, quizN: 5, time: 12, pts: 15 },
    sample: [Q('Combien de pattes ont deux chevaux ?', lines('4|6|8|10'), 2), Q('Quel fruit est jaune ?', lines('La cerise|La banane|La myrtille|La mûre'), 1), Q('Combien font 7 × 6 ?', lines('36|42|48|49'), 1), Q('Quel mois vient après avril ?', lines('Mars|Juin|Mai|Juillet'), 2), Q('Combien d\'heures dans deux jours ?', lines('24|36|48|72'), 2), Q('Quel animal dit « cocorico » ?', lines('Le canard|Le coq|Le dindon|L\'oie'), 1), Q('Combien de lettres dans l\'alphabet français ?', lines('24|25|26|28'), 2), Q('Quelle saison vient après l\'été ?', lines('L\'hiver|Le printemps|L\'automne'), 2)]
  });
  g('aligne4', 'Aligne 4', '🟡', 'duels', 2, 'four', 'Fais une ligne de 4 jetons avant l\'autre camp. En équipes, à tour de rôle, ou en duel un contre un.', {
    schema: 'none', cfgf: [{ k: 'how', l: 'Façon de jouer', t: 'sel', o: ['En équipes : tout le camp vote', 'En équipes : un joueur à la fois, chacun son tour', 'Duel un contre un : deux joueurs tirés au sort'], v: ['camps', 'relais', 'duel'] }, { k: 'parties', l: 'Nombre de parties (en duel : nouveaux joueurs à chaque partie)', t: 'num', d: 1 }, { k: 'secs', l: 'Temps pour jouer un jeton (s)', t: 'num', d: 20 }, PTS(15)], cfg: { how: 'camps', parties: 1, secs: 20, pts: 15 }
  });
  g('disparu', 'Qu\'est-ce qui a disparu ?', '🫥', 'fun', 1, 'gone', 'Des images s\'affichent, l\'une d\'elles s\'efface : le premier qui trouve gagne le plus de points.', {
    schema: 'none', cfgf: [{ k: 'manches', l: 'Nombre de manches', t: 'num', d: 5 }, { k: 'nbImg', l: 'Images à la 1re manche (une de plus à chaque manche)', t: 'num', d: 6 }, { k: 'look', l: 'Temps pour regarder (s)', t: 'num', d: 8 }, { k: 'time', l: 'Temps pour répondre (s)', t: 'num', d: 15 }, PTS(10)], cfg: { manches: 5, nbImg: 6, look: 8, time: 15, pts: 10 }
  });
  g('commune', 'L\'image en commun', '👀', 'fun', 1, 'common', 'Une seule image est à la fois sur ton téléphone et sur l\'écran. Trouve-la avant les autres !', {
    schema: 'none', cfgf: [{ k: 'manches', l: 'Nombre de manches', t: 'num', d: 5 }, { k: 'nbImg', l: 'Images à la 1re manche (une de plus à chaque manche)', t: 'num', d: 6 }, { k: 'time', l: 'Temps par manche (s)', t: 'num', d: 25 }, PTS(10)], cfg: { manches: 5, nbImg: 6, time: 25, pts: 10 }
  });
  g('navale', 'Bataille navale', '⚓', 'duels', 4, 'navy', 'Deux camps placent leurs bateaux, puis votent chaque tir sur les téléphones. Marche avec ou sans équipes.', {
    schema: 'none', cfgf: [{ k: 'fleet', l: 'Taille de la partie', t: 'sel', o: ['Courte : grille 6 × 6, 3 bateaux', 'Moyenne : grille 7 × 7, 4 bateaux', 'Longue : grille 8 × 8, 5 bateaux'], v: ['petite', 'moyenne', 'grande'] }, { k: 'secs', l: 'Temps par tir (s)', t: 'num', d: 20 }, { k: 'placeSecs', l: 'Temps pour placer les bateaux (s)', t: 'num', d: 60 }, PTS(30)], cfg: { fleet: 'petite', secs: 20, placeSecs: 60, pts: 30 }
  });
  g('pfc', 'Pierre-feuille-ciseaux', '✊', 'duels', 2, 'duel', 'Deux invités tirés au sort : le premier à 2 points gagne. Les choix s\'affichent sur l\'écran géant.', {
    schema: 'none', cfgf: [{ k: 'rounds', l: 'Nombre de duels', t: 'num', d: 3 }, PTS(15)], cfg: { pts: 15, rounds: 3 }, fixed: { kind: 'pfc' }, auto: 'duel'
  });
  g('bataillecartes', 'Bataille (cartes)', '🃏', 'duels', 2, 'duel', 'Deux invités tirés au sort retournent leurs cartes : la plus forte marque.', {
    schema: 'none', cfgf: [{ k: 'rounds', l: 'Nombre de duels', t: 'num', d: 3 }, PTS(15)], cfg: { pts: 15, rounds: 3 }, fixed: { kind: 'bataille' }, auto: 'duel'
  });
  g('duel', 'Duels variés', '🥊', 'duels', 2, 'duel', 'Une suite de duels différents : pierre-feuille-ciseaux, cartes et morpion, à toi de choisir l\'ordre.', {
    schema: 'duel', cfgf: [PTS(15)], cfg: { pts: 15 }, sample: [{ kind: 'pfc' }, { kind: 'bataille' }, { kind: 'morpion' }]
  });
  g('quitteoudouble', 'Quitte ou double', '🎰', 'duels', 1, 'choice', 'Avant chaque question, choisis : jouer prudent, ou tenter le quitte ou double !', {
    schema: 'choice', cfgf: [TIME(20), PTS(10)], cfg: { time: 20, pts: 10, stake: true },
    sample: [Q('Combien y a-t-il de continents (modèle courant) ?', lines('5|6|7|8'), 2), Q('Quel est le plus petit pays du monde ?', lines('Monaco|Vatican|Malte|Andorre'), 1), Q('Quelle planète est la plus proche du Soleil ?', lines('Vénus|Mercure|Mars|Terre'), 1)]
  });
  g('bombe', 'La bombe', '💣', 'duels', 2, 'bomb', 'Une bombe passe de téléphone en téléphone. Celui qui la tient quand elle explose est éliminé !', {
    schema: 'none', cfgf: [{ k: 'fuses', l: '💣 Manches : une par couple « mini-maxi » en secondes, séparés par des virgules (ex : 5-90, 10-80, 2-60 = 3 manches). Vide = une seule partie qui continue jusqu\'au dernier survivant', t: 'text', d: '' }, { k: 'bombN', l: '🔢 Nombre de manches (une bombe par manche ; 0 = une seule partie jusqu\'au dernier survivant)', t: 'num', d: 0 }, { k: 'fuseMin', l: 'Sans manches : mèche min (s)', t: 'num', d: 15 }, { k: 'fuseMax', l: 'Sans manches : mèche max (s)', t: 'num', d: 40 }, PTS(25)], cfg: { fuses: '', bombN: 0, fuseMin: 15, fuseMax: 40, pts: 25 }
  });
  g('timesup', 'Time\'s up en équipes', '⏰', 'duels', 4, 'perform', 'Trois manches avec les mêmes cartes : décris, puis un seul mot, puis mime. À jouer par équipes !', {
    schema: 'card', cfgf: [{ k: 'time', l: 'Durée d\'un tour (s)', t: 'num', d: 60 }, { k: 'manches', l: 'Nombre de manches', t: 'num', d: 3 }, PTS(5), { k: 'teams', l: 'Équipes (obligatoire)', t: 'bool', d: true }], cfg: { kind: 'timesup', time: 60, manches: 3, pts: 5, teams: true },
    sample: ['Tour Eiffel', 'Père Noël', 'Harry Potter', 'Pizza', 'Football', 'Cléopâtre', 'Super-héros', 'Plage', 'Karaoké', 'Pâtisserie'].map(word => ({ word }))
  });
  g('petitbac', 'Petit bac', '📚', 'duels', 1, 'petitbac', 'Une lettre, des catégories : trouve un mot par catégorie. Une réponse unique vaut double !', {
    schema: 'pb', cfgf: [TIME(120), { k: 'pts', l: 'Points par réponse (double si unique)', t: 'num', d: 2 }], cfg: { time: 120, pts: 2 },
    sample: [{ cats: lines('Prénom|Animal|Pays|Fruit ou légume|Métier'), letter: '' }, { cats: lines('Prénom|Animal|Pays|Fruit ou légume|Métier'), letter: '' }]
  });
  g('mimeequipes', 'Mimes en équipes', '🎬', 'duels', 4, 'perform', 'Chaque équipe envoie un mime, ses coéquipiers devinent. L\'écran compte les points d\'équipe.', {
    schema: 'card', cfgf: [TIME(60), PTS(10)], cfg: { kind: 'mime', time: 60, pts: 10, teams: true },
    sample: ['Un film d\'horreur', 'Faire ses courses', 'Un match de tennis', 'Sauter à la corde', 'Un bébé qui apprend à marcher', 'Tondre la pelouse'].map(word => ({ word }))
  });
  g('tabous', 'Tabous en équipes', '🙊', 'duels', 4, 'perform', 'Fais deviner le mot à ton équipe sans dire les mots tabous. L\'équipe adverse surveille.', {
    schema: 'card', cfgf: [TIME(60), PTS(10)], cfg: { kind: 'taboo', time: 60, pts: 10, teams: true },
    sample: [{ word: 'Vacances', forbid: lines('plage|été|voyage') }, { word: 'Cinéma', forbid: lines('film|popcorn|salle') }, { word: 'Football', forbid: lines('ballon|but|match') }, { word: 'Hiver', forbid: lines('neige|froid|Noël') }]
  });
  g('dessinequipes', 'Dessin en équipes', '🖍️', 'duels', 4, 'draw', 'Un dessinateur par équipe : son équipe devine, les autres regardent. Équipe la plus rapide gagne.', {
    schema: 'draw', cfgf: [TIME(75), PTS(15)], cfg: { time: 75, pts: 15, teams: true },
    sample: ['Parapluie', 'Dragon', 'Fusée', 'Piano', 'Château', 'Dinosaure'].map(word => ({ word }))
  });
  g('course', 'Course en équipes', '🏃', 'duels', 4, 'perform', 'Épreuves physiques ou rigolotes : la première équipe qui réussit marque. Tu désignes le gagnant.', {
    schema: 'race', cfgf: [PTS(20)], cfg: { kind: 'race', pts: 20, teams: true, time: 0 },
    sample: [{ q: 'Première équipe à former une chenille de 6 personnes' }, { q: 'Première équipe à rapporter 3 objets rouges' }, { q: 'Première équipe à chanter la même chanson en chœur' }, { q: 'Première équipe à faire une photo avec un inconnu' }]
  });
  g('morpion', 'Morpion', '❌', 'duels', 2, 'duel', 'Duel de morpion sur l\'écran géant entre deux invités tirés au sort.', {
    schema: 'none', cfgf: [{ k: 'rounds', l: 'Nombre de duels', t: 'num', d: 3 }, PTS(15)], cfg: { pts: 15, rounds: 3 }, fixed: { kind: 'morpion' }, auto: 'duel'
  });
  g('escape', 'Escape game en équipes', '🗝️', 'duels', 4, 'escape', 'Chaque équipe résout une série d\'énigmes sur ses téléphones. La première sortie gagne !', {
    schema: 'step', cfgf: [{ k: 'time', l: 'Durée max (s)', t: 'num', d: 600 }, PTS(40), { k: 'hintAfter', l: 'Indice après (s)', t: 'num', d: 90 }], cfg: { time: 600, pts: 40, hintAfter: 90, teams: true },
    sample: [{ q: 'Je suis plein de trous mais je retiens l\'eau. Que suis-je ?', a: 'Une éponge', hint: 'On s\'en sert pour nettoyer' }, { q: 'Plus je sèche, plus je suis mouillée. Que suis-je ?', a: 'Une serviette', hint: 'Salle de bain' }, { q: 'Qu\'est-ce qui monte sans jamais redescendre ?', a: 'L\'âge', hint: 'Ça concerne tout le monde' }, { q: 'Quel mois de l\'année compte 28 jours ?', a: 'Tous', hint: 'Pas que février' }]
  });
  g('categories', 'Catégories en équipes', '🗂️', 'duels', 4, 'petitbac', 'Petit bac en équipes : les coéquipiers se partagent les catégories et mettent leurs réponses en commun.', {
    schema: 'pb', cfgf: [TIME(120), { k: 'pts', l: 'Points par réponse (double si unique)', t: 'num', d: 2 }, TEAMSW], cfg: { time: 120, pts: 2, teams: true },
    sample: [{ cats: lines('Boisson|Chanteur ou groupe|Film|Ville|Objet de la maison'), letter: '' }, { cats: lines('Prénom|Animal|Pays|Fruit ou légume|Métier'), letter: '' }]
  });

  // ---------- Animations à côté ----------
  const ANIMS = [
    { key: 'wheel', name: 'Roue de la chance', emoji: '🎡', desc: 'Une roue à faire tourner sur l\'écran géant.', cfgf: [{ k: 'segs', l: '🎡 Les cases de la roue', t: 'list', help: 'Une case par ligne, écrite « texte ; points ». Exemple : Un verre offert 🍹 ; 0 — ou : +20 points ; 20. Mets autant de cases que tu veux ; elles ont toutes la même chance.' }, { k: 'nSpins', l: '🔢 Nombre de tirages (0 = autant que tu veux)', t: 'num', d: 0 }, { k: 'target', l: 'Qui tourne ?', t: 'sel', o: ['Un invité au hasard', 'Personne en particulier'], v: ['random', 'none'] }], cfg: { segs: ['+10 points|10', 'Rejoue|0', 'Défi chant 🎤|0', '+20 points|20', 'Passe ton tour|0', 'Un verre offert 🍹|0', 'Câlin collectif 🤗|0', '-5 points|-5'], target: 'random' } },
    { key: 'raffle', name: 'Tombola', emoji: '🎟️', desc: 'Tirage au sort parmi les invités (chacun a un numéro de billet).', cfgf: [{ k: 'prizes', l: '🎟️ Les lots à gagner', t: 'list', help: 'Un lot par ligne, dans l\'ordre des tirages (le 1er clic sur « Tirer » donne le 1er lot…). Pour mettre une photo ou un remerciement, utilise la carte « Lots » du programme.' }], cfg: { prizes: ['Bouteille de champagne 🍾', 'Bon cadeau 🎁', 'Peluche 🧸'] } },
    { key: 'tournament', name: 'Tournoi (écran)', emoji: '🏆', desc: 'Affiche le tournoi en direct : classements, tableau, matchs et résultats.', cfgf: [], cfg: {} },
    { key: 'scoreboard', name: 'Tableau de marque', emoji: '📟', desc: 'Score, chrono, périodes et exclusions en grand sur l\'écran.', cfgf: [], cfg: {} },
    { key: 'mission', name: 'Missions secrètes', emoji: '🕵️', desc: 'Chaque invité choisi reçoit sur son téléphone une mission secrète différente (« trinque avec 3 personnes »…). Tu écris tes missions, tu choisis qui les reçoit (tous, une équipe, ou quelques invités tirés au sort) et tu valides les réussites dans Équipes & public.', cfgf: [{ k: 'list', l: 'Tes missions (une par ligne). Vide = celles déjà enregistrées, sinon les missions par défaut', t: 'list' }, { k: 'pts', l: 'Points par mission réussie', t: 'num', d: 20 }, { k: 'mTime', l: '⏱ Temps pour accomplir la mission (minutes, 0 = pas de limite) : le compte à rebours s\'affiche sur le téléphone de l\'invité et chez toi', t: 'num', d: 10 }, { k: 'to', l: 'Qui reçoit une mission ?', t: 'sel', o: ['Tous les invités', 'Une équipe', 'Quelques invités tirés au sort'], v: ['all', 'team', 'random'] }, { k: 'team', l: 'Équipe (si « Une équipe »)', t: 'sel', o: TEAMS.map((x) => x.e + ' ' + x.n), v: TEAMS.map((x, i) => i) }, { k: 'n', l: 'Combien d\'invités (si tirage au sort)', t: 'num', d: 3 }], cfg: { list: [], pts: 20, mTime: 10, to: 'all', team: 0, n: 3 } },
    { key: 'escape-vercors', name: 'Escape game : L\'Héritage de la Résistance', emoji: '🕵️', desc: 'Enquête en équipe : l\'histoire et les documents sur l\'écran géant, les invités répondent depuis leur téléphone (déjà connecté, sans code). Tu pilotes avec les boutons (indice, énigme suivante…).', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams', 'solo'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)', '🏁 Chacun pour soi (le premier arrivé gagne)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'escape-aurore', name: 'Escape game : Station Aurore', emoji: '🚀', desc: 'Escape game spatial : 60 minutes d\'oxygène, des informations secrètes réparties sur les téléphones. Les invités (déjà connectés, sans code) jouent ensemble ; tu pilotes avec les boutons.', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'escape-dossier404', name: 'Escape game : Le Dossier 404', emoji: '🗂', desc: 'Enquête de bureau : un détective a disparu. Photos, mails, enregistrements, cadenas et accusation finale. Informations secrètes réparties sur les téléphones ; 60 minutes. Tu choisis : tous ensemble ou équipes contre équipes.', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'escape-icare', name: 'Escape game : La station Icare', emoji: '🤖', desc: 'Une IA défaillante a verrouillé la station : six secteurs, 45 minutes d\'oxygène, énigmes binaires et informations secrètes. Tous ensemble ou équipes contre équipes.', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'escape-casse', name: 'Escape game : Casse numérique', emoji: '💾', desc: '6 couches de sécurité · 45 minutes avant la traque. Néo-Lyon, 2089. Environ 45 minutes. Tu choisis : tous ensemble.', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'escape-labyrinthe', name: 'Escape game : Le labyrinthe des souvenirs', emoji: '🧠', desc: '6 souvenirs · 60 minutes pour retrouver qui vous êtes. Vous ne savez plus rien. Environ 60 minutes. Tu choisis : tous ensemble ou chacun pour soi.', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams', 'solo'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)', '🏁 Chacun pour soi (le premier arrivé gagne)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'escape-templiers', name: 'Escape game : Le trésor des Templiers', emoji: '⚔️', desc: '6 épreuves · 60 minutes · un trésor scellé depuis sept siècles. Sous la vieille commanderie, vous venez de découvrir le testament d\'un frère du Temple. Environ 60 minutes. Tu choisis : tous ensemble.', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'escape-archimage', name: 'Escape game : L\'archimage disparu', emoji: '🧙', desc: '6 leçons · 60 minutes avant le grand examen. À l\'Académie des Arcanes, l\'archimage Orendal a disparu la veille de l\'examen final. Environ 60 minutes. Tu choisis : tous ensemble.', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'escape-bunker', name: 'Escape game : Le dernier bunker', emoji: '☢️', desc: '6 modules · 45 minutes pour relancer la ventilation. Le générateur du bunker vient de lâcher. Environ 45 minutes. Tu choisis : tous ensemble.', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'escape-vapeur', name: 'Escape game : La machine à remonter le temps', emoji: '⚙️', desc: '6 réparations · 60 minutes pour sauver une ville. Londres, 1888. Environ 60 minutes. Tu choisis : tous ensemble.', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'escape-orsatech', name: 'Escape game : Opération Orsatech', emoji: '🕶️', desc: '6 objectifs · 45 minutes avant la ronde de sécurité. Le PDG d\'Orsatech détourne l\'argent de ses salariés. Environ 45 minutes. Tu choisis : tous ensemble.', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'escape-statuette', name: 'Escape game : La statuette maudite', emoji: '🗿', desc: '6 salles · 60 minutes · une malédiction à lever. Depuis que la statuette du prêtre Néfer a quitté son socle, le musée est hanté : lumières qui vacillent, pas dans les galeries, portes verrouillées. Environ 60 minutes. Tu choisis : tous ensemble.', cfgf: [{ k: 'mode', l: '🎮 Mode de jeu', t: 'sel', v: ['coop', 'teams'], o: ['🤝 Tous ensemble (une seule équipe)', '🏁 Équipes contre équipes (utilise les équipes de la soirée)'] }, { k: 'pts', l: '🏆 Points pour l\'équipe / le joueur qui finit premier (les suivants : 60 %, 30 %…)', t: 'num', d: 50 }, { k: 'ask', l: '🙋 Demander d\'abord aux joueurs s\'ils veulent participer (Oui / Non sur leur téléphone)', t: 'bool', d: true }], cfg: { mode: 'coop', pts: 50, ask: true } },
    { key: 'predictions', name: 'Pronostics', emoji: '🔮', desc: 'Les invités parient sur un résultat à venir (ex. qui gagnera le quiz ?). Tu valides plus tard.', cfgf: [], cfg: {} },
    { key: 'finale', name: 'Finale & diaporama', emoji: '🏆', desc: 'Podium final puis diaporama des photos de la soirée.', cfgf: [{ k: 'secs', l: 'Secondes par photo', t: 'num', d: 6 }], cfg: { secs: 6 } },
    { key: 'slot', name: 'Moment libre (DJ, danse, discours…)', emoji: '🎧', desc: 'Un créneau sans jeu : l\'écran affiche ton message avec un décompte, puis la soirée automatique enchaîne toute seule.', cfgf: [{ k: 'text', l: 'Message affiché sur l\'écran', bank: 1, t: 'text', ph: 'Place au DJ !' }, { k: 'sub', l: 'Sous-titre (facultatif)', t: 'text', ph: 'Tous sur la piste 💃' }, { k: 'minutes', l: 'Durée (minutes)', t: 'num', d: 20 }, { k: 'alertMin', l: 'Me prévenir (minutes avant, 0 = jamais)', t: 'num', d: 2 }], cfg: { minutes: 20, text: 'Place au DJ !', sub: '', alertMin: 2 } },
    { key: 'break', name: 'Pause buffet', emoji: '🍽️', desc: 'Décompte de pause affiché sur tous les écrans.', cfgf: [{ k: 'minutes', l: 'Durée (minutes)', t: 'num', d: 15 }, { k: 'text', l: 'Message', bank: 1, t: 'text', d: 'Pause buffet — bon appétit !' }, { k: 'noMsg', l: 'Ne pas afficher de message (juste le décompte)', t: 'bool', d: false }, { k: 'slideWall', l: '🖼 Diaporama : 📸 photos du mur & photomaton', t: 'bool', d: false }, { k: 'slideGal', l: '🖼 Diaporama : 🎨 dessins & photos des jeux', t: 'bool', d: false }, { k: 'slideGb', l: '🖼 Diaporama : 📖 livre d\'or', t: 'bool', d: false }, { k: 'slideDed', l: '🖼 Diaporama : 💌 dédicaces', t: 'bool', d: false }, { k: 'slideLib', l: '🖼 Diaporama : 📁 images du dossier du diaporama', t: 'bool', d: false }, { k: 'slideSecs', l: '🖼 Secondes par image (0 ou vide = calculé : durée de la pause ÷ nombre d\'images)', t: 'num', d: 0 }, { k: 'vdjStart', l: '🎧 Musique au début de la pause', t: 'sel', o: ['Rien', '▶ Lancer la lecture', '⏸ Mettre en pause', '⏹ Stop'], v: ['', 'play', 'pause', 'stop'] }, { k: 'vdjEnd', l: '🎧 Musique à la fin de la pause', t: 'sel', o: ['Rien', '▶ Lancer la lecture', '⏸ Mettre en pause', '⏹ Stop'], v: ['', 'play', 'pause', 'stop'] }], cfg: { minutes: 15, text: 'Pause buffet — bon appétit !' } },
    { key: 'daily', name: 'Défi du jour', emoji: '🌟', desc: 'Un défi pour toute la soirée, les invités déclarent l\'avoir relevé.', cfgf: [{ k: 'text', l: 'Le défi', bank: 1, t: 'text', d: 'Fais rire 3 personnes que tu ne connais pas encore' }, PTS(20)], cfg: { text: 'Fais rire 3 personnes que tu ne connais pas encore', pts: 20 } },
    { key: 'survey', name: 'Enquête de satisfaction', emoji: '📝', desc: 'Les invités notent la soirée, tu récupères les résultats.', cfgf: [], cfg: {}, schema: 'survey', sample: [{ q: 'Que pensez-vous de la soirée ?', kind: 'stars' }, { q: 'Le jeu que vous avez préféré ?', kind: 'text' }, { q: 'Reviendriez-vous à une prochaine soirée ?', kind: 'yesno' }] },
    { key: 'sponsors', name: 'Défilé de sponsors', emoji: '🤝', desc: 'Diaporama plein écran des sponsors (logo + message).', cfgf: [{ k: 'secs', l: 'Secondes par sponsor', t: 'num', d: 6 }], cfg: { secs: 6 } },
    { key: 'casino-roulette', name: 'Roulette', emoji: '🎰', desc: 'Tu lances la roue sur l\'écran ; chacun mise des jetons sur rouge/noir, pair/impair, douzaines ou un numéro.', cfgf: [{ k: 'maxBet', l: 'Mise maximale par pari (jetons)', t: 'num', d: 50 }], cfg: { maxBet: 50 } },
    { key: 'casino-blackjack', name: 'Blackjack', emoji: '🃏', desc: 'Chaque invité joue contre la banque sur son téléphone, avec une mise en jetons.', cfgf: [{ k: 'maxBet', l: 'Mise maximale par pari (jetons)', t: 'num', d: 50 }], cfg: { maxBet: 50 } },
    { key: 'casino-coin', name: 'Pile ou face (paris)', emoji: '🪙', desc: 'Pari rapide entre deux jeux : les invités misent, tu lances la pièce.', cfgf: [{ k: 'maxBet', l: 'Mise maximale par pari (jetons)', t: 'num', d: 50 }], cfg: { maxBet: 50 } },
    { key: 'casino-hilo', name: 'Plus ou moins (paris)', emoji: '🔼', desc: 'Une carte est tirée : la suivante sera-t-elle plus haute ou plus basse ?', cfgf: [{ k: 'maxBet', l: 'Mise maximale par pari (jetons)', t: 'num', d: 50 }], cfg: { maxBet: 50 } },
    { key: 'casino-dice', name: 'Dés (paris)', emoji: '🎲', desc: 'Deux dés : moins de 7, 7 pile ou plus de 7 ? Tu lances, les invités misent.', cfgf: [{ k: 'maxBet', l: 'Mise maximale par pari (jetons)', t: 'num', d: 50 }], cfg: { maxBet: 50 } },
    { key: 'casino-auction', name: 'Enchères', emoji: '🔨', desc: 'Les invités enchérissent avec leurs jetons sur de vrais lots (ceux de la tombola, ou une liste).', cfgf: [{ k: 'lots', l: 'Lots : un par ligne « nom|mise de départ » (vide = lots de la tombola)', t: 'list' }, { k: 'start', l: 'Mise de départ par défaut', t: 'num', d: 5 }, { k: 'step', l: 'Pas minimal d\'enchère', t: 'num', d: 1 }, { k: 'secs', l: 'Durée de l\'enchère (s)', t: 'num', d: 25 }], cfg: { lots: [], start: 5, step: 1, secs: 25 } },
    { key: 'casino-rich', name: 'Classement des fortunes', emoji: '💰', desc: 'Les portefeuilles de jetons les mieux garnis, en direct sur l\'écran.', cfgf: [], cfg: {} },
    ...guestAnims(),
  ];

  const DUEL_KINDS = [{ id: 'morpion', name: 'Morpion', emoji: '❌' }, { id: 'pfc', name: 'Pierre-feuille-ciseaux', emoji: '✊' }, { id: 'bataille', name: 'Bataille', emoji: '🃏' }, { id: 'quiment', name: 'Qui ment ?', emoji: '🤥' }];


  // ---- Sports : réglages par défaut + règles résumées (tableau de marque & tournois) ----
  const SP = (id, name, emoji, mode, o, rules) => Object.assign({ id, name, emoji, mode, periods: 1, dur: 10, dir: 'down', steps: [1], pts: [3, 1, 0], draw: true, unit: 'Point', excl: null, foul: 0, rules }, o);
  const CARDS = { label: 'Exclusion', secs: 120 };
  const SPORTS = [
    SP('foot', 'Football', '⚽', 'time', { periods: 2, dur: 45, dir: 'up', unit: 'But', foul: 0, excl: { label: 'Exclusion', secs: 600 }, cards: ['yellow', 'red'] }, ['11 contre 11 (gardien compris), 2 mi-temps de 45 min, 15 min de pause.', 'But valable quand le ballon a franchi entièrement la ligne.', 'Hors-jeu : position plus avancée que l\'avant-dernier adversaire au moment de la passe.', 'Carton jaune = avertissement (2 jaunes = rouge) ; carton rouge = exclusion définitive, sans remplacement.', 'En élimination : prolongation (2×15 min) puis tirs au but.']),
    SP('foot7', 'Football à 7 / 8', '⚽', 'time', { periods: 2, dur: 20, dir: 'up', unit: 'But', excl: { label: 'Exclusion', secs: 300 }, cards: ['yellow', 'red'] }, ['7 ou 8 joueurs par équipe sur un demi-terrain, 2 mi-temps (durée à adapter).', 'Remplacements volants autorisés.', 'Pas de hors-jeu dans la plupart des formats loisirs.', 'Carton jaune = exclusion temporaire (5 min), rouge = définitive.']),
    SP('futsal', 'Futsal', '🥅', 'time', { periods: 2, dur: 20, dir: 'down', unit: 'But', foul: 5, excl: { label: 'Exclusion 2 min', secs: 120 }, cards: ['yellow', 'red'] }, ['5 contre 5 en salle, 2 × 20 min (chrono arrêté à chaque arrêt de jeu).', 'Rentrée de touche au pied, gardien : 4 secondes pour relancer.', 'À la 6e faute cumulée d\'une équipe par mi-temps : coup franc direct sans mur.', 'Carton rouge : l\'équipe joue 2 min à 4 (ou jusqu\'au but encaissé).']),
    SP('beachsoccer', 'Beach soccer', '🏖️', 'time', { periods: 3, dur: 12, dir: 'down', unit: 'But', excl: { label: 'Carton bleu', secs: 120 }, cards: ['yellow', 'red'] }, ['5 contre 5 sur sable, 3 périodes de 12 min.', 'Pas de hors-jeu, les remplacements sont illimités.', 'Carton bleu/jaune : 2 min d\'exclusion.', 'Égalité : prolongation 3 min puis tirs au but.']),
    SP('basket', 'Basketball', '🏀', 'time', { periods: 4, dur: 10, dir: 'down', steps: [1, 2, 3], draw: false, foul: 5, unit: 'Point' }, ['5 contre 5, 4 quart-temps de 10 min (FIBA) ; 24 s pour tirer.', 'Panier : 1 pt (lancer franc), 2 pts, 3 pts (derrière la ligne).', 'Faute personnelle : exclu à la 5e ; faute d\'équipe : lancers francs dès la 5e par quart-temps.', 'Égalité : prolongation de 5 min autant que nécessaire.']),
    SP('basket3x3', 'Basket 3x3', '🏀', 'time', { periods: 1, dur: 10, dir: 'down', steps: [1, 2], draw: false, foul: 6, unit: 'Point' }, ['3 contre 3 sur un demi-terrain, 10 min ou premier à 21 points.', 'Paniers à 1 pt (intérieur) et 2 pts (derrière l\'arc).', '12 s pour tirer ; après un panier, l\'adversaire reprend à l\'extérieur.', 'Égalité : prolongation, premier à 2 points.']),
    SP('hand', 'Handball', '🤾', 'time', { periods: 2, dur: 30, dir: 'down', unit: 'But', excl: { label: 'Exclusion 2 min', secs: 120 }, cards: ['yellow', 'red'] }, ['7 contre 7 (gardien compris), 2 × 30 min.', 'Pas plus de 3 pas ni 3 secondes avec le ballon ; zone des 6 m interdite aux joueurs de champ.', 'Exclusion de 2 min ; la 3e exclusion d\'un joueur = disqualification.', 'Jet de 7 m en cas d\'occasion manifeste de but empêchée.']),
    SP('beachhand', 'Handball de plage', '🏖️', 'time', { periods: 2, dur: 10, dir: 'down', steps: [1, 2], unit: 'Point' }, ['4 joueurs (dont gardien) sur sable, 2 manches de 10 min.', 'But normal = 1 pt ; pirouette ou but du gardien = 2 pts.', 'Si une manche est gagnée par chaque équipe : "shoot-out".']),
    SP('volley', 'Volley-ball', '🏐', 'sets', { setTo: 25, finalTo: 15, bestOf: 5, win2: true, pts: [3, 1, 0], draw: false }, ['6 contre 6, 3 touches maximum par équipe avant de renvoyer.', 'Chaque échange rapporte 1 point (rally point).', 'Un set se gagne à 25 points avec 2 points d\'écart ; le 5e set se joue en 15.', 'Match en 3 sets gagnants (5 sets max) ; 2 temps morts par set.', 'Rotation d\'une place dans le sens horaire à chaque reprise du service.']),
    SP('beachvolley', 'Beach-volley', '🏖️', 'sets', { setTo: 21, finalTo: 15, bestOf: 3, win2: true, draw: false }, ['2 contre 2 sur sable, 2 sets gagnants.', 'Sets à 21 points (écart de 2), 3e set à 15.', 'Changement de côté tous les 7 points (5 au 3e set).', 'Le contre compte comme une touche.']),
    SP('tennis', 'Tennis', '🎾', 'sets', { unit: 'Jeu', setTo: 6, finalTo: 6, bestOf: 3, win2: true, draw: false }, ['Les jeux se comptent 15 / 30 / 40 / jeu (ici on compte directement les jeux).', 'Un set se gagne à 6 jeux avec 2 d\'écart (jeu décisif à 6-6).', 'Match en 2 sets gagnants (3 sets) ou 3 sets gagnants (5).', 'Service alterné à chaque jeu, changement de côté tous les jeux impairs.']),
    SP('padel', 'Padel', '🎾', 'sets', { unit: 'Jeu', setTo: 6, finalTo: 6, bestOf: 3, win2: true, draw: false }, ['2 contre 2, balle jouable après rebond sur les murs.', 'Comptage comme au tennis : jeux, sets à 6 jeux.', 'Service en dessous de la ceinture, après un rebond.', 'Point en or possible à 40-40 selon le règlement.']),
    SP('pingpong', 'Tennis de table', '🏓', 'sets', { setTo: 11, finalTo: 11, bestOf: 5, win2: true, draw: false }, ['Sets à 11 points avec 2 points d\'écart.', 'Service tous les 2 points (à chaque point à partir de 10-10).', 'Match au meilleur des 5 sets (3 gagnants), parfois 7.', 'La balle doit rebondir une fois de chaque côté au service.']),
    SP('badminton', 'Badminton', '🏸', 'sets', { setTo: 21, finalTo: 21, bestOf: 3, win2: true, cap: 30, draw: false }, ['Sets à 21 points, écart de 2, plafond à 30 (le 30e point gagne).', 'Match en 2 sets gagnants.', 'Intervalle à 11 points ; chaque échange rapporte 1 point.', 'Le service est diagonal et se fait sous la taille.']),
    SP('squash', 'Squash', '🟡', 'sets', { setTo: 11, finalTo: 11, bestOf: 5, win2: true, draw: false }, ['Sets à 11 points (écart de 2), au meilleur de 5.', 'Point marqué à chaque échange (PAR 11).', 'Les joueurs frappent la balle à tour de rôle contre le mur de face.', 'Let : l\'échange est rejoué en cas de gêne.']),
    SP('pickleball', 'Pickleball', '🥒', 'sets', { setTo: 11, finalTo: 11, bestOf: 3, win2: true, draw: false }, ['Sets à 11 points, avec 2 points d\'écart.', 'Seule l\'équipe qui sert peut marquer.', 'Zone de non-volée ("cuisine") de 2,13 m devant le filet.', 'Le service est en diagonale, sous la taille.']),
    SP('rugby', 'Rugby à XV', '🏉', 'time', { periods: 2, dur: 40, dir: 'up', steps: [2, 3, 5, 7], pts: [4, 2, 0], unit: 'Point', excl: { label: 'Carton jaune', secs: 600 }, cards: ['yellow', 'red'] }, ['15 contre 15, 2 × 40 min.', 'Essai = 5 pts, transformation = 2 pts, pénalité ou drop = 3 pts (essai transformé = 7).', 'Passes uniquement en arrière ou sur les côtés.', 'Carton jaune = 10 min d\'exclusion ; rouge = définitif.', 'Bonus : 4 essais marqués (+1) ou défaite de 7 pts ou moins (+1) selon le barème.']),
    SP('rugby7', 'Rugby à 7', '🏉', 'time', { periods: 2, dur: 7, dir: 'down', steps: [2, 3, 5, 7], pts: [4, 2, 0], unit: 'Point', excl: { label: 'Carton jaune', secs: 120 }, cards: ['yellow', 'red'] }, ['7 contre 7, 2 mi-temps de 7 min.', 'Mêmes points qu\'à XV : essai 5, transformation 2, pénalité 3.', 'Carton jaune : 2 min d\'exclusion.', 'La transformation se tente en drop (3e main).']),
    SP('hockeyglace', 'Hockey sur glace', '🏒', 'time', { periods: 3, dur: 20, dir: 'down', unit: 'But', excl: { label: 'Pénalité 2 min', secs: 120 } }, ['5 joueurs + gardien, 3 périodes de 20 min.', 'Pénalité mineure = 2 min (libérée si but encaissé), majeure = 5 min.', 'Égalité : prolongation 5 min à 3 contre 3 puis tirs au but.', 'Hors-jeu et dégagement interdit ("icing").']),
    SP('hockeygazon', 'Hockey sur gazon / en salle', '🏑', 'time', { periods: 4, dur: 15, dir: 'down', unit: 'But', excl: { label: 'Carton vert 2 min', secs: 120 }, cards: ['green', 'yellow', 'red'] }, ['11 contre 11, 4 quart-temps de 15 min.', 'Seule la face plate de la crosse peut toucher la balle.', 'Carton vert : 2 min, jaune : 5 à 10 min, rouge : définitif.', 'Tir au but dans le cercle = but valable uniquement depuis le cercle.']),
    SP('floorball', 'Floorball / unihockey', '🏑', 'time', { periods: 3, dur: 20, dir: 'down', unit: 'But', excl: { label: 'Pénalité 2 min', secs: 120 } }, ['5 joueurs + gardien, 3 × 20 min.', 'Crosse en plastique, balle trouée.', 'Pénalité de 2 min (ou 5 min) pour faute.', 'Interdit de jouer la balle au-dessus du genou avec la crosse.']),
    SP('waterpolo', 'Water-polo', '🤽', 'time', { periods: 4, dur: 8, dir: 'down', unit: 'But', foul: 3, excl: { label: 'Exclusion 20 s', secs: 20 } }, ['7 contre 7, 4 périodes de 8 min (temps effectif).', '30 secondes de possession maximum pour tirer.', 'Exclusion de 20 s ; 3 fautes personnelles = définitif.', 'Une seule main pour toucher le ballon (hors gardien).']),
    SP('korfball', 'Korfball', '🧺', 'time', { periods: 2, dur: 30, dir: 'down', unit: 'Panier' }, ['Mixte : 4 filles + 4 garçons, 2 × 30 min.', 'Tir dans un panier sans panneau à 3,5 m.', 'Après 2 paniers, l\'attaque et la défense échangent.', 'Pas de dribble, pas de contact.']),
    SP('netball', 'Netball', '🥅', 'time', { periods: 4, dur: 15, dir: 'down', unit: 'Panier' }, ['7 contre 7, 4 × 15 min.', 'Les joueuses ne peuvent pas courir avec le ballon (3 secondes).', 'Chaque poste a une zone d\'action précise.', 'On ne tire que depuis le cercle d\'attaque.']),
    SP('footus', 'Football américain', '🏈', 'time', { periods: 4, dur: 15, dir: 'down', steps: [1, 2, 3, 6], unit: 'Point' }, ['11 contre 11, 4 quart-temps de 15 min.', 'Touchdown 6 pts, transformation 1 (ou 2), field goal 3, safety 2.', '4 tentatives ("downs") pour avancer de 10 yards.', 'Le chrono s\'arrête sur passe incomplète ou sortie de terrain.']),
    SP('ultimate', 'Ultimate frisbee', '🥏', 'race', { target: 15, unit: 'Point' }, ['7 contre 7, un point = réception du disque dans la zone d\'en-but.', 'Premier à 15 points ; mi-temps à 8.', 'On ne court pas avec le disque ; 10 s pour le lancer.', 'Auto-arbitrage ("esprit du jeu").']),
    SP('petanque', 'Pétanque', '🔴', 'race', { target: 13, steps: [1, 2, 3, 4, 5, 6], unit: 'Point', draw: false }, ['Parties en 13 points (triplettes, doublettes ou tête-à-tête).', 'Chaque boule plus près du cochonnet que la meilleure boule adverse = 1 point.', 'L\'équipe qui n\'a pas le point rejoue jusqu\'à reprendre le point ou épuiser ses boules.', 'Cochonnet lancé entre 6 et 10 mètres.']),
    SP('molkky', 'Mölkky', '🪵', 'race', { target: 50, steps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], molkky: true, unit: 'Point', draw: false }, ['Premier à exactement 50 points.', 'Une quille tombée = son numéro ; plusieurs quilles = leur nombre.', 'Dépasser 50 : le score retombe à 25.', '3 lancers manqués consécutifs : éliminé.']),
    SP('babyfoot', 'Baby-foot', '🕹️', 'race', { target: 10, unit: 'But', draw: false }, ['Première équipe à 10 buts.', 'Interdit de tourner les barres sur 360° (« rotation »).', 'Un but marqué sur remise en jeu depuis le milieu ne compte pas.', 'Balle bloquée : on remet en jeu depuis le milieu.']),
    SP('fleches', 'Fléchettes (cible libre)', '🎯', 'race', { target: 301, steps: [1, 5, 10, 20, 25, 50], unit: 'Point', draw: false }, ['Premier à atteindre le score cible (301, 501…).', 'Triple = ×3, double = ×2, centre = 50.', '3 fléchettes par tour.', 'Réglage libre du score cible dans la console.']),
    SP('cornhole', 'Cornhole / jeu d\'adresse', '🎯', 'race', { target: 21, steps: [1, 3], unit: 'Point', draw: false }, ['Sac dans le trou = 3 points, sac sur la planche = 1 point.', 'Premier à 21 points.', 'À chaque manche, les points des deux équipes s\'annulent : seule la différence compte.']),
    SP('tirecorde', 'Tir à la corde', '🪢', 'sets', { setTo: 1, finalTo: 1, bestOf: 3, win2: false, unit: 'Manche', draw: false }, ['2 équipes de même nombre de participants.', 'Une manche = on tire l\'adversaire de l\'autre côté du repère.', 'Match au meilleur des 3 manches.']),
    SP('dodgeball', 'Balle aux prisonniers', '🔴', 'time', { periods: 1, dur: 15, dir: 'down', unit: 'Point' }, ['Éliminer les adversaires en les touchant avec la balle.', 'Joueur touché → prisonnier (ou sorti).', 'Rattraper la balle en vol sauve le joueur et élimine le lanceur.']),
    SP('quizsport', 'Jeu / concours (points libres)', '🎲', 'race', { target: 0, steps: [1, 2, 5, 10], unit: 'Point' }, ['Compte de points libre (quiz, concours, défi).', 'Pas de limite si la cible est à 0.']),
    SP('libre', 'Sport libre (chrono + score)', '🏅', 'time', { periods: 2, dur: 10, dir: 'down', steps: [1, 2, 3], unit: 'Point' }, ['Réglages libres : durée, périodes, points par action.']),
  ];

  /* ===== Familles : jeux proches regroupés en une seule carte dans le catalogue (les clés d'origine restent valables) ===== */
  const FAMILIES = [
    { key: 'quiz', name: 'Quiz', emoji: '🧠', label: 'Thème / format', v: [['quiz', 'Général'], ['quizcine', 'Cinéma'], ['quizgeo', 'Géographie'], ['quizsport', 'Sport'], ['quizanimaux', 'Animaux'], ['quizhistoire', 'Histoire'], ['quizgourmand', 'Gourmand'], ['quizscience', 'Science'], ['intrus', "Trouver l'intrus"], ['avantapres', 'Avant / après']] },
    { key: 'petitbac', name: 'Petit bac', emoji: '📚', label: 'Mode', v: [['petitbac', 'Chacun pour soi'], ['categories', 'En équipes']] },
    { key: 'dessin', name: 'Dessin', emoji: '✏️', label: 'Mode', v: [['dessine', 'Un dessinateur'], ['dessinequipes', 'Un par équipe'], ['dessincollectif', 'Tout le monde dessine']] },
    { key: 'mime', name: 'Mime', emoji: '🤫', label: 'Mode', v: [['mime', 'Un invité'], ['mimeequipes', 'Par équipes']] },
    { key: 'motinterdit', name: 'Mot interdit', emoji: '🚷', label: 'Mode', v: [['motinterdit', 'Mot interdit (public surveille)'], ['tabous', 'Tabous (en équipes)']] },
    { key: 'karaoke', name: 'Karaoké', emoji: '🎙️', label: 'Mode', v: [['karaoke', 'Chanter avec applaudimètre'], ['karaokebattle', 'Battle (le public vote)']] },
    { key: 'ordre', name: 'Remettre dans l\'ordre', emoji: '🔢', label: 'Type', v: [['ordre', 'Ordre libre'], ['ordrechrono', 'Ordre chronologique']] },
    { key: 'nombre', name: 'Devinette de nombre', emoji: '🎯', label: 'Règle', v: [['leplusproche', 'Le plus proche gagne'], ['justenombre', 'Nombre exact'], ['plusoumoins', 'Plus ou moins (seul)']] },
    { key: 'photos', name: 'Reconnaître une photo', emoji: '🔍', label: 'Type', v: [['photobebe', 'Photos de bébé'], ['devinequi', "Photos d'enfance"], ['photomystere', 'Photo mystère']] },
    { key: 'phrase', name: 'Deviner qui', emoji: '👉', label: 'Type', v: [['quiadit', 'Qui a dit ça ?'], ['quidenous', 'Qui de nous ?'], ['maries', 'Les mariés']] },
    { key: 'memory', name: 'Memory', emoji: '🖼️', label: 'Version', v: [['memorysoiree', 'Photos des invités'], ['memorygeant', 'Écran géant, tour à tour']] }
  ];
  FAMILIES.forEach((f) => f.v.forEach(([k, l]) => { const x = G.find((y) => y.key === k); if (x) { x.fam = f.key; x.vlabel = l; } }));
  const famOf = (x) => FAMILIES.find((f) => f.key === x.fam);


  /* « Comment ça marche » : affiché en haut de la fenêtre de réglage de chaque animation */
  const HOW = {
    wheel: 'Tu écris les cases de la roue (une par ligne : texte ; points). En direct, tu cliques sur « Lancer » : la roue tourne sur l\'écran géant et s\'arrête sur une case, tirée au hasard — toutes les cases ont la même chance. Un invité (tiré au hasard ou non) reçoit le résultat ; les points s\'ajoutent à son score. Les points peuvent être négatifs, et 0 = juste un défi ou un cadeau.',
    raffle: 'Tombola : chaque invité connecté a un numéro de billet. Tu écris la liste des lots dans l\'ordre ; à chaque clic sur « Tirer », un gagnant est tiré au hasard (jamais deux fois le même) et son nom s\'affiche avec le lot sur l\'écran géant. Les lots avec photo se règlent dans la carte « Lots ».',
    tournament: 'Tournoi : crée des équipes ou des joueurs, Animo fabrique les matchs (poules ou élimination directe). Tu saisis les scores, le tableau et le classement se mettent à jour sur l\'écran géant.',
    scoreboard: 'Tableau de marque : un grand panneau de score (deux équipes) projeté sur l\'écran, que tu fais évoluer avec les boutons + / − pendant un match.',
    predictions: 'Pronostics : les invités parient sur un résultat (ex. le vainqueur du quiz). Tu valides la bonne réponse à la fin et les bons pronostiqueurs gagnent des points.',
    finale: 'Finale : compte à rebours, puis podium avec le classement final et des confettis. À mettre en dernier dans le programme.',
    slot: 'Moment libre : l\'écran affiche ton message avec un décompte pendant que le DJ, un discours ou la danse prend la place d\'un jeu. En soirée automatique, la suite démarre toute seule à la fin du temps. Tu peux ajouter 5 minutes en direct.',
    break: 'Pause : décompte affiché sur tous les écrans (buffet, bar…). En soirée automatique, la suite démarre à la fin du décompte.',
    daily: 'Défi du jour : un défi affiché à tous (« fais un selfie avec un inconnu »). Chaque invité clique « J\'ai relevé le défi », tu valides et les points tombent.',
    survey: 'Sondage : une ou plusieurs questions, chacun vote sur son téléphone, tu montres les résultats en barres quand tu veux.',
    sponsors: 'Sponsors : affiche les logos et les messages de tes sponsors en plein écran.',
    'casino-roulette': 'Roulette : chacun mise des jetons (couleur, pair/impair, numéro) pendant le temps des mises, puis tu lances. Les gains sont payés tout de suite en jetons (jamais convertibles en argent).',
    'casino-blackjack': 'Blackjack : chaque joueur joue contre la banque (tirer / rester). 21 pour gagner, blackjack payé 3 pour 2.',
    'casino-coin': 'Pile ou face : mise sur pile ou face, résultat immédiat, gain = la mise.',
    'casino-hilo': 'Plus ou moins : une carte est tirée, on parie que la suivante sera plus haute ou plus basse.',
    'casino-dice': 'Dés : deux dés, on parie moins de 7, 7 pile ou plus de 7.',
    'casino-auction': 'Enchères : les invités enchérissent avec leurs jetons sur des lots ; le plus offrant remporte le lot quand le temps est écoulé.',
    'casino-rich': 'Classement des fortunes : affiche les portefeuilles de jetons les mieux garnis.',
    custom: 'Animation sur mesure : tu choisis la consigne, le type de réponse (écrire, choisir ou envoyer une photo) et comment les réponses s\'affichent en direct (post-its, liste, diaporama, histoire). Tu peux enchaîner plusieurs questions (import Excel/CSV possible).',
    predfree: 'Prédictions libres : chaque invité écrit ses prédictions sur son téléphone ; elles apparaissent en direct sur l\'écran comme des post-its.',
    story: 'Histoire collective : chacun ajoute un mot ou une phrase à son tour, et l\'histoire se construit en direct sur l\'écran.',
    wordcloud: 'Nuage de mots : une question, chacun répond en un mot ou deux depuis son téléphone. Les mots les plus cités grossissent en direct sur l\'écran.',
    qna: 'Questions du public : les invités posent leurs questions et votent pour celles des autres (👍). Tu valides (si l\'option est cochée), tu mets la question la plus votée à l\'écran, puis tu la marques « répondu ».',
    wordwall: 'Mur de messages modéré : les invités écrivent un message sur leur téléphone. Rien ne s\'affiche avant que tu l\'aies validé (boutons ✅ dans les contrôles, ou « Tout valider »). Tu peux effacer un message ou tout vider, et changer l\'affichage (post-its, liste, diaporama).',
    photovote: 'Chasse photo avec votes : tu donnes un thème, chacun envoie une photo, tu ouvres le vote (photos numérotées, vote anonyme, pas pour sa propre photo), puis le podium s\'affiche et les 3 meilleures photos gagnent des points.',
    openq: 'Question ouverte : tu poses une question (« Je n\'ai jamais… »), les réponses défilent avec le prénom de l\'auteur.',
    photochal: 'Défi photo : tu lances un défi, chacun envoie une photo depuis son téléphone, elles apparaissent sur l\'écran.'
  };
  ANIMS.forEach((a) => { if (HOW[a.key]) a.how = HOW[a.key]; });
  /* Explications « comment on joue » affichées sur l'écran et les téléphones avant chaque jeu (par mode, avec exceptions par jeu) */
  const GH_MODE = {
    choice: 'Une question apparaît avec plusieurs réponses.\nChoisis ta réponse sur ton téléphone avant la fin du chrono.\nBonne réponse = des points, et plus tu réponds vite, plus tu en gagnes !',
    order: 'Des éléments apparaissent dans le désordre.\nSur ton téléphone, touche-les dans le bon ordre avant la fin du chrono.\nPlus tu es juste et rapide, plus tu marques.',
    vote: 'Une question est posée à toute la salle.\nVote sur ton téléphone en touchant ta réponse (ou la personne choisie).\nLes résultats s\'affichent sur l\'écran géant.',
    number: 'Tu dois trouver un nombre.\nTape ta proposition sur ton téléphone.\nLe plus proche de la bonne valeur gagne des points.',
    submitvote: 'Chacun envoie sa proposition depuis son téléphone (réponse, photo ou dessin).\nEnsuite, tout le monde vote pour la meilleure.\nTu ne peux pas voter pour toi !',
    text: 'Une énigme s\'affiche sur l\'écran.\nTape ta réponse sur ton téléphone, le plus vite possible.\nLe premier à trouver gagne le plus de points.',
    perform: 'Un invité est tiré au sort et passe sur le devant de la scène.\nLes autres regardent, devinent ou votent selon le jeu.\nL\'animateur valide le résultat.',
    draw: 'Un invité dessine sur son téléphone, tout le monde voit le dessin en direct sur l\'écran géant.\nLes autres devinent en tapant leur réponse.\nPlus tu trouves vite, plus tu gagnes de points.',
    imposter: 'Chacun reçoit un mot secret sur son téléphone… sauf l\'imposteur, qui a un mot différent (ou aucun).\n1) Chacun donne UN mot d\'indice. 2) On débat à voix haute. 3) On vote pour désigner l\'imposteur.\nSi l\'imposteur est démasqué, ceux qui l\'ont trouvé gagnent des points ; sinon c\'est lui qui marque.',
    reflex: 'Un jeu de réflexes sur ton téléphone.\nSuis bien la consigne affichée sur l\'écran géant.\nLe plus rapide (ou le plus précis) gagne.',
    memory: 'Des cartes sont retournées face cachée.\nÀ ton tour, retrouve deux cartes identiques.\nLe joueur qui trouve le plus de paires gagne.',
    bingo: 'Tu as une grille de titres sur ton téléphone.\nQuand le DJ joue un morceau de ta grille, touche la case.\nPremier à compléter sa ligne ou sa grille : crie BINGO !',
    loto: 'Les boules de 1 à 90 sont tirées sur l\'écran géant.\nChoisis tes 15 numéros ou garde ceux du carton. Dès qu\'un numéro sort, touche-le sur ton carton.\nUne ligne : quine. Deux lignes : double quine. Trois lignes : carton plein. Touche alors le bouton rouge.',
    karaoke: 'Les paroles défilent sur l\'écran géant : chante !\nÀ la fin, le public applaudit — l\'applaudimètre donne la note.',
    chain: 'Chaque mot doit commencer par la dernière lettre du mot précédent.\nTape ton mot sur ton téléphone quand c\'est ton tour.\nPlus le mot est long, plus il rapporte.',
    bid: 'Un défi est annoncé. Mise des points pour le relever !\nLe plus offrant doit réaliser le défi.\nRéussi : il gagne sa mise. Raté : il la perd.',
    chairs: 'La musique joue, puis s\'arrête d\'un coup.\nAppuie vite sur ton téléphone pour t\'asseoir : il y a toujours une chaise de moins !\nLe dernier debout gagne.',
    duel: 'Deux invités sont tirés au sort et s\'affrontent en direct.\nLes autres encouragent et regardent l\'écran géant.',
    bomb: 'Une bombe passe de téléphone en téléphone.\nQuand tu la reçois, passe-la vite à quelqu\'un d\'autre !\nCelui qui la tient quand elle explose est éliminé.',
    petitbac: 'Une lettre est tirée au sort et des catégories s\'affichent.\nTrouve un mot par catégorie qui commence par cette lettre.\nUne réponse que personne d\'autre n\'a trouvée vaut double !',
    werewolf: 'Chacun découvre son rôle secret à son tour sur son téléphone (les autres ne voient rien).\nLa nuit, les loups dévorent quelqu\'un ; le jour, le village débat puis vote pour éliminer un suspect.\nLe village gagne s\'il élimine tous les loups.',
    escape: 'Chaque équipe reçoit une série d\'énigmes sur ses téléphones.\nRésolvez-les ensemble, dans l\'ordre.\nLa première équipe à s\'échapper gagne !',
    match: 'Une question, une réponse libre à taper.\nTu marques si quelqu\'un d\'autre a écrit la même chose que toi.\nPense comme les autres !',
    top5: 'Un sondage a été fait : à toi de deviner les réponses les plus citées.\nTape tes propositions sur ton téléphone.\nChaque réponse du top trouvée rapporte des points.',
    wordsearch: 'Une grille de lettres s\'affiche, avec des mots cachés.\nTape les mots que tu repères sur ton téléphone.\nChaque mot trouvé rapporte des points.',
    boxes: 'Un candidat est tiré au sort. Sa boîte cache une somme, comme toutes les autres.\nIl appelle quelqu\'un, discute avec lui, puis ouvre sa boîte ou en choisit une autre. Personne ne sait ce que contient la sienne.\nIl ouvre les boîtes une à une : chaque somme découverte disparaît de l\'échelle.\nDe temps en temps, le banquier appelle et propose de racheter la boîte. Prendre ou laisser ?\nLes autres conseillent sur leur téléphone.',
    fortune: 'Une phrase est cachée. Quand c\'est à toi, lance la roue : elle donne la valeur de ta lettre.\nChoisis une consonne. Si elle y est, tu gagnes des points et tu rejoues. Une voyelle s\'achète.\nTu as trouvé ? Donne la réponse : toi seul gardes ta cagnotte.\nAttention aux cases « Passe » et « Tout perdu » !',
    hangman: 'Un mot est caché. Quand c\'est à toi, touche une lettre sur ton téléphone avant la fin du décompte.\nBonne lettre : elle passe en vert et rapporte des points. Mauvaise lettre : elle passe en rouge et le dessin avance.\nTrouvez le mot avant que le bonhomme tombe à l\'eau !'
  };
  const GH_KEY = {
    imposteur: GH_MODE.imposter, menteur: 'Chacun reçoit le thème… sauf le menteur, qui ne le connaît pas !\n1) Chacun donne UN mot d\'indice. 2) On débat à voix haute. 3) On vote pour démasquer le menteur.\nLe menteur doit bluffer pour ne pas se faire repérer.',
    tupreferes: 'Un dilemme, deux choix : touche celui que tu préfères sur ton téléphone.\nOn découvre comment la salle se répartit. Pas de points, juste pour rire !',
    majorite: 'Une question, plusieurs choix : vote sur ton téléphone.\nTu gagnes des points si tu votes comme la majorité de la salle.\nLis bien la salle !',
    quidenous: 'Une question du genre « qui est le plus… ? ».\nVote pour l\'invité qui correspond le mieux, sur ton téléphone.\nL\'élu gagne des points (et la gloire).',
    quitteoudouble: 'Avant chaque question, tu choisis : jouer prudent ou tenter le quitte ou double !\nBonne réponse avec double : points doublés. Mauvaise réponse : tu perds ta mise.',
    vraifaux: 'Des affirmations s\'affichent en rafale.\nRéponds « Vrai » ou « Faux » sur ton téléphone, le plus vite possible.',
    plusoumoins: 'Un nombre mystère est caché.\nPropose un nombre : l\'appli te dit « plus grand » ou « plus petit ».\nLe premier à le trouver gagne !',
    justenombre: 'Seul le nombre EXACT rapporte gros.\nSi personne ne le trouve, le plus proche touche un lot de consolation.',
    bluff: 'Une question dont personne ne connaît la réponse.\n1) Invente une fausse réponse crédible sur ton téléphone. 2) Tout le monde vote pour la vraie.\nTu gagnes des points si on vote pour ta fausse réponse !',
    actionverite: 'Un invité est tiré au sort et choisit sur son téléphone : Action ou Vérité ?\nUne carte du type choisi s\'affiche sur l\'écran géant.\nIl relève le défi (ou répond sincèrement !). L\'animateur valide.',
    mime: 'Un invité reçoit un mot sur son téléphone et le mime, interdiction de parler !\nLes autres devinent à voix haute.\nL\'animateur valide quand le mot est trouvé.',
    motinterdit: 'Fais deviner le mot affiché sur ton téléphone SANS dire les mots interdits.\nLe public surveille et crie « Interdit ! » si tu te trompes.',
    tabous: 'Fais deviner le mot à ton équipe sans dire les mots tabous.\nL\'équipe adverse surveille et te stoppe si tu en dis un.',
    timesup: 'Trois manches avec les mêmes cartes :\n1) décris avec des phrases, 2) un seul mot, 3) mime seulement.\nÀ jouer par équipes : chaque carte trouvée rapporte un point à l\'équipe.',
    mimeequipes: 'Chaque équipe envoie un mimeur qui reçoit un mot sur son téléphone.\nSes coéquipiers devinent. L\'écran compte les points d\'équipe.',
    course: 'Des épreuves physiques ou rigolotes.\nLa première équipe qui réussit marque. L\'animateur désigne le gagnant.',
    tapotage: 'Quand le jeu démarre, tape sur ton écran le plus vite possible !\nChaque tape compte, jusqu\'à la fin du temps.',
    reflexe: 'Attends que l\'écran devienne VERT… puis tape le plus vite possible !\nSi tu tapes trop tôt, tu es éliminé.',
    chrono: 'Arrête le chrono pile sur le temps demandé, sans voir les secondes défiler.\nLe plus proche gagne.',
    emojis: 'Des émojis s\'affichent : ils cachent un film, une chanson ou une expression.\nTape ta réponse sur ton téléphone, le plus vite possible.',
    blindtest: 'Écoute le morceau et trouve le titre ou l\'artiste.\nAu buzzer : le premier qui buzze répond à voix haute.\nSinon : écris ta réponse sur ton téléphone.',
    photomystere: 'Une photo se dévoile peu à peu sur l\'écran.\nTape ce que tu vois dès que tu reconnais : plus tôt tu trouves, plus tu gagnes.',
    imageeclair: 'Une image apparaît une fraction de seconde seulement.\nTouche ensuite ce que tu as vu sur ton téléphone !',
    quiestce: 'Des indices tombent un par un.\nMoins il y en a quand tu réponds, plus tu gagnes de points : ose répondre tôt !',
    photobebe: 'Chaque invité ajoute une photo de bébé depuis son téléphone.\nEnsuite on devine : qui est ce bébé ?',
    devinequi: 'Des photos d\'enfance d\'invités s\'affichent.\nVote pour la personne que tu penses reconnaître.',
    maries: 'Une question est posée aux mariés (ou au couple).\nLes invités devinent leur réponse sur leur téléphone ; l\'animateur donne la vraie réponse.',
    mensonge: 'Un invité raconte une histoire : vraie ou inventée ?\nVote sur ton téléphone. À la fin, il dévoile la vérité.',
    quiadit: 'Une phrase est affichée : qui l\'a dite parmi les invités ?\nVote pour l\'auteur sur ton téléphone.',
    karaokebattle: 'Deux chanteurs s\'affrontent sur la même chanson.\nLe public vote sur son téléphone pour désigner le gagnant.',
    memorygeant: 'Un grand memory est projeté sur l\'écran géant.\nÀ ton tour, retourne deux cartes depuis ton téléphone et retrouve les paires.',
    memorysoiree: 'Un memory avec les photos des invités.\nÀ ton tour, retrouve deux cartes identiques.',
    dessincollectif: 'Tout le monde dessine le même thème sur son téléphone.\nLa fresque s\'affiche sur l\'écran géant, puis on vote pour le meilleur dessin.',
    defiphoto: 'Un défi photo est annoncé : prends la photo qui correspond avec ton téléphone.\nEnsuite tout le monde vote pour la meilleure.',
    morpion: 'Duel de morpion entre deux invités tirés au sort.\nIls jouent depuis leur téléphone, le plateau est sur l\'écran géant.',
    corde: 'Deux camps, une corde.\nDès le signal, tape le plus vite possible sur ton téléphone.\nLe premier camp qui tire la corde de son côté gagne la manche.',
    chevaux: 'Choisis ton cheval sur ton téléphone.\nPuis fais-le avancer : tape vite, ou réponds juste aux questions.\nTous ceux qui ont choisi le cheval gagnant marquent des points.',
    aligne4: 'Le but : aligner 4 jetons, en ligne, en colonne ou en diagonale.\nQuand c\'est à toi ou à ton camp, touche une colonne sur ton téléphone.\nEn duel, les autres misent sur le gagnant.',
    disparu: 'Regarde bien les images sur l\'écran.\nL\'une d\'elles disparaît : touche-la sur ton téléphone.\nUn seul essai, et le plus rapide gagne le plus.',
    commune: 'Des images sont sur l\'écran, d\'autres sur ton téléphone.\nUne seule est aux deux endroits : touche-la.\nSi tu te trompes, attends 2 secondes et recommence.',
    pfc: 'Deux invités sont tirés au sort.\nIls choisissent pierre, feuille ou ciseaux sur leur téléphone : le premier à 2 points gagne.',
    bataillecartes: 'Deux invités sont tirés au sort.\nChacun retourne une carte sur son téléphone : la plus forte marque le point.',
    navale: 'Deux camps s\'affrontent.\n1) Placez vos bateaux sur le téléphone, puis touchez OK.\n2) À votre tour, chacun vote une case : la plus votée est tirée.\nTouché : votre camp rejoue. Le premier qui coule toute la flotte d\'en face gagne.'
  };
  /* tous les jeux de questions peuvent se jouer au buzzer */
  G.forEach((g) => { if (!['text', 'choice'].includes(g.mode) || g.key === 'quitteoudouble' || g.key === 'intrus') return; const bz = (c) => !!c && c.rep === 'buzz'; g.cfg = Object.assign({ rep: 'tel' }, g.cfg); g.cfgf = [{ k: 'rep', l: 'Comment répondre', t: 'sel', o: [g.mode === 'text' ? 'Sans buzzer : chacun écrit sa réponse' : 'Sans buzzer : chacun choisit parmi les propositions', g.mode === 'text' ? 'Au buzzer : le premier répond à voix haute, tu valides' : 'Au buzzer, sans propositions : le premier répond à voix haute, tu valides'], v: ['tel', 'buzz'], re: 1 }].concat(g.cfgf, [{ k: 'ansSecs', l: 'Buzzer : une fois qu\'il a buzzé, secondes pour dire sa réponse', t: 'num', d: 10, when: bz }, { k: 'lock', l: 'Buzzer : après une erreur', t: 'sel', o: ['Seul le joueur est bloqué', 'Toute son équipe est bloquée'], v: ['player', 'team'], when: bz }, { k: 'malus', l: 'Buzzer : points perdus si c\'est faux', t: 'num', d: 0, when: bz }]); });
  G.forEach((g) => { g.how = GH_KEY[g.key] || GH_MODE[g.mode] || ''; });
  const GHA = {
    wheel: 'La roue va tourner sur l\'écran géant.\nElle s\'arrête sur une case tirée au hasard : un gain, un gage ou un défi !',
    raffle: 'Tombola ! Chaque invité connecté a un billet.\nÀ chaque tirage, un gagnant est tiré au hasard et son nom s\'affiche sur l\'écran avec son lot.',
    finale: 'Place au classement final et au podium !\nRegardez l\'écran géant.',
    slot: 'La machine à sous tourne sur l\'écran géant !\nUn invité tente sa chance : trois symboles identiques = jackpot.',
    daily: 'Un défi express pour toute la salle.\nSuis la consigne sur l\'écran et réponds sur ton téléphone.',
    survey: 'Un sondage express : réponds sur ton téléphone.\nLes résultats s\'affichent en direct sur l\'écran géant.',
    predictions: 'Pronostique le résultat sur ton téléphone avant que ça se joue.\nSi tu as vu juste, tu gagnes des points !',
    'casino-roulette': 'Mise des jetons sur un numéro, une couleur ou une série depuis ton téléphone.\nLa roulette tourne sur l\'écran géant : bonne chance !',
    'casino-blackjack': 'Bats le croupier au blackjack depuis ton téléphone.\nApproche-toi de 21 sans le dépasser. Tu peux demander une carte ou rester.',
    'casino-coin': 'Pile ou face ! Choisis ton côté et mise tes jetons.\nLa pièce est lancée sur l\'écran géant.',
    'casino-hilo': 'Une carte est tirée : la suivante sera-t-elle plus haute ou plus basse ?\nEnchaîne les bonnes réponses pour multiplier ta mise.',
    'casino-dice': 'Mise des jetons et devine le résultat des dés.\nLes dés sont lancés sur l\'écran géant.',
    'casino-auction': 'Un lot est mis aux enchères : surenchéris avec tes jetons depuis ton téléphone.\nLe plus offrant remporte le lot !',
    'casino-rich': 'Le jeu des plus riches : accumule un maximum de jetons.\nLe classement s\'affiche sur l\'écran géant.',
    custom: 'Une animation spéciale préparée pour la soirée.\nSuis les consignes affichées sur l\'écran et réponds sur ton téléphone.',
    predfree: 'Fais ton pronostic sur ton téléphone : choisis ton option ou écris ta réponse.\nLe résultat sera dévoilé plus tard.',
    story: 'Une histoire collective : chacun ajoute une phrase depuis son téléphone.\nLes phrases s\'enchaînent sur l\'écran géant.',
    wordcloud: 'Réponds en un mot ou deux sur ton téléphone.\nLes mots les plus cités grossissent sur l\'écran géant.',
    qna: 'Pose ta question depuis ton téléphone.\nVote pour celles des autres : la plus votée passe à l\'écran.',
    wordwall: 'Écris un message depuis ton téléphone.\nIl apparaîtra sur l\'écran géant après validation par l\'animateur.',
    openq: 'Une question ouverte : réponds librement sur ton téléphone.\nLes réponses s\'affichent sur l\'écran géant.',
    photovote: 'Un thème est annoncé : prends et envoie ta photo depuis ton téléphone.\nEnsuite, tout le monde vote (anonymement) pour la meilleure. Podium et points !',
    photochal: 'Un défi photo : prends la photo qui correspond au thème avec ton téléphone.\nElle s\'affiche sur l\'écran géant.'
  };
  ANIMS.forEach((a) => { if (GHA[a.key]) a.gh = GHA[a.key]; });
  ['casino-roulette', 'casino-blackjack', 'casino-coin', 'casino-hilo', 'casino-dice', 'custom', 'predfree', 'story', 'wordwall', 'wordcloud', 'qna'].forEach((k) => { const a = ANIMS.find((x) => x.key === k); if (!a) return; a.cfgf = (a.cfgf || []).slice(); const has = (n) => a.cfgf.some((f) => f.k === n);
    if (!has('nbRounds')) a.cfgf.push({ k: 'nbRounds', l: '🔢 Nombre de manches (1 = une seule)', t: 'num', d: 1 });
    if (!has('times')) a.cfgf.push({ k: 'times', l: '⏱ Temps manche par manche (s), ex : 90, 60, 45 — la dernière valeur se répète. Vide = pas de limite (tu arrêtes toi-même)', t: 'text', d: '' }); });


  /* sur tous les jeux et toutes les animations : interdit aux moins de 18 ans, avec d'autres jeux pour eux en même temps */
  G.concat(ANIMS).forEach((x) => { if (['break', 'slot'].includes(x.key)) return; x.cfgf = (x.cfgf || []).concat([
    { k: 'adult', l: 'Interdit aux moins de 18 ans', t: 'bool', re: 1, help: 'Les mineurs ne reçoivent rien de ce jeu sur leur téléphone et ne peuvent pas y participer. Attention : ils voient quand même l\'écran de la salle.' },
    { k: 'mineurs', l: 'Pendant ce temps, les moins de 18 ans font', t: 'sel', o: ['Des duels entre eux', 'Des petits jeux ensemble (vrai ou faux, emojis, calcul…)', 'Rien, ils attendent'], v: ['duels', 'jeux', 'rien'], when: (o) => !!o.adult }]); });
  /* les jeux montrés d'abord ; tous les autres sont dans « Tous les jeux » */
  const TOP = ['quiz', 'vraifaux', 'blindtest', 'corde', 'chevaux', 'loto', 'raffle', 'wheel', 'karaoke', 'mime', 'dessine', 'petitbac', 'tupreferes', 'quidenous', 'emojis', 'top5', 'chaises', 'actionverite', 'duel', 'break', 'finale'];
  /* thèmes d'un même quiz */
  const QUIZ = ['quiz', 'quizcine', 'quizgeo', 'quizsport', 'quizanimaux', 'quizhistoire', 'quizgourmand', 'quizscience'];
  const C = { TOP, QUIZ, FAMILIES, famOf, SPORTS, TEAMS, AVATARS, AV_CATS, THEMES, THEME_CATS, contrast, SOUNDS, EMOJI_CATS, CATS, GAMES: G, ANIMS, SCHEMAS: S, DUEL_KINDS, emojiImg };
  if (typeof module !== 'undefined') module.exports = C; else window.CATALOG = C;
})();


/* Animations « les invités répondent » : un seul formulaire clair, des modèles prêts à l'emploi. */
function guestAnims() {
  const PV = { key: 'photovote', name: 'Chasse photo avec votes', emoji: '📸', desc: 'Un thème, chacun envoie sa photo, puis tout le monde vote (anonymement) : podium et points pour les meilleures photos.', how: 'Tu donnes un thème (« la photo la plus drôle de la soirée »). Chacun envoie une photo depuis son téléphone. Quand tu cliques « Ouvrir le vote », les photos s\'affichent numérotées sur l\'écran et chacun vote pour une photo (pas la sienne). « Voir les résultats » affiche le podium et donne des points aux 3 premières (le 1er reçoit la valeur indiquée, le 2e la moitié, le 3e le tiers).', cfgf: [{ k: 'prompt', l: 'Le thème / défi photo', bank: 1, t: 'text', ph: 'La photo la plus drôle de la soirée' }, { k: 'pts', l: 'Points pour la photo gagnante', t: 'num', d: 30 }], cfg: { prompt: 'La photo la plus drôle de la soirée', pts: 30 } };
  const form = (o) => {
    const f = [];
    if (o.pickKind) f.push({ k: 'kind', l: '1. Que font les invités ?', t: 'chips', v: ['text', 'choice', 'photo'], o: ['✍️ Écrire', '🗳 Choisir', '📸 Photo'], ds: ['Un mot, une phrase…', 'Parmi tes propositions', 'Envoyer une photo'] });
    f.push({ k: 'prompt', l: (o.pickKind ? '2. ' : '1. ') + 'Question ou consigne (affichée sur l\'écran et les téléphones)', t: 'text', ph: o.ph });
    f.push({ k: 'questions', l: 'Plusieurs questions à la suite ? (facultatif)', t: 'qs', help: 'Importe un fichier Excel/CSV (colonne A = question, colonnes suivantes = choix) ou écris-les. Tu passes d\'une question à l\'autre en direct avec ▶. Laisse vide pour une seule question.' });
    f.push({ k: 'options', l: 'Les réponses possibles', t: 'area', ph: 'Oui\nNon\nPeut-être', help: 'Écris une réponse par ligne (10 maximum).', when: (c) => c.kind === 'choice' });
    if (o.layouts) f.push({ k: 'layout', l: 'Comment ça s\'affiche sur l\'écran ?', t: 'chips', v: o.layouts.map((x) => x[0]), o: o.layouts.map((x) => x[1]), ds: o.layouts.map((x) => x[2]), when: (c) => c.kind !== 'choice' });
    f.push({ k: 'max', l: o.maxl || 'Combien de réponses par invité ?', t: 'num', d: o.max, when: (c) => c.kind !== 'choice' });
    f.push({ k: 'anon', l: 'Afficher le prénom de l\'auteur', t: 'bool', inv: true, d: false });
    f.push({ k: 'mod', l: 'Je valide chaque réponse avant qu\'elle s\'affiche', t: 'bool', d: false });
    f.push({ k: 'label', l: 'Texte dans la case de saisie', t: 'text', ph: o.lab || 'Prédiction de {nom} : …', help: '{nom} est remplacé par le prénom de l\'invité.', adv: true, when: (c) => c.kind === 'text' || !c.kind });
    f.push({ k: 'chars', l: 'Longueur maximale d\'une réponse (caractères)', t: 'num', d: o.chars || 160, adv: true, when: (c) => c.kind === 'text' || !c.kind });
    return f;
  };
  const NP = [['notes', '🗒 Post-its', 'Notes colorées en vrac'], ['list', '📋 Liste', 'Une ligne par réponse'], ['slide', '🎞 Une par une', 'Diaporama avec l\'auteur'], ['cloud', '☁️ Nuage de mots', 'Les mots qui reviennent grossissent']];
  const mk = (key, name, emoji, desc, o, cfg) => ({ key, name, emoji, desc, guest: true, cfgf: form(o), cfg: Object.assign({ kind: 'text', layout: 'notes', max: o.max, chars: o.chars || 160, mod: false, anon: false, prompt: o.ph }, cfg || {}) });
  return [
    mk('custom', 'Animation sur mesure', '🧩', 'Invente ton propre jeu : les invités écrivent, choisissent ou envoient une photo, et tout s\'affiche en direct.', { pickKind: true, layouts: NP.concat([['story', '📖 Histoire', 'Les textes s\'enchaînent']]), max: 3, ph: 'Ex. : Ton souhait pour 2027' }),
    mk('predfree', 'Prédictions libres', '🔮', 'Les invités écrivent leur prédiction (« Prédiction de Vio : … ») : elle apparaît en direct comme un post-it.', { layouts: NP, max: 3, ph: 'Ta prédiction pour l\'année qui vient' }),
    mk('story', 'Histoire collective', '📖', 'Chacun ajoute un mot ou une phrase : l\'histoire se construit en direct sur l\'écran.', { max: 1, chars: 60, ph: 'Ajoute la suite de l\'histoire', lab: '{nom} : la suite…', maxl: 'Combien d\'ajouts par invité ?' }, { layout: 'story' }),
    mk('wordwall', 'Mur de messages (modéré)', '💬', 'Les invités envoient un message : tu le valides (✅) avant qu\'il apparaisse en direct sur l\'écran, en post-its.', { layouts: NP, max: 3, chars: 120, ph: 'Laisse un message pour la soirée !', lab: '{nom} : …' }, { mod: true }),
    mk('wordcloud', 'Nuage de mots', '☁️', 'Pose une question : les mots les plus cités grossissent en direct sur l\'écran (type Mentimeter).', { layouts: NP, max: 3, chars: 40, ph: 'En un mot : comment tu te sens ce soir ?', lab: '{nom} : un mot…' }, { layout: 'cloud', anon: false }),
    mk('qna', 'Questions du public', '🙋', 'Les invités posent des questions et votent pour les leurs : tu mets la plus votée à l\'écran (type Slido).', { max: 3, chars: 200, ph: 'Pose ta question à l\'animateur, aux mariés, au directeur…', lab: '{nom} : …', maxl: 'Combien de questions par invité ?' }, { mod: true }),
    mk('openq', 'Question ouverte', '❓', 'Pose une question (« Je n\'ai jamais… », « Ton meilleur souvenir… ») : les réponses défilent avec leur auteur.', { layouts: NP, max: 2, chars: 120, ph: 'Je n\'ai jamais…', lab: '{nom} : je n\'ai jamais…' }, { layout: 'slide' }),
    PV,
    mk('photochal', 'Défi photo libre', '📸', 'Les invités envoient une photo en réponse à ton défi : elles apparaissent en direct.', { layouts: [NP[0], NP[2]], max: 1, ph: 'Photo de ton plus beau sourire', maxl: 'Combien de photos par invité ?' }, { kind: 'photo' }),
  ];
}
