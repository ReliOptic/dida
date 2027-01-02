// Writes docs/SPEC-SEED.md from what the built prototype works out.
import {createRequire} from 'node:module'
import {writeFile} from 'node:fs/promises'
import {preview} from 'vite'
const {chromium}=createRequire(import.meta.url)('playwright')
const server=await preview({preview:{port:4194},logLevel:'error'}),browser=await chromium.launch({executablePath:process.env.CHROMIUM})
const page=await browser.newPage()
await page.goto('http://localhost:4194/#spec');await page.waitForFunction(()=>window.didaSpec)
await writeFile(new URL('../../docs/SPEC-SEED.md',import.meta.url),await page.evaluate(()=>window.didaSpec()))
await browser.close();await server.close();process.exit(0)
