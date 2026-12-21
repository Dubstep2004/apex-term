// 25 оформлений APEX Term. «apex» — классическое (по умолчанию).
// ui — цвета интерфейса, term — цвета терминала (ANSI-палитра), style — форма элементов.
(function () {
  const P = (bg, fg, cur, sel, c) => {
    const k = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white', 'brightBlack', 'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite'];
    const t = { background: bg, foreground: fg, cursor: cur, cursorAccent: bg, selectionBackground: sel };
    if (c) c.forEach((v, i) => { t[k[i]] = v; });
    return t;
  };
  const U = (bg, bg2, bg3, panel, line, text, dim, acc, acc2, sel, extra) => ({ bg, bg2, bg3, panel, line, text, dim, acc, acc2, sel, ...(extra || {}) });

  window.THEMES_LIST = [
    { id: 'apex', name: 'APEX классика', dark: true,
      ui: U('#2b313d', '#343b49', '#3d4555', '#4a5366', '#5b6579', '#e9eef6', '#aab4c5', '#4aa3ff', '#2e73c2', '#5a6f95'),
      term: P('#2a2f3a', '#e6e6e6', '#ffffff', '#5a6f95') },
    { id: 'moba', name: 'Moba тёмная', dark: true,
      ui: U('#2d2d30', '#3c3c3f', '#45454a', '#55555b', '#66666d', '#f0f0f0', '#b8b8b8', '#58a6ff', '#3a6ea5', '#5a6a85'),
      term: P('#1e1e1e', '#e8e8e8', '#ffffff', '#3a5a8a', ['#000000', '#cd3131', '#0dbc79', '#e5e510', '#2472c8', '#bc3fbc', '#11a8cd', '#e5e5e5', '#666666', '#f14c4c', '#23d18b', '#f5f543', '#3b8eea', '#d670d6', '#29b8db', '#ffffff']) },
    { id: 'win11dark', name: 'Windows 11 тёмная', dark: true,
      ui: U('#202020', '#2b2b2b', '#323232', '#3b3b3b', '#454545', '#ffffff', '#a8a8a8', '#4cc2ff', '#0067c0', '#3d5a80'),
      term: P('#0c0c0c', '#cccccc', '#ffffff', '#264f78', ['#0c0c0c', '#c50f1f', '#13a10e', '#c19c00', '#0037da', '#881798', '#3a96dd', '#cccccc', '#767676', '#e74856', '#16c60c', '#f9f1a5', '#3b78ff', '#b4009e', '#61d6d6', '#f2f2f2']) },
    { id: 'win11light', name: 'Windows 11 светлая', dark: false,
      ui: U('#f3f3f3', '#ffffff', '#ebebeb', '#e0e0e0', '#d0d0d0', '#1a1a1a', '#5f5f5f', '#0067c0', '#0067c0', '#cce4f7'),
      term: P('#ffffff', '#1e1e1e', '#000000', '#add6ff', ['#000000', '#c50f1f', '#107c10', '#986f0b', '#0037da', '#881798', '#0e7490', '#bbbbbb', '#666666', '#e74856', '#16a34a', '#b45309', '#3b78ff', '#b4009e', '#0891b2', '#1e1e1e']) },
    { id: 'nord', name: 'Nord', dark: true,
      ui: U('#2e3440', '#3b4252', '#434c5e', '#4c566a', '#5a657c', '#eceff4', '#a6b0c3', '#88c0d0', '#5e81ac', '#4c6a8c'),
      term: P('#2e3440', '#d8dee9', '#d8dee9', '#434c5e', ['#3b4252', '#bf616a', '#a3be8c', '#ebcb8b', '#81a1c1', '#b48ead', '#88c0d0', '#e5e9f0', '#4c566a', '#bf616a', '#a3be8c', '#ebcb8b', '#81a1c1', '#b48ead', '#8fbcbb', '#eceff4']) },
    { id: 'dracula', name: 'Dracula', dark: true,
      ui: U('#282a36', '#303241', '#383a4a', '#44475a', '#555870', '#f8f8f2', '#b4b6c9', '#bd93f9', '#7b5cc4', '#5a4f8a'),
      term: P('#282a36', '#f8f8f2', '#f8f8f2', '#44475a', ['#21222c', '#ff5555', '#50fa7b', '#f1fa8c', '#bd93f9', '#ff79c6', '#8be9fd', '#f8f8f2', '#6272a4', '#ff6e6e', '#69ff94', '#ffffa5', '#d6acff', '#ff92df', '#a4ffff', '#ffffff']) },
    { id: 'monokai', name: 'Monokai', dark: true,
      ui: U('#272822', '#31322b', '#3a3b33', '#49483e', '#5a5a4e', '#f8f8f2', '#b8b8a8', '#a6e22e', '#6f9a1e', '#59584a'),
      term: P('#272822', '#f8f8f2', '#f8f8f0', '#49483e', ['#272822', '#f92672', '#a6e22e', '#f4bf75', '#66d9ef', '#ae81ff', '#a1efe4', '#f8f8f2', '#75715e', '#f92672', '#a6e22e', '#f4bf75', '#66d9ef', '#ae81ff', '#a1efe4', '#f9f8f5']) },
    { id: 'solardark', name: 'Solarized тёмная', dark: true,
      ui: U('#002b36', '#073642', '#0a4050', '#0e4a5c', '#1a5a6c', '#eee8d5', '#93a1a1', '#2aa198', '#268bd2', '#174f5e'),
      term: P('#002b36', '#93a1a1', '#93a1a1', '#073642', ['#073642', '#dc322f', '#859900', '#b58900', '#268bd2', '#d33682', '#2aa198', '#eee8d5', '#586e75', '#cb4b16', '#859900', '#b58900', '#268bd2', '#6c71c4', '#2aa198', '#fdf6e3']) },
    { id: 'solarlight', name: 'Solarized светлая', dark: false,
      ui: U('#fdf6e3', '#eee8d5', '#e6dfc8', '#ddd5bb', '#cfc6a8', '#073642', '#657b83', '#268bd2', '#268bd2', '#e0d7b8'),
      term: P('#fdf6e3', '#586e75', '#586e75', '#eee8d5', ['#073642', '#dc322f', '#859900', '#b58900', '#268bd2', '#d33682', '#2aa198', '#eee8d5', '#586e75', '#cb4b16', '#859900', '#b58900', '#268bd2', '#6c71c4', '#2aa198', '#002b36']) },
    { id: 'gruvdark', name: 'Gruvbox тёмная', dark: true,
      ui: U('#282828', '#32302f', '#3c3836', '#504945', '#665c54', '#ebdbb2', '#bdae93', '#fabd2f', '#d79921', '#5a4e3a'),
      term: P('#282828', '#ebdbb2', '#ebdbb2', '#504945', ['#282828', '#cc241d', '#98971a', '#d79921', '#458588', '#b16286', '#689d6a', '#a89984', '#928374', '#fb4934', '#b8bb26', '#fabd2f', '#83a598', '#d3869b', '#8ec07c', '#ebdbb2']) },
    { id: 'gruvlight', name: 'Gruvbox светлая', dark: false,
      ui: U('#fbf1c7', '#f2e5bc', '#ebdbb2', '#e0cfa3', '#d5c4a1', '#3c3836', '#665c54', '#af3a03', '#d65d0e', '#e8d6a6'),
      term: P('#fbf1c7', '#3c3836', '#3c3836', '#ebdbb2', ['#fbf1c7', '#cc241d', '#98971a', '#d79921', '#458588', '#b16286', '#689d6a', '#7c6f64', '#928374', '#9d0006', '#79740e', '#b57614', '#076678', '#8f3f71', '#427b58', '#3c3836']) },
    { id: 'onedark', name: 'One Dark', dark: true,
      ui: U('#21252b', '#282c34', '#2f343e', '#3a3f4b', '#4b5263', '#e6e9ef', '#9da5b4', '#61afef', '#4078c0', '#3e4a63'),
      term: P('#282c34', '#abb2bf', '#528bff', '#3e4451', ['#282c34', '#e06c75', '#98c379', '#e5c07b', '#61afef', '#c678dd', '#56b6c2', '#abb2bf', '#5c6370', '#e06c75', '#98c379', '#e5c07b', '#61afef', '#c678dd', '#56b6c2', '#ffffff']) },
    { id: 'tokyo', name: 'Tokyo Night', dark: true,
      ui: U('#1a1b26', '#1f2335', '#24283b', '#2f3549', '#3b4261', '#c0caf5', '#8a93bd', '#7aa2f7', '#3d59a1', '#33467c'),
      term: P('#1a1b26', '#c0caf5', '#c0caf5', '#33467c', ['#15161e', '#f7768e', '#9ece6a', '#e0af68', '#7aa2f7', '#bb9af7', '#7dcfff', '#a9b1d6', '#414868', '#f7768e', '#9ece6a', '#e0af68', '#7aa2f7', '#bb9af7', '#7dcfff', '#c0caf5']) },
    { id: 'mocha', name: 'Catppuccin Mocha', dark: true,
      ui: U('#1e1e2e', '#252537', '#2c2c40', '#363a4f', '#45475a', '#cdd6f4', '#a6adc8', '#cba6f7', '#8b68c9', '#45405e'),
      term: P('#1e1e2e', '#cdd6f4', '#f5e0dc', '#45475a', ['#45475a', '#f38ba8', '#a6e3a1', '#f9e2af', '#89b4fa', '#f5c2e7', '#94e2d5', '#bac2de', '#585b70', '#f38ba8', '#a6e3a1', '#f9e2af', '#89b4fa', '#f5c2e7', '#94e2d5', '#a6adc8']) },
    { id: 'latte', name: 'Catppuccin Latte', dark: false,
      ui: U('#eff1f5', '#e6e9ef', '#dce0e8', '#ccd0da', '#bcc0cc', '#4c4f69', '#6c6f85', '#8839ef', '#7287fd', '#d6d3f0'),
      term: P('#eff1f5', '#4c4f69', '#dc8a78', '#acb0be', ['#5c5f77', '#d20f39', '#40a02b', '#df8e1d', '#1e66f5', '#ea76cb', '#179299', '#acb0be', '#6c6f85', '#d20f39', '#40a02b', '#df8e1d', '#1e66f5', '#ea76cb', '#179299', '#bcc0cc']) },
    { id: 'ghdark', name: 'GitHub тёмная', dark: true,
      ui: U('#0d1117', '#161b22', '#1c2128', '#21262d', '#30363d', '#e6edf3', '#8b949e', '#58a6ff', '#1f6feb', '#1f3a5f'),
      term: P('#0d1117', '#e6edf3', '#2f81f7', '#264f78', ['#484f58', '#ff7b72', '#3fb950', '#d29922', '#58a6ff', '#bc8cff', '#39c5cf', '#b1bac4', '#6e7681', '#ffa198', '#56d364', '#e3b341', '#79c0ff', '#d2a8ff', '#56d4dd', '#ffffff']) },
    { id: 'ghlight', name: 'GitHub светлая', dark: false,
      ui: U('#ffffff', '#f6f8fa', '#eaeef2', '#e1e6eb', '#d0d7de', '#1f2328', '#656d76', '#0969da', '#0969da', '#ddf4ff'),
      term: P('#ffffff', '#1f2328', '#0969da', '#b6e3ff', ['#24292f', '#cf222e', '#116329', '#4d2d00', '#0969da', '#8250df', '#1b7c83', '#6e7781', '#57606a', '#a40e26', '#1a7f37', '#633c01', '#218bff', '#a475f9', '#3192aa', '#8c959f']) },
    { id: 'ocean', name: 'Material Ocean', dark: true,
      ui: U('#0f111a', '#141722', '#1a1c25', '#232637', '#2f3346', '#d8dee9', '#8f93a2', '#84ffff', '#3b8ea5', '#1f3a4f'),
      term: P('#0f111a', '#a6accd', '#ffcc00', '#2f3346', ['#090b10', '#f07178', '#c3e88d', '#ffcb6b', '#82aaff', '#c792ea', '#89ddff', '#a6accd', '#464b5d', '#f07178', '#c3e88d', '#ffcb6b', '#82aaff', '#c792ea', '#89ddff', '#ffffff']) },
    { id: 'cyber', name: 'Киберпанк', dark: true,
      ui: U('#0b0221', '#150535', '#1d0a45', '#2a0e5c', '#4a1a8a', '#f5f0ff', '#b39ddb', '#ff2a6d', '#05d9e8', '#3d1470', { glow: '0 0 8px rgba(255,42,109,.6)' }),
      term: P('#0b0221', '#05d9e8', '#ff2a6d', '#3d1470', ['#0b0221', '#ff2a6d', '#01ff89', '#fcee0c', '#05d9e8', '#d300c5', '#00f0ff', '#e0d4ff', '#5a4a7a', '#ff5c8a', '#5cffad', '#fff35c', '#5ce9f5', '#ff4fe5', '#7cf9ff', '#ffffff']) },
    { id: 'matrix', name: 'Матрица', dark: true,
      ui: U('#000a00', '#001400', '#001f00', '#002b00', '#0a4d0a', '#9dff9d', '#4caf50', '#00ff41', '#008f11', '#003b00'),
      term: P('#000000', '#00ff41', '#00ff41', '#003b00', ['#000000', '#008f11', '#00ff41', '#9dff00', '#00b33c', '#00cc66', '#33ff99', '#b3ffb3', '#003b00', '#00a000', '#66ff66', '#ccff66', '#33cc66', '#33ff99', '#99ffcc', '#e6ffe6']) },
    { id: 'ubuntu', name: 'Ubuntu', dark: true,
      ui: U('#2c001e', '#3a0a2b', '#481438', '#56214a', '#77216f', '#ffffff', '#d3b8c9', '#e95420', '#c34113', '#5e2750'),
      term: P('#300a24', '#ffffff', '#ffffff', '#5e2750', ['#2e3436', '#cc0000', '#4e9a06', '#c4a000', '#3465a4', '#75507b', '#06989a', '#d3d7cf', '#555753', '#ef2929', '#8ae234', '#fce94f', '#729fcf', '#ad7fa8', '#34e2e2', '#eeeeec']) },
    { id: 'amber', name: 'Ретро янтарь', dark: true,
      ui: U('#120c00', '#1c1300', '#261a00', '#332300', '#4d3500', '#ffb000', '#b37b00', '#ffb000', '#cc8a00', '#4d3500'),
      term: P('#0d0900', '#ffb000', '#ffcc00', '#4d3500', ['#0d0900', '#ff6a00', '#ffb000', '#ffd000', '#cc8a00', '#ff8c00', '#ffc040', '#ffd480', '#664400', '#ff8533', '#ffc233', '#ffe066', '#e6a100', '#ffa64d', '#ffd480', '#fff0cc']) },
    { id: 'midnight', name: 'Синяя полночь', dark: true,
      ui: U('#0a1a3a', '#0f2350', '#152c62', '#1c3878', '#2a4a94', '#e8f0ff', '#9fb4dc', '#22d3ff', '#0b63e5', '#1d4a9a'),
      term: P('#071330', '#dce8ff', '#22d3ff', '#1d4a9a', ['#071330', '#ff6b81', '#39ff6a', '#ffd166', '#4ea8ff', '#c792ea', '#22d3ff', '#dce8ff', '#4a5f8c', '#ff8da1', '#7dff9b', '#ffe08a', '#7fc1ff', '#ddb0ff', '#7fe8ff', '#ffffff']) },
    { id: 'rose', name: 'Розовый закат', dark: true,
      ui: U('#191724', '#1f1d2e', '#26233a', '#2f2b44', '#403d52', '#e0def4', '#908caa', '#eb6f92', '#c4a7e7', '#45324f'),
      term: P('#191724', '#e0def4', '#e0def4', '#403d52', ['#26233a', '#eb6f92', '#31748f', '#f6c177', '#9ccfd8', '#c4a7e7', '#ebbcba', '#e0def4', '#6e6a86', '#eb6f92', '#31748f', '#f6c177', '#9ccfd8', '#c4a7e7', '#ebbcba', '#e0def4']) },
    { id: 'forest', name: 'Лес (Everforest)', dark: true,
      ui: U('#2b3339', '#323c41', '#3a454a', '#445055', '#56635f', '#d3c6aa', '#9da9a0', '#a7c080', '#7a9a5a', '#4a5a48'),
      term: P('#2b3339', '#d3c6aa', '#d3c6aa', '#4a5a48', ['#4b565c', '#e67e80', '#a7c080', '#dbbc7f', '#7fbbb3', '#d699b6', '#83c092', '#d3c6aa', '#5c6a72', '#e67e80', '#a7c080', '#dbbc7f', '#7fbbb3', '#d699b6', '#83c092', '#fdf6e3']) }
  ];
  window.THEMES_BY_ID = Object.fromEntries(window.THEMES_LIST.map(t => [t.id, t]));

  // Применить оформление ко всему окну
  window.applyAppTheme = function (id, opts = {}) {
    const t = window.THEMES_BY_ID[id] || window.THEMES_BY_ID.apex;
    const r = document.documentElement.style;
    const u = { ...t.ui };
    if (opts.accent) { u.acc = opts.accent; u.acc2 = opts.accent; }
    for (const [k, v] of Object.entries(u)) if (typeof v === 'string' && !k.startsWith('glow')) r.setProperty('--' + k, v);
    r.setProperty('--term', t.term.background);
    const sh = (hex, p) => { const n = parseInt(hex.slice(1), 16); let R = n >> 16, G = n >> 8 & 255, B = n & 255; const f = v => Math.max(0, Math.min(255, Math.round(p < 0 ? v * (1 + p) : v + (255 - v) * p))); return '#' + [f(R), f(G), f(B)].map(x => x.toString(16).padStart(2, '0')).join(''); };
    r.setProperty('--input', t.dark ? sh(u.bg, -0.28) : '#ffffff');
    r.setProperty('--edge', t.dark ? sh(u.bg, -0.4) : sh(u.bg, -0.14));
    r.setProperty('--glow', u.glow || 'none');
    document.documentElement.classList.toggle('light', !t.dark);
    document.documentElement.dataset.theme = t.id;
    return t;
  };
})();
