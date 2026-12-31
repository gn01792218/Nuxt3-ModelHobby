// 產生數位套件的產品封繪靜態圖檔：public/kits/box-art/<slug>.webp（網頁用）與 <slug>.jpg（通知信用的小圖，部分郵件軟體不支援 WebP）
// 用法：npm run kit:box-art（新增套件或改了封繪設定、零件外觀後執行，圖檔要一起 commit）
// 需要本機的 Chrome／Chromium：預設找常見安裝路徑，找不到時用環境變數 CHROME_PATH 指定
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import sharp from 'sharp'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outputDir = join(root, 'public', 'kits', 'box-art')

const CHROME_CANDIDATES = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
].filter(Boolean)
const chrome = CHROME_CANDIDATES.find(path => existsSync(path))
if (!chrome) {
    console.error('找不到 Chrome，請用環境變數 CHROME_PATH 指定瀏覽器路徑')
    process.exit(1)
}

const bundle = await build({
    entryPoints: [join(root, 'scripts', 'kit-box-art', 'entry.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    alias: { '~': root },
    logLevel: 'warning',
})

const workDir = mkdtempSync(join(tmpdir(), 'kit-box-art-'))
try {
    const page = join(workDir, 'index.html')
    writeFileSync(page, `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#000"><script>${bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`)
    const html = execFileSync(chrome, [
        '--headless=new',
        '--disable-gpu-sandbox',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--hide-scrollbars',
        '--virtual-time-budget=15000',
        `--user-data-dir=${join(workDir, 'profile')}`,
        '--dump-dom',
        pathToFileURL(page).href,
    ], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
    const match = html.match(/<pre id="box-art-output">([\s\S]*?)<\/pre>/)
    if (!match) throw new Error('瀏覽器沒有產生封繪，請確認 Chrome 支援 WebGL')
    const results = JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'))
    mkdirSync(outputDir, { recursive: true })
    for (const [slug, dataUrl] of Object.entries(results)) {
        const png = Buffer.from(dataUrl.split(',')[1], 'base64')
        const file = join(outputDir, `${slug}.webp`)
        await sharp(png).webp({ quality: 86 }).toFile(file)
        const mailFile = join(outputDir, `${slug}.jpg`)
        await sharp(png).resize({ width: 600 }).flatten({ background: "#000000" }).jpeg({ quality: 82, mozjpeg: true }).toFile(mailFile)
        console.log(`已產生 ${file}、${mailFile}`)
    }
} finally {
    rmSync(workDir, { recursive: true, force: true })
}
