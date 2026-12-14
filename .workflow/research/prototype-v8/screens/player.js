// 舞台只消费可玩发布。进度属于作品（安装版按安装身份和版本分开），偏好全局共享。
(() => {
  const spoken = line => !line.directive;
  const speaker = line => line.alias || line.w;
  const speech = line => line.marks?.length ? scriptSpeech(line, book) : h(line.t);
  const playable = c => !!(c?.publication?.published && c.publication.playable && c.publication.publicationId && c.sceneData.some(s => s.lines.some(spoken)));
  window.publishScript = (chapter, scenes) => {
    const w = currentWork();
    if (w.installed || !w.chapters.includes(chapter) || chapter.referenceOnly || !playable(chapter)) return false;
    const old = chapter.sceneData;
    if (old.length !== scenes.length) return false;
    // Only reuse the release when its scene and sentence identities still match.
    const dependencies = chapter.dependencies.filter(d => !d.directiveId);
    for (const [i, sc] of scenes.entries()) {
      if (old[i].sceneId !== sc.sceneId) return false;
      const before = old[i].lines.filter(spoken);
      let j = 0;
      for (const line of sc.lines) {
        if (!line.directive) {
          const prior = before[j++];
          if (!prior || prior.lineId !== line.lineId || prior.w !== line.w || !line.t.trim()) return false;
          continue;
        }
        const { name } = line.directive;
        if (name === 'move' || name === 'hide') continue;
        if (!w.assets.get(line.assetId)?.image) return false;
        const target = name === 'bg' ? { locationId: line.assetId.split(':')[0] }
          : { characterId: line.actor, outfitId: 'standing', ...(name === 'face' ? { expressionId: line.assetId } : {}) };
        dependencies.push({ ...target, sceneId: sc.sceneId, directiveId: line.lineId, assetId: line.assetId, stepId: 'paint', required: true });
      }
      if (j !== before.length) return false;
    }
    chapter.dependencies = dependencies;
    chapter.sceneData = old.map((sc, i) => ({ ...sc, lines: structuredClone(scenes[i].lines) }));
    const chapterRevision = (chapter.chapterRevision ?? chapter.publication.chapterRevision) + 1;
    const publicationId = crypto.randomUUID();
    chapter.chapterRevision = chapterRevision;
    chapter.publication = { ...chapter.publication, publicationId, chapterRevision };
    const review = pending(w.workId).find(item => item.kind === 'creation' && item.stage === 'play' && item.chapterId === chapter.chapterId);
    if (review) { review.publicationId = publicationId; review.revision++; }
    window.dispatchEvent(new CustomEvent('chapter.changed', { detail: {
      workId: w.workId, chapterId: chapter.chapterId, publicationId, chapterRevision, reason: 'text'
    } }));
    return true;
  };

  let book, progress, trial, gate, chapters, current, sheet = '', mode = '', hidden = false, timer, typing, editing;
  const creator = () => !book.installed;
  const directory = () => book.chapters.filter(included);
  const prefs = () => state.playerDefaults;
  const key = pos => JSON.stringify([pos.chapterId, pos.sceneId, pos.lineId]);
  const place = p => `第 ${p.ch + 1} 章 · 第 ${p.si + 1} 场 · 第 ${p.at + 1} 句`;
  const chName = n => `第 ${n + 1} 章 · ${chapters[n].name}`;
  const allowed = n => (!trial || n === 0) && playable(chapters[n]);
  let pages = new Map();
  const seeded = new WeakSet();
  function page(ch) {
    if (!allowed(ch)) return [];
    const c = chapters[ch];
    if (!pages.has(c)) {
      const pts = [];
      c.sceneData.forEach((sc, si) => {
        const staged = sc.lines.some(l => l.directive);
        let at = 0, frame;
        for (const line of sc.lines) {
          if (line.directive) { frame = null; continue; }
          // Commands change the frame of following sentences, never the reading cursor.
          if (staged && !frame) frame = scriptLayers(sc, line);
          const position = { chapterId: c.chapterId, sceneId: sc.sceneId, lineId: line.lineId };
          pts.push({ ch, si, at: at++, i: pts.length, sc, frame, line, position, key: key(position), publication: c.publication });
        }
      });
      pages.set(c, pts);
    }
    return pages.get(c);
  }
  function resolve(pos, resume = false) {
    const pts = page(chapters.findIndex(c => c.chapterId === pos?.chapterId));
    if (pos && pts.length) {
      const exact = pts.find(p => (!pos.sceneId || p.position.sceneId === pos.sceneId) && (!pos.lineId || p.position.lineId === pos.lineId));
      if (exact || resume) return exact || pts[0];
    }
    if (resume) return page(chapters.findIndex((_, i) => allowed(i)))[0];
  }
  function remember(p) {
    if (!p) { current = null; return; }
    if (p.position.chapterId !== current?.position.chapterId) activateWork(book, p.position.chapterId);
    current = p;
    state.scene = p.si;
    progress.mainline = p.position;
    progress.read.add(p.key);
    if (!progress.log.length || key(progress.log.at(-1)) !== p.key) progress.log.push(p.position);
  }
  function pause() { clearTimeout(timer); mode = ''; }
  function tick() {
    clearTimeout(timer);
    if (!mode) return;
    const speed = prefs().autoPlaySpeedMultiplier;
    const per = prefs().textMillisecondsPerCharacter;
    let duration = current.line.t.length * (per + 80 / speed);
    for (const mark of current.line.marks || []) {
      if (mark.name === 'wait') duration += 1000 * mark.argument;
      if (mark.name === 'speed') duration += per * (mark.to - mark.from) * (1 / mark.argument - 1);
    }
    timer = setTimeout(() => {
      if (!$('.stage[data-pl]') || !$('#chat').hidden) return pause();
      advance(1, true);
    }, mode === '自动' ? duration : 150);
  }
  function toggle(m) { mode === m ? pause() : mode = m; paint(); tick(); }
  function advance(d, auto) {
    if (!auto) pause();
    const pts = page(current.ch), next = pts[current.i + d];
    if (!next && d > 0) return show('本章结束');
    if (!next) return paint();
    if (mode === '跳过已读' && !progress.read.has(next.key)) pause();
    remember(next); paint(true); tick();
  }
  function show(s) {
    pause(); sheet = s; hidden = false; editing = null; paint();
    if (s === '回看记录') { const el = $('.pl-pane'); el.scrollTop = el.scrollHeight; }
  }
  function jump(p) {
    if (!p) return toast('这个位置尚不可玩');
    remember(p);
    if (trial) gate = trialGate();
    show('');
  }
  function jumpTo(ch, si) {
    if (trial && ch !== 0) return toast('首章试玩只包含第一章');
    if (!allowed(ch)) return toast(book.installed ? '本章仅收录目录' : '本章尚未发布可玩内容');
    jump(si ? page(ch).find(p => p.si === si) : page(ch)[0]);
  }
  function leave(target) {
    pause(); sheet = ''; hidden = false;
    if (document.fullscreenElement) document.exitFullscreen();
    if (target === 'script') return go(target);
    if (trail.at(-1)?.id === target) back(target);
    else go(target, { replace: true });
  }
  const exit = () => leave(creator() ? 'studio' : 'library');
  function toScript() { state.scriptLineId = current.line.lineId; state.scene = current.si; leave('script'); }
  function ask(role = 0, layer) {
    const { position, publication, sc, line } = current;
    const focus = { chapterId: position.chapterId, sceneId: position.sceneId, sentenceId: line.lineId,
      ...(layer ? { kind: 'asset', id: layer.assetId, assetId: layer.assetId, contentRef: layer.image, objectRevision: layer.revision }
        : { kind: 'sentence', id: line.lineId, contentRef: publication.publicationId, objectRevision: publication.chapterRevision }) };
    const context = `${place(current)} · ${sc.name} · ${layer ? layer.label : `「${line.t}」`}`;
    show(''); openChat({ role, context, focus });
  }
  function display(p) {
    const layers = [], { sc, line, frame } = p;
    const actors = frame?.actors || sc.actors;
    let background = frame?.bg || sc.art, cg = line.art, face = line.f;
    for (const dep of chapters[p.ch].dependencies) {
      if (dep.sceneId !== sc.sceneId) continue;
      const asset = book.assets?.get(dep.assetId);
      if (!asset?.image) continue;
      let label;
      if (dep.locationId) {
        if (frame?.bgAssetId ? frame.bgAssetId !== dep.assetId : dep.directiveId) continue;
        background = asset.image; label = `背景 · ${sc.name}`;
      } else if (dep.characterId) {
        const actor = actors.find(a => a.characterId === dep.characterId);
        if (!actor) continue;
        const expression = (actor.faceAssetId || actor.expressionId) === dep.assetId;
        if (!expression && actor.assetId !== dep.assetId) continue;
        const name = actor.name || characters.find(([, id]) => id === actor.characterId)?.[0];
        if (expression && name === line.w) face = asset.image;
        label = `${expression ? '表情' : '立绘'} · ${name || '出场人物'}`;
      } else {
        // 场级插图随旁白出现，不遮住开场对白的背景。
        if (!line.art && (line.w || frame?.bgAssetId)) continue;
        cg = asset.image; label = `剧情插图 · ${sc.name}`;
      }
      if (!layers.some(l => l.assetId === dep.assetId)) layers.push({ assetId: dep.assetId, image: asset.image, revision: asset.revision, label });
    }
    return { background, cg, face, layers, actors, art: cg || background };
  }
  function snapshot(p) {
    const { background, cg, layers, art, face, actors } = display(p);
    return { ...p.position, workId: book.workId, installId: book.installId, version: book.version,
      place: place(p), art, face, publicationId: p.publication.publicationId,
      snapshot: structuredClone({ position: p.position, stage: { background, cg, sprites: actors, layers, face,
        text: { speaker: speaker(p.line), content: p.line.t, marks: p.line.marks, type: p.line.type } }, active: [{ restore: 'restart-text' }] }) };
  }
  function refreshProgress() {
    const rebuild = s => {
      const p = resolve(s);
      if (!p) { progress.legacy.push(s); return false; }
      Object.assign(s, snapshot(p)); return true;
    };
    if (progress.quick && !rebuild(progress.quick)) progress.quick = null;
    progress.saves = progress.saves.filter(rebuild);
    for (const k of progress.read) {
      const [chapterId, sceneId, lineId] = JSON.parse(k);
      if (!resolve({ chapterId, sceneId, lineId })) progress.read.delete(k);
    }
    progress.log = progress.log.filter(pos => resolve(pos));
    if (progress.mainline) progress.mainline = resolve(progress.mainline, true)?.position ?? null;
  }
  window.migrateInstallProgress = (oldWork, newWork) => {
    if (!oldWork.installed || !newWork.installed || oldWork.workId !== newWork.workId) return newWork.progress;
    const previous = { book, chapters, progress, trial, pages };
    try {
      book = newWork; chapters = directory(); trial = false; pages = new Map();
      progress = structuredClone(oldWork.progress);
      refreshProgress();
      newWork.progress = progress;
      progressStore.set(workKey(newWork), progress);
    } finally {
      ({ book, chapters, progress, trial, pages } = previous);
    }
    return newWork.progress;
  };
  function changed({ type, detail }) {
    if (detail.workId !== currentWork().workId || currentWork().installed) return;
    const mounted = !!$('.stage[data-pl]');
    if (!mounted || currentWork() !== book) {
      book = currentWork(); chapters = directory(); progress = book.progress; trial = false; pages.clear(); current = null;
    }
    const old = current, pts = old && pages.get(chapters[old.ch]);
    let affected;
    if (type === 'chapter.changed') {
      const c = chapters.find(c => c.chapterId === detail.chapterId);
      if (!playable(c) || c.publication.publicationId !== detail.publicationId) return;
      if (old && old.position.chapterId === detail.chapterId && old.publication.publicationId === detail.publicationId) return;
      pages.delete(c); affected = old?.position.chapterId === detail.chapterId;
    } else {
      const asset = book.assets?.get(detail.assetId);
      if (!asset || asset.image !== detail.activeRef || (detail.revision != null && asset.revision !== detail.revision)) return;
      affected = old && detail.chapterIds.includes(old.position.chapterId) && display(old).layers.some(l => l.assetId === detail.assetId);
    }
    const reviewing = trial;
    trial = false;
    refreshProgress();
    trial = reviewing;
    if (!mounted) return;
    let relocated = false;
    if (affected) {
      let target = resolve(old.position);
      if (!target) {
        relocated = true;
        const same = pts.filter(p => p.si === old.si);
        target = same.slice(old.at + 1).map(p => resolve(p.position)).find(Boolean)
          || same.slice(0, old.at).reverse().map(p => resolve(p.position)).find(Boolean)
          || page(old.ch).reduce((best, p) => !best || Math.abs(p.si - old.si) < Math.abs(best.si - old.si) ? p : best, null);
      }
      remember(target);
      if (trial && type === 'chapter.changed') gate = trialGate();
    }
    if (affected || ['本章结束', '章节选择', '存读档', '回看记录'].includes(sheet) || !old) paint();
    if (affected) { tick(); toast(relocated ? `已更新 · 原句已移除，转到${place(current)}` : '已更新'); }
  }
  window.addEventListener('chapter.changed', changed);
  window.addEventListener('asset.changed', changed);

  // ---------- 首章门禁 ----------
  function trialGate() {
    const c = chapters[0], { publicationId, chapterRevision } = c.publication;
    let item = pending().find(i => i.route === 'review-play' && i.chapterId === c.chapterId);
    if (book.importReport && !item) return null;
    if (item && item.publicationId !== publicationId) { item.status = 'superseded'; item = null; }
    if (!item && c.approvedPublicationId !== publicationId) {
      if (book.workflow.preparation?.stage === 'play') return { ...reviewStage(book, 4, c) };
      item = { workId: book.workId, chapterId: c.chapterId, route: 'review-play', title: '确认首章试玩', detail: c.name, time: '刚刚', role: 0,
        revision: chapterRevision, itemId: uid(), proposalId: uid(), publicationId, status: 'pending' };
      crewItems.push(item);
    }
    return item && { ...item };
  }
  function confirmGate() {
    const c = chapters[0], { publicationId, chapterRevision } = current.publication;
    if (!gate || gate.publicationId !== publicationId || c.publication.publicationId !== publicationId ||
        (c.chapterRevision != null && c.chapterRevision !== chapterRevision)) return toast('本章已有新稿，请等待新版发布后再确认');
    const result = decisionReceipt(gate, { decision: 'approve', selection: { publicationId } }, item => {
      item.status = 'resolved'; c.approvedPublicationId = publicationId;
      if (item.kind !== 'creation' && !book.manualStop) {
        book.eligible = true;
        if (!productionQueue.includes(book)) productionQueue.push(book);
      }
      return { status: 'executed', writes: [{ chapterId: c.chapterId, publicationId }], executionIds: [] };
    });
    if (result.status === 'stale') return toast('试玩确认已过期，请返回制作台查看');
    if (gate.kind === 'creation') {
      pause();
      if (document.fullscreenElement) document.exitFullscreen();
      return advanceCreation(book, 'play');
    }
    toast(book.manualStop ? '已确认试玩 · 制作保持停止' : '已确认试玩 · 已加入制作队列'); exit();
  }
  const approval = () => gate ? `<button class="pl-flag" ${on(confirmGate)}>${icon('check', 14)}${book.importReport ? '确认原文预览' : book.manualStop ? '确认试玩' : '确认本章'}</button>` : '';

  // ---------- 存读档 ----------
  function save(s) {
    const entry = { ...snapshot(current), savedAt: new Date().toISOString() };
    if (s === 'quick') progress.quick = { slot: 'quick', label: progress.quick?.label, ...entry };
    else if (s) Object.assign(s, entry);
    else progress.saves.unshift({ slot: uid(), ...entry });
    editing = null; paint(); toast(s === 'quick' ? '已快速存档' : '已保存 · ' + entry.place);
  }
  function load(s) {
    if (!s) return toast('还没有快速存档');
    if (s.workId !== book.workId || (book.installed && (s.installId !== book.installId || s.version !== book.version))) return toast('这个存档属于其他作品或版本');
    if (trial && s.chapterId !== chapters[0].chapterId) return toast('首章试玩只包含第一章');
    jump(resolve(s));
  }
  function remove(s, legacy) {
    if (s === progress.quick) progress.quick = null;
    else {
      const list = legacy ? progress.legacy : progress.saves;
      list.splice(list.indexOf(s), 1);
    }
    editing = null; paint(); toast('已删除存档');
  }
  function card(s, legacy = false) {
    const quick = s === progress.quick, label = s.label || (quick ? '快速存档' : s.place);
    const face = s.face ? `<img class="pl-slotface" src="${h(art(s.face))}" alt="">` : '';
    const thumb = `<img src="${h(art(s.art || book.image))}" alt="">${face}`;
    const actions=`${legacy ? '' : `${btn('读取', 'folder-open', () => load(s), 'sm')}${btn('覆盖保存', '', () => save(quick ? 'quick' : s), 'sm ghost')}${ib('编辑昵称', 'pencil', () => { editing = s; paint(); $('.pl-nickname').focus(); })}`}${ib('删除存档', 'trash-2', () => remove(s, legacy))}`;
    return `<article class="pl-slot">${legacy ? `<div class="pl-thumb">${thumb}</div>` : `<button class="pl-thumb" title="读取 · ${h(label)}" ${on(() => load(s))}>${thumb}</button>`}
      ${editing === s ? `<form class="line tight" ${on(e => { e.preventDefault(); s.label = e.target.elements.nickname.value.trim(); editing = null; paint(); }, 'submit')}><input class="field grow pl-nickname" name="nickname" aria-label="存档昵称" maxlength="60" value="${h(s.label || '')}" placeholder="存档昵称"><button class="ib" title="保存昵称">${icon('check')}</button></form>` : `<b>${h(label)}</b>`}
      ${s.label ? `<div class="muted">${h(s.place)}</div>` : ''}
      <div class="muted">${legacy && s.version ? `版本 ${h(s.version)} · ` : ''}${h(new Date(s.savedAt).toLocaleString('zh-CN', { hour12: false }))}</div>
      ${legacy ? `<p>${h(s.snapshot.stage.text.content)}</p>` : ''}<div class="line tight wrap">${actions}</div></article>`;
  }
  function slots() {
    const add = (text, fn) => `<button class="pl-newsave" ${on(fn)}>${icon('plus', 22)}${text}</button>`;
    return `<div class="stack"><h3>快速存档</h3><div class="pl-slots">${progress.quick ? card(progress.quick) : add('快速存档', () => save('quick'))}</div>
      <h3>手动存档</h3><div class="pl-slots">${add('新存档', () => save())}${progress.saves.map(s => card(s)).join('')}</div>
      <h3>旧版存档</h3>${progress.legacy.length ? `<div class="pl-slots">${progress.legacy.map(s => card(s, true)).join('')}</div>` : '<p class="muted">没有旧版存档</p>'}</div>`;
  }
  function backlog() {
    let lastCh = -1;
    return progress.log.map(pos => {
      const p = resolve(pos); if (!p) return '';
      const head = p.ch === lastCh ? '' : `<div class="pl-logcap">${h(chName(p.ch))}</div>`;
      lastCh = p.ch;
      return head + `<button class="pl-log" ${on(() => jump(p))}><b>${h(speaker(p.line) || '旁白')}</b><span>${speech(p.line)}</span></button>`;
    }).join('');
  }
  function layers() {
    return display(current).layers.map(layer => `<div class="pl-layer"><img src="${h(art(layer.image))}" alt=""><b class="grow">${h(layer.label)}</b>${btn('请画师修改', 'pencil', () => ask(5, layer), 'sm')}${btn('请美术监修检查', 'message-square', () => ask(6, layer), 'sm ghost')}</div>`).join('') || '<p class="muted">当前画面没有可选图层。</p>';
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { toast('当前窗口无法切换全屏'); }
  }
  document.addEventListener('fullscreenchange', () => {
    if (!$('.stage[data-pl]')) return;
    prefs().fullscreen = !!document.fullscreenElement; paint();
  });
  function settings() {
    const values = prefs();
    const slider = (label, k, format) => {
      const [min, max, step] = playbackRanges[k];
      return `<label class="pl-setrow"><span>${label}</span><input aria-label="${label}" class="pl-range" type="range" min="${min}" max="${max}" step="${step}" value="${values[k]}" ${on(e => { values[k] = +e.target.value; e.target.nextElementSibling.textContent = format(values[k]); }, 'input')}><b class="muted">${format(values[k])}</b></label>`;
    };
    const row = (label, body) => `<div class="pl-setrow"><span>${label}</span>${body}</div>`;
    return `<div class="stack">${slider('自动播放倍率', 'autoPlaySpeedMultiplier', n => n + '×')}${slider('文字速度', 'textMillisecondsPerCharacter', n => n ? n + ' 毫秒/字' : '即时')}${slider('字号', 'fontSize', n => n + 'px')}${slider('对话框不透明度', 'dialogueOpacity', n => Math.round(n * 100) + '%')}
      ${row('对话框样式', tabs(['柔边通栏', '浅色纸笺'], +(values.dialogueStyle === 'paper'), i => { values.dialogueStyle = i ? 'paper' : 'gradient'; paint(); }))}
      ${row('跳过已读', tabs(['关', '开'], +values.skipRead, i => { values.skipRead = !!i; paint(); }))}
      ${row('全屏', btn(document.fullscreenElement ? '退出全屏' : '进入全屏', document.fullscreenElement ? 'minimize-2' : 'maximize-2', fullscreen))}</div>`;
  }
  function navigation() {
    const extra = (c, i) => {
      const pts = page(i), count = pts.reduce((n, p) => n + Number(progress.read.has(p.key)), 0);
      const read = count ? count === pts.length ? '已读' : `已读 ${count}/${pts.length}` : '';
      const image = pts.length ? display(pts[0]).art : c.art;
      return `${read ? `<span class="muted">${read}</span>` : ''}${c.publication.placeholderIds?.length ? '<span class="muted">含占位</span>' : ''}${image ? `<img class="pl-cover" src="${h(art(image))}" alt="">` : ''}`;
    };
    const message = !current ? '<p class="muted">该位置暂不可玩，请查看章节发布状态。</p>' : '';
    return `<div class="pl-navwrap">${message}${chapterNav({ chapters, volumeName: volumes[state.volume].name, current: current?.ch ?? -1, scene: current?.si ?? -1, select: jumpTo, extra,
      statusFor: (c, i) => allowed(i) ? '已发布' : trial && i !== 0 ? '试玩范围外' : book.installed ? '仅目录' : '未发布' })}</div>`;
  }
  const exitLabel = () => creator() ? '返回制作台' : '返回书库';
  function sheetBody() {
    if (sheet === '存读档') return slots();
    if (sheet === '回看记录') return backlog();
    if (sheet === '选择图层') return layers();
    if (sheet === '游玩设置') return settings();
    if (sheet === '章节选择') return navigation();
    if (sheet === '本章结束') {
      const ch = current.ch, next = ch + 1, ready = allowed(next);
      const action = trial ? approval() : ready ? btn(`继续 · 第 ${next + 1} 章`, 'play', () => jumpTo(next, 0), 'primary') : '';
      const wait = !trial && chapters[next] && !ready ? `<p class="muted">${h(chName(next))} · ${book.installed ? '仅目录' : '等待发布'}</p>` : '';
      return `<div class="pl-end"><div><h2>${h(chName(ch))} · 完</h2><p class="muted">共 ${chapters[ch].sceneData.length} 场 · ${page(ch).length} 句</p>${wait}</div>${action}<div class="line wrap pl-endbtns">${btn('重读本章', 'book-open', () => jumpTo(ch, 0), 'ghost')}${btn('章节选择', 'list', () => show('章节选择'), 'ghost')}${btn(exitLabel(), 'x', exit, 'ghost')}</div></div>`;
    }
    const row = (text, ic, fn) => `<button class="pl-mrow" ${on(fn || (() => show(text)))}>${icon(ic, 18)}<b>${h(text)}</b></button>`;
    return `<div class="pl-menu">${row('回看记录', 'history')}${row('存读档', 'save')}${row('章节选择', 'list')}${row('游玩设置', 'sliders-horizontal')}
      ${creator() ? `<i class="pl-hr"></i>${row('选择图层', 'images')}${row('问编剧', 'message-square', () => ask(2))}${row('问导演', 'message-square', () => ask(4))}${row('去剧本修改', 'pencil', toScript)}${row('返回制作台', 'chevron-left', exit)}` : ''}<i class="pl-hr"></i>${row('返回书库', 'library', () => leave('library'))}</div>`;
  }
  function sheetHtml() {
    return `<section class="pl-sheet"><div class="pl-sheetcol"><header class="pl-sheethead">
      <div class="spread"><button class="back" ${on(current ? () => show('') : exit)}>${icon('chevron-left', 14)}${current ? '播放' : exitLabel()}</button><span class="muted">${h(book.name)}${current ? ` · ${h(place(current))}` : ''}</span></div>
      <h1>${h(sheet)}</h1></header><div class="pl-pane scroll">${sheetBody()}</div></div></section>`;
  }

  // ---------- 舞台 ----------
  function hide() { pause(); hidden = !hidden; paint(); }
  function stageHtml() {
    if (!current) return '';
    const { line, sc } = current, { art: bg, actors } = display(current), values = prefs();
    const cast = current.frame ? actors.map(actor => {
      const image = book.assets.get(actor.faceAssetId || actor.assetId)?.image || actor.face;
      const name = actor.name || characters.find(([, id]) => id === actor.characterId)?.[0];
      return image ? `<img class="pl-sprite pl-${h(actor.slot)}" data-actor="${h(actor.characterId)}" src="${h(art(image))}" alt="${h(name)}">` : '';
    }).join('') : '';
    const grp = arr => arr.map(([t, ic, fn]) => `<span class="${mode === t ? 'pl-on' : ''}">${ib(t, ic, fn || (() => show(t)))}</span>`).join('');
    const frame = `<div class="pl-frame" ${on(() => { if (hidden) hide(); else if (!getSelection().toString()) advance(1); })} ${on(e => { e.preventDefault(); hidden ? hide() : show('播放菜单'); }, 'contextmenu')}>
      ${bg ? `<div class="pl-bg" style="background-image:url('${h(art(bg))}')" role="img" aria-label="${h(sc.name)}"></div>` : `<div class="pl-nobg">${icon('image-off', 28)}本场未收录画面</div>`}${cast}`;
    if (hidden) return frame + '</div>';
    return `${frame}${creator() ? `<div class="pl-top">${ib('问制作组', 'message-square', () => ask())}${ib('去剧本', 'pencil', toScript)}${approval()}</div>` : ''}
      <div class="pl-band${values.dialogueStyle === 'paper' ? ' pl-paper' : ''}" style="--pl-opacity:${values.dialogueOpacity};--pl-size:${values.fontSize}px">
        <div class="pl-dialog"><div class="grow">${line.w ? `<b class="pl-name">${h(speaker(line))}</b>` : ''}<div class="pl-say${line.type === '内心独白' ? ' pl-inner' : ''}" ${creator() ? on(e => { e.preventDefault(); ask(); }, 'contextmenu') : ''}>${speech(line)}</div></div></div>
        <div class="pl-tools"><span class="pl-grp">${grp([
          ['上一句', 'skip-back', () => advance(-1)], ['自动', mode === '自动' ? 'pause' : 'play', () => toggle('自动')],
          ['快进', 'fast-forward', () => toggle('快进')], ...(values.skipRead ? [['跳过已读', 'chevrons-right', () => toggle('跳过已读')]] : []), ['下一句', 'skip-forward', () => advance(1)]
        ])}</span><i class="pl-sep"></i><span class="pl-grp">${grp([
          ['快速存档', 'zap', () => save('quick')], ['快速读档', 'folder-open', () => load(progress.quick)], ['回看记录', 'history'], ['存读档', 'save'], ['章节选择', 'list'], ['游玩设置', 'sliders-horizontal']
        ])}</span><i class="pl-sep"></i><span class="pl-grp">${grp([
          ['隐藏界面', 'eye-off', hide], document.fullscreenElement ? ['退出全屏', 'minimize-2', fullscreen] : ['全屏', 'maximize-2', fullscreen], ['播放菜单', 'menu'], [exitLabel(), 'x', exit]
        ])}</span></div></div></div>`;
  }
  function inner() { return `<style>${CSS}</style>${stageHtml()}${sheet ? sheetHtml() : ''}`; }
  function paint(animate = false) {
    const el = $('.stage[data-pl]'); if (!el) return;
    const scroll = $('.pl-pane')?.scrollTop || 0;
    clearTimeout(typing);
    el.innerHTML = fragment('page', inner);
    if (sheet) $('.pl-pane').scrollTop = scroll;
    updateChatFrame(); measureScroll();
    const per = prefs().textMillisecondsPerCharacter;
    if (!animate || !per || (mode && mode !== '自动')) return;
    // Reveal text nodes in place without flattening ruby or nested custom styles.
    const label = $('.pl-say'), nodes = [], marks = current.line.marks || [];
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest('rt') || !node.data) continue;
      nodes.push({ node, text: node.data }); node.data = '';
    }
    let i = 0, offset = 0, pos = 0;
    const pauseAt = at => marks.reduce((ms, m) => m.name === 'wait' && m.from === at ? ms + m.argument * 1000 : ms, 0);
    function step() {
      if (!label.isConnected || i >= nodes.length) return;
      const { node, text } = nodes[i];
      const ch = String.fromCodePoint(text.codePointAt(offset));
      const speed = marks.find(m => m.name === 'speed' && m.from <= pos && pos < m.to);
      node.appendData(ch); offset += ch.length; pos += ch.length;
      if (offset === text.length) { i++; offset = 0; }
      if (i < nodes.length) typing = setTimeout(step, per / (speed?.argument || 1) + pauseAt(pos));
    }
    typing = setTimeout(step, pauseAt(0));
  }
  function screen(isTrial) {
    pause(); pages.clear(); current = null; gate = null; editing = null; hidden = false;
    book = currentWork(); chapters = directory(); progress = book.progress; trial = false;
    if (progress.saves.length || progress.quick || progress.read.size) refreshProgress();
    trial = isTrial && creator();
    if (!book.installed && book.workId === 'harbor-work-0' && !seeded.has(progress)) {
      seeded.add(progress);
      progress.legacy.push({ slot: uid(), label: '旧码头', place: '第 1 章 · 旧渡口', art: 'harbor-pier', version: 1,
        savedAt: '2026-12-01T10:45:00+08:00', snapshot: { stage: { text: { content: '渡船沿着旧航线，消失在浓雾里。' } } } });
    }
    const start = state.playFrom; delete state.playFrom;
    remember(start ? resolve(start) : resolve(progress.mainline, true));
    if (trial && current) gate = trialGate();
    sheet = current ? '' : '章节选择';
    return `<div class="stage" data-pl="1">${inner()}</div>`;
  }
  document.addEventListener('keydown', e => {
    if (!$('.stage[data-pl]') || !$('#chat').hidden) return;
    if (e.key === 'Escape') {
      if (e.repeat) return;
      e.preventDefault(); e.stopPropagation();
      if (!current) exit(); else if (hidden) hide(); else show(sheet ? '' : '播放菜单');
      return;
    }
    if (sheet || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (hidden) { e.preventDefault(); hide(); return; }
    if (e.target.closest('button') && [' ', 'Enter'].includes(e.key)) return;
    const action = { ' ': () => advance(1), Enter: () => advance(1), ArrowRight: () => advance(1), ArrowLeft: () => advance(-1), h: hide, f: fullscreen, F5: () => save('quick'), F9: () => load(progress.quick) }[e.key];
    if (action) { e.preventDefault(); e.stopPropagation(); action(); }
  }, true);
  function frame() {
    return current ? { art: display(current).art, speaker: speaker(current.line), text: current.line.t } : { art: book.image, speaker: book.name, text: '仅目录' };
  }
  function mount() { if (prefs().fullscreen && !document.fullscreenElement && navigator.userActivation.isActive) fullscreen(); }
  register('player', '游玩', () => screen(false), { full: true, frame, mount });
  register('review-play', '首章试玩', () => screen(true), { full: true, frame, mount });

  const CSS = `
.stage[data-pl]{position:fixed;inset:0;overflow:hidden;background:var(--stage-frame);color:var(--stage-text);isolation:isolate;user-select:none}
.stage .pl-frame{position:absolute;inset:0;overflow:hidden}
.stage .pl-bg,.stage .pl-nobg{position:absolute;inset:0;background:center/cover no-repeat;z-index:0}
.stage .pl-nobg{display:grid;place-content:center;justify-items:center;gap:12px;background:var(--stage-frame);color:color-mix(in srgb,var(--stage-text) 45%,transparent);font-size:var(--text-14,14px)}
.stage .pl-top{position:absolute;top:16px;right:20px;display:flex;align-items:center;gap:6px;z-index:2}
.stage .pl-top svg{filter:drop-shadow(0 0 1px var(--stage-scrim)) drop-shadow(0 0 1px var(--stage-scrim)) drop-shadow(0 1px 2px var(--stage-scrim))}
.stage .pl-sprite{position:absolute;bottom:26%;left:50%;transform:translateX(-50%);max-width:28vw;max-height:66vh;object-fit:contain;pointer-events:none}
.stage .pl-sprite.pl-left{left:21%}.stage .pl-sprite.pl-right{left:79%}
.stage .pl-inner{font-style:italic}.stage .pl-inner::before{content:'（'}.stage .pl-inner::after{content:'）'}
.stage .pl-top .ib{width:32px;height:32px;color:var(--stage-text)}
.stage .pl-top .ib:hover{background:color-mix(in srgb,var(--stage-text) 14%,transparent);color:var(--stage-text)}
.stage .pl-flag{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border-radius:var(--radius-control,10px);font-size:var(--text-13,13px);font-weight:500;
 color:var(--stage-text);background:transparent}
.stage .pl-flag:hover{background:color-mix(in srgb,var(--stage-text) 20%,transparent)}
.stage .pl-band{position:absolute;left:0;right:0;bottom:0;padding:clamp(48px,12vh,120px) 7% 20px;
 background:linear-gradient(to top,color-mix(in srgb,var(--stage-frame) calc(var(--pl-opacity)*100%),transparent),color-mix(in srgb,var(--stage-scrim) calc(var(--pl-opacity)*100%),transparent) 60%,transparent);z-index:1}
.stage .pl-dialog{display:flex;align-items:flex-start;width:66vw;min-height:clamp(160px,24vh,280px);margin:0 auto}
.stage .pl-name{display:inline-block;font-size:var(--text-20);font-weight:700;padding-bottom:var(--space-px-6);margin-bottom:var(--space-3);
 border-bottom:1px solid color-mix(in srgb,var(--stage-text) 55%,transparent)}
.stage .pl-say{user-select:text;cursor:text;white-space:pre-wrap;overflow-wrap:anywhere;font-size:var(--pl-size);line-height:1.7;max-height:35vh;overflow:auto;scrollbar-width:none;text-shadow:0 1px 4px var(--stage-scrim)}
.stage .pl-tools{display:flex;align-items:center;justify-content:flex-end;gap:2px;margin-top:12px;color:color-mix(in srgb,var(--stage-text) 78%,transparent)}
.stage .pl-grp{display:inline-flex;align-items:center;gap:2px}
.stage .pl-tools .ib{width:30px;height:30px;color:color-mix(in srgb,var(--stage-text) 78%,transparent)}
.stage .pl-tools .ib:hover,.stage .pl-on .ib{background:color-mix(in srgb,var(--stage-text) 14%,transparent);color:var(--stage-text)}
.stage .pl-on .ib{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--stage-text) 60%,transparent)}
.stage .pl-sep{width:1px;height:14px;margin:0 8px;background:color-mix(in srgb,var(--stage-text) 28%,transparent);flex:none}
.stage .pl-paper .pl-dialog{background:color-mix(in srgb,var(--surface-raised) calc(var(--pl-opacity)*100%),transparent);color:var(--color-on-surface);padding:20px 24px;border-radius:var(--radius-card,16px);box-shadow:var(--shadow-raised)}
.stage .pl-cover{width:52px;height:30px;max-height:30px;object-fit:cover;border-radius:var(--radius-tag)}
.stage .pl-end .pl-flag{color:var(--color-on-surface);background:var(--surface-raised)}
.stage .pl-slot{overflow-wrap:anywhere}.stage .pl-nickname{min-width:0;width:100%}
.stage .pl-paper .pl-say{text-shadow:none}.stage .pl-paper .pl-name{border-bottom-color:var(--hairline-strong)}
.stage .pl-sheet{position:absolute;inset:0;z-index:3;display:flex;justify-content:center;overflow:hidden;
 background:color-mix(in srgb,var(--surface-canvas) 78%,transparent);backdrop-filter:blur(24px);color:var(--color-on-surface)}
.stage .pl-sheetcol{width:min(720px,92%);display:flex;flex-direction:column;min-height:0;padding-top:clamp(24px,7vh,72px)}
.stage .pl-sheethead{flex:none;padding-bottom:16px;border-bottom:1px solid var(--hairline)}
.stage .pl-sheethead h1{font-size:var(--text-24,24px);font-weight:700;margin:8px 0 0}
.stage .pl-back{font-size:var(--text-13,13px);font-weight:500;color:var(--color-on-surface-variant);padding:4px 8px 4px 0;border-radius:var(--radius-control,10px)}
.stage .pl-back:hover{color:var(--color-on-surface);text-decoration:underline}
.stage .pl-pane{flex:1;min-height:0;padding:20px 4px 64px}
.stage .pl-menu{display:grid;gap:2px}
.stage .pl-mrow{display:flex;align-items:center;gap:14px;width:100%;text-align:left;padding:12px 10px;border-radius:var(--radius-inset,12px);font-size:var(--text-16,16px);color:var(--color-on-surface)}
.stage .pl-mrow:hover{background:var(--white-50)}
.stage .pl-mrow b{display:block;font-size:var(--text-16,16px);font-weight:500}
.stage .pl-mrow .muted{display:block;margin-top:2px}
.stage .pl-hr{height:1px;margin:8px 10px;background:var(--hairline)}
.stage .pl-slots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start}
.stage .pl-slot{min-width:0;font-size:var(--text-13,13px);line-height:1.6}
.stage .pl-slot .line{margin-top:var(--space-px-6);flex-wrap:wrap;gap:var(--space-1)}
.stage .pl-thumb,.stage .pl-newsave{position:relative;display:grid;width:100%;aspect-ratio:16/9;place-content:center;justify-items:center;gap:8px;overflow:hidden;border-radius:var(--radius-inset,12px);background:var(--surface-sunken);margin-bottom:8px}
.stage .pl-thumb>img{position:absolute;inset:0;width:100%;height:100%;max-height:160px;object-fit:cover}
.stage .pl-thumb>img.pl-slotface{inset:auto auto 6% 4%;width:22%;height:auto;max-height:48px;aspect-ratio:1;border-radius:var(--radius-tag,6px);object-position:50% 16%}
.stage .pl-newsave{border:1px dashed var(--color-outline);background:transparent;color:var(--color-on-surface-variant);font-size:var(--text-13,13px)}
.stage .pl-thumb:hover{outline:2px solid var(--color-primary);outline-offset:-2px}
.stage .pl-newsave:hover{background:var(--white-50)}
.stage .pl-logcap{margin:20px 0 6px;font-size:var(--text-12,12px);color:var(--color-on-surface-variant)}
.stage .pl-logcap:first-child{margin-top:0}
.stage .pl-log{display:grid;width:100%;text-align:left;padding:8px 6px;border-radius:var(--radius-inset,12px);font-size:var(--text-16,16px);color:var(--color-on-surface)}
.stage .pl-log:hover{background:var(--white-50)}
.stage .pl-log b{font-size:var(--text-13,13px);font-weight:600}
.stage .pl-layer{display:flex;align-items:center;flex-wrap:wrap;gap:14px;width:100%;padding:10px;border-radius:var(--radius-inset,12px);border:1px solid var(--hairline);margin-bottom:12px}
.stage .pl-layer img{width:96px;height:60px;max-height:60px;object-fit:cover;border-radius:var(--radius-inset,12px);object-position:50% 25%}
.stage .pl-setrow{display:flex;align-items:center;gap:16px;min-height:52px}
.stage .pl-setrow+.pl-setrow{border-top:1px solid var(--hairline)}
.stage .pl-setrow>span{width:116px;flex:none;font-size:var(--text-13,13px);color:var(--color-on-surface-variant)}
.stage .pl-setrow>b{width:88px;text-align:right;font-weight:400}
.stage .pl-range{flex:1;accent-color:var(--color-primary)}
.stage .pl-end{min-height:70%;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:20px;text-align:center}
.stage .pl-end h2{font-size:var(--text-20,20px);font-weight:600}
.stage .pl-end p{margin-top:6px}
.stage .pl-endbtns{justify-content:center}
.stage .pl-navwrap{padding-inline:var(--space-1)}
@media (max-width:700px){.stage .pl-band{padding-inline:4%}.stage .pl-dialog{width:88%;min-height:120px}.stage .pl-tools{flex-wrap:wrap}.stage .pl-slots{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
})();
