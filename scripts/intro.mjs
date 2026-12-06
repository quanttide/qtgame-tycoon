// 上架素材生成：实机截图 ×4 与实机录屏，产物直接写进 docs/intro/，提审时上传这两样即可。
//
//   node scripts/intro.mjs          两种都生成
//   node scripts/intro.mjs shots    只截 4 张（540×960 @2x → 1080×1920）
//   node scripts/intro.mjs video    只录（720×1280，H.264，约 20 秒）
//   node scripts/intro.mjs check    只核对已有文件是否还合平台红线（CI 用，不改文件）
//
// 依赖系统 Chrome 与 ffmpeg：CHROME_PATH 可指定 Chrome 路径，默认 /usr/bin/google-chrome。
// 素材随包体变（面板、数值一改，旧图旧片就作废），所以每次改完玩法都要重跑一遍，再提审。
import { spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = resolve(import.meta.dirname, '..')
// 素材要反映上架的包：官网构建没有广告位，加次数面板会写成「本版未接广告位」，
// 那张图传上去等于自曝。所以素材一律取 taptap 目标，广告位 id 从环境变量传。
const DIST = join(ROOT, 'dist-taptap')
const OUT = join(ROOT, 'docs/intro')
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome'
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' }

const only = (process.argv[2] || 'all').toLowerCase()

function build() {
  if (!process.env.TAPTAP_REWARDED_AD_UNIT_ID) {
    console.warn('未给 TAPTAP_REWARDED_AD_UNIT_ID：加次数面板会显示演示位文案，提审前务必带上重跑')
  }
  rmSync(DIST, { recursive: true, force: true })
  const r = spawnSync('node', ['scripts/build.mjs', 'taptap'], { cwd: ROOT, stdio: 'inherit', env: process.env })
  if (r.status !== 0) throw new Error('构建失败')
}

// 用本地静态服务喂 dist/：file:// 下 localStorage 与音频都会异常，截图必须走 http
function serve() {
  const server = createServer((req, res) => {
    const path = join(DIST, decodeURIComponent(req.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]))
    if (!path.startsWith(DIST) || !existsSync(path)) { res.writeHead(404); res.end('404'); return }
    res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' })
    res.end(readFileSync(path))
  })
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)))
}

// 开局一次，走到打听步；返回后可继续点线索、切步骤、开张
async function enterGame(page, url) {
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForSelector('[data-act="start"][data-mode="solo"]')
  await page.waitForTimeout(600)   // 等开场动画与 BGM 起播，截图里画面不变形
  await page.click('[data-act="start"][data-mode="solo"]')
  await page.waitForSelector('.plan-card')
  await page.waitForTimeout(400)
}

async function shots(url) {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] })
  // 竖版 9:16：540×960 的 2 倍正好 1080×1920，与平台要求的竖版同比例
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 })

  // ① 首页
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForSelector('[data-act="start"][data-mode="solo"]')
  await page.waitForTimeout(900)
  await page.screenshot({ path: join(OUT, 'screenshot-1.png') })

  // ② 打听步，带一条数人头结果
  await enterGame(page, url)
  await page.click('[data-act="clue"][data-id="count"]')
  await page.waitForTimeout(2600)   // 等 toast 消失，截图里不留飘字
  await page.evaluate(() => document.querySelector('.clue-result')?.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(500)
  await page.screenshot({ path: join(OUT, 'screenshot-2.png') })

  // ③ 价牌步，价定在 ¥5
  await page.click('[data-act="step"][data-v="1"]')
  await page.waitForSelector('[data-act="price"]')
  await page.click('[data-act="price"][data-v="5"]')
  await page.waitForTimeout(900)
  await page.screenshot({ path: join(OUT, 'screenshot-3.png') })

  // ④ 开奖后的结算卡
  await page.click('[data-act="step"][data-v="2"]')
  await page.waitForSelector('[data-act="open"]')
  await page.click('[data-act="open"]')
  await page.waitForTimeout(4200)   // 开奖动画放完才停在结算卡上
  await page.screenshot({ path: join(OUT, 'screenshot-4.png') })

  await browser.close()
  for (let i = 1; i <= 4; i++) {
    const f = join(OUT, `screenshot-${i}.png`)
    console.log(`screenshot-${i}.png  ${(statSync(f).size / 1024).toFixed(0)} KB`)
  }
}

async function video(url) {
  const raw = join(OUT, '.raw')
  rmSync(raw, { recursive: true, force: true })
  mkdirSync(raw, { recursive: true })
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] })
  // 录制尺寸必须与视口一致，否则成交出去的画面只占一角（等比放大反而更糊）
  const page = await browser.newPage({
    viewport: { width: 720, height: 1280 },
    recordVideo: { dir: raw, size: { width: 720, height: 1280 } }
  })

  // 20 秒走完一局的一晚：首页 → 打听 → 价牌 → 备签 → 开张 → 开奖 → 结算
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForSelector('[data-act="start"][data-mode="solo"]')
  await page.waitForTimeout(2200)          // 前 5 秒内必须让观众看到核心玩法，别停在白屏
  await page.click('[data-act="start"][data-mode="solo"]')
  await page.waitForSelector('.plan-card')
  await page.waitForTimeout(1800)
  await page.click('[data-act="clue"][data-id="count"]')
  await page.waitForTimeout(2400)
  await page.click('[data-act="step"][data-v="1"]')
  await page.waitForSelector('[data-act="price"]')
  await page.waitForTimeout(1600)
  await page.click('[data-act="price"][data-v="5"]')
  await page.waitForTimeout(2000)
  await page.click('[data-act="step"][data-v="2"]')
  await page.waitForSelector('[data-act="open"]')
  await page.waitForTimeout(2000)
  await page.click('[data-act="open"]')
  await page.waitForTimeout(6000)          // 开奖与结算留足时长，别在动画中途切掉

  await page.close()
  await browser.close()

  // 文件名由 playwright 生成（<uuid>.webm），目录里只会有这一个
  const webm = join(raw, readdirSync(raw).find((f) => f.endsWith('.webm')))
  const mp4 = join(OUT, 'gameplay-demo.mp4')
  const ff = spawnSync('ffmpeg', [
    '-y', '-i', webm,
    '-vf', 'scale=720:1280',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-r', '30',
    '-movflags', '+faststart', '-an',     // 无配音：平台要求不得有人声与字幕
    mp4
  ], { stdio: 'inherit' })
  rmSync(raw, { recursive: true, force: true })
  if (ff.status !== 0) throw new Error('ffmpeg 转码失败')

  const info = mp4Info(mp4)
  console.log(`gameplay-demo.mp4  ${info.width}×${info.height}  ${info.codec}  ${info.duration.toFixed(1)}s`)
}

// MP4 的尺寸、时长、编码直接从容器盒子里读：CI 镜像不保证装 ffprobe，
// 为了核对一段视频去 apt 装一整套 ffmpeg 不划算。
function mp4Info(file) {
  const b = readFileSync(file)
  const i = b.indexOf('mvhd')
  const t = b.indexOf('tkhd')
  if (i < 0 || t < 0) throw new Error(`${file} 不是 MP4（找不到 mvhd/tkhd）`)
  const timescale = b.readUInt32BE(b[i + 4] === 1 ? i + 24 : i + 16)
  const duration = b[i + 4] === 1 ? Number(b.readBigUInt64BE(i + 28)) : b.readUInt32BE(i + 20)
  const wOff = t + 4 + (b[t + 4] === 1 ? 88 : 76)
  const codec = b.includes(Buffer.from('avc1')) ? 'h264' : b.includes(Buffer.from('hvc1')) ? 'hevc' : 'unknown'
  return { width: b.readUInt32BE(wOff) / 65536, height: b.readUInt32BE(wOff + 4) / 65536, duration: duration / timescale, codec }
}

// PNG 宽高直接读 IHDR，免得为了核对尺寸拉一个图像库
function pngSize(file) {
  const b = readFileSync(file)
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
}

// 平台红线（小游戏侧提审更严的那套）：截图竖版 ≥720×1280 且 ≤2MB，录屏竖版 ≥720×1280、
// 15 秒起、≤500MB。素材一改就重跑生成，这里只负责发现「用错了文件」。
function check() {
  const rules = [
    ['icon.png', 1024, 1024, 4],
    ['banner-4.png', 1920, 1080, 4],
    ['square-promo.png', 1440, 1440, 4],
    ['screenshot-1.png', 1080, 1920, 2],
    ['screenshot-2.png', 1080, 1920, 2],
    ['screenshot-3.png', 1080, 1920, 2],
    ['screenshot-4.png', 1080, 1920, 2]
  ]
  let bad = 0
  for (const [name, w, h, maxMB] of rules) {
    const file = join(OUT, name)
    if (!existsSync(file)) { console.error(`缺 ${name}`); bad++; continue }
    const { width, height } = pngSize(file)
    const mb = statSync(file).size / 1024 / 1024
    const ok = width === w && height === h && mb <= maxMB
    console.log(`${ok ? '✓' : '✗'} ${name}  ${width}×${height}  ${mb.toFixed(1)} MB`)
    if (!ok) bad++
  }
  const mp4 = join(OUT, 'gameplay-demo.mp4')
  if (!existsSync(mp4)) { console.error('缺 gameplay-demo.mp4'); bad++ } else {
    const { width: w, height: h, duration: dur, codec } = mp4Info(mp4)
    const mb = statSync(mp4).size / 1024 / 1024
    const ok = w === 720 && h === 1280 && codec === 'h264' && dur >= 15 && dur <= 1800 && mb <= 500
    console.log(`${ok ? '✓' : '✗'} gameplay-demo.mp4  ${w}×${h}  ${codec}  ${dur.toFixed(1)}s  ${mb.toFixed(1)} MB`)
    if (!ok) bad++
  }
  if (bad) { console.error(`${bad} 项不合规`); process.exit(1) }
  console.log('素材齐、规格对')
}

if (only === 'check') { check(); process.exit(0) }

mkdirSync(OUT, { recursive: true })
build()
const server = await serve()
const url = `http://127.0.0.1:${server.address().port}/`
try {
  if (only === 'all' || only === 'shots') await shots(url)
  if (only === 'all' || only === 'video') await video(url)
} finally {
  server.close()
}
