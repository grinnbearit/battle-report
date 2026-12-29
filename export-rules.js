// Both the standalone reference and the in-game search use the same text.
const {writeFileSync}=require('node:fs')
const {join}=require('node:path')
const {chapters,rules}=require('./field-guide')
const lines=['# Battle Report · Third edition rules reference','',
  'Page numbers refer to the printed third-edition book. Each topic gives the tabletop rule and the choices used for the Thornford infantry battles.','',
  '## Play a lesson','']
for(const [i,c] of chapters.entries()) lines.push((i+1)+'. ['+c.title+'](index.html#lesson='+c.id+') — '+c.summary)
for(const r of rules) {
  lines.push('','## '+r.title,'','**Printed pages '+r.pages+'**','',r.rule,'','**In this game**','',r.game)
}
writeFileSync(join(__dirname,'RULES.md'),lines.join('\n')+'\n')
