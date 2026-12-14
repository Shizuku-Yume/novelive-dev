(() => {
  const LANGS = [['简体中文', '你好，欢迎来到 Novelive。'], ['繁體中文', '你好，歡迎來到 Novelive。'], ['English', 'Hello, and welcome to Novelive.'], ['日本語', 'こんにちは、Novelive へようこそ。']];
  const T = [
    { // 0 简体中文
      steps: ['界面语言', '创作还是只游玩'],
      hi: '欢迎使用 Novelive', langHint: '选择界面语言，随时可以在设置里改。',
      skip: '跳过引导', next: '继续', prev: '上一步',
      purpose: '创作还是只游玩', create: '创作', play: '只游玩',
      createDesc: '导入原文，由制作组改编为视觉小说。',
      playDesc: '导入作品包直接游玩，无需模型。'
    },
    { // 1 繁體中文
      steps: ['介面語言', '創作還是只遊玩'],
      hi: '歡迎使用 Novelive', langHint: '選擇介面語言，隨時可以在設定裡改。',
      skip: '略過引導', next: '繼續', prev: '上一步',
      purpose: '創作還是只遊玩', create: '創作', play: '只遊玩',
      createDesc: '匯入原文，由製作組改編為視覺小說。',
      playDesc: '匯入作品包直接遊玩，無需模型。'
    },
    { // 2 English
      steps: ['Language', 'Create or play'],
      hi: 'Welcome to Novelive', langHint: 'Pick a UI language — you can change it later in settings.',
      skip: 'Skip setup', next: 'Continue', prev: 'Back',
      purpose: 'Create or just play', create: 'Create', play: 'Play only',
      createDesc: 'Bring a novel and let the crew adapt it into a visual novel.',
      playDesc: 'Import a package and play right away. No model needed.'
    },
    { // 3 日本語
      steps: ['表示言語', '創作かプレイか'],
      hi: 'Novelive へようこそ', langHint: '表示言語を選んでください。設定でいつでも変更できます。',
      skip: 'ガイドをスキップ', next: '続ける', prev: '戻る',
      purpose: '創作しますか、プレイだけですか', create: '創作', play: 'プレイのみ',
      createDesc: '原文を取り込み、制作チームがビジュアルノベルに翻案します。',
      playDesc: '作品パッケージを取り込んですぐプレイ。モデルは不要です。'
    }
  ];
  const t = () => T[state.locale] || T[0];
  const frame = (step, body, foot) => `<style>
    .wl{flex:1;min-height:0;display:flex;flex-direction:column}
    .wl-wrap{flex:1;min-height:0;display:grid;place-items:center;place-content:center;gap:var(--space-6);padding:0 var(--space-6) var(--space-7);overflow:auto}
    .wl-brand{display:flex;justify-content:center}
    .wl-brand .brand{font-size:var(--text-28);gap:var(--space-3)}
    .wl-card{width:min(760px,94vw);padding:0;display:flex;flex-direction:column;max-height:calc(100vh - 220px)}
    .wl-steps{display:flex;align-items:center;font:500 var(--text-13) var(--font-body);color:var(--color-on-surface-variant);padding:var(--space-5) var(--space-6) var(--space-2)}
    .wl-steps>b{display:inline-flex;align-items:center;gap:var(--space-2);height:28px;padding:0 var(--space-px-6);white-space:nowrap;font-weight:500}
    .wl-steps>b.here{color:var(--color-on-surface);font-weight:600}
    .wl-steps .d{width:20px;height:20px;border-radius:50%;border:1px solid var(--hairline-strong);display:grid;place-items:center;font-size:var(--text-11);flex:none}
    .wl-steps>b.done .d{background:var(--color-surface-container-highest);border-color:var(--color-surface-container-highest);color:var(--color-on-surface)}
    .wl-steps>b.here .d{background:var(--color-primary);border-color:var(--color-primary);color:var(--color-on-primary)}
    .wl-steps>i{width:16px;height:1px;background:var(--hairline);flex:none}
    .wl-body{padding:var(--space-4) var(--space-6) var(--space-5);overflow:auto;display:grid;gap:var(--space-3);align-content:start}
    .wl-body h2{margin:0 0 var(--space-2);font-size:var(--text-24)}
    .wl-foot{display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--hairline);padding:var(--space-4) var(--space-6)}
    .wl-link{background:none;border:0;padding:0;font:400 var(--text-13) var(--font-body);color:var(--color-primary);cursor:pointer}
    .wl-link:hover{text-decoration:underline;text-underline-offset:3px}
    .wl-langs{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-3)}
    .wl-langs .wl-pick b{font-size:var(--text-18)}
    .wl-pick{display:grid;gap:var(--space-2);justify-items:start;align-content:start;text-align:start;padding:var(--space-4);border:1px solid var(--hairline);border-radius:var(--radius-inset);background:none;cursor:pointer;font:inherit;color:inherit;min-height:120px}
    .wl-pick:hover{background:var(--white-60);box-shadow:var(--shadow-glass)}
    .wl-pick.sel{box-shadow:inset 0 0 0 1px var(--color-primary),var(--shadow-glass);border-color:transparent}
    .wl-ped{width:56px;height:56px;border-radius:var(--radius-card);background:var(--surface-sunken);box-shadow:inset 0 0 0 1px var(--hairline);display:grid;place-items:center;color:var(--color-on-surface-variant)}
    @media(max-width:640px){.wl-langs{grid-template-columns:1fr}}
  </style><div class="wl"><div class="wl-wrap"><div class="wl-brand">${brand(56)}</div>
    <div class="card wl-card"><div class="wl-steps">${step}</div>
      <div class="wl-body">${body}</div><div class="wl-foot">${foot}</div>
    </div></div></div>`;
  const steps = now => t().steps.map((s, i) => `<b class="${i === now ? 'here' : i < now ? 'done' : ''}"><span class="d">${i < now ? icon('check', 11) : i + 1}</span>${h(s)}</b>`).join('<i></i>');
  function toLibrary(playOnly){
    state.playOnly=playOnly;
    trail.length=0;
    go('library-empty',{replace:true});
  }

  // --- 屏 1：界面语言 ---
  register('welcome', '欢迎 · 界面语言', () => frame(steps(0),
    `<h2>${h(t().hi)}</h2><p class="muted" style="margin:0 0 var(--space-2)">${h(t().langHint)}</p>
     <div class="wl-langs">${LANGS.map(([name, greet], i) =>
       `<button class="wl-pick${i === state.locale ? ' sel' : ''}" ${on(() => { state.locale = i; render() })}>
         <b>${h(name)}</b><span class="muted" style="font-size:var(--text-13)">${h(greet)}</span></button>`).join('')}</div>`,
    `<button class="wl-link" ${on(() => toLibrary(false))}>${h(t().skip)}</button>
     ${btn(t().next, 'arrow-right', () => go('welcome-purpose'), 'primary')}`),
    { full: true, escape: () => {} });

  // --- 屏 2：创作 / 只游玩 ---
  register('welcome-purpose', '欢迎 · 创作还是只游玩', () => frame(steps(1),
    `<h2>${h(t().purpose)}</h2>
     <div class="wl-langs">
       <button class="wl-pick" ${on(() => toLibrary(false))}><span class="wl-ped">${icon('pen-line', 24)}</span><b>${h(t().create)}</b><span class="muted">${h(t().createDesc)}</span></button>
       <button class="wl-pick" ${on(() => toLibrary(true))}><span class="wl-ped">${icon('package-open', 24)}</span><b>${h(t().play)}</b><span class="muted">${h(t().playDesc)}</span></button>
     </div>`,
    `<button class="wl-link" ${on(() => back('welcome'))}>${h(t().prev)}</button>`),
    { full: true, escape: () => back('welcome') });
})();
