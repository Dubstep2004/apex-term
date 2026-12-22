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
      term: P('#2b3339', '#d3c6aa', '#d3c6aa', '#4a5a48', ['#4b565c', '#e67e80', '#a7c080', '#dbbc7f', '#7fbbb3', '#d699b6', '#83c092', '#d3c6aa', '#5c6a72', '#e67e80', '#a7c080', '#dbbc7f', '#7fbbb3', '#d699b6', '#83c092', '#fdf6e3']) },
    // ---------- 1.3.0: ещё 25 оформлений ----------
    { id: 'ayudark', name: 'Ayu тёмная', dark: true,
      ui: U('#0b0e14', '#0f131a', '#131721', '#1a1f29', '#273040', '#e6e1cf', '#8a919e', '#ffb454', '#e6a33c', '#273747'),
      term: P('#0b0e14', '#bfbdb6', '#e6b450', '#273747', ['#11151c', '#ea6c73', '#7fd962', '#f9af4f', '#53bdfa', '#cda1fa', '#90e1c6', '#c7c7c7', '#686868', '#f07178', '#aad94c', '#ffb454', '#59c2ff', '#d2a6ff', '#95e6cb', '#ffffff']) },
    { id: 'ayulight', name: 'Ayu светлая', dark: false,
      ui: U('#fafafa', '#f3f4f5', '#e7eaed', '#dfe3e7', '#cfd5db', '#5c6166', '#8a9199', '#fa8d3e', '#f2ae49', '#fde6cf'),
      term: P('#fcfcfc', '#5c6166', '#ffaa33', '#d1e4f4', ['#000000', '#e65050', '#86b300', '#f2ae49', '#399ee6', '#a37acc', '#4cbf99', '#c7c7c7', '#686868', '#f07171', '#99bf4d', '#eba400', '#478acc', '#a37acc', '#4cbf99', '#5c6166']) },
    { id: 'nightowl', name: 'Night Owl', dark: true,
      ui: U('#011627', '#01111d', '#0b2942', '#13344f', '#1d3b53', '#d6deeb', '#7e97ac', '#82aaff', '#5f7e97', '#1d3b53'),
      term: P('#011627', '#d6deeb', '#80a4c2', '#1d3b53', ['#011627', '#ef5350', '#22da6e', '#addb67', '#82aaff', '#c792ea', '#21c7a8', '#ffffff', '#575656', '#ef5350', '#22da6e', '#ffeb95', '#82aaff', '#c792ea', '#7fdbca', '#ffffff']) },
    { id: 'palenight', name: 'Palenight', dark: true,
      ui: U('#292d3e', '#2f3344', '#34394f', '#3e4460', '#4e5579', '#c3cee3', '#8f95b2', '#c792ea', '#7e57c2', '#444267'),
      term: P('#292d3e', '#a6accd', '#ffcc00', '#444267', ['#292d3e', '#f07178', '#c3e88d', '#ffcb6b', '#82aaff', '#c792ea', '#89ddff', '#d0d0d0', '#434758', '#ff8b92', '#ddffa7', '#ffe585', '#9cc4ff', '#e1acff', '#a3f7ff', '#ffffff']) },
    { id: 'oceanic', name: 'Oceanic Next', dark: true,
      ui: U('#1b2b34', '#22333d', '#2a3b46', '#343d46', '#4f5b66', '#d8dee9', '#a7adba', '#6699cc', '#5fb3b3', '#3f4f5c'),
      term: P('#1b2b34', '#c0c5ce', '#c0c5ce', '#4f5b66', ['#343d46', '#ec5f67', '#99c794', '#fac863', '#6699cc', '#c594c5', '#5fb3b3', '#c0c5ce', '#65737e', '#ec5f67', '#99c794', '#fac863', '#6699cc', '#c594c5', '#5fb3b3', '#d8dee9']) },
    { id: 'synthwave', name: "Synthwave '84", dark: true, fx: 'neon', bg: 'linear-gradient(180deg,#2b213a 0%,#241b2f 55%,#3b1d4a 100%)',
      ui: U('#262335', '#241b2f', '#2e2440', '#3b2d52', '#5a3f7a', '#ffffff', '#b6a4d6', '#ff7edb', '#36f9f6', '#4a2f62', { glow: '0 0 10px rgba(255,126,219,.75)' }),
      term: P('#241b2f', '#f8f8f2', '#ff7edb', '#463465', ['#241b2f', '#fe4450', '#72f1b8', '#fede5d', '#03edf9', '#ff7edb', '#36f9f6', '#f8f8f2', '#614d85', '#fe4450', '#72f1b8', '#fff95d', '#03edf9', '#ff7edb', '#36f9f6', '#ffffff']) },
    { id: 'horizon', name: 'Horizon', dark: true,
      ui: U('#1c1e26', '#232530', '#2e303e', '#353747', '#474b5e', '#e0e0e0', '#9da0a8', '#e95678', '#fab795', '#3d3f52'),
      term: P('#1c1e26', '#d5d8da', '#e95678', '#2e303e', ['#16161c', '#e95678', '#29d398', '#fab795', '#26bbd9', '#ee64ac', '#59e1e3', '#d5d8da', '#5b5858', '#ec6a88', '#3fdaa4', '#fbc3a7', '#3fc4de', '#f075b5', '#6be4e6', '#ffffff']) },
    { id: 'kanagawa', name: 'Kanagawa', dark: true,
      ui: U('#1f1f28', '#2a2a37', '#363646', '#3f3f52', '#54546d', '#dcd7ba', '#9a9a8a', '#7e9cd8', '#957fb8', '#2d4f67'),
      term: P('#1f1f28', '#dcd7ba', '#c8c093', '#2d4f67', ['#16161d', '#c34043', '#76946a', '#c0a36e', '#7e9cd8', '#957fb8', '#6a9589', '#c8c093', '#727169', '#e82424', '#98bb6c', '#e6c384', '#7fb4ca', '#938aa9', '#7aa89f', '#dcd7ba']) },
    { id: 'nightfox', name: 'Nightfox', dark: true,
      ui: U('#192330', '#212e3f', '#29394f', '#2f4056', '#39506d', '#cdcecf', '#8a95a5', '#719cd6', '#63cdcf', '#2b3b51'),
      term: P('#192330', '#cdcecf', '#cdcecf', '#2b3b51', ['#393b44', '#c94f6d', '#81b29a', '#dbc074', '#719cd6', '#9d79d6', '#63cdcf', '#dfdfe0', '#575860', '#d16983', '#8ebaa4', '#e0c989', '#86abdc', '#baa1e2', '#7ad5d6', '#e4e4e5']) },
    { id: 'rosedawn', name: 'Розовый рассвет', dark: false,
      ui: U('#faf4ed', '#fffaf3', '#f2e9e1', '#ebe0d6', '#dfdad9', '#575279', '#797593', '#d7827e', '#b4637a', '#f2dcd6'),
      term: P('#faf4ed', '#575279', '#575279', '#dfdad9', ['#f2e9e1', '#b4637a', '#286983', '#ea9d34', '#56949f', '#907aa9', '#d7827e', '#575279', '#9893a5', '#b4637a', '#286983', '#ea9d34', '#56949f', '#907aa9', '#d7827e', '#575279']) },
    { id: 'forestlight', name: 'Лес светлая', dark: false,
      ui: U('#fdf6e3', '#f4f0d9', '#efebd4', '#e6e2cc', '#d8d3ba', '#5c6a72', '#829181', '#8da101', '#35a77c', '#e5dfc5'),
      term: P('#fdf6e3', '#5c6a72', '#5c6a72', '#e6e2cc', ['#5c6a72', '#f85552', '#8da101', '#dfa000', '#3a94c5', '#df69ba', '#35a77c', '#dfddc8', '#829181', '#f85552', '#8da101', '#dfa000', '#3a94c5', '#df69ba', '#35a77c', '#5c6a72']) },
    { id: 'snow', name: 'Nord светлая', dark: false,
      ui: U('#eceff4', '#e5e9f0', '#d8dee9', '#ccd3df', '#c0c8d6', '#2e3440', '#4c566a', '#5e81ac', '#81a1c1', '#d1dceb'),
      term: P('#eceff4', '#2e3440', '#5e81ac', '#d8dee9', ['#3b4252', '#bf616a', '#5a8a47', '#c08b1f', '#5e81ac', '#9e6a9a', '#3e8a94', '#d8dee9', '#4c566a', '#bf616a', '#a3be8c', '#d08770', '#81a1c1', '#b48ead', '#88c0d0', '#2e3440']) },
    { id: 'sepia', name: 'Бумага (сепия)', dark: false,
      ui: U('#f4ecd8', '#efe4c9', '#e6dabb', '#dccfad', '#cbbd99', '#433422', '#7a6a52', '#8b5a2b', '#a0522d', '#e2d3b0'),
      term: P('#f6eedb', '#433422', '#8b5a2b', '#e2d3b0', ['#433422', '#a33b2b', '#566c2a', '#9a6b14', '#2f5d7c', '#7c3f6e', '#2e7268', '#d9cbb0', '#7a6a52', '#c0493a', '#6d8436', '#b8861c', '#3d77a0', '#9a4f88', '#3a8f83', '#2a1f12']) },
    { id: 'contrast', name: 'Высокий контраст', dark: true,
      ui: U('#000000', '#0a0a0a', '#141414', '#1f1f1f', '#ffffff', '#ffffff', '#ffff00', '#ffff00', '#00ffff', '#1a3a5f'),
      term: P('#000000', '#ffffff', '#ffff00', '#0050a0', ['#000000', '#ff3b3b', '#00ff00', '#ffff00', '#3b8eff', '#ff3bff', '#00ffff', '#ffffff', '#808080', '#ff6b6b', '#6bff6b', '#ffff6b', '#6baeff', '#ff6bff', '#6bffff', '#ffffff']) },
    { id: 'glassblue', name: 'Стекло синее', dark: true, fx: 'glass', bg: 'radial-gradient(circle at 15% 20%,#1f6feb 0%,transparent 45%),radial-gradient(circle at 85% 80%,#00c6ff 0%,transparent 40%),linear-gradient(135deg,#0a1a3c,#071228)',
      ui: U('#0d2147', '#13295a', '#1a3470', '#24438a', '#3b5fa8', '#eef5ff', '#a9c3ec', '#4cc9ff', '#1f6feb', '#2a4f8f'),
      term: P('#081733', '#e6f0ff', '#4cc9ff', '#2a4f8f', ['#081733', '#ff6b81', '#3ddc84', '#ffd166', '#4ea8ff', '#c792ea', '#4cc9ff', '#e6f0ff', '#4a5f8c', '#ff8da1', '#7dff9b', '#ffe08a', '#7fc1ff', '#ddb0ff', '#9be6ff', '#ffffff']) },
    { id: 'glasspurple', name: 'Стекло фиолетовое', dark: true, fx: 'glass', bg: 'radial-gradient(circle at 20% 25%,#8b5cf6 0%,transparent 45%),radial-gradient(circle at 80% 75%,#ec4899 0%,transparent 40%),linear-gradient(135deg,#1e0f3a,#120826)',
      ui: U('#211340', '#2a1852', '#341f63', '#42297a', '#5b3a9c', '#f5f0ff', '#c8b4ee', '#c084fc', '#8b5cf6', '#4b2c86'),
      term: P('#170c30', '#f1e9ff', '#f0abfc', '#4b2c86', ['#170c30', '#fb7185', '#4ade80', '#fde047', '#818cf8', '#e879f9', '#67e8f9', '#f1e9ff', '#5b4a86', '#fda4af', '#86efac', '#fef08a', '#a5b4fc', '#f0abfc', '#a5f3fc', '#ffffff']) },
    { id: 'aurora', name: 'Северное сияние', dark: true, fx: 'gradient', bg: 'linear-gradient(160deg,#03111f 0%,#062a35 40%,#0b3b2e 70%,#1b1440 100%)',
      ui: U('#071a26', '#0a2432', '#0e2e3e', '#133a4c', '#1f5468', '#e6fff7', '#8fc9b8', '#2dd4bf', '#a78bfa', '#16465a'),
      term: P('#051520', '#dffcf3', '#2dd4bf', '#16465a', ['#051520', '#f87171', '#34d399', '#fbbf24', '#60a5fa', '#a78bfa', '#2dd4bf', '#dffcf3', '#3b6b7a', '#fca5a5', '#6ee7b7', '#fcd34d', '#93c5fd', '#c4b5fd', '#5eead4', '#ffffff']) },
    { id: 'coffee', name: 'Кофе', dark: true,
      ui: U('#2b211c', '#342822', '#3d2f28', '#4a3a31', '#634e42', '#f2e6d9', '#bfa792', '#d4a373', '#a47148', '#5a4335'),
      term: P('#241b17', '#ecdfd0', '#d4a373', '#5a4335', ['#241b17', '#d16a5a', '#9cb47c', '#e0b15b', '#7d9bbf', '#b78ab0', '#80b3a8', '#ecdfd0', '#6e5a4d', '#e08a7c', '#b5cb98', '#ecc57a', '#9db6d4', '#cfa6c8', '#9ccbc0', '#fff8ef']) },
    { id: 'sakura', name: 'Сакура', dark: false,
      ui: U('#fff5f7', '#ffffff', '#ffe8ee', '#ffdbe4', '#f5c2d0', '#4a2b36', '#8a6170', '#e0457b', '#f472b6', '#ffd6e2'),
      term: P('#fffafb', '#4a2b36', '#e0457b', '#ffd6e2', ['#4a2b36', '#d6336c', '#2f9e44', '#e67700', '#1c7ed6', '#ae3ec9', '#0c8599', '#f1dbe2', '#8a6170', '#f06595', '#40c057', '#fd7e14', '#339af0', '#cc5de8', '#15aabf', '#2b1720']) },
    { id: 'mint', name: 'Мята', dark: false,
      ui: U('#f0fbf7', '#ffffff', '#e1f5ee', '#cfeee3', '#b4e0d0', '#1f3d36', '#55786e', '#10b981', '#059669', '#c9f0e2'),
      term: P('#f7fdfb', '#1f3d36', '#059669', '#c9f0e2', ['#1f3d36', '#dc2626', '#059669', '#b45309', '#2563eb', '#9333ea', '#0d9488', '#d1e7df', '#55786e', '#ef4444', '#10b981', '#d97706', '#3b82f6', '#a855f7', '#14b8a6', '#0b241f']) },
    { id: 'deep', name: 'Глубокий океан', dark: true,
      ui: U('#06111f', '#0a1829', '#0e2034', '#132a44', '#1d3d61', '#d4e7ff', '#7c9cc2', '#00b4d8', '#0077b6', '#123a5e'),
      term: P('#040d18', '#cfe4ff', '#00b4d8', '#123a5e', ['#040d18', '#ff6b6b', '#2ec4b6', '#ffd166', '#4dabf7', '#b197fc', '#00b4d8', '#cfe4ff', '#3f5a7a', '#ff8787', '#63e6be', '#ffe066', '#74c0fc', '#d0bfff', '#66d9e8', '#ffffff']) },
    { id: 'carbon', name: 'Карбон', dark: true,
      ui: U('#161616', '#1e1e1e', '#262626', '#2f2f2f', '#3d3d3d', '#f4f4f4', '#a8a8a8', '#78a9ff', '#4589ff', '#393939'),
      term: P('#121212', '#f2f4f8', '#78a9ff', '#393939', ['#121212', '#fa4d56', '#42be65', '#f1c21b', '#78a9ff', '#be95ff', '#3ddbd9', '#dde1e6', '#6f6f6f', '#ff8389', '#6fdc8c', '#fddc69', '#a6c8ff', '#d4bbff', '#82cfff', '#ffffff']) },
    { id: 'lava', name: 'Лава', dark: true, fx: 'neon',
      ui: U('#170a0a', '#200d0d', '#2a1111', '#381616', '#5c1f1f', '#ffe9e3', '#d39a8c', '#ff4d2e', '#ff8c1a', '#4a1a14', { glow: '0 0 10px rgba(255,77,46,.7)' }),
      term: P('#120707', '#ffe1d9', '#ff6a3d', '#4a1a14', ['#120707', '#ff4d2e', '#9bd36a', '#ffb020', '#5aa9ff', '#ff6fb5', '#46d1c6', '#ffe1d9', '#6b3a32', '#ff7a5c', '#b7e48f', '#ffc95c', '#8cc4ff', '#ff9ccd', '#7ce3da', '#ffffff']) },
    { id: 'arctic', name: 'Арктика', dark: false,
      ui: U('#eef6fb', '#ffffff', '#e1eef7', '#d2e5f2', '#b9d4e7', '#14324a', '#4f6d84', '#0ea5e9', '#0284c7', '#cfe8f7'),
      term: P('#f7fbfe', '#14324a', '#0284c7', '#cfe8f7', ['#14324a', '#dc2626', '#16a34a', '#ca8a04', '#0284c7', '#7c3aed', '#0891b2', '#cbdde9', '#4f6d84', '#ef4444', '#22c55e', '#eab308', '#0ea5e9', '#8b5cf6', '#06b6d4', '#0b1f2e']) },
    { id: 'royal', name: 'Королевский', dark: true, fx: 'gradient', bg: 'linear-gradient(160deg,#0b1533 0%,#121f4a 60%,#1a1436 100%)',
      ui: U('#0e1a3d', '#13214b', '#192a5c', '#22356f', '#344a8f', '#fbf6e9', '#c9bfa0', '#e2b84a', '#c9972b', '#2a3f7a'),
      term: P('#0a1430', '#f5ecd5', '#e2b84a', '#2a3f7a', ['#0a1430', '#e86b6b', '#7bc47f', '#e2b84a', '#6e9cff', '#c38fff', '#5fc9c9', '#f5ecd5', '#4a5a8a', '#ff8e8e', '#9ad99d', '#f2cf73', '#94b6ff', '#d6adff', '#86dede', '#ffffff']) },
    // ---- 1.4: сезонные оформления ----
    { id: 'newyear', name: 'Новогоднее', dark: true, season: 'winter', anim: 'snow', fx: 'gradient', bg: 'linear-gradient(170deg,#0b1d3a 0%,#123060 55%,#2a0f2a 100%)',
      ui: U('#0f2244', '#142a52', '#1a3463', '#22427a', '#335895', '#f4f8ff', '#b9c8e4', '#e8c45a', '#c8382f', '#2b4c86'),
      term: P('#0b1a33', '#eaf2ff', '#e8c45a', '#2b4c86', ['#0b1a33', '#ef5350', '#66bb6a', '#e8c45a', '#64b5f6', '#ce93d8', '#4dd0e1', '#eaf2ff', '#4a5f86', '#ff7a72', '#8fd694', '#f3d77e', '#90caf9', '#e1b6ea', '#80deea', '#ffffff']) },
    { id: 'autumn', name: 'Осенний', dark: true, season: 'autumn', anim: 'leaves',
      ui: U('#2b211b', '#352820', '#3f3026', '#4d3a2d', '#5f4836', '#f6ead9', '#cbb69b', '#f08a24', '#c2561a', '#6b4a2f'),
      term: P('#241b16', '#f3e4cf', '#f08a24', '#5e4128', ['#241b16', '#e0533b', '#a7b04a', '#f0b429', '#d98c4a', '#c46b8a', '#8fb39a', '#f3e4cf', '#6e5643', '#f2735b', '#c3cc66', '#ffd060', '#f0a565', '#dd8aa6', '#a9cdb4', '#fff6e8']) },
    { id: 'spring', name: 'Весенний', dark: false, season: 'spring', anim: 'petals',
      ui: U('#f3faf2', '#ffffff', '#e8f4e6', '#d9ecd5', '#c3dfbe', '#1f3322', '#5b7560', '#3fa34d', '#e26d9b', '#cdebc8'),
      term: P('#fbfffa', '#1f3322', '#3fa34d', '#d7f0d2', ['#1f3322', '#d9435f', '#2f8f3a', '#a07c00', '#2f6fbf', '#b04c9b', '#1f8f8f', '#c8d8c5', '#5b7560', '#ec5f7a', '#3fa34d', '#c69a00', '#4a8be0', '#c96bb5', '#2aa8a8', '#0f1f12']) },
    { id: 'summer', name: 'Летний', dark: false, season: 'summer', anim: 'bubbles',
      ui: U('#eef8fd', '#ffffff', '#e2f1fa', '#cfe7f5', '#b5d8ee', '#0f2d40', '#4d6d82', '#ff9f1c', '#0096c7', '#cfe9f7'),
      term: P('#f8fdff', '#0f2d40', '#ff9f1c', '#cfe9f7', ['#0f2d40', '#e63946', '#2a9d8f', '#e09b00', '#0077b6', '#9b5de5', '#00a6c0', '#c4d9e4', '#4d6d82', '#ff5d6a', '#38b2a3', '#ffb703', '#0096c7', '#b388eb', '#00c2de', '#06141d']) },
    { id: 'halloween', name: 'Хэллоуин', dark: true, season: 'halloween', anim: 'embers', fx: 'neon',
      ui: U('#1b1222', '#22172b', '#2a1d35', '#362644', '#4a3460', '#f7ecff', '#bba6cf', '#ff7518', '#8e44ad', '#3d2a52', { glow: '0 0 10px rgba(255,117,24,.55)' }),
      term: P('#140d1a', '#f3e6ff', '#ff7518', '#3d2a52', ['#140d1a', '#ff4d4d', '#7bd389', '#ff9a3c', '#9b7bff', '#d16bff', '#5fd3d3', '#f3e6ff', '#5a4670', '#ff7070', '#9be7a6', '#ffb366', '#b8a1ff', '#e39bff', '#8ae6e6', '#ffffff']) }
  ];

  // ===== 1.5.29: ещё 30 оформлений (фильтр «Новые») =====
  {
    const THEME_U = U, THEME_P = P;
    const NEW30 = [...(() => { const U = THEME_U, P = THEME_P; return [
  { id: 'aurora', name: 'APEX Аврора', dark: true, fx: 'glass', bg: 'radial-gradient(circle at 12% 18%,#13c29a 0%,transparent 40%),radial-gradient(circle at 88% 22%,#7c4dff 0%,transparent 42%),radial-gradient(circle at 50% 100%,#00b4d8 0%,transparent 45%),linear-gradient(160deg,#071a24,#0b1030)',
    ui: U('#0e1b2a', '#132338', '#182c45', '#1f3858', '#2c4c72', '#eaf6ff', '#9fb9d3', '#2ee6b6', '#7c4dff', '#1f4e6b', { glow: '0 0 10px rgba(46,230,182,.55)' }),
    term: P('#0b1624', '#dff3ff', '#2ee6b6', '#1f4e6b', ['#0b1624','#ff5c8a','#2ee6b6','#ffd166','#5aa9ff','#b388ff','#3ee0f0','#dff3ff','#4b6584','#ff7aa2','#5cf2c8','#ffe08a','#7fbfff','#c8a6ff','#7ff0ff','#ffffff']) },
  { id: 'graphite', name: 'APEX Графит', dark: true,
    ui: U('#1f2023', '#27292d', '#2f3136', '#393c42', '#4a4e56', '#ececec', '#a3a7ae', '#ff9a3c', '#e3722a', '#4a3a2a'),
    term: P('#1b1c1f', '#e4e4e4', '#ff9a3c', '#4a3a2a', ['#1b1c1f','#ef5b5b','#8cc265','#e5c07b','#5fa8ff','#c678dd','#56b6c2','#dcdcdc','#5c6370','#ff7070','#a5d97f','#f0d08a','#7fbaff','#d48ae6','#6fcad6','#ffffff']) },
  { id: 'ocean', name: 'APEX Океан', dark: true, fx: 'gradient', bg: 'linear-gradient(180deg,#06213a 0%,#08304f 55%,#0a3d5f 100%)',
    ui: U('#0a2740', '#0d304e', '#113a5c', '#16476f', '#21608f', '#e6f4ff', '#94b8d6', '#29b6f6', '#0288d1', '#14507a'),
    term: P('#071d31', '#dceeff', '#29b6f6', '#14507a', ['#071d31','#ff6b6b','#4cd99a','#ffd36e','#4fb3ff','#c792ea','#29d3f6','#dceeff','#46627d','#ff8787','#6ee7b0','#ffe08f','#79c6ff','#d8aaff','#6ee3fb','#ffffff']) },
  { id: 'matrix', name: 'APEX Матрица', dark: true, fx: 'neon', bg: 'linear-gradient(180deg,#000a03,#00140a)',
    ui: U('#020c06', '#05160c', '#0a2014', '#0f2c1c', '#1b4d2f', '#c8ffd9', '#6fbf8c', '#39ff88', '#00c853', '#0f3d22', { glow: '0 0 9px rgba(57,255,136,.65)' }),
    term: P('#010a04', '#b9ffcf', '#39ff88', '#0f3d22', ['#010a04','#ff5f5f','#39ff88','#d7ff5f','#5fd7ff','#d787ff','#5fffd7','#b9ffcf','#2e6b45','#ff8787','#6dffaa','#e4ff8a','#87e1ff','#e1a8ff','#87ffe4','#ffffff']) },
]; })(), ...(() => {
  const U = THEME_U, P = THEME_P;
  const hx = h => [1,3,5].map(i => parseInt(h.slice(i, i + 2), 16));
  const toH = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, p) => { const x = hx(a), y = hx(b); return toH(x.map((v, i) => v + (y[i] - v) * p)); };
  const mk = (id, name, dark, bg, text, acc, acc2, o = {}) => {
    const step = dark ? '#ffffff' : '#000000';
    const ui = U(bg, mix(bg, step, .05), mix(bg, step, .09), mix(bg, step, .14), mix(bg, step, .24), text, mix(text, bg, .38), acc, acc2, mix(bg, acc, .35), o.glow ? { glow: o.glow } : undefined);
    const tb = o.termBg || mix(bg, dark ? '#000000' : '#ffffff', dark ? .18 : .4);
    const red = o.red || (dark ? '#ff6b6b' : '#c62828'), grn = o.green || (dark ? '#5fd38d' : '#2e7d32'), yel = o.yellow || (dark ? '#ffd166' : '#a86b00'), blu = o.blue || (dark ? '#6cb6ff' : '#1565c0'), mag = o.mag || (dark ? '#d291ff' : '#8e24aa'), cy = o.cyan || (dark ? '#5ee0e6' : '#00838f');
    const term = P(tb, o.termFg || text, acc, mix(tb, acc, .35), [tb, red, grn, yel, blu, mag, cy, text, mix(text, tb, .55), mix(red, '#ffffff', .2), mix(grn, '#ffffff', .2), mix(yel, '#ffffff', .2), mix(blu, '#ffffff', .2), mix(mag, '#ffffff', .2), mix(cy, '#ffffff', .2), dark ? '#ffffff' : '#000000']);
    return { id, name, dark, fx: o.fx, bg: o.bg, ui, term };
  };
  return [
    mk('sakura', 'Цветение', true, '#2a1f2b', '#fbe9f1', '#ff8fb8', '#c2577f', { fx: 'gradient', bg: 'linear-gradient(160deg,#2a1f2b,#3a2236)' }),
    mk('sunset', 'Закат', true, '#2b1a2e', '#ffeef0', '#ff8a4c', '#e0457b', { fx: 'gradient', bg: 'linear-gradient(180deg,#3b1d3f 0%,#5a2a3a 60%,#7a3b2a 100%)' }),
    mk('lava', 'Магма', true, '#1a0d0a', '#ffe6dc', '#ff5a1f', '#ffb21a', { fx: 'neon', glow: '0 0 10px rgba(255,90,31,.7)' }),
    mk('forest', 'Лес', true, '#1c2620', '#e8f2e6', '#7cc576', '#4e8f4b'),
    mk('desert', 'Пустыня', false, '#f4ead8', '#3b2f1e', '#c27a2c', '#9a5b1a'),
    mk('ice', 'Лёд', false, '#eef6fb', '#16324a', '#2a9fd6', '#1a6fa8'),
    mk('midnight', 'Полночь', true, '#12142b', '#e6e8ff', '#7b8cff', '#5059d6'),
    mk('coffee', 'Капучино', true, '#2a211c', '#f3e6da', '#d29a5c', '#a3703c'),
    mk('lavender', 'Лаванда', false, '#f3effa', '#2e2540', '#8a63d2', '#6a45b0'),
    mk('mint', 'Мятный день', false, '#edf8f3', '#173a2c', '#1fae7a', '#148a60'),
    mk('cyberpunk', 'Неон-город', true, '#0f0b1a', '#fff6b0', '#fcee0a', '#ff2a8a', { fx: 'neon', glow: '0 0 9px rgba(252,238,10,.6)', termFg: '#fff6c8' }),
    mk('amber', 'Ретро-терминал', true, '#140d02', '#ffb347', '#ffb000', '#cc7a00', { termFg: '#ffb347', green: '#ffcc66', blue: '#ffa94d', cyan: '#ffd28a' }),
    mk('cosmos', 'Космос', true, '#0d0b22', '#ece9ff', '#9d7bff', '#4fc3f7', { fx: 'glass', bg: 'radial-gradient(circle at 20% 20%,#5b3cc4 0%,transparent 40%),radial-gradient(circle at 80% 70%,#1e88e5 0%,transparent 40%),radial-gradient(circle at 60% 10%,#ff6ec7 0%,transparent 25%),linear-gradient(135deg,#0b0820,#060414)' }),
    mk('emerald', 'Изумруд', true, '#0b2019', '#e3fff4', '#2ee59d', '#10b981', { fx: 'glass', bg: 'radial-gradient(circle at 15% 25%,#10b981 0%,transparent 45%),radial-gradient(circle at 85% 80%,#0ea5e9 0%,transparent 40%),linear-gradient(135deg,#06281e,#041611)' }),
    mk('ruby', 'Рубин', true, '#220c12', '#ffe8ee', '#ff3d6e', '#c2185b'),
    mk('sunny', 'Солнце', false, '#fff8e6', '#3a2a00', '#f59e0b', '#d97706'),
    mk('paper', 'Бумага', false, '#f5efe3', '#2b2622', '#7a5c3a', '#5e4428', { termBg: '#fbf7ef' }),
    mk('steel', 'Сталь', true, '#263038', '#e6edf3', '#7fb2d9', '#4f86b0'),
    mk('pinkneon', 'Розовый неон', true, '#1a0b1d', '#ffe6fb', '#ff4fd8', '#9b5cff', { fx: 'neon', glow: '0 0 10px rgba(255,79,216,.7)' }),
    mk('northsea', 'Северное море', true, '#10262b', '#e1f7f6', '#36c5bd', '#1f8f8a'),
    mk('volcano', 'Вулкан', true, '#1c0f0f', '#ffe9e1', '#ff6a3d', '#ffa23d', { fx: 'gradient', bg: 'linear-gradient(180deg,#120808 0%,#2a1010 55%,#4a1a0c 100%)' }),
    mk('arctic', 'Полярный день', false, '#f7fbff', '#10243a', '#3b82f6', '#1d4ed8'),
    mk('tokyo', 'Ночной Токио', true, '#1a1b26', '#c0caf5', '#7aa2f7', '#bb9af7', { red: '#f7768e', green: '#9ece6a', yellow: '#e0af68', blue: '#7aa2f7', mag: '#bb9af7', cyan: '#7dcfff' }),
    mk('mono', 'Монохром', true, '#111111', '#f2f2f2', '#ffffff', '#bbbbbb', { red: '#dddddd', green: '#ffffff', yellow: '#cccccc', blue: '#eeeeee', mag: '#bbbbbb', cyan: '#e5e5e5' }),
    mk('gold', 'Чёрное золото', true, '#121010', '#f6ecd6', '#d4af37', '#a8862a', { glow: '0 0 8px rgba(212,175,55,.5)' }),
    mk('berry', 'Ягода', true, '#231428', '#f7e8ff', '#c56cf0', '#ff5e8a', { fx: 'gradient', bg: 'linear-gradient(160deg,#231428,#33183a)' }),
  ];
})()];
    NEW30.push(...(() => {
  const U = THEME_U, P = THEME_P;
  const hx = h => [1,3,5].map(i => parseInt(h.slice(i, i + 2), 16));
  const toH = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, p) => { const x = hx(a), y = hx(b); return toH(x.map((v, i) => v + (y[i] - v) * p)); };
  const mk = (id, name, dark, bg, text, acc, acc2, o = {}) => {
    const step = dark ? '#ffffff' : '#000000';
    const ui = U(bg, mix(bg, step, .05), mix(bg, step, .09), mix(bg, step, .14), mix(bg, step, .24), text, mix(text, bg, .38), acc, acc2, mix(bg, acc, .35), o.glow ? { glow: o.glow } : undefined);
    const tb = o.termBg || mix(bg, dark ? '#000000' : '#ffffff', dark ? .18 : .4);
    const red = o.red || (dark ? '#ff6b6b' : '#c62828'), grn = o.green || (dark ? '#5fd38d' : '#2e7d32'), yel = o.yellow || (dark ? '#ffd166' : '#a86b00'), blu = o.blue || (dark ? '#6cb6ff' : '#1565c0'), mag = o.mag || (dark ? '#d291ff' : '#8e24aa'), cy = o.cyan || (dark ? '#5ee0e6' : '#00838f');
    const term = P(tb, o.termFg || text, acc, mix(tb, acc, .35), [tb, red, grn, yel, blu, mag, cy, text, mix(text, tb, .55), mix(red, '#ffffff', .2), mix(grn, '#ffffff', .2), mix(yel, '#ffffff', .2), mix(blu, '#ffffff', .2), mix(mag, '#ffffff', .2), mix(cy, '#ffffff', .2), dark ? '#ffffff' : '#000000']);
    return { id, name, dark, fx: o.fx, bg: o.bg, ui, term };
  };
  return [
    mk('galaxy', 'Галактика', true, '#0c0a1f', '#efeaff', '#a78bfa', '#f472b6', { fx: 'glass', bg: 'radial-gradient(circle at 25% 30%,#7c3aed 0%,transparent 38%),radial-gradient(circle at 75% 25%,#db2777 0%,transparent 35%),radial-gradient(circle at 60% 85%,#2563eb 0%,transparent 40%),linear-gradient(135deg,#080616,#0d0a24)' }),
    mk('peach', 'Персик', false, '#fff1ea', '#3a2318', '#ff7a59', '#e0603f'),
    mk('ocean-glass', 'Морское стекло', true, '#082a33', '#e2fbff', '#22d3ee', '#06b6d4', { fx: 'glass', bg: 'radial-gradient(circle at 20% 20%,#0891b2 0%,transparent 45%),radial-gradient(circle at 80% 80%,#14b8a6 0%,transparent 40%),linear-gradient(135deg,#052129,#03161c)' }),
    mk('wine', 'Вино', true, '#1f0d14', '#fbe7ee', '#c2185b', '#8e1046', { fx: 'gradient', bg: 'linear-gradient(170deg,#1f0d14,#3a0f22)' }),
    mk('sky', 'Небо', false, '#eaf4ff', '#12304f', '#3b9cff', '#1e6fd9', { fx: 'gradient', bg: 'linear-gradient(180deg,#dbeeff 0%,#f3f9ff 100%)' }),
    mk('olive', 'Олива', true, '#1f2419', '#eef2e2', '#a3c15a', '#7a9a3a'),
    mk('neon-blue', 'Синий неон', true, '#050b1f', '#e2edff', '#2f7bff', '#00e5ff', { fx: 'neon', glow: '0 0 10px rgba(47,123,255,.75)' }),
    mk('caramel', 'Карамель', true, '#24180e', '#ffeedd', '#f0a04b', '#c97a2a', { fx: 'gradient', bg: 'linear-gradient(170deg,#24180e,#3a2412)' }),
    mk('snow', 'Снег', false, '#fbfcfe', '#1d2433', '#6b7cff', '#4b5bdc'),
    mk('jungle', 'Джунгли', true, '#0b1f14', '#e4fbe9', '#4ade80', '#16a34a', { fx: 'glass', bg: 'radial-gradient(circle at 15% 80%,#15803d 0%,transparent 45%),radial-gradient(circle at 85% 15%,#65a30d 0%,transparent 40%),linear-gradient(135deg,#06170e,#0b2416)' }),
    mk('plum', 'Слива', true, '#1d1226', '#f3e8ff', '#b07cff', '#7b4fd1'),
    mk('acid', 'Кислота', true, '#0b0f05', '#f1ffd6', '#c6ff00', '#76ff03', { fx: 'neon', glow: '0 0 10px rgba(198,255,0,.65)' }),
    mk('sand-dark', 'Тёмный песок', true, '#25211b', '#f2eadc', '#e2b86b', '#b98d3e'),
    mk('rose-gold', 'Розовое золото', true, '#211a1c', '#fbeeee', '#e8a598', '#c67b6e', { glow: '0 0 8px rgba(232,165,152,.45)' }),
    mk('terminal-green', 'Классический зелёный', true, '#000000', '#33ff66', '#33ff66', '#1fbf4a', { termFg: '#33ff66', blue: '#33ccff', cyan: '#66ffcc' }),
  ];
})());
    NEW30.forEach(t => { t.isNew = true; delete t.custom; t.id = 'n-' + t.id; });
    window.THEMES_LIST.push(...NEW30);
  }
  window.THEME_U = U; window.THEME_P = P;
  window.registerThemes = function (list) {
    window.THEMES_LIST = window.THEMES_LIST.filter(t => !t.custom).concat(list || []);
    window.THEMES_BY_ID = Object.fromEntries(window.THEMES_LIST.map(t => [t.id, t]));
  };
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
    document.documentElement.dataset.fx = t.fx || '';
    r.setProperty('--bgimg', t.bgImage ? `url("${t.bgImage}") center/cover no-repeat, ${t.bg || t.ui.bg}` : (t.bg || 'none'));
    if (t.bgImage) document.documentElement.dataset.fx = t.fx || 'glass';
    document.documentElement.dataset.themeAnim = t.anim || '';
    if (window.fxAnimApply) window.fxAnimApply();
    return t;
  };
})();
