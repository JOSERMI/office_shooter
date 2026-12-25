// Only local host candidates. Never forward a URL, an arbitrary DNS name,
// a public address, reflexive/relay candidates or a second media channel.
export function localCandidate(line){
  if(typeof line!=='string'||line.length>512||/[\r\n]/.test(line))return false
  const m=/^candidate:\S+ 1 (udp|tcp) \d+ ([\w.:-]+) (\d+) typ host(?: |$)/i.exec(line)
  if(!m||Number(m[3])>65535||Number(m[3])<1)return false
  const host=m[2]
  if(/^[a-z0-9-]+\.local$/i.test(host)||/^(?:f[cd][\da-f]{2}|fe[89ab][\da-f]):[\da-f:]+$/i.test(host)||host==='::1')return true
  const parts=host.split('.')
  if(parts.length!==4||!parts.every(v=>/^(0|[1-9]\d{0,2})$/.test(v)&&Number(v)<256))return false
  const [a,b]=parts.map(Number)
  return a===10||a===127||a===172&&b>=16&&b<=31||a===192&&b===168||a===169&&b===254
}
export function audioDescription(sdp){
  return typeof sdp==='string'&&sdp.length<3600&&sdp.startsWith('v=0')&&
    (sdp.match(/^m=/gm)||[]).length===1&&/^m=audio /m.test(sdp)&&
    !/^a=(?:candidate|remote-candidates|ice-server):/im.test(sdp)&&
    !/^c=(?!IN IP4 0\.0\.0\.0\s*$)/m.test(sdp)
}
