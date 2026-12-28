# Changelog · 更新日志

Each new release lists changes in English first, then in Simplified Chinese. Entries follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

每个新版本先列出英文说明，再列出简体中文说明。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [Unreleased]

### English

#### Added

- Add music you have permission to use in work settings and describe its mood. Choose a track for a scene or let the director choose. Exported books play it offline.
- Set rain, wind, crowd, fire or night insects for a scene. Turn ambience on in playback settings to hear it. Mute both channels from the player.
- The director can plan a key gesture for a lead, reuse a group portrait for bystanders, and keep a face in shadow until the reveal. Event-only outfits no longer need a standing portrait.
- For a change to one prop, the director can select part of an approved background. The new version preserves everything outside the selection.
- In the script editor, distinguish letters, signatures and intertitles from ordinary narration. The writer can also carry a short action straight into the next line of dialogue.
- Finished books keep the last page visible. Replay, return to the library, or enter the story if the project or installed edition is available in your library. Ongoing works still show the latest-progress notice.
- Try a passage as text first, then optionally add a background and up to two characters. See which images can be reused and confirm how many to generate. You can adopt the dialogue and available images even if some are missing.
- When you check a source in the story bible, returning brings you back to the same entry and search results.
- Review or correct a portrait’s facing direction and asymmetric details in the story bible. The director can use these notes when planning a conversation. If two characters face away, compare a position swap in screening before applying it to the draft. No image is flipped.
- In Enter the story, select a previous line to start a separate branch. You can see where each route split, review public choices and outcomes, and return to completed routes.
- In Live preview, select a passage to adjust its staging or ask the director for suggestions. Compare versions before adding changes to the draft.
- Check a scene or chapter locally for characters who linger or expressions that change a line late. To review scenery, actions or props with a vision model, choose which frames to send.
- Compare adjacent shots for a missing prop, a change of clothing or an expression that resets after an illustration. You choose whether to send the two frames for visual review.
- Local screening can flag a long passage repeated in another scene, even when the speaker changes. You can compare both locations and keep deliberate repetitions.
- Screening can take you to a line where a planned change is missing or the wrong person appears to be speaking. The director can keep a voice offstage or leave a change to the text and explain why.
- Screening checks what returns after an illustration or gesture and who is shown during an introduction. When a voice is hard to place in a crowd, the speaker’s name can include a location for that line.
- A brief appearance no longer needs a portrait up front. The director can still request one when a scene needs it.
- In Enter the story, you can speak privately to someone in the scene. Different storylines keep separate records of who learned what and who holds each item.
- Enter the story keeps the names you mention in dialogue without treating them as proof of someone’s identity. People you meet appear in the cast even without a portrait, with names instead of speaker numbers.
- Turn a selection from one storyline into a separate, editable side story without changing the original work or your saves.
- Crew members can look up the source, script and story notes up to a particular chapter. They can also consult examples of techniques such as planting clues, pacing a scene and composing an illustration.
- Changes the crew suggests to a work’s rules take effect only after you approve them. You can edit a rule’s wording, role and chapter in work settings.
- Conversations now offer read-only, no-image and selected-line editing modes for a single task.

#### Changed

- Compare the initial image estimate with the estimates after outline approval and storyboarding. The studio keeps the current total and images drawn in view. If production runs well over the initial estimate, it lets you know once without stopping.
- Books using the same image model and account share up to four simultaneous requests. If the provider’s queue fills up, Novelive sends fewer at a time.
- You can expand a failed drawing’s details to see the provider’s error code, type and message, even after reopening the book.
- Sample previews show when the writer is preparing notes or writing. The first ordinary line appears at once. If a provider can’t list its models, you can still enter a model ID and return to the same passage.
- When setting up your first sample, enter the endpoint, API key and text model ID together. Save to return to the selected passage, or leave the ID blank to fetch the provider’s list.
- When a provider lists its models, settings flag unlisted IDs and suggest a correction for a unique spelling match. Custom IDs still work.
- For a single chapter, review the original and confirm the outline directly. Splitting and bulk edits are still available.
- Play chapters while artwork is unfinished or drawing is off. Missing pictures are marked as placeholders and update when you adopt the artwork. Retrying an unchanged publication no longer sends the chapter back to the writer.
- After applying script edits, replay from the first change without moving your reading position or overwriting a save.
- The writer and reviewer can compare recurring phrases with a short passage from the preceding chapter. The director can tell the artist which props, clothing and expressions should stay the same or change between shots.
- Imported books show the opening passage rather than publishing progress. During playback, menus stay dark, saves put the scene first, and the ending leaves the final artwork visible.
- Letters line up with narration and have a clearer next-line indicator. Artwork warnings now explain in your language when you can keep playing with a placeholder.
- The writer can consult a guide to pacing dialogue and distinguishing reported events from flashbacks. The reviewer now checks who actually witnessed an event.
- The director can briefly move in on a character’s reaction and restore the framing on the next line. Pauses and impacts are reserved for requested staging changes.
- Characters pick up a little color from the scene, and listeners are slightly dimmer during dialogue. Turn off Character lighting to use the original colors. Switching expressions no longer makes the background show through.
- Choose a reading style for each work and preview its title from the play settings. Resuming a story still takes you straight to your place.
- Jump from a crew role to its active provider. Request details show the recorded connection, model and cache usage when available.
- At the end of a first-chapter playtest, you can approve the published version directly. If you played a draft, you can return to the script instead.
- You can choose your source file and review the import before setting up a model.
- Recent works now distinguish the editable project from an installed copy, even when their titles match. You can open the first conversations in a long list while the rest load.
- The studio shows how to start or resume production and hides actions that need finished artwork or a playable chapter.
- Long conversations keep the current request and references while sending fewer duplicate copies of material the crew has already read.
- If a drawing request was sent but its outcome is unknown, the queue now asks which image to regenerate. Resuming production no longer resends those requests.
- The usage page groups requests by source, including production, conversations, producer updates and interactive stories. Opening a project upgrades its usage records. Back it up first if you need to keep using an older version of Novelive.
- Chapter readers receive the source text with their assignment and can look up more when needed.
- The director submits staging notes with the scene and only needs to finish missing scenes after a partial delivery.

#### Fixed

- Repainting one character in a chapter no longer expands to other chapters or unrelated pictures. Invalid chapter moves and incomplete reorders leave the project unchanged.
- Batch replacement validates the full selection before saving. Turning off setting edits also leaves the glossary alone. Editing a series entry no longer copies private work overrides back into it.
- Crew updates now distinguish approval from starting work, and adopting artwork from updating a playable edition. Removed the unsupported finalization action.
- Changing or fulfilling a promise in story mode closes the corresponding old promise, not a separate private agreement.
- To check an existing project for catalog inconsistencies or suspected setting conflicts without modifying it, close it and run `node scripts/check-project.mjs <project-directory>` from the source checkout.
- If the image service may have charged you but no picture arrived, you can choose whether to redraw that picture. Other pictures can continue without waiting for your decision.
- The studio now counts the pictures needed for the current outfits and expressions, without counting a shorthand name as another drawing.
- Changing a line that brought someone back no longer silently reuses the old cue. Screening also catches a character who appears too early even when the background changes on time.
- If a volume outline is missing its summary, the archivist now sees what to fill in instead of being told the outline is complete.
- Fixed an issue where a rejected sample request showed only a generic error. You can now see the service’s explanation when available and open model settings without losing your selection.
- A successful retry clears the writer’s old sample error in the studio. The original failure remains in session history.
- The writer now checks for passages accidentally adapted in two scenes. Intentional quotations and repetitions can stay.
- Fixed an issue where reconnecting mid-scene could splice two different versions of the story together.
- Fixed a problem where a correction sent as the writer finished a chapter could be left unanswered.
- Undo in a request to the writer or director now edits that request, not the script.
- After changing a style description, save it before asking AI for help or generating a test image. This prevents using the previous description by mistake.
- Total input tokens and the cache read percentage now include cache writes reported on new requests.
- Fixed a problem where only the first image was kept when the image service returned several options for the same asset.
- When one model ran out of quota, production showed as running but did nothing for hours, even after switching models. It now stops right away, shows when the quota comes back, and continues as soon as you switch to another model.
- When a provider dropped the connection partway through a long reply, production stopped with "unknown error". It now reconnects and carries on by itself.
- Error messages now say what went wrong, including the provider's own words, instead of asking you to "check the delivery status".
- If the visuals of one chapter fail, the other chapters still get made. Retrying only redoes that chapter.
- The studio now says when a chapter is using stand-in images, and **Retry all** redraws them and updates the published chapter.
- Fixed an issue where queued images kept retrying after the provider ran out of quota. Drawing pauses for that model and account, but writing and staging can continue. If the provider gives a reset time, you’ll see it with the reason for the pause.
- Fixed an issue where resuming production could generate pictures that a revised scene no longer used.
- Fixed an issue where an interrupted illustration brief could be sent with a different drawing request.
- Changing a model no longer throws away reviews and staging that are already finished.
- Good expression images are no longer rejected and redrawn because of a slightly different outline or trousers cut out with the background. Missing parts are filled in from the base portrait.
- Stopping production while images were being reviewed marked them as rejected, so they would be drawn again. They now stay in place and are reviewed when you continue.

### 简体中文

#### 新增

- 在作品设置中导入有权使用的本地配乐，标明情绪。在剧本里为每场选曲，或交给导演选择。导出的作品包可以离线播放。
- 每场可选雨声、风声、人群、炉火或虫鸣。在游玩设置里开启环境声，播放时可一键静音。
- 导演可以为主要角色安排关键手势，让在场的围观者共用一张群像，或把面容留到剧情揭晓时再照亮。只在事件插画中出现的造型不再单画站姿。
- 道具变化时，导演可以选取定稿背景的一部分来改。新版本保留选区外的原画。
- 在剧本里可以将整句旁白改为书信、署名或报幕。编剧也可以让短动作直接接入下一句对白。
- 全书读完后保留末页，可重新播放或回到书库。书库中有可用的工程或对应安装版本时，还能「进入故事」。未完作品仍提示已读到最新进度。
- 开工前可以先试写一段，再决定是否配上背景和最多两名人物。先看可复用的图，确认新画张数后才发送请求。图没画全也能采用，正式制作会沿用已采用的图、参考这段台词。
- 从设定集查阅原文后，返回会回到原来的档案、搜索结果和阅读位置。
- 可以在设定集核对立绘的朝向和非对称细节。导演首次安排双人对话时会参考这些信息。成片检查发现人物背对彼此时，可以对比原版和互换站位的效果，再决定是否采用到草稿。不会翻转图片。
- 在「进入故事」的回看里，选中一句再决定是否另走一条线。可以查看分叉位置、回顾公开选择和已知结果，也能回到已结束的路线。
- 在剧本的「预览编辑」中，可以选一段戏亲自改演出，也可以请导演提建议。对照播放后再选要放进草稿的改动。
- 成片检查可以在本地找出角色长时间留在场上、表情晚一句才切换的位置。要让视觉模型核对场景、动作或道具，可以先选要发送的画面。
- 成片检查可对照姿势或插图切换前后的画面，核对手持物、衣着与神情是否接得上。是否将两帧送交视觉模型，由你决定。
- 成片检查可以在本地找出不同场次里重复的长段台词或旁白，即使说话人换了也能对照两处位置。刻意重复的段落可以保留。
- 成片检查能定位到画面没跟上剧情、容易认错说话人或新来者的那一句。导演可以明确安排画外音，或说明为什么把变化留在文字里。
- 插画或动作结束后，成片检查会核对是否又回到旧画面，也会提示旁白介绍的人与镜头不符。群像里难辨谁在说话时，名字条可以只在这一句标出声音来自哪里。
- 临时出场的角色或造型不必提前画立绘。分镜确实需要时，导演仍能安排上台。
- 在「进入故事」里，可以单独和在场的人说话。每条分支分别记录谁知道了什么、物品到了谁手里。
- 「进入故事」保留你在对话中提到的名字，不再把提名当成认出了眼前的人。没画立绘的人也会出现在人物栏，台词署名显示称呼而不是数字。
- 可以从一条故事线选取片段，整理成可编辑的独立番外，不修改原作和存档。
- 制作组可以按「截至哪一章」查原文、剧本和设定，也能按需查阅伏笔、情感节奏、构图等创作方法和示例。
- 制作组提议的规则经你确认才生效。在作品设置里可以修改规则内容、适用职务和章节。
- 和制作组对话时，可以把本次委托限定为只读、不出图或只改选中的剧本台词。

#### 改进

- 制作台显示已画张数和当前预计总量。打开估算详情，可以对照导入时、确认目录后和分镜完成时的三次预估。明显超出首估时只提醒一次，不中断制作。
- 多本作品共用同一账号和图片模型时，最多同时画四张图。服务商队列拥堵时会减少同时绘制的张数。
- 图片绘制失败后，可以展开详情查看服务商返回的错误代码、类型和原文。重新打开作品后仍可查看。
- 样片会显示编剧正在备料还是写稿，普通首句初次播放时直接显示。取不到模型列表时，可手动填入模型名并回到原选段。
- 首次看样片时，在同一处填好接口地址、密钥和文字模型 ID，保存后就回到原选段。也可以留空模型 ID，先获取列表。
- 取到供应商的模型列表后，设置会提示未列出的模型名。只有一个近似拼写时可直接改用，仍能保存自定义名称。
- 只有一章时，可直接看原文、确认目录。仍可拆分章节，在「更多操作」里批量编辑。
- 关闭绘制或配图还没画完时，也可以发布章节试玩。缺图处会标明占位，采用新图后更新。重试发布时，已经写好、没有改动的章节不再重写。
- 剧本改动应用后，可以从第一处改动直接重看，不改变阅读进度，也不覆盖存档。
- 编剧和审稿可以对照前一章的原文和台词，核对反复出现的用语。导演可以交代换镜前后哪些持物、衣着和表情要保留，哪些要变。
- 导入作品的书库卡片展示开篇摘录，不再显示制作进度。游玩菜单保持暗色，存档优先展示场景和台词，结尾不再遮暗整幅画面。
- 书信正文与旁白的起读位置对齐，继续标记更醒目。缺图提示会用当前界面语言说明能否先用占位图游玩。
- 编剧可以按需查阅转述与点击节奏的写作方法。审稿时会核对谁亲历、谁转述，避免把传闻写成事实。
- 导演可以在人物反应时推近镜头，下一句恢复原景。不再规定每场换几次表情，停顿和冲击留给主动要求的演出调整。
- 人物会略微融入背景光色，对话时听者稍暗。关闭「角色光照」即可显示原色。切换表情时，背景不再从脸和衣服上透出来。
- 可以在游玩设置里为每部作品选择阅读风格、预览标题。继续游玩仍直接回到上次的位置。
- 从职务设置可以直接查看生效的供应商。用量页可逐次核对请求的连接、模型和已报告的缓存用量。
- 试玩首章正式版本后，可以直接在章末确认本章。试玩未应用的草稿时，章末会提供返回剧本的入口，避免误确认旧版本。
- 还没配置模型时，也可以先选书，查看导入结果。
- 书库「最近打开」会区分同名的创作工程和安装版。会话很多时，首批会话载入后就能打开，不必等整张列表。
- 制作台会提示如何开始或继续制作。还没有画面或可玩章节时，相关操作暂不显示。
- 长会话会保留当前要求和参考依据，减少重复发送读过的同一份资料。
- 已发出却没拿到结果的绘图请求，可以在制作队列逐张决定是否重画。继续制作不会自动重发这些请求。
- 用量页可以按来源查看请求，区分制作、对话、制片通报和进入故事等活动。打开工程时会升级用量记录，如需继续使用旧版，请先备份工程。
- 资料员派出的核读助手接到任务时就能看到章节原文，需要时仍可继续查阅。
- 导演随演出一起交付说明，部分场次未完成时只需补齐缺少的场次。

#### 修复

- 指定一章重画角色时，不再扩大到其他章节，也不夹带无关图片。移动目标不存在或排序清单不完整时，原目录保持不变。
- 批量替换先核对完整范围再一起保存。选择不改设定时，术语表也不动。修改系列设定不再带入单部作品的私有内容。
- 制作组会区分已批准与已开工、采用图片与更新游玩版。移除了实际无法执行的封版操作。
- 在「进入故事」里，改约或履约后相应的旧约不再挂着，其他私下约定仍单独保留。
- 要检查旧工程的目录不一致或疑似设定串用，可关闭工程后在源码目录运行 `node scripts/check-project.mjs <工程目录>`。检查不改工程。
- 画图请求可能已计费却没收到图片时，你可以单独决定是否重画这一张。其他图片不用停下来等。
- 制作台按实际造型和表情估算还需画的图，不再把简写当成另一张图。
- 改写人物回场的句子后，原来的回场安排不再自动生效。换景和登场写在同一句时，成片检查也能发现提前出现的人物。
- 大纲缺少分卷摘要时，资料员会看到具体缺项，不再把部分保存误当成整理完成。
- 修复模型服务拒绝试写样片时只显示笼统错误的问题。现在可查看服务返回的原因，并保留选段前往模型设置。
- 同一选段重试成功后，制作台不再把编剧标成「出错」。原来的错误仍可在会话历史中查看。
- 编剧补写遗漏段落时，会先检查前一场是否已经演过，避免两场重复。有意引用或复现的内容可以保留。
- 修复「进入故事」断线续写时，可能把两次不同的剧情拼到一起的问题。
- 修复编剧快写完一章时可能漏掉创作者插话的问题。
- 在编剧或导演的要求框里撤销时，只改框里的文字，不再误撤销剧本改动。
- 改过画风描述后，需要先保存才能使用 AI 或生成试画，避免按旧描述出图。
- 修复总输入 Token 和缓存读取占比漏算新报告的缓存写入量的问题。
- 修复图片服务为同一素材返回多张候选图时只保留第一张的问题。
- 修复一个模型额度用完后，制作一直显示进行中却几小时没有动静、换了模型也没用的问题。现在会立刻停下并写明额度几点恢复，换一个模型就能接着做。
- 修复供应商中途断开长回复时，制作直接停在「未知错误」的问题。现在会自动重连接着做。
- 报错会写明到底出了什么事，并附上供应商的原话，不再让你去「核对交付状态」。
- 一章的画面出错时，其他章照常制作；重试只补这一章。
- 有图没画成、先用别的图顶着时，制作台会写明是哪几章；点「全部重试」会重画，并换进已发布的章节。
- 修复图片额度用完后，排队的图片仍在反复重试的问题。同一账号和模型会暂停出图，编剧和分镜仍可继续。服务商提供了恢复时间时，界面会随暂停原因一并显示。
- 修复修改分镜后继续制作，仍会绘制旧分镜中已不再使用的图片的问题。
- 修复绘图中断后，画师可能把上一张图的要求带到下一张图里的问题。
- 更换模型后，已经审完的稿和排好的分镜不再作废重做。
- 修复画得好好的表情图因为轮廓略有出入、或裤子连背景一起被抠掉而被退回重画的问题。缺的部分会用基准立绘补上。
- 修复验收图片时停止制作，画好的图被记成「驳回」而要重画的问题。现在这些图会保留，继续制作时接着验收。

## [0.3.8] - 2026-12-25

### English

#### Added

- Each work now has its own page with the synopsis, chapter list, reading progress, and the buttons to play or enter the story. Click the work in the sidebar to open it.
- **Retry all** in the studio picks up every image and chapter that stopped on an error, such as when the model quota ran out.
- **Live preview** on the script page shows the scene on top and the lines below. Edits appear in the picture right away, and clicking a line jumps to it. Go full screen to playtest with your unapplied changes.

#### Changed

- The sidebar now separates reading from editing. Playtesting starts from the script page, and the source text is found in the story bible.
- Playing from the work page no longer shows crew buttons. Playtesting keeps them and does not change the reader's progress.
- Inner thoughts are shown in translucent italics instead of an "(inner)" label, and dialogue sits a little lower in its box.
- Idle crew members are shown as a single row of avatars. Click to expand it.
- Each crew member now has one model setting. A member that follows a shared model also follows its thinking level.
- Adaptation notes open in a full editor, like system prompts.
- Images that stopped for the same reason are grouped into one card in the studio.
- Updated Electron and other bundled components with their latest security fixes.

#### Fixed

- With some models, drawing failed with "no attached picture was found in this conversation" even though none was needed, and production stopped at the key visual.
- When only part of a scene variation was changed after a rejection, the corrected image could not be used and the work stopped with nothing to act on.
- If the folder of one work in the library was moved or deleted, no other work could be opened in the studio.
- A reply cut off while the model was thinking is now requested again automatically. If the archivist finishes the reading another way, the old error no longer stays on the to-do list.
- The director no longer plans lying or crouching portraits, which could not pass the image check. Illustrations are used instead.

### 简体中文

#### 新增

- 每部作品有了自己的作品页，可以看简介、章节和阅读进度，也从这里开始游玩或进入故事。点侧栏的作品卡就能打开。
- 制作台新增「全部重试」。模型额度用完等报错让图片和章节停下后，一次就能全部接着做。
- 剧本页新增「预览编辑」：上面看画面，下面改台词。改完画面马上更新，点哪一句就放到哪一句；点全屏就能带着还没应用的修改试玩。

#### 改进

- 侧栏把看作品和编辑分开：试玩改从剧本页进入，原文在设定集里查看。
- 从作品页游玩时，不再出现「问制作组」等制作按钮；试玩时仍然保留，也不会改动阅读进度。
- 心里话改用半透明斜体，不再显示「(inner)」；台词在对话框里的位置稍微下移。
- 空闲的制作组成员收成一排头像，点击展开。
- 每位成员只需设置一个模型；跟随公用模型时，思考量也一起跟随。
- 改编要求改用大窗口编辑，和系统提示词一样。
- 因为同一个原因停下的图片，在制作台合并成一张卡。
- 更新 Electron 等内置组件，包含最新的安全修复。

#### 修复

- 修复使用部分模型时，画师提示「这个对话里没有找到附图」，制作停在主视觉的问题。
- 修复场景变体被退回后只改一处时，改好的图换不上，作品停下却没有可处理事项的问题。
- 修复书库里有一部作品的文件夹被移走或删除后，其他作品的制作台也打不开的问题。
- 修复模型思考到一半断开时不会自动重试的问题；资料员已经补完的内容，也不再留下过时的报错待办。
- 修复导演安排趴着、躺着的立绘，导致图片一直通不过检查的问题。这类画面现在改用插画。

## [0.3.7] - 2026-12-24

### English

#### Added

- Ask the producer to stop after a given chapter. Production pauses once that chapter is published and waits for you.
- The bible lists a character's planned outfits before they are drawn.

#### Changed

- Illustrations now match the portraits of everyone in the scene, in the outfits they are wearing at that moment.
- Characters, places, and outfits in the bible appear in story order.
- On narrow windows, side columns shrink so that chapter titles, the script, and illustrations keep enough room.

#### Fixed

- A power failure while images are being saved no longer leaves empty image files. If an image is already damaged, you can replace it, and conversations that included it keep working.
- On Windows, production no longer stops with a file permission error when a project file is being read and saved at the same time.
- After an interruption, images that were drawn but not yet reviewed are reviewed instead of being drawn again.
- Portraits holding swords or silver objects are no longer rejected for having a checkerboard background.
- Changing the production steps in a conversation no longer leaves an old confirmation card that cannot be approved.
- English TXT files import correctly: chapters numbered with Roman numerals or words are recognized, a title on the line below is included, tables of contents are not imported as chapters, and lines broken at a fixed width are joined back into paragraphs.
- Portraits follow the outfit being drawn. Clothing from another point in the story, mentioned in the character's general description, no longer appears.
- Portraits cut off at the legs are aligned to the bottom edge instead of floating.
- Long books are read in batches, with progress shown in the studio. Production no longer stops because the model runs out of context.
- The sidebar updates when a work is renamed, published, or gets its cover.
- Expressions drawn slightly larger or smaller than the character's base image are realigned instead of being rejected.
- A work no longer stays marked as needing attention after its missing images have been added.
- The producer no longer draws a second key visual after the outline is approved.
- **Enter the story**: advancing the dialogue quickly could skip your turn.
- **Enter the story**: characters could go back to being called by their first description after their name was known.

### 简体中文

#### 新增

- 可以让制片做完某一章就停：那一章发布后暂停，等你看过再继续。
- 设定集会列出角色还没画的造型。

#### 改进

- 剧情插图里的每个人都和自己的立绘一致，穿的也是当时那一身。
- 设定集的角色、地点和造型按故事里出现的先后排列。
- 窗口较窄时先收窄侧栏，章节名、剧本正文和插图不再被挤掉。

#### 修复

- 修复保存图片时断电会留下空图片的问题。已经损坏的图可以直接换新，用过它的对话也能继续。
- 修复 Windows 上工程文件同时被读取和保存时，制作提示没有文件权限而停下的问题。
- 修复制作中断后，已经画好、只差验收的图又被重画一遍的问题。
- 修复拿着刀剑或银饰的立绘被误判为画了棋盘格背景的问题。
- 修复在对话里调整制作步骤后，旧的确认卡点不动的问题。
- 修复英文 TXT 的导入：可以识别罗马数字和单词编号的章节，并带上写在下一行的标题；目录页不再当成章节；按固定宽度断开的行会接回完整段落。
- 修复表情图比基准立绘略大或略小时被判为不合格的问题，现在会自动对齐。
- 修复缺少的图片补齐后，作品仍显示「需要处理」的问题。
- 修复确认目录后制片重复绘制主视觉的问题。
- 修复**进入故事**中快速推进对话时可能跳过自己回合的问题。
- 修复**进入故事**中角色报过名字后，又变回最初称呼的问题。
- 修复立绘混入其他时期穿戴的问题，现在只按正在画的那套造型来画。
- 修复腿部裁断的立绘悬空的问题，现在会对齐到画面底边。
- 修复长篇原文因模型上下文用尽而停止制作的问题。现在会分批通读，并在制作台显示进度。
- 修复作品改名、发布或有了封面后，侧栏没有及时更新的问题。

## [0.3.6] - 2026-12-24

### English

#### Improved

- Pending items in the studio show a preview of the image to review.
- You can ask the crew to redraw a character based on the book's original illustrations.
- When a character design is redrawn during review, the new image is added to the same card and selected by default.
- Characters generated in **Enter the story** now have facial expressions.
- In **Enter the story**, characters act according to their relationships with each other in the story bible.
- Small text edits are highlighted inline in the conversation. Completed approvals are shown in a compact form.
- The library fits more works on screen: single-volume works no longer repeat the series title.
- Expression thumbnails in the story bible are cropped to the face.
- The usage chart tooltip lists only entries with data.

#### Fixed

- Production could stop permanently after an image awaiting approval was replaced or discarded. Affected projects resume when opened.
- Characters could shift or change size slightly when their expression changed, and some expressions had rough edges. The fix applies to newly generated expressions.

### 简体中文

#### 改进

- 制作台的待处理事项会显示对应图片的预览。
- 可以让制作组参考原书插图重画角色。
- 审核角色造型时重画的图会加入同一张确认卡，并默认选中。
- **进入故事**中临时生成的角色支持表情变化。
- **进入故事**中的角色会按设定集里彼此的关系行动。
- 对话中的小幅文字修改会直接标出改动位置，已处理的确认卡改为精简显示。
- 书库每屏显示更多作品，单卷作品不再重复显示系列标题。
- 设定集的表情缩略图改为显示头部特写。
- 用量图表的提示框只列出有数据的项目。

#### 修复

- 修复待确认的图片被替换或放弃后，制作可能一直停住的问题。受影响的作品重新打开后会继续制作。
- 修复切换表情时角色轻微移位、大小变化，以及部分表情边缘不干净的问题。仅对新生成的表情生效。

## [0.3.5] - 2026-12-23

### English

#### Added

- **Enter the story**: play as a character from the book or one you create, start from any scene, and change what happens next. You can return to any line and try a different choice. Works with your own projects and imported packages, and requires a text model.
- Generate illustrations while playing, including places and characters that have no artwork yet.
- Edit by chatting with the producer: change dialogue or story bible entries, rename a character throughout the book, restage a chapter, or switch the art style.
- Attach a reference image when asking for a drawing, or ask to change only part of an existing image.
- Add existing project folders to the library with **Open project folder**.

#### Improved

- Character art uses the book's original illustrations as reference. Characters are shown at their relative heights, and minor characters have distinct designs.
- Expressions and backgrounds change in sync with the dialogue. For existing projects, ask the producer to restage the chapters.
- **Continue production** keeps approved scripts and finished images, and only generates what is missing.
- Production is faster: the next chapter is written while images are being generated, and several images are generated at once.
- Network errors and rate limits are retried automatically. If a request still fails, the message explains why.
- Sequels reuse the characters, places, translated names and art style of earlier volumes.
- Titles and names are translated for books in other languages. Copyright pages, blurbs and afterwords are excluded by default.
- Adding a model provider now takes two steps: enter the endpoint and key, then select models.

#### Fixed

- Adjusting character positions could delete the entire scene.
- Changing the writing style could reset other writer preset settings.
- **Continue this work** could fail after an interruption.
- Chapters containing unnamed speakers or missing images could not be published.
- The studio and crew were unreachable from the sidebar in short windows.

### 简体中文

#### 新增

- **进入故事**：扮演书中角色或自创角色，从任意一场开始，改变后续剧情。可以回到任意一句，尝试不同的选择。支持自己的工程和导入的作品包，需要配置文字模型。
- 游玩时可以生成插图，也可以为没有素材的地点和角色生成图片。
- 可以通过与制片对话来修改台词和设定、统一更改角色名、重新编排章节演出或更换画风。
- 绘图时可以附上参考图，也可以只修改图片的局部。
- 书库新增**打开工程文件夹**，用于添加已有工程。

#### 改进

- 角色绘制会参考原书插图。立绘按角色身高显示，配角有各自的造型。
- 表情和背景与台词同步切换。已有作品需要让制片重新编排章节演出。
- **继续制作**会保留已通过的剧本和已完成的图片，只生成缺少的部分。
- 加快制作速度：生成图片的同时编写下一章，并支持多张图片同时生成。
- 网络错误和限流会自动重试，仍然失败时会说明原因。
- 续作会沿用前几卷的角色、地点、译名和画风。
- 外文书会翻译书名、章节名和人名，版权页、简介和后记默认不参与改编。
- 添加模型供应商简化为两步：填写地址和密钥，然后选择模型。

#### 修复

- 修复调整角色站位可能删除整场戏的问题。
- 修复修改文风后，编剧预设的其他设置丢失的问题。
- 修复中断后**继续这次工作**可能失败的问题。
- 修复章节中有未命名角色或缺少图片时无法发布的问题。
- 修复窗口较矮时，侧边栏无法打开制作台和制作组的问题。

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
