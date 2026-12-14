(()=>{
  const copy=[
    {title:'书库',crew:roles,headline:'接上模型，制作组就能开工',ready:'制作组已就位',hint:'只想游玩？导入作品包就能开始，无需模型。',configure:'前往模型设置',create:'新建作品',install:'导入作品包'},
    {title:'書庫',crew:['製片','資料員','編劇','審稿','導演','畫師','美術監修'],headline:'接上模型，製作組就能開工',ready:'製作組已就位',hint:'只想遊玩？匯入作品包就能開始，無需模型。',configure:'前往模型設定',create:'新建作品',install:'匯入作品包'},
    {title:'Library',crew:['Producer','Researcher','Writer','Editor','Director','Artist','Art director'],headline:'Connect a model to get the crew started',ready:'Your crew is ready',hint:'Just want to play? Import a package. No model needed.',configure:'Model settings',create:'New work',install:'Import package'},
    {title:'ライブラリ',crew:['プロデューサー','資料担当','脚本家','校閲','監督','絵師','美術監修'],headline:'モデルを接続して制作を始めましょう',ready:'制作チームの準備ができました',hint:'プレイだけなら、モデルは不要です。作品パッケージを取り込んですぐに始められます。',configure:'モデル設定へ',create:'新しい作品',install:'パッケージを取り込む'}
  ];
  register('library-empty','书库 · 空',()=>{
    const t=copy[state.locale], ready=state.configured;
    const create=ready?()=>go('import'):()=>openModelSetup(false);
    return t1({title:t.title,body:`<style>
      .first-library{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100%;padding-bottom:clamp(128px,25vh,264px);text-align:center}
      .first-crew{display:flex;align-items:start;justify-content:center;gap:clamp(var(--space-3),1.2vw,var(--space-5));margin-bottom:var(--space-6)}
      .first-crew>div{display:grid;justify-items:center;gap:var(--space-3);min-width:64px;font-size:var(--text-12);color:var(--color-on-surface-variant)}
      .first-crew .avatar{background:var(--surface-sunken);box-shadow:var(--shadow-chip)}
      .first-crew img{object-position:50% 40%}
      .first-library h2{font-size:var(--text-22)}
      .first-library p{margin-top:var(--space-2);color:var(--color-on-surface-variant)}
      .first-library .line{margin-top:var(--space-5)}
    </style><section class="first-library">
      <div class="first-crew">${t.crew.map((name,i)=>`<div>${av(i,64)}${name}</div>`).join('')}</div>
      <h2>${ready?t.ready:t.headline}</h2>${ready?'':`<p>${t.hint}</p>`}
      <div class="line">${btn(ready?t.create:t.configure,ready?'plus':'settings',create,state.playOnly?'':'primary')}${btn(t.install,'package-open',()=>go('install'),state.playOnly?'primary':'')}</div>
    </section>`});
  });
})();
