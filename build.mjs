import { build } from 'esbuild'
import { readFile, writeFile, readdir } from 'node:fs/promises'

const read = p => readFile(p,'utf8')
const result = await build({
  entryPoints:['view.js'], bundle:true, write:false, minify:true, metafile:true,
  target:'es2022', platform:'browser', legalComments:'inline',
  define:{'process.env.NODE_ENV':'"production"'}
})
const js = result.outputFiles[0].text
if (/<\/script/i.test(js)) throw Error('Unexpected script delimiter')
const sources = Object.keys(Object.values(result.metafile.outputs)[0].inputs)
const directories = new Set(sources.filter(s=>s.startsWith('node_modules/')).map(s=>{
  const loc = s.lastIndexOf('node_modules/') + 'node_modules/'.length
  return s.slice(0,loc) + s.slice(loc).split('/').slice(0,s[loc]==='@'?2:1).join('/')
}))
const notices=[]
for (const dir of [...directories].sort()) {
  const pkg = JSON.parse(await read(dir+'/package.json'))
  const file = (await readdir(dir)).find(s=>/^(licen[cs]e|copying)(\.(md|txt))?$/i.test(s))
  const title = pkg.name+' '+pkg.version+' ('+(pkg.license??'see upstream')+')'
  let license
  if (file) license=await read(dir+'/'+file)
  else if (pkg.name==='@ethersproject/logger') license=await read('node_modules/@ethersproject/address/LICENSE.md')
  else if (pkg.name==='hash.js') license=(await read(dir+'/README.md')).split('#### LICENSE').at(-1)
  else throw Error('Missing license text for '+title)
  notices.push(title+'\n'+license.trim())
}
if (notices.length) await writeFile('THIRD-PARTY.txt',notices.join('\n\n').replace(/[ \t]*\r?\n/g,'\n')+'\n')
const credit = notices.length ? '\n/*\n'+notices.join('\n\n').replace(/[ \t]*\r?\n/g,'\n').replaceAll('*/','* /').replace(/<\/script/gi,'< /script')+'\n*/\n' : ''
const css = await read('style.css')
const html = (await read('page.html')).replace('/*STYLE*/',()=>css).replace('<!--APP-->',()=>'<script>'+credit+js+'</script>')
await writeFile('index.html',html)
console.log('Built standalone page with',directories.size,'third-party packages')
