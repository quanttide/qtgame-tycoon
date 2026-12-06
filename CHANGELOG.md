# Changelog

## [Unreleased]

### Added

- `scripts/zero-ad.mjs`（`npm run check:zero-ad`）：完整跑一局、全程不点激励不转发，用游戏自己的「过关」判定核对段一目标仍可达。这是意图文档里「不逼人看」硬约束的动态验法；随机性强，两次里过一次即成立

## [0.1.2] - 2026-12-06

### Changed

- 广告入口不再被自家按钮分走：转发只补 ¥60，腿与次数只从激励来
- 一次激励从 +1 趟改为 +2 趟，段一一晚三条线索一次看完全问完
- 激励按钮副标当场算账；进打听步预加载广告
- 上架素材入库 `docs/intro/`，`scripts/intro.mjs` 负责截图、录屏与规格核对
- CI 触发从 `push main` 改为打 tag `v*`，官网与 TapTap 同流水线两个 job

### Added

- 上架素材入库 `docs/intro/`：图标、宣传图、4 张实机截图、1:1 宣传图、实机录屏，与平台字段一一对应，提审时直接用
- `scripts/intro.mjs`：`shots` 截 4 张（540×960 @2x）、`video` 录一晚流程（720×1280 H.264）、`check` 核对规格；构建 `taptap` 目标后再截，因为官网构建的加次数面板会写成「本版未接广告位」
- CI 的 taptap job 增加素材核对与 artifact：素材不合规直接失败，提审时与包体一次取走

### Fixed

- 加次数面板的说明句改看构建期事实（`FLAGS.ads && FLAGS.adUnitId`），不再看运行期能力：带广告位的包在浏览器里预览时曾写成「本版未接广告位，激励位为演示」，传成商店截图等于自曝

### Changed

- CI 触发从 `push main` 改为打 tag `v*`：能发出去的内容必须对应一个 tag，分支上的每次提交不再自动上线
- 官网与 TapTap 同一条流水线两个 job：官网构建后传 OSS 桶并刷 CDN；TapTap 构建 `dist-taptap` 后打 zip 存 artifact（90 天），上传平台仍走人工
- TapTap 包的 zip 结构按平台硬要求：根下只有一个游戏文件夹 `qtgame-tycoon/`，`index.html` 在文件夹第一层（原先平铺在根，会被平台判结构不合规）
- TapTap job 加两道闸：缺 `secrets.TAPTAP_REWARDED_AD_UNIT_ID` 直接失败（否则会静默退回演示位、线上少一份收入），构建后核对 `QT_FLAGS` 里 `ads:true` 与广告位 id 都在
- 删掉 GitHub Pages 那条 workflow（`deploy.yml` 旧内容）与 `deploy-site.yml`，官网只有一条发布链路；同时去掉 `workflow_dispatch`，不允许手动触发

### Changed

- 广告入口不再被自家按钮分走：转发奖励从「+1 次 +¥60 +1 数人头额度」降为只补 ¥60，腿与额度只从激励来；转发按钮从并排大按钮降为面板底一行小字。理由：转发免费且不用等视频，玩家必然先点转发，激励位就没人点了
- 一次激励从 +1 趟改为 +2 趟：段一首晚 2 趟、段三 1 趟，+2 后正好一次看完当晚三条线索，不用连点两回才凑够
- 激励按钮副标当场算账：还缺几趟就说「还差 N 趟问完 · 补 2 趟」，缺钱就说「差 ¥Y · 补 ¥60」，不再写一句通用价值让玩家自己换算；面板首行改「今晚还能跑 N 趟，本回合还能问 M 条」
- 进打听步就预加载广告（`ensureAd()` + `primeAd()`），点击直接 `show()`，少一次「暂无广告」的失败——第一次失败玩家往往就不再点了

### Added

- TapTap 版接入平台激励视频：`src/game.js` 新增 `playAd()`，走 `tap.createRewardedVideoAd` 单例，只认 `onClose` 的 `isEnded === true` 发奖，中途关掉只提示；`.show()` 失败按官方建议 `load()` 后重试一次，再无填充就 toast，不卡玩法
- 平台发布版本差异收进 feature flag：`scripts/build.mjs` 的 `FLAGS` 表按目标（web / xhs / taptap）注入 `window.QT_FLAGS`，运行期只读；广告位 id 由 `TAPTAP_REWARDED_AD_UNIT_ID` 构建时传入，不进仓库。没广告位时自动退回 3 秒演示位

### Fixed

- 官网发版后资源仍命旧缓存：`src/index.html` 与 `src/game.js` 里的 `?v=20261115o` 是写死的常量，地址从不变化，浏览器与 CDN 一直用 11-15 那份（线上文件其实已是新版，`/assets/game.js` 与源码逐字节一致）。改为构建期注入内容指纹（`game.js` + `style.css` 的 sha256 前 8 位），内容一变地址自动变；web / xhs / taptap 三个目标同源生效，源码里的占位符保留不动

### Fixed

- 加次数（看激励 / 转发）入口不可见：上一轮把它折成一行灰色小字「次数不够？转发或看段激励 ›」，等于没有入口。改为线索按钮下方的常驻面板——一行说明（+2 次、+¥20、数人头 +1）加两个大按钮，按钮上直接写清换到什么（`+2 次 · +¥20`），无需点开折叠

### Changed

- 打听价签重定价，让广告换的那一条值钱：线索 ¥10/¥10/¥8 → ¥60/¥60/¥48，消息钱袋 ¥50 → ¥300（仍只够五条，条数与改造前同量），激励/转发奖励 +2 次 +¥20 → **+1 次 +¥60**，按钮文案改「再问一条 · +¥60」。价签抬高的同时不动过关难度：消息金不进净利
- 激励/转发给的不只是钱，还多给一趟今晚跑腿（`TOPUP_RUNS=1`）：原来瓶颈是每晚跑腿趟数，只补钱和次数，当晚照样一条也问不了
- 腿跑完后打听步不再整块消失，改为自动进下一步、玩家可点步骤条回到打听加趟，广告入口不会跟着消失

- 决策页改成一屏一步（渐进式披露）：原来「情报卡 + 打听 + 加次数 + 价牌 + 备签」五块一次性铺在同一屏，现在拆成三步 ①打听 ②写价牌 ③备签，每步只显示这一步要用的信息和按钮，走完点「下一步」，步骤条可点回退；每晚从第 1 步起，今晚跑腿跑完自动跳到第 2 步
- 情报按用途分配：「街坊说 + 军师范围」只出现在打听步，「老摊主挑不挑价」只出现在价牌步，「数人头结果 + 今晚小目标」只出现在备签步；加次数两个按钮收进「次数不够？」折叠里，默认不占屏
- 结果页收敛到一屏：结论（称号）、三个关键数、备货准确率与口碑留在明面，高光时刻三格、定价多赚、累计夜市币、周目加成收进「看这一周的细账」折叠
- 删掉教程横幅与 `.tutorial` 样式：步骤条本身已经说明「一屏一步」

- 首页砍到只留入口：删掉周目进度卡（段位/目标/各段最佳/连开说明/吉祥物点阵）、最高净利与今日最佳记录行、留存统计与收集进度条、玩法脚注与版本标；随之删除只为它们服务的 CSS（`.stage-badge`、`.st-cycle`、`.st-mascots`、`.mdot`、`.record`、`.keep-line`、`.keep-bar`、`.ver-tag`）与 `mascotDots()`。保留：标题、摊位场景、「开张！」与四个入口（今日挑战 / 邀好友 / 街上摊主 / 我的摊位）
- 移除全部「现实关联」元素，游戏世界不再指向真实世界：真实地名与地标（滁州夜市 → 夜市、琅琊山 → 景区、女山湖 → 刚到一批大闸蟹）、真实平台（微信订座 → 要订座的多了几个；`examples/` 里残留的 4399 渠道文案一并改为平台中立表述）、设计文档里的真实地段与物产（四合路 / 凤凰西路 / 吾悦广场 → 老夜市 / 夜宵一条街 / 广场夜市，管坝牛肉串 / 秦栏卤鹅串 / 凤阳酿豆腐 / 琅琊酥糖 + 滁菊茶「醉翁套餐」 → 牛肉串 / 卤鹅串 / 酿豆腐 / 酥糖 + 花茶「甜品套餐」）；教学主题与存档 key `cz4399_lite_v1` 不动（改 key 会丢存量玩家存档）
- 首轮 TapTap 审核以「影射现实（真实地名）」驳回：漏网的是场景招牌 `scene-sign` 的空格分字写法「滁 州 夜 市」（常规 grep 查不到），改为「串 串 摊」；详情页截图 1/3/4 与实机录屏一并用改后版本重录重传

## [0.1.1] - 2026-11-26

### Added

- 一套源码多平台发布：`scripts/build.mjs` 支持目标参数——`npm run build`（自己官网 `dist/`，资源入 `assets/` + 相对 `<base>`，行为与改造前一致）、`npm run build:xhs`（小红书 `dist-xhs/` + `dist-xhs.zip`，平铺、`index.html` 在根、不含音频）、`npm run build:taptap`（TapTap `dist-taptap/`，平铺、`index.html` 在根、含两版 BGM）；README 增「多平台发布」节

### Changed

- 移除 4399 渠道文案：成绩卡结尾、激励位两处提示与两处注释改为平台中立表述（4399 渠道取消）；存档 key `cz4399_lite_v1` 保留不动——改名会让官网存量玩家存档丢失
- README「项目结构」节纠正为速玩版 demo 实况（原 React/Vite 工程描述已过期）

- 适配小红书小工具容器（按 `.agents/minitool-zip-builder` 规范改造，同一套源码继续服务 Web 发布）：
  - 存档：容器内改用容器 Storage（客户端 9.46+，异步读回后再做启动校正）；`localStorage` 仅保留给非容器环境与明确低于 9.46 的客户端，容器内版本未知/缺方法/读写失败一律不回退浏览器存储
  - 复制：移除剪贴板类 API 调用，改为展示可复制文本弹层（触屏长按、桌面选中后 Ctrl/Cmd+C）
  - CSS：Chrome 61 基线改造——flex `gap` 改子项 margin 基线 + 行为检测切换 `.supports-flex-gap` 增强层，grid `gap` 改 `grid-gap`，`inset` 改物理属性，`aspect-ratio` 改 padding-top 比例盒
  - 首屏：`index.html` 增加静态启动骨架（JS 未运行时可见标题与准备状态，`render()` 启动后整体替换）
  - 音频：小工具包不打包 BGM（平台仅接受静态资源类型，不接受音频）；容器内跳过 BGM 加载并给出提示，音效为 Web Audio 实时合成不受影响，Web 发布仍带两版 BGM

## [0.1.0] - 2026-11-17

### Changed

- `src/` 整包切换为 examples 速玩版 demo（原生 JS 单页、7 天一局、含两版 BGM），移除 React + TypeScript 工程
- 构建改为静态复制（`npm run build` 直接产出 `dist/`），不再依赖 tsc / Vite 打包；入口 `index.html` 指向 demo
- CI 部署上传步骤适配扁平产物（全站 no-cache），提交钩子去掉 `tsc -b`
- 修复线上白屏：资源改入 `dist/assets/` 并注入相对 `<base href="assets/">`，适配发布域 CDN 仅放行 `/assets/` 的回源重写规则

## [0.0.2] - 2026-11-16

### Added

- React + TypeScript 工程化：Vite 构建、ESLint（含 react-hooks 规则）、`tsc -b` 类型检查
- pre-commit 钩子：提交前自动运行 `eslint .` 与 `tsc -b`
- `npm run dev` / `build` / `preview` / `lint` / `typecheck` 脚本

### Changed

- 按远端最新单文件版本（押注 / 开奖玩法）重写为 React 应用，玩法、数值与五页交互不变：
  - 逻辑集中在 `src/engine/`（不依赖 DOM，可在 Node 中加载做数值模拟）：`types` 契约、`constants` 数据表、`query` 只读派生、`mutate` 状态变更、`events` 事件池、`reducer` 流转；渲染在 `src/app/`
  - 分层边界由 ESLint `no-restricted-imports` 强制：`app/` 只许引用 `query/constants/types`，写操作一律 `dispatch → reducer`；`AppState` 分为 `ui` / `game` / `pending` 三段，克隆边界由 `reducer.commit()` 统一执行
  - 目录更名（纯路径迁移，内容与语义不变）：`src/game/` → `src/engine/`，`src/ui/` → `src/app/`
  - `src/app/` 拆为两层（纯路径迁移，内容与语义不变）：五页入 `src/app/pages/`，复用组件与弹层入 `src/app/components/`，共享 props 契约留在 `src/app/props.ts`
  - 部署改为构建产物 `dist/`（assets 长缓存、入口 no-cache）；`file://` 直开不再支持，本地改用 `npm run dev`

### Fixed

- 场景注释中押注数显示 `undefined`：原单文件 `renderScene` 误用 `r.bet`（`lastResult` 展开自 `stall`，字段实为 `amount`），由类型检查暴露后修正

### Removed

- `src/index.html` 单文件入口（内容已全部迁移，新旧路径映射见下表）

| 旧路径（src/index.html） | 新路径 |
|--------------------------|--------|
| HTML 结构（五页 + 弹层） | `index.html` + `src/app/pages/*.tsx` + `src/app/components/*.tsx` |
| 内联 CSS | `src/styles.css`（逐字节迁移） |
| 内联 JS（游戏逻辑） | `src/engine/*.ts`（types / constants / query / mutate / events / reducer） |
| 内联 JS（渲染与交互） | `src/App.tsx` + `src/app/pages/*.tsx` + `src/app/components/*.tsx` |

## [0.0.1] - 2026-04-30

### Added

- 初始项目结构和游戏入口 `src/index.html`
- README 文档和 src 目录结构调整
- GitHub Pages CI/CD 配置

### Fixed

- 修复 Pages 部署路径为 `./src`
