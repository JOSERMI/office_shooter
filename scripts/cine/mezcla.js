// Reproduce la pista de 23 s de la intro y del video con los mismos relojes.
import {spawnSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {dialogue,when,S,shotsFired,EXTRA,closeup} from '../../src/cine/guion.js'
mkdirSync('.tmp',{recursive:true})
const inputs=[],filters=[],layers=[]
function cue(name,at,gain,rate=1,tail=''){
  const i=layers.length,id='layer'+i
  inputs.push('-i','assets/audio/'+name+'.mp3')
  filters.push(`[${i}]aresample=48000,asetrate=${Math.round(rate*48000)},aresample=48000,aformat=channel_layouts=stereo,volume=${gain}${tail},adelay=${Math.round(at*1000)}:all=1[${id}]`)
  layers.push('['+id+']')
}
// El silbido y la explosión son una toma. El transitorio cae en el segundo 2,13.
cue('wind',0,.88,.74)
cue('wind',2.1,.44,.9)
// Paso rasante: una ráfaga al acercarse y otra al alejarse.
cue('wind',closeup.from-.15,1.25,1.75)
cue('wind',closeup.hold-.1,1.05,1.5)
cue('cine/misil',when(S.impacto)-2.13,2.15)
cue('impact',when(S.impacto),.78,.48)
for(let i=0;i<7;i++)cue('metal'+i%3,when(S.impacto)+.38+i*.32,.16,.63+.08*i)
cue('wind',6.9+EXTRA,.65,1.1)
cue('wind',10+EXTRA,.14,.62)
cue('wind',14+EXTRA,.13,.81)
cue('cine/vidrio',when(8.5),1.3)
cue('metal2',when(8.5)+.09,.48,.58)
cue('step0',10.83+EXTRA,.32)
cue('step1',11.25+EXTRA,.31)
cue('cloth',when(S.saca),.7)
cue('metal1',when(S.plomo)-.11,.26,1.42)
const room=',aecho=0.96:0.92:38|81:0.09|0.04'
cue('cine/tickets',dialogue.tickets-.09,2.24,1,room)
cue('cine/plomo',dialogue.plomo-.09,2.2,1,room)
cue('cine/grito',dialogue.huida-.08,2.05,1,room)
for(const [i,s] of shotsFired.entries()){
  if(s>S.congela)break
  cue('gun1',when(s),i<9?.49:.57,.95+.035*(i%4),room)
  cue('case',when(s)+.24,.12,1+.08*(i%3))
}
cue('cloth',16.1+EXTRA,.54,.8)
cue('step0',16.52+EXTRA,.55,.95)
cue('step1',17.21+EXTRA,.58,.84)
cue('step0',18.41+EXTRA,.64,.72)
cue('impact',19.19+EXTRA,.59,.45)
filters.push(layers.join('')+`amix=inputs=${layers.length}:normalize=0,alimiter=limit=0.875:attack=5:release=85:latency=1,apad=whole_dur=23,atrim=end=23,afade=t=out:st=22:d=0.9[mix]`)
function ffmpeg(args){
  const r=spawnSync('ffmpeg',['-loglevel','error','-y',...args],{stdio:'inherit'})
  if(r.status!==0)throw Error('No se pudo preparar la pista de la intro')
}
ffmpeg([...inputs,'-filter_complex',filters.join(';'),'-map','[mix]','.tmp/secuencia.wav'])
ffmpeg(['-i','.tmp/secuencia.wav','-codec:a','libmp3lame','-q:a','2','assets/audio/cine/secuencia.mp3'])
