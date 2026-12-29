// Every seat can reconstruct the same permutation, including a late joiner.
// Changing rounds or respawning doesn't draw a new track.
export function matchTrack(tracks,room,match){
  if(!tracks.length)return ''
  const order=tracks.slice()
  let seed=0
  for(const ch of room)seed=Math.imul(seed,31)+ch.charCodeAt(0)
  for(let i=order.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const j=Math.floor(seed/4294967296*(i+1))
    const next=order[j]
    order[j]=order[i]
    order[i]=next
  }
  return order[(match-1)%order.length]
}
