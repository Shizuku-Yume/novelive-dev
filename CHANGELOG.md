# Changelog · 更新日志

Each new release lists changes in English first, then in Simplified Chinese. Entries follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

每个新版本先列出英文说明，再列出简体中文说明。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [Unreleased]

### English

#### Step into the story

- Any project with published chapters now has **Enter the story**. Pick a character from the book, or write your own, then choose the scene to start from.
- The original plays first, told through your character's eyes. When it is your turn, keep the original line or say and do something else. You can also cut in at any moment.
- Once you leave the original, the model plays everyone else and the world. It keeps track of the time and place, who is present, what each person thinks of you, what you carry and what has happened.
- If the model goes quiet while writing, you can see how long it has been and have it write again from where it stopped.
- Go back to any line and take another path. The storyline you left is kept, and you can return to it later.
- Select **Paint this moment** to have the current moment drawn with your characters' own portraits. The picture stays with that line in the storyline.
- When the story moves somewhere the book has no picture of, the old background steps aside. Select **Paint this place** to have it drawn from the narration; the story uses it whenever you come back.
- When someone without a portrait speaks, select the brush beside their name. They are drawn in the style of your book and walk on stage.
- It uses the writer's model and your existing artwork, so there is nothing extra to set up.
- In a sequel, everyone remembers what happened in the earlier volumes. Someone who made room for a newcomer walks back on stage when there is space.
- Works you installed from a `.novelive` file can be entered too. Your storylines are kept outside the work, so updating or removing it does not lose them.

#### Say it and it's done

- Tell the producer "chapter one is fine, carry on", "the second one" or "too gray, redo it", and it confirms or returns the waiting card for you. It can only answer cards that were already there when you spoke.
- Ask the producer to restage a whole chapter. The lines stay as they are; the director rearranges backgrounds, positions, expressions and outfits, and missing pictures are drawn.
- Fixed a serious bug where changing positions in a scene could delete the whole scene.
- The writer can now rewrite a whole scene when you ask. Previously the edit failed.
- The reviewer rereads a chapter that has changed instead of answering from an old version.
- When a relay has no account left for a text or image model, the error now says so and suggests switching models.
- Background production waits several minutes for a model service to come back instead of stopping after one.
- A chapter no longer opens on a black screen when the director forgets the first background.
- Dialogue lines no longer carry an extra pair of quotation marks.
- Signs, letters and captions now sit on a soft band across the picture instead of in a gray box.
- Someone who changed clothes no longer opens the next scene in the old outfit; the director is asked to look again.
- Editing the story bible, the outline or a title while characters are being approved no longer asks you to approve the art style again.
- Each outfit waiting for approval names the character and look, with a full-length picture.
- A short book with a single chapter is named after the work. Renaming the work renames the series, volume and chapter that shared its name.
- Style samples are drawn several at a time and appear as each one is finished. If one fails, the others are kept. The reviewer no longer throws samples away: remove the ones you do not like, and the rest are saved with the style.
- A model that keeps calling a tool that does not exist, or keeps sending malformed arguments, is now stopped instead of looping forever.
- Characters no longer go missing from a scene because the director forgot to request their portrait.
- Expressions that were waiting for a portrait are drawn once it is ready, instead of staying as gray placeholders.
- You can ask to fill in only the missing pictures. Finished ones stay as they are.
- Your adaptation requirements now reach everyone on the crew, so characters, places and pictures follow them, not only the script.
- Exported packages carry the story bible, so whoever installs one can step into the story as any of its characters.
- Installing a newer version of a book you already have selects the update for you. Exporting asks where to save when you select **Export package**.
- Without a model, stepping into the story says what is missing and links to the model settings.
- Selecting a style by its name now works, not only by its picture.
- A writer preset you select now applies everywhere: asking for a style tweak no longer drops its other settings, and the reviewer no longer changes your replacement rules back.
- Stepping into the story remembers agreements from far earlier, and follows the style and replacement rules of your writer preset.
- **Continue this work** no longer fails after the producer has reported something in between.
- In a short window the studio and crew stay reachable in the sidebar, chapter titles are no longer cut off, and usage cards line up.
- Ask for one small change to a picture, such as removing a hairpin or adding a lamp, and only that part changes.
- When you change a character's clothes or hair color, the painter redraws every expression of that outfit.
- You can ask the producer to add, split or merge scenes.
- After reading a long chapter, the producer no longer goes back to an earlier request.
- Searching the original text works when it is written in a different script or language than your question, such as Traditional Chinese.
- Ask how many lines a character has, or how often a word appears, and the producer gives an exact count.
- Undoing a rename no longer leaves the temporary name behind in the bible.
- Different rooms in the same building get their own backgrounds, so breakfast no longer takes place in a bedroom.
- Minor characters the book never describes now get a face, hairstyle and outfit of their own. Previously they often came out looking like the lead.
- Expressions, entrances and backgrounds now change as the line is spoken. Previously most expressions arrived one line late. For books you have already made, ask the producer to restage the chapters.
- The director changes expressions with the mood, uses night versions for night scenes, and switches portraits when someone changes clothes.
- When the director changes the expression of someone who is not on stage yet, that person walks on with it. Previously all staging in the scene was discarded, which left long stretches without portraits.
- A passer-by who returns in a later chapter keeps the same portrait. Previously each chapter gave the same shopkeeper a new identity.
- Pictures drawn during a conversation now appear in it, next to the one in use. Select **Use this image**, or just tell the producer "use this one".
- When you ask for a change, the conversation shows what changed: old and new lines, character settings field by field, and a link to that scene in the script.
- The producer and the painter can look at finished pictures, so you can ask whether two outfits match or what went wrong in a drawing.
- The producer can search the whole script at once and tells you when a line is in a different chapter from the one you named. Replies link only to the source passages they quote.
- The producer knows your chapter titles and character names, so "the second chapter" means the one you see.
- Expressions can be switched before a line is spoken, and several edits to the same line are combined instead of refused.
- A dropped connection is retried for about a minute before you are asked to do anything.
- The conversation stays at the latest message while pictures load.
- Asking for a chapter to be rewritten now carries it all the way: review, staging, pictures, then the new version replaces the old one, which stays playable until then. Previously only the text was rewritten and nothing changed in the player.
- You can give one scene its own version of a background; the picture used elsewhere stays the same.
- Ask for a different art style ("too dark, make it ink wash") and the producer rewrites the style, paints a sample for you, then redraws the whole book once you agree. Portraits come first, then expressions; each chapter switches over when it is ready. You can also redraw one chapter, or one character everywhere.
- When you clearly ask for a rewrite, restage or redraw, work starts right away without another confirmation card.
- Adding, splitting or removing lines and switching pictures now shows up in the player right away as long as every picture is available. If a change has to wait, the producer tells you why. Previously only rewording an existing line went live.
- Ask for a character, place or term to be renamed and it changes across the whole script and story bible in seconds, without rewriting any chapter. A new name in the story bible also shows on the name plate of published chapters and in exports.
- A character whose name has not been revealed keeps the name the book uses at that point ("the silver-haired girl") on name plates and in narration, until the source gives it. For finished works, tell the producer and that stretch changes in one go.
- Attach a picture and say "draw her like this", "use this layout" or "in this style": the picture now goes to the image model itself. Previously the producer could see it but the drawing could not use it.
- Say "not this one" to discard a new picture, or "go back to the one before" to restore any earlier version, including pictures drawn in a previous art style.
- When a step fails, the crew is told so explicitly and no longer reports it as done.

#### A producer that does the work

- The producer can now edit script lines and story bible entries directly instead of passing every request to another crew member. It knows where production is stuck and what is waiting for you.
- The producer speaks up in the main conversation when production reaches a confirmation, hits a problem or finishes. Line-by-line save records stay in the conversation of the member who made them.

#### Less waiting between crew members

- Each step now receives the source text, script, story bible and asset list it needs up front, so members no longer re-read the same material before starting.
- The reviewer writes its line fixes straight into the script. Only problems that need new writing go back to the writer, who changes the affected lines instead of rewriting the chapter. If the first draft fails a check, only the broken scenes are rewritten.
- Original illustrations are screened a page at a time.
- While one chapter's pictures are being drawn, the writer already starts the next chapter.
- When scene source ranges overlap or a passage is missing from the first draft, the app aligns the ranges and asks the writer only for the missing passage.
- When the draft already contains a passage but labels it with the wrong range, only the label is corrected. Previously the passage was written a second time and the reviewer sent the chapter back again and again.
- A character's expressions are drawn at the same time instead of one after another, and are no longer sent back for tiny differences from the base portrait.
- Expressions are only checked against their base portrait. Big characters whose portrait reaches the edge no longer have every expression sent back as "too large". If an expression cannot be drawn, the neutral portrait is shown instead of a gray placeholder.
- Main characters can be approved all at once. Approving one look moves on to the next.

#### Bringing in a new book

- Adding your first provider takes two steps: enter the endpoint and key, then tick the models. The list opens by itself, a missing `/v1` is filled in for you, and the models you tick are put to work right away.
- The outline confirmation shows what it is asking about: the plot, the main characters and what happens in each chapter. The outline page has the same summary above the source text.
- For books in another language, the work and chapter titles are translated too. You can also tell the producer to rename them at any time.
- The stage bar moves on as soon as you confirm a step, and the corner status says which work is waiting for you instead of **Idle**.
- **Import package** now has **Open project folder**: pick a project, or a folder that holds several, to put works back in the library after moving to a new computer or losing the list.
- Starting a new project opens its studio right away.
- A sequel added to an existing series now starts with everything the earlier volumes established: characters, places, translated names, art style, and the portraits and backgrounds in use. The crew also gets a summary of the story so far. Previously a new volume started from scratch and redrew everyone.
- If the window crashes, the app reloads it on the same page.
- A published chapter no longer refuses to play when one picture is missing; that one stage direction is skipped.
- Section numbers and divider ornaments standing alone in the source are no longer read out as narration.
- When the image service's content filter refuses a picture, the painter redraws it in a gentler way by itself. If it still cannot be drawn, that moment plays without the illustration instead of stopping the chapter or showing a grey placeholder.
- Unifying a name or term is now remembered: chapters written later use the new spelling too, even when the source text keeps the old one.
- A book without volumes is named after the work instead of "Main text".
- Novels in another language get proper names in your target language. The original names are kept as aliases.
- Title pages, copyright pages, blurbs and afterwords are marked as reference only. They stay in the chapter list, and one click brings them back.
- English and other Latin-script chapters are no longer split in two for having many letters.
- A folder with the same name no longer blocks the import; the new project gets a number.

#### Fewer stops over small things

- The art supervisor only sends back images that are clearly wrong. Minor color or accessory differences are passed on to you as notes. Transparent backgrounds are checked by the app and are no longer misread as leftover background.
- **Asset errors** now shows every drawing that was made but not used, with the reason beside it. Select **Use this image** to apply it on the spot. A drawing that failed the technical check also appears in the painter's conversation.
- When a character look or key visual is still sent back after all retries, you get every candidate with the supervisor's notes and can pick one or ask for a redraw. Production used to stop there with nothing to choose.
- Story bible entries are no longer refused because of how the model names their IDs, and an inspection with the image ID in the wrong field is accepted.
- If the image service answers without an image, the request is sent once more automatically. Gateway errors and dropped connections are resent up to your **Image retries** setting instead of only once.
- After you continue, the **Production interrupted** notices from the last session disappear.
- When production stops partway, the studio shows one line naming the chapters instead of a card for each interrupted step.
- While a model is slow to answer, the conversation shows how long you have been waiting. After a while you can select **Send again** without stopping production.
- Backgrounds of one place at different times of day are drawn from the same picture. A dusk version no longer fails because the daytime one is not ready.
- A work you stopped has a single **Continue production** button in the studio and the queue, and the sidebar no longer counts finished works as queued.
- The script page opens on the first adapted chapter instead of failing on a title page. **Enter the story** says so when nothing is published yet.
- Images left without a result, for example after you stop production mid-drawing, are redrawn when you select **Continue production**. The step that made you check each request with your provider first is gone.
- Backgrounds are drawn as empty places for characters to stand in, and are no longer sent back for missing crowds. Expressions are judged only by eyes, brows and mouth.
- A model that the provider has removed or renamed is now reported as such.

#### Characters that look like the book

- The archivist now looks at the book's illustrations after saving the story bible, notes who is in each picture, and fills in hair, eyes and clothing from what it sees.
- Portraits use the character's own artwork from the book as a reference, cropped automatically. Color illustrations set the drawing style. Previously the illustrations were screened but never used for drawing.
- Event illustrations and the key visual use the approved portrait of everyone who appears in them, and the art supervisor compares against the same portraits.
- The story bible shows the book's own illustrations: all of them under **Illustrations**, and the matching ones on each character and location.
- Story bible characters now include identity, personality and speech, with quotes from the book, and the writer works from them.

#### Chapters that reach the player

- Production no longer stops for a ruling when the reviewer still has minor notes after the last round. It asks you only about serious problems.
- The outline, key visual, character looks and first-chapter playtest are confirmed once. Changing the chapter list later no longer asks for them again.

- Chapters where a passer-by speaks (a shopkeeper, a thug, a guard) can now be published. Such characters do not need a story bible entry: the script gives them a display name. Previously the chapter finished but could never be played, with no reason shown. When a chapter cannot be published for another reason, the studio now says why.
- **Continue** picks up the approved script instead of rewriting the chapter, even if settings or the story bible changed in between. It also resends a text reply that was cut off and draws the images that failed last time.
- A gap in the source range labels no longer keeps a finished chapter from being published.
- A drawing the art supervisor kept sending back is used for now instead of a gray placeholder, with the supervisor's note attached. You can swap it at any time.
- Portraits are no longer rejected because a tail, hair or sleeve touches the edge of the canvas. When a large character or a weapon runs past the edge, it is redrawn once and then used as is.
- When the image service is rate-limited or temporarily unavailable, the app waits longer between attempts. Those requests were never accepted, so you no longer have to confirm each image before continuing.
- New characters, places and illustrations carry readable names everywhere, and chapters whose title already has a number are no longer numbered twice.

#### Smoother pictures

- Characters now stand at their own height. The archivist records how tall each one is, and the player sizes portraits to match: a child is shorter, a giant fills the frame, and a palm-sized spirit floats in mid-air. To change it, tell the producer; published chapters follow right away.
- Each chapter on the board shows its own event illustration or location instead of the same picture. **Start production** disappears once every chapter is published.
- Pictures fade in when they finish loading, and move slightly closer when you point at one you can open. Portraits stand on a soft stage light instead of flat gray.

#### Talk to the characters

- **Export & Share** has a new **Cards and lorebook** tab. It exports each character as a PNG card and the whole story bible as a lorebook, ready to import into SillyTavern. Greetings and example dialogue come from your published chapters.

### 简体中文

#### 走进故事

- 有已发布章节的工程都多了**进入故事**。选一个书里的人物，或者自己写一个，再挑从哪一场开始。
- 先照原作播放，用你扮演的人的眼睛看。轮到你时，可以照原作说，也可以说别的、做别的；中途随时能插话。
- 和原作岔开后，模型来演其他所有人和这个世界，并记得时间地点、谁在场、每个人怎么看你、你带着什么、发生过什么。
- 模型写到一半没了动静时，会显示已经等了多久，也可以让它从停下的地方重新写。
- 可以回到任意一句，另走一条。原来那条会留着，以后还能接着走。
- 点**画下这一幕**，照人物已定稿的立绘把眼前这一刻画下来。画会留在这条故事线的那一句上。
- 故事走到书里没有画过的地方时，旧背景会自动收起。点**画出这个地方**，按旁白写的样子当场画出来，以后再回到这里还用它。
- 没有立绘的人说话时，点名字旁的画笔，按这本书的画风画出来，画好就走上台。
- 用的是编剧的模型和已有的画面，不用另外配置。
- 续作里的人都记得前几卷发生过的事；被新来的人挤下台、其实还在场的人，有空位时会回到台上。
- 导入的 `.novelive` 作品包也能走进去玩。走过的故事线单独保存，更新或移除作品包都不会丢。

#### 说一句就办成

- 跟制片说“第一章没问题，接着做”“就第二张”“太灰了，重画”，它会替你把等着的那张卡确认或退回。只能点你说这句话之前就有的卡。
- 可以让制片把整章演出重排一遍。台词不动，由导演重新安排背景、站位、表情和换装，缺的图会补画。
- 修复一个严重问题：只让调整一场戏的站位，却可能把整场戏删掉。
- 编剧可以按要求整场重写了，以前会保存失败。
- 剧本改过之后，审稿会先重读再回答，不再照旧稿说。
- 中转站上某个文字或图片模型没有可用账号或额度用完时，会直接说明，并建议换模型。
- 后台制作遇到模型服务中断，会多等几分钟再接着做，不再断一分钟就停下。
- 导演漏写开场背景时，章节不再以黑屏开头。
- 台词外面不再多套一层引号。
- 招牌、信件和字幕改成横贯画面的柔和暗带，不再是一块灰框。
- 换过装的人不会在下一场一开场又穿回旧衣服；出现这种情况时会请导演再看一眼。
- 定人物造型期间改设定、目录或标题，不会再让你重新确认一遍画风。
- 等待确认的每套造型都写明是谁的哪一套，并配全身图。
- 只有一章的短篇用作品名当章名；改作品名时，与它同名的系列、卷和章一起改。
- 画风样本几张同时画，画好一张出现一张；有一张没画成，其余照常保留。审核不再替你扔掉样本：不喜欢的去掉，留下的随画风一起入库。
- 模型反复调用不存在的工具、或反复给出不合格式的参数时会被叫停，不再无限循环。
- 导演漏要某个人物的立绘时会自动补上，人物不再从画面里消失。
- 等着立绘的表情，立绘一画好就会接着画，不再一直是灰色占位图。
- 可以只补缺的图，画好的一张不动。
- 改编要求会告诉制作组每个人，人物、地点和画面都照着来，不再只影响剧本。
- 导出的作品包带上设定集，装包的人也能扮演书里的人物进入故事。
- 安装已有作品的新版本时默认勾选更新；点「导出作品包」时再选保存位置。
- 没接模型时进入故事，会说明缺什么并直接带你去接入。
- 新建作品时点画风的名字也能选中。
- 选用的编剧预设处处生效：口头改一句文风不会丢掉预设里的其他设置，审稿也不会把替换规则换好的写法改回去。
- 进入故事后，很早以前的约定也记得；文风和替换规则跟着编剧预设走。
- 出错后制片又主动说过话时，「继续这次工作」照样能接着做。
- 窗口较矮时侧边栏仍能进入制作台和制作组；章节名不再被截断，用量卡片排列整齐。
- 只想改图上的一处（去掉簪子、桌上加盏灯）时，其余部分原样保留。
- 改角色的衣服或发色时，画师会把这套造型的所有表情一起重画。
- 可以让制片加一场、拆成两场或把两场合成一场。
- 制片读完很长的一章后，不会再回头去办之前的要求。
- 原文是繁体或外文时，用简体中文提问也能查到对应的句子。
- 问某个角色有多少句台词、某个词出现几次，制片会给出准确数字。
- 改名后再改回来，设定集里不再留下中间用过的名字。
- 同一座房子里的不同房间各有背景，早餐不会再摆在卧室里。
- 原文没写样貌的配角会有自己的脸、发型和衣着，不再长得和主角一样。
- 表情、登场和背景跟着台词同时变化；以前大多数表情会晚一句才换。已经做好的书，让制片重排各章演出即可。
- 导演会让表情跟着情绪变，夜戏用夜景，换了衣服就换立绘。
- 导演给还没上台的人换表情时，这个人会带着这副表情上台。以前这一场的演出会整场作废，出现大段没有立绘的剧情。
- 路人在后面的章节再出场时沿用同一张立绘。以前同一个店主每章都会换一个身份。
- 对话里画的图直接显示在对话中，旁边放着正在用的那张。点**采用这张**，或者跟制片说一声“就用这张”。
- 让制片改东西后，对话里直接摆出改了什么：台词新旧对照、设定逐项对照，并能一键去剧本看那一场。
- 制片和画师能直接看画好的图，可以问他们两套衣服是否一致、哪里画错了。
- 制片能一次搜遍全书剧本；你记错章节时会告诉你那句话其实在哪一章。回复只附上真正引到的原文。
- 制片认得章节标题和角色名字，“第二章”就是你看到的第二章。
- 表情可以在开口之前换好；同一句的几处修改会合在一起，不再整单退回。
- 连接断开时自动重连约一分钟，仍然不行才来问你。
- 图片加载时对话停在最新一条。
- 让制片重写一整章，会接着审稿、排演出、配图，做好后自动换上；在那之前旧版照常可玩。以前只改了文字，播放器里什么都没变。
- 可以只给某一场换背景，其他地方用的那张不受影响。
- 说一句“太黑了，换成水墨淡彩”，制片会改好画风描述，先画一张样张给你看；你认可后整本重画。先换立绘，再照新立绘画表情，做好一章换一章。也可以只重画一章，或某个角色的全部立绘。
- 你明确要求的重写、重排、重画，说完就开工，不再多点一次确认。
- 加句、拆句、删句或换画面，只要用到的图都有，播放器里马上就是改后的样子；需要等的，制片会说明原因。以前只有改字词才会直接生效。
- 让制片给角色、地点或术语改名，全书剧本和设定集几秒内一起换好，不用重写章节。在设定集里改了名字，已发布章节的名牌和导出的作品包也会跟着变。
- 名字还没揭晓的角色，在原文报出姓名之前一直用当时的叫法（“银发少女”），人物名牌和旁白都不剧透。已经做好的作品跟制片说一声，那一段的叫法会一次换好。
- 在对话里附一张图，说“照这张画她”“按这个构图”“用这种画法”，图会直接交给绘图模型。以前只有制片看得见，画图时用不上。
- 说“这张不要”就放弃新图，说“换回之前那张”就能找回以前任何一张，换过画风的旧图也可以。
- 有步骤没做成时会明确告诉成员，不再把失败说成已经办好。

#### 制片真的能干活

- 制片可以直接改剧本里的句子和设定集条目，不用再转派给别的成员。它知道制作卡在哪、有哪些事在等你。
- 制作走到确认点、出问题或全部做完时，制片会在主对话里主动说明。逐条保存记录只留在经手成员的会话里。

#### 成员之间少等待

- 每个步骤开始时就带上需要的原文、剧本、设定和素材清单，成员不用再各自把资料翻一遍。
- 审稿的逐句改法直接写进剧本，只有需要重新编写的问题才交回编剧。编剧只改有问题的句子，不再重写整章；初稿检查不过时也只重写出错的场次。
- 原书插图按页成批筛选。
- 上一章还在画图时，编剧就开始写下一章。
- 初稿的场次段号有重叠时由程序对齐，漏写一段时只补这一段，不再整章重写。
- 初稿其实写到了、只是段号标短时，只改段号。以前会把那一段再写一遍，审稿因为重复反复退回。
- 同一角色的各个表情同时画，不再一张等一张；和基准立绘的细微出入也不再被退回。
- 表情只和自己的基准立绘比对。体型大、立绘顶到画面边缘的角色，表情不再因为“超出画面”被全部退回。表情实在画不出来时先用常态立绘，不再是灰色占位图。
- 主要角色可以一次全部采用；采用一套后自动跳到下一套。

#### 导入新书

- 加入已有系列的续作会带上前面各卷的人物、地点、译名、画风，以及正在用的立绘和背景，制作组也会拿到前情摘要。以前新的一卷从零开始，每个人都要重画。
- 窗口意外崩溃时会自动恢复到原来的页面。
- 已发布的章节缺一张图时照常播放，只跳过那一处演出，不再整章打不开。
- 原文里单独成行的小节号和分隔花纹不再当旁白念出来。
- 图片服务的内容审核拒绝某张图时，画师会自己换含蓄的画法重画；仍画不成就先不放这张插画，章节照常发布，不再停下或用灰图顶替。
- 统一过的人名和用词会记进术语表，之后写的章节也照新写法，原文里还是旧写法也不怕。
- 没有分卷的书，卷名直接用作品名，不再叫“正文”。
- 新建作品后直接进入它的制作台。
- 外文小说的人名、地名会按目标语言定好译名，原文名留作别名。
- 书名页、版权页、简介、后记自动标为仅供参考，仍留在目录里，点一下就能改回。
- 英文等字母文字的章节不再因为字母多被拆成两章。
- 接入第一个供应商只要两步：填地址和密钥，再勾选模型。模型列表会自动打开，漏写的 `/v1` 自动补上，勾选的模型直接派给制作组，不用再逐个分配。
- 目录确认卡直接摆出要确认的内容：全书讲什么、主要人物、每章发生什么；目录页在原文上方也有同样的说明。
- 外文书的书名和章节名会一起译成目标语言，也可以随时让制片改。
- 确认完一步，上方的流程条马上走到下一步；左下角会写明哪部作品在等你，不再显示**空闲**。
- **导入作品包**页可以**打开工程文件夹**：换了电脑或书库列表丢了，选中工程或装着多个工程的文件夹，就能把作品放回书库。
- 已有同名文件夹时不再拦住导入，新工程自动加序号。

#### 小问题不再叫停制作

- 美术监修只退回明显画错的图，配饰、颜色的小偏差写成意见交给你。背景透不透明由程序检查，不会再被误看成残留背景。
- **素材出错**页直接摆出画好但没用上的每一张图，旁边写明原因，点**采用这张**当场换上；技术检查没过的图也会出现在画师的会话里。
- 角色造型或主视觉退满次数后，会把全部候选连同监修意见交给你，可以直接选一张，也可以退回重画。以前会停在那里，没有东西可选。
- 设定条目不再因为编号写法被拒收；验收时把图片编号填错位置也能识别。
- 图片服务有响应却没给图时，会自动补发一次；网关错误和断线按**生图失败重试数**补发，不再只试一次就停。
- 出图时停下、或断线后没拿到结果的图，点**继续制作**就会重画，不再要求你先去服务商那里逐张核对。
- 背景按给角色站的空场来画，不再因为没画人群被反复退回；表情只看眉、眼、口。
- 模型被供应商下架或改名时，会直接说明找不到该模型。

#### 角色长得像原著

- 资料员保存设定后会看一遍原书插图，记下每张图画的是谁，并按图补全发型、瞳色和衣着。
- 画立绘时自动从原书插图裁出这个角色的原画当参考，彩色插图用来定画风。以前插图只筛选，画图时并没有用上。
- 事件图和主视觉会带上画面里每个人已定稿的立绘；美术监修也对着同一批立绘验收，不再把画对的角色当成画错。
- 设定集能看到原书插图：**插图**页列出全部，角色和地点页列出画着它的那几张。
- 设定集里的角色新增身份、性格和说话方式，附原文例句，编剧照着写。

#### 做完的章节真的能玩

- 审稿最后一轮只剩小意见时不再停下来等你裁决，只有严重问题才会问你。
- 目录、主视觉、角色造型和首章试玩各确认一次即可，之后再改目录不会要求重新确认。
- 有路人开口（店主、混混、卫兵等）的章节现在可以发布。路人不用建设定条目，剧本里写明显示名即可。以前这类章节做完了却一直不能玩，也不说原因。因为其他原因不能发布时，制作台会写明是哪里的问题。
- 继续制作后，上次留下的“制作中断”提示会一并消失。
- 制作停在半路时，制作台只用一行写明停在哪几章，不再给每个断开的步骤各摆一张卡。
- 模型迟迟不回时，对话里会显示已经等了多久；等久了可以点**重新发送**，不用停下制作。
- 同一个地方的不同时段照同一张背景来画，黄昏版不再因为白天那张没画好而失败。
- 停下的作品在制作台和队列里都只留一个**继续制作**，左下角不再把做完的作品算进队列。
- 剧本页从第一个改编的章节打开，不再停在书名页报错；还没有章节发布时，**进入故事**会直接说明。
- 点**继续制作**会沿用审过的剧本，中途改过设置或设定也不会整章重写；断在半路的文字回复会补发，上次没画成的图会接着画。
- 段号标签中间有断档时，做完的章节照常发布。
- 美术监修一直退回的图会先用上，并附上监修意见，不再换成灰色占位图，你可以随时更换。
- 立绘不再因为尾巴、发梢或衣袖碰到画布边缘而作废。体型高大的角色或长武器超出画面时重画一次，仍然如此就直接用上，不再换成灰色占位图。
- 图片服务限流或暂时不可用时，会拉长每次重试的间隔。这类请求没有被受理，不再要求你逐张确认后才能继续。
- 新出场的人物、地点和插画都有看得懂的名字；标题自带编号的章节不再重复编号。

#### 图片更细腻

- 立绘按角色身高显示大小：资料员会记下每个人的身高比例，孩子矮一些，巨汉占满画面，巴掌大的精灵浮在半空。想调整就告诉制片，已发布的章节也会跟着变。
- 章节看板的缩略图用本章自己的插画或地点，不再每章同一张。全部章节发布后不再显示**开始制作**。
- 图片加载完淡入，可点开的图悬停时轻微推近；立绘脚下有一层柔和的台光，不再贴在平板灰底上。

#### 和角色对话

- **导出与分享**新增**角色卡与世界书**：每个角色导出一张带设定的 PNG 角色卡，整部作品的设定导出成世界书，可以直接导入 SillyTavern。开场白和示例对话取自已发布的章节。

## [0.3.4] - 2026-12-18

### English

#### See every result and decide yourself

- Every drawing stays as a candidate. Images that fail the technical check or get sent back by the art supervisor are kept and labeled with the reason. You can open them full size, adopt one anyway, redraw with your own notes, or discard just that image. Previously adopted images stay in the list, so you can switch back to an earlier version.
- Conversation cards, the asset error page, the story bible and batch redraws now share the same candidate list and actions.
- Turn off **Review images automatically after generation** in the production workflow settings to have finished drawings go straight to you.
- Background, CG and key visual drawings are no longer rejected for not filling a fixed share of the frame. That check caused repeated failed key visuals.
- When the reviewer reaches the revision limit, a decision card lets you accept the current draft and continue, or request another round with your notes. A failed writer keeps the text it already produced, and the submitted script can be expanded in the conversation.

#### Recovery and error messages

- Temporary image service failures (timeouts, gateway errors, rate limits) resume in place without losing the selected style references or finished crew work. A retry approved after a failure is no longer refused as a duplicate.
- The studio shows the actual cause of a problem, including the HTTP status and how many attempts were sent, instead of a generic "Needs attention".

### 简体中文

#### 每个结果都看得到，由你决定

- 每次绘制的图都会留作候选。技术检查未过、被美术监修退回的图也会保留，并标出原因。你可以放大查看、直接采用、按自己的意见重画，或只放弃这一张。之前采用过的图也留在列表里，随时可以改回去。
- 对话卡片、素材出错页、设定集和批量重画使用同一份候选列表和操作。
- 在制作流程设置里关闭**生图后自动审核**后，画好的图会直接交给你挑选。
- 背景、CG 和主视觉不再因为“主体没有占满画面中央固定比例”而被拦下。主视觉反复绘制失败就是这项检查造成的。
- 审稿达到返修上限时会弹出裁决卡：可以接受现稿继续，也可以附上意见再改一轮。编剧中途失败时保留已写出的正文，提交的剧本稿可以在会话里展开查看。

#### 恢复与错误提示

- 图片服务临时故障（超时、网关错误、限流）会原地续接，保留已选的画风参考和已完成的协作结果。故障后获准的重试不再被当成重复请求拒绝。
- 制作台会写出问题的具体原因、HTTP 状态和已发送次数，不再只显示“需要处理”。

## [0.3.3] - 2026-12-18

### English

#### Resume interrupted work

- If a text reply stalls or the connection drops, Novelive retries just that request up to twice. If it still fails, continue in the same conversation or switch models without repeating completed work. Stopping a task cancels pending retries.
- Follow-up messages stay in order when you resume. The crew keeps completed research, tool results and the writer’s notes. The studio, queue and notifications point to the same action in the conversation.
- If an image was generated but the download failed, retry the download instead of paying to generate it again. If delivery is uncertain, Novelive asks before sending another drawing request.

#### Conversations, usage and library

- Select text in a conversation and right-click to quote it. Click artwork or an image attachment to open a larger preview.
- Total input now includes cached tokens. Requests still count when a provider omits token usage, and missing figures are distinct from a reported zero.
- Removing the open work closes its sidebar and conversation. **Remove from library** keeps the files. **Delete project permanently** deletes the entire project folder, including every volume in it, without using the recycle bin.
- If a save is damaged, open the work from the library or its chapter list to back up the original file and start with a new save. Unsaved script edits also survive a reconnection to the creator service.

### 简体中文

#### 从中断处继续

- 文字回复超时或断流时，Novelive 只自动重试当前请求，最多再试两次。仍未成功时，可以在原会话继续或切换模型，不必重跑整个环节。主动停止会取消等待中的重试。
- 恢复后按顺序处理插话，保留已完成的核读、工具结果和编剧备料。制作台、队列和通知指向同一条待处理消息。
- 画面已生成但下载失败时，只补下载，不重新绘图。无法确认是否已出图时，会先询问你，再决定是否重新发送绘图请求。

#### 会话、用量与书库

- 选中对话文字后，右键即可引用。点击画面或图片附件可放大预览。
- 总输入包含缓存读取的词元。供应商未返回用量时仍计入调用次数，缺失的统计不再显示为零。
- 移除当前作品时，侧栏和会话一起关闭。**从书库移除**会保留文件；**永久删除工程**会直接删除整个工程文件夹及其中的所有卷，不经过回收站。
- 存档损坏时，可从书库或章节目录进入播放器，备份原文件后重建存档。创作端重连时会保留尚未提交的剧本修改。

## [0.3.2] - 2026-12-17

### English

#### Production and review

- Interrupted revisions now resume from the latest saved script. The reviewer sees the current draft without carrying earlier drafts into each new round. The queue distinguishes a full context window, a cut-off reply, and a lost connection.
- Staging and artwork changes now go to the producer for approval instead of sending the script back to the writer. Once you approve, the crew can start the work without restarting the whole project. Apply the changes, then choose **Resume review**.
- Fixed approval cards disappearing while the crew edited the outline or while you reviewed several outfits. You can also approve a batch directly from the producer’s conversation.

#### Artwork and desktop

- When revising an outfit, the painter keeps the base portrait, your chosen candidate, and explicitly selected references before filling any remaining slots with style samples. If the model cannot fit the required images, Novelive tells you before sending the request.
- Parallel drawings can safely share the same reference images. Excluding a chapter from adaptation no longer hides its original illustrations.
- Restaging preserves camera moves and effects. If a move would lose the character it depends on, the original scene stays intact and the director gets a correction prompt.
- Improved long descriptions and character relationships in the story bible. Fixed clipped language choices in narrow windows and missed clicks at the top-right corner of a maximized window.

Thanks to @nihao95287 ([#5](https://github.com/Shizuku-Yume/Novelive/pull/5), [#6](https://github.com/Shizuku-Yume/Novelive/pull/6)) and @catYumor ([#8](https://github.com/Shizuku-Yume/Novelive/pull/8), [#9](https://github.com/Shizuku-Yume/Novelive/pull/9), [#10](https://github.com/Shizuku-Yume/Novelive/pull/10)) for their contributions.

### 简体中文

#### 制作与审稿

- 返修中断后可从已保存的最新剧本继续。复审只读现稿，不再反复带入旧稿。制作队列会区分上下文已满、回复被截断和连接中断。
- 站位、布景和画面问题交给制片确认，不再让编剧为此重写剧本。批准后，导演或画师即可开始返工，无需重启整部作品的制作。应用修改后，点**继续复审**即可。
- 修复制作组修改目录时确认卡消失、审核多套造型时其余卡片失效的问题。也可以直接在制片会话里批准整批返工。

#### 绘图与桌面界面

- 修改造型时，画师优先保留基准立绘、选中的候选图和明确指定的参考图，剩余名额再放画风样本。必选图片超出模型上限时，会在发送请求前提示。
- 修复并行绘图共用参考图时可能发生的写入冲突。将章节排除出改编范围后，仍能查看该章的原书插图。
- 整场重排时保留镜头和特效。如果重排会让移动指令找不到对应角色，系统会保留原稿并提示导演修正。
- 优化设定集长文和角色关系的排版。修复窄窗口下目标语言选项被截断，以及窗口最大化后点击右上角无法关闭的问题。

感谢 @nihao95287（[#5](https://github.com/Shizuku-Yume/Novelive/pull/5)、[#6](https://github.com/Shizuku-Yume/Novelive/pull/6)）和 @catYumor（[#8](https://github.com/Shizuku-Yume/Novelive/pull/8)、[#9](https://github.com/Shizuku-Yume/Novelive/pull/9)、[#10](https://github.com/Shizuku-Yume/Novelive/pull/10)）的贡献。

## [0.3.1] - 2026-12-17

### English

#### Crew conversations

- Click the avatar to switch crew members. Use **Switch conversations → New conversation** to start a separate discussion without interrupting production. The first message names the conversation, and each draft stays with its own thread.
- Drag the panel’s left edge to resize it. Replies support Markdown. Expand an activity to read the model’s available reasoning summary, inspect a tool result, or follow a handoff to the other member’s conversation.
- Volume outlines now open with a short overview and chapter titles. Production plans show which steps need your approval before you expand the full list.

#### Production and artwork

- **Needs you** opens the relevant decision card. Resolved or replaced requests leave the list. Returning a draft for revision passes along your feedback and keeps it on the original card.
- Crew members can delegate read-only research to subagents. Independent images can render in parallel. Opening an image now takes you to the right Painter and Art Supervisor conversations.
- Switching priority keeps the previous work in the queue. Revising the outline again now opens a current approval card instead of an expired one.
- Fixed misplaced source illustrations and improved recovery after interrupted requests. In style previews, attach a reference image to draft a prompt from it.

#### Editing and reading

- Right-click selected text to copy it. Fixed wrapped paragraph numbers in the source reader and overlapping long summaries in **Story bible → World & terms** ([#4](https://github.com/Shizuku-Yume/Novelive/pull/4), thanks @nihao95287).
- Reduced desktop text size slightly and fixed clipped controls. Writer presets no longer apply sampling overrides.

### 简体中文

#### 制作组会话

- 点击头像切换成员。想另谈一个问题，点**切换会话 → 新建会话**，不会打断制作。会话按首条发言自动命名，切换时各自保留草稿。
- 拖动左缘可调整会话窗宽度，回复支持 Markdown。展开过程行可查看模型提供的思考摘要和工具结果，点击交接记录中的头像可跳到对方的会话。
- 分卷大纲先显示概述和章名，点哪章读哪章。制作流程先列出需要手动确认的环节，完整步骤和设置按需展开。

#### 制作与绘图

- 从「需要你」直接跳到对应的确认卡，处理完或被替代的事项自动移出列表。退回时，负责成员会收到修改意见，原卡也会保留当时的决定和反馈。
- 制作组成员可委派子助手并行查阅资料，多张独立画面可同时绘制。从具体图片进入会话时，能找到负责该图的画师与美术监修。
- 切换优先制作的作品后，原作品仍留在队列里。再次修订目录时，不再打开已经失效的确认卡。
- 修复原书插图错位，改进请求中断后的提示和恢复操作。画风试画时，可上传参考图让 AI 根据图片写提示词。

#### 编辑与阅读

- 选中文字后可右键复制。修复原文多位段号换行，以及「设定集 → 世界与术语」中长摘要与后续条目重叠的问题（[#4](https://github.com/Shizuku-Yume/Novelive/pull/4)，感谢 @nihao95287）。
- 略微调小桌面界面字号，修复部分控件被截断的问题。编剧预设不再覆盖采样参数。

## [0.3.0] - 2026-12-16

### English

**Before you upgrade:** Novelive 0.3 uses a new project format and does not migrate 0.2.x projects. Back up your project folders and keep the previous app if you need to continue editing them. To start a new adaptation, import the original manuscript into 0.3.

#### Work with a production crew

- **Talk to the right person.** Open a conversation with the Producer, Archivist, Writer, Reviewer, Director, Painter, or Art Supervisor. Return to a previous conversation to see what changed or pick up where you left off.
- **Follow a chapter in the Studio.** See what’s running, what needs a decision, and which chapters are playable. Revisit the outline, illustrations, art style, or character designs and preview the impact of a change before applying it.
- **Playtest any published chapter.** Ask the crew about the current scene without leaving the player, or jump to the script, edit a line, and return to see the result.

#### Shape the adaptation

- **Set your own workflow.** Choose a preset, adjust stages and approval points, or override a single chapter. Each role can have its own model, reasoning level, tools, and system prompt.
- **Fine-tune the writing.** Writer presets bring prompts, style instructions, sampling settings, and find-and-replace rules together. Compare script edits with the current draft and trace passages back to the source.
- **Keep the artwork consistent.** Start with a saved style or develop one in the project. Review outfits, expressions, locations, and illustrations in the story bible. Select exactly which images to redraw and compare candidates before replacing anything.

#### Library, models, and sharing

- Choose **Just play** to skip model setup. You can configure providers later without switching modes. Notifications now group decisions and errors by work.
- Mix providers, review detected model capabilities, and set image sizes by model family. Usage charts break down requests, tokens, and images by work, chapter, model, or role.
- Preview which chapters are playable and which appear only in the table of contents. When installing a series update, choose which works to update. You can also import a package as a separate project.
- Fixed flicker when switching between the library and saved art styles. Text contrast, control sizes, and empty states are now consistent across window sizes.

### 简体中文

**升级前请先备份：** Novelive 0.3 采用新的工程格式，不会迁移 0.2.x 的创作工程。请备份工程目录；如果还要继续编辑旧工程，请保留旧版应用。想用新版重新改编时，可在 0.3 中导入原文新建作品。

#### 和制作组一起创作

- **直接找负责的成员聊。** 制片、资料员、编剧、审稿、导演、画师和美术监修各有自己的会话。打开之前的对话，就能查看处理结果，接着讨论和修改。
- **在制作台跟进每一章。** 哪一步正在进行、哪些事项等你确认、哪些章节已经能玩，都能直接看到。目录、插图、画风和角色造型可以随时回看，修改前先查看影响范围。
- **每个已发布章节都能试玩。** 在播放器里直接和制作组讨论当前场景，也可以跳到剧本改一句台词，再回到原处查看效果。

#### 按自己的方式改编

- **自定义制作流程。** 选用流程预设，调整步骤和确认节点，或只为某一章单独设置。每个职务都能配置模型、思考等级、可用工具和系统提示词。
- **细调编剧文风。** 编剧预设集中管理提示词、文风要求、采样参数和正则替换规则。编辑剧本时可以对照修改前后的差异，也能追溯到原文段落。
- **统一作品画风。** 可以套用画风库，也可以从作品本身出发自由创作。设定集集中展示角色造型、表情、地点和插画。重画时可逐张选择范围，对比候选图后再决定是否替换。

#### 书库、模型与分享

- 选择「只游玩」即可跳过模型配置，日后添加供应商就能开始创作。通知按作品归类，集中列出待确认事项和异常。
- 支持混用多家供应商，自动识别模型能力，并按图片模型类型设置分辨率。用量图表可按作品、章节、模型或职务查看请求次数、词元用量和图片张数。
- 导出前可预览哪些章节可游玩、哪些只保留目录。安装系列更新时可以只更新选中的作品，也可以把作品包另存为独立工程。
- 修复书库与画风库切换时的闪烁，统一不同窗口尺寸下的文字对比度、控件大小和空白页布局。

## [0.2.0] - 2026-12-09

### 新增

- **画风库**
  - 支持独立创建与管理可复用的画风资产：上传参考图后自动分类（区分立绘、场景、CG 与黑白图），干净立绘直接保留为样本，非立绘插画自动转为同人物立绘并经视觉审核把关与失败重画，生成精简的两栏画风描述。
  - 顶部新增独立「试画」页签，可自由输入提示词并附带人物参考图测试画风效果，也可跳过直接入库。
  - 确认入库的画风可绑定至任意作品，出图时按素材类型与人物标签自动带入对应参考图。
- **视觉设定工作台**
  - 全新视觉设定工作台取代原有「确认点 1」，支持风格卡与角色卡草稿编辑、自定义参考图、定稿与版本历史回看。
  - 新增插图人物自动裁切：自动为设定集中的所有已知角色裁出全身与脸部参考图，并看图生成更准确的角色外形卡。
  - 导入向导新增「视觉想法」步骤，作品设置新增对应确认点开关；定稿后的主视觉同步展示于书库封面、作品概览、侧边栏与导入作品，并自动提取默认界面主色。
- **全新的「运行记录」页面**
  - 以独立页面取代原有「运行追踪」面板与章节抽屉，按工作流执行（准备制作、章节制作与重做、Agent 对话、画风库分析、单图重绘）组织记录，耗时按活跃运行区间合并计算。
  - 展示执行概览、流程节点与结果卡，检视侧栏支持查看各轮提示词、候选图、视觉审核判定与文本输出，并可直接发起停止/继续、前往确认、重做章节、重绘图片或跳转编辑器与设定集。
- **细分生产角色直选任意模型**
  - 「设置 → 模型角色」中的细分生产角色不再受限于核心角色槽，可直接选择任意已配置的供应商模型并支持实时预检提示。
- **创作工具与工程体验增强**
  - 编辑器支持行级台词编辑、差异对比视图、撤销与修改历史、制作中只读锁及常用快捷键；支持在系统文件管理器中定位工程文件。
  - 设定集支持在准备阶段实时查看生成进度、行内编辑条目与保留过期素材；支持跨卷定位与原文浮层预览、点击参考图直接查看。
  - Agent 对话面板支持失败回合重试与后台任务进度卡；单图重生成统一支持替换、多选候选、附加指令与下游连带过期提示。
  - 导入向导支持中途取消与断点继续；模型设置支持切换 API Key 显示/隐藏。

### 变更

- **全站界面与交互重构**
  - 全面重构设定集（档案化布局与行内冲突审阅）、编辑器与运行记录页面，优化宽窄屏排版与信息层次。
  - 统一全站同心圆角阶梯、排版字重、深浅色表面层级、弹层背景与交互焦点样式。
  - 精简用量统计页面，移除估算参考金额，仅保留准确的 token 用量统计。
- **生图管线与视觉审核升级**
  - 画风描述与分类参考图统一接入角色、场景与 CG 出图，视觉审核改为按画风细项逐项对比。
  - 优化立绘构图留边说明，放行零星发丝触边，仅拦截真正被裁断的主体；永久性失败的造型候选重开后不再自动重画。
  - 导出 `.novelive` 作品包时不再打包上传的本地原图参考。

### 修复

- **语言模型图片压缩与传输层总量兜底**
  - 全流程发往语言/视觉模型的图片（画风库分类/描述/样本审核/试画、生产视觉审核、EPUB 插图筛选、插图裁切、设定集卡片与对话看图）统一等比缩放并压缩，同时在传输层增加单次请求图片总量兜底，避免高分辨率多图请求触发上游体积超限（429）；落盘原图与生图模型参考图仍保持原分辨率。
- **删除作品联动清理**
  - 从书库删除作品后同步清理制作队列中的残留条目与运行状态。
- **缩短设定集与编辑器打开等待时间**
  - 优化设定集定位原文时的索引查询，消除打开设定集与编辑器时的数秒同步阻塞。
- **画风库与界面细节修复**
  - 修复画风库中手动修正素材分类后，样本生成未按新分类转换/直用的问题。
  - 修复编辑器在窄屏或打开 Agent 面板时剧本/原文栏不可见、角色/背景重绘菜单点击无响应及页头控件重叠的问题。
  - 修复多条目模态框（如写手预设）内容超出视口无法滚动点击保存、底部下拉菜单被窗口裁切，以及配置变更后 Agent 对话栏未实时刷新的问题。
  - 修复切换浅色/深色主题偶发保存失败提示、空白页图标对齐偏差、无作品时游玩项悬停高亮异常、高级设置二级展开层缺少背景、暗色选中态边框异常与弹层焦点阴影裁切等问题。
  - 修复多处窗口状态持久化、应用卡顿检测与单实例唤醒稳定性问题。

## [0.1.0] - 2026-12-01

首个公开发布版本，支持将小说改编为视觉小说并离线游玩 `.novelive` 作品包。

### 新增

- **离线游玩 `.novelive` 作品包**
  - 无需配置 API Key，支持双击 `.novelive` 文件或在应用内导入作品包游玩，导入后在本地保留独立副本。
  - 支持背景、角色立绘、CG、前景、镜头运镜、粒子、遮罩与滤镜演出，以及对白、内心独白、旁白、字幕四种文本样式和自定义文本标记、注音、句中停顿与文字变速。
  - 支持自动播放、跳过已读、历史回溯与跳回、隐藏界面、字号与语速调节、快存与普通存档、跨章回滚和章节目录重看；导入新版作品包时按 ID 自动迁移存档并将旧版移入回收站。
- **Novelive Agent 小说改编**
  - 支持导入 TXT、EPUB、Markdown、DOCX 与可提取文字的 PDF 原著；工程按「系列 → 卷 → 作品 → 章节」组织，续作可加入已有系列沿用设定。
  - 自动逐章预览全书并按卷生成设定集与术语表，在「确认点 1（主视觉与主要角色造型）」与「确认点 2（第一章试玩）」暂停确认，确认后在后台按卷制作其余章节。
  - 支持多作品排队、章节优先、立即停止、崩溃恢复、系统托盘后台运行与制作期间防休眠。
  - 内置本地图像放大降噪（默认 2K、可选 4K，提供动漫、快速、保留细节三档模型）与本地抠图功能。
  - 提供剧本编辑器与 Agent 对话面板，可修改台词、旁白、表情与文本标记，保存创作规则并对照原文双向跳转；支持撤销与修改历史、单场景重写（支持差异勾选）、单图重绘与设定集修改。
  - 支持按单部、整卷或整个系列导出 `.novelive` 作品包（默认不含原文，可选附带），也可将已导出的 `.novelive` 重新导入为工程继续编辑。
- **多供应商模型与用量统计**
  - 支持添加多个模型供应商，兼容 OpenAI 兼容、OpenAI Responses 与 Anthropic Messages 接口，支持拉取模型列表、匹配 OpenRouter 目录与单模型连通性测试。
  - 支持为 5 个核心角色（快速、主模型、写作、视觉、图片）与 10 个细分生产角色指派模型；API Key 仅在本机加密保存并在界面掩码展示。
  - 提供用量统计面板，按作品、制作阶段和模型统计 token 消耗与参考金额。
- **多语言与主题**
  - 界面支持简体中文、繁體中文、English 与日本語，提供浅色与深色两套主题。
- **桌面平台与版本更新**
  - 提供 Windows（x64）、macOS（Apple Silicon）与 Linux（x64）桌面客户端。
  - Windows 与 Linux 支持在应用内下载新版本并重启安装，macOS 在检测到新版本时提示前往下载页手动更新。
