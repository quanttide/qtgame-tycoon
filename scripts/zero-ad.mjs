// 零广告通关核对：完整跑一局，全程不点激励、不点转发，看段一目标还达不达得到。
//
//   node scripts/zero-ad.mjs
//
// 这是意图文档里「不逼人看」的硬约束的第二条验法：广告只换信息，不该换通关。
// 剧本按一个普通玩家的最优打法走——钱够就买线索、价按情报定、备签照数人头结果，
// 唯一不做的事就是看广告。段一目标 ¥600 达得到，说明不点广告也能玩；达不到，
// 该调的是线索价或过关目标，不是把广告奖励往上加。
//
// 用 web 目标构建（没有广告位）：这样即使误点到按钮，也只是演示位，不会真播广告。
import { spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { chromium } from 'playwright-core'

const ROOT = resolve(import.meta.dirname, '..')
const DIST = join(ROOT, 'dist')
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome'
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' }

function build() {
  rmSync(DIST, { recursive: true, force: true })
  const r = spawnSync('node', ['scripts/build.mjs', 'web'], { cwd: ROOT, stdio: 'inherit' })
  if (r.status !== 0) throw new Error('构建失败')
}

function serve() {
  const server = createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0])
    const path = join(DIST, rel === '/' ? 'index.html' : rel)
    if (!path.startsWith(DIST) || !existsSync(path)) { res.writeHead(404); res.end('404'); return }
    res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' })
    res.end(readFileSync(path))
  })
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)))
}

const num = (text, re) => {
  const m = text.match(re)
  return m ? Number(m[1]) : NaN
}

// 一晚：打听（买得起就买，只买当晚能跑的条数）→ 价牌 → 备签 → 开张 → 等结算
async function playNight(page) {
  const text = async () => (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ')

  // 打听：数人头优先（它直接给今晚实打实的人数），再问口味，钱不够就停
  for (const id of ['count', 'taste']) {
    const btn = await page.$(`[data-act="clue"][data-id="${id}"]:not([disabled])`)
    if (!btn) continue
    const cls = await btn.getAttribute('class')
    if (cls.includes('done') || cls.includes('lock')) continue
    await btn.click()
    await page.waitForTimeout(400)
  }

  // 价牌：有口味情报就按建议价，没有就用 ¥5——游戏提示里 ¥4 起押准有满堂彩
  await page.click('[data-act="step"][data-v="1"]')
  await page.waitForSelector('[data-act="price"]')
  const t2 = await text()
  const price = /不太挑价|价牌可以往上挪/.test(t2) ? 6 : /斤斤计较|一涨价扭头就走/.test(t2) ? 3 : 5
  await page.click(`[data-act="price"][data-v="${price}"]`)
  await page.waitForTimeout(300)

  // 备签：数人头给了准数就押它的区间中点，否则押军师区间中点
  await page.click('[data-act="step"][data-v="2"]')
  await page.waitForSelector('[data-act="open"]')
  const t3 = await text()
  let bet
  const counted = t3.match(/实打实来\s*(\d+)[~～〜](\d+)\s*人/)
  const guess = t3.match(/今晚大概\s*(\d+)[~～〜](\d+)\s*人/)
  if (counted) bet = Math.round((Number(counted[1]) + Number(counted[2])) / 2)
  else if (guess) bet = Math.round((Number(guess[1]) + Number(guess[2])) / 2)
  else bet = 100
  bet = Math.max(40, Math.min(200, Math.round(bet / 5) * 5))
  await page.evaluate((v) => {
    const s = document.querySelector('#betSlider')
    s.value = String(v)
    s.dispatchEvent(new Event('input', { bubbles: true }))
  }, bet)
  await page.waitForTimeout(300)

  const before = num(await text(), /已赚\s*¥(\d+)/)
  await page.click('[data-act="open"]')
  await page.waitForTimeout(4200)          // 开奖动画
  // 净赚可能是负的（「−¥30」），从大数字元素读，别用正数正则
  const shown = await page.evaluate(() => document.querySelector('#bigProfit')?.textContent || '')
  const m = shown.match(/([+−-])?\s*¥(\d+)/)
  const profit = m ? Number(m[2]) * (m[1] === '+' ? 1 : -1) : NaN
  const next = await page.$('[data-act="next"]')
  if (next) { await next.click(); await page.waitForTimeout(700) }
  return { price, bet, profit, before }
}

build()
const server = await serve()
const url = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] })

// 天气与客流是随机的，一局跑崩不代表设计有问题：两次里过一次就算成立，
// 两次都过不去才是真过不去。
async function attempt() {
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } })
  try {
    return await runAttempt(page)
  } finally {
    await page.close()
  }
}

async function runAttempt(page) {
  const ok = { pass: false }
  {
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForSelector('[data-act="start"][data-mode="solo"]')
  await page.click('[data-act="start"][data-mode="solo"]')
  await page.waitForSelector('.plan-card')

  const rows = []
  for (let night = 1; night <= 7; night++) {
    const r = await playNight(page)
    // 第 7 晚结算后换成了段结算页，累计从当晚上限推：开张前累计 + 当晚净赚
    const total = r.before + (Number.isNaN(r.profit) ? 0 : r.profit)
    rows.push({ night, ...r, total })
    console.log(`第 ${night} 晚  价 ¥${r.price} · 备 ${r.bet} 签 · 净赚 ${Number.isNaN(r.profit) ? '?' : r.profit} · 累计 ¥${total}`)
  }

  // 判过关用游戏自己的结论，不自己算阈值
  const summary = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ')
  const staged = summary.match(/段【([^】]+)】|7 天净赚\s*¥(-?\d+)/g) || []
  const total = rows[rows.length - 1].total
  ok.pass = /过关！/.test(summary)
  ok.total = total
  console.log(`零广告跑完段一：累计 ¥${total}，游戏判定 ${ok.pass ? '过关' : '未过关'}`)
  if (staged.length) console.log(`结算页：${staged.join(' / ')}`)
  return ok
  }
}

let result = { pass: false }
try {
  for (let i = 1; i <= 2 && !result.pass; i++) {
    console.log(`\n—— 第 ${i} 次零广告通关 ——`)
    result = await attempt()
  }
} finally {
  await browser.close()
  server.close()
}

if (!result.pass) {
  console.error('\n两次都没过：零广告通关不成立。按意图文档，该调线索价或过关目标，不许加广告奖励')
  process.exit(1)
}
console.log('\n零广告通关成立')
