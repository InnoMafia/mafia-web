import console from 'node:console'
import { globSync, readFileSync } from 'node:fs'
import process from 'node:process'

// Inspect UI sources, never user content or rendered numbers and dates.
const dot =
  /[·•‧∙⋅・●◦⦁]|[ \t]\.[ \t]|content\s*:\s*['"]\s*\.\s*['"]|&(?:middot|bull|bullet|centerdot|sdot|#0*(?:183|8226|8231|8729|8901)|#x0*(?:b7|2022|2027|2219|22c5));|\\(?:u\{?|x)?0*(?:b7|2022|2027|2219|22c5)\b/iu
let invalid = false
for (const path of globSync([
  'index.html',
  '{src,public}/**/*.{tsx,ts,jsx,js,mjs,css,html,json}',
])) {
  const lines = readFileSync(path, 'utf8').split('\n')
  lines.forEach((line, i) => {
    if (!dot.test(line)) return
    invalid = true
    console.error(
      path +
        '(' +
        (i + 1) +
        ') Уберите точечный разделитель. Используйте пробел или отступ.',
    )
  })
}
if (invalid) process.exitCode = 1
