import fs from 'node:fs'
const read=p=>fs.readFileSync(p,'utf8')
const pages={'/':[read('player/index.html'),'text/html'],'/style.css':[read('player/style.css'),'text/css'],'/app.js':[read('player/app.js'),'text/javascript']}
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js','const pages='+JSON.stringify(pages)+';\n'+read('worker.mjs'))
