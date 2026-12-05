// 一套源码（src/），三个发布目标：
//   web（默认）→ dist/          自己官网：资源入 assets/ 并注入相对 <base href="assets/">，
//                               适配发布域 CDN 回源重写只放行 /assets/ 的规则；含两版 BGM
//   xhs         → dist-xhs/     小红书小工具：平铺、index.html 在根、不含音频
//                               （容器只收静态资源类型，不收音频；容器内代码已跳过 BGM）
//   taptap      → dist-taptap/  TapTap H5 小游戏：平铺、index.html 在根、含两版 BGM
//                               （TapTap MCP 的 prepare_h5_upload 上传该目录）
//
// 包体形态是构建期差异；运行时平台判定在 src/game.js（window.xhs → 容器存档 / 长按复制 / 跳过 BGM），
// TapTap 与官网同为浏览器环境，走同一条分支，无需专用代码。
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "src");

const AUDIO = ["bgm.mp3", "bgm_alt.mp3"];
const TEXT = ["game.js", "style.css"];
const RESOURCES = ["game.js", "style.css", ...AUDIO];

// 资源地址里的 ?v= 是缓存键：源码写死一个常量，地址永不变化，发版后浏览器与 CDN 仍命中旧文件。
// 构建时换成本次内容指纹（game.js + style.css 的 sha256 前 8 位），内容一变地址就变。
const VER_PLACEHOLDER = "v=20261115o";
// 平台发布版本的差异只有一处：这份 FLAGS 表在构建期注入 index.html，运行期（game.js）只读不改判。
// 广告位 id 属账号数据，不进仓库：构建 TapTap 包时用 TAPTAP_REWARDED_AD_UNIT_ID 传入，缺省则退回演示位。
const FLAGS = {
  web:    { ads: false, adUnitId: "" },
  xhs:    { ads: false, adUnitId: "" },
  taptap: { ads: true,  adUnitId: process.env.TAPTAP_REWARDED_AD_UNIT_ID || "" }
};
const FLAG_SRC = '{"ads":false,"adUnitId":""}';

const verHash = (() => {
  const h = createHash("sha256");
  for (const name of TEXT) h.update(readFileSync(resolve(src, name)));
  return h.digest("hex").slice(0, 8);
})();
const bust = (text) => text.replaceAll(VER_PLACEHOLDER, `v=${verHash}`);
const withFlags = (html) => html.replace(FLAG_SRC, JSON.stringify(FLAGS[target]));

const target = (process.argv[2] || "web").toLowerCase();
if (!["web", "xhs", "taptap"].includes(target)) {
  console.error(`未知目标 "${target}"，可选：web / xhs / taptap`);
  process.exit(1);
}

const out = target === "web" ? resolve(root, "dist") : resolve(root, `dist-${target}`);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const html = readFileSync(resolve(src, "index.html"), "utf8");

if (target === "web") {
  // 资源统一进 assets/，HTML 注入相对 base 让所有相对引用落到 assets/
  const assets = resolve(out, "assets");
  mkdirSync(assets, { recursive: true });
  for (const name of RESOURCES) {
    if (TEXT.includes(name)) writeFileSync(resolve(assets, name), bust(readFileSync(resolve(src, name), "utf8")), "utf8");
    else cpSync(resolve(src, name), resolve(assets, name));
  }
  writeFileSync(resolve(out, "index.html"), withFlags(bust(html).replace("<head>", '<head>\n<base href="assets/">')), "utf8");
} else {
  // 平铺：index.html 与资源同级，引用已是相对路径，不需要 base
  for (const name of RESOURCES) {
    if (target === "xhs" && AUDIO.includes(name)) continue;
    if (TEXT.includes(name)) writeFileSync(resolve(out, name), bust(readFileSync(resolve(src, name), "utf8")), "utf8");
    else cpSync(resolve(src, name), resolve(out, name));
  }
  writeFileSync(resolve(out, "index.html"), withFlags(bust(html)), "utf8");
}

// 小红书要上传 zip：压缩「与 index.html 同级的内容」本身，解压后 index.html 直接在根
let zipPath = null;
if (target === "xhs") {
  zipPath = resolve(root, "dist-xhs.zip");
  try {
    execFileSync("zip", ["-r", "-q", zipPath, ".", "-x", "*.DS_Store"], { cwd: out, stdio: "inherit" });
  } catch (e) {
    console.error(`zip 命令不可用（${e.message}），请手动：cd dist-xhs && zip -r ../dist-xhs.zip .`);
    process.exit(1);
  }
}

const walk = (dir, prefix = "") =>
  readdirSync(dir).flatMap((name) => {
    const p = resolve(dir, name);
    return statSync(p).isDirectory()
      ? walk(p, `${prefix}${name}/`)
      : [`${prefix}${name}  ${(statSync(p).size / 1024).toFixed(0)}KB`];
  });

console.log(`目标 ${target} → ${out}`);
walk(out).forEach((f) => console.log(`  ${f}`));
if (zipPath) console.log(`  zip → ${zipPath}`);
