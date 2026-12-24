export function outfit(data){
  const id=k=>[1,2].includes(data?.[k])?data[k]:0
  return {style:id('style'),glove:id('glove'),paint:id('paint')}
}
