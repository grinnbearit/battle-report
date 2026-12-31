// @ts-check
// A trial starts just after a replay event. All later orders still go through
// Infantry.play, including any decision pending in the selected snapshot.
/** @param {Pick<typeof Infantry, 'upgrade'>} B */
function createTrials(B) {
  /** @param {BattleRecord[]} records @param {number} index */
  function fork(records,index) {
    if(!Number.isInteger(index) || records[index]?.state.winner!==null) return null
    return structuredClone(records.slice(0,index+1))
  }

  // A normal deployment has a second opening caption before the first order.
  // Trials begun at event one don't add that caption.
  /** @param {BattleRecord[]} records @param {number} index */
  function nextOrder(records,index) {
    const opening=records[1]?.entry
    return index===0 && opening?.kind==='end' && opening.side==null && !opening.rolls?2:index+1
  }
  /** @param {BattleRecord[]} original @param {number} index @param {BattleRecord[]} branch */
  function compare(original,index,branch) {
    const orders=branch.length-index-1
    const start=nextOrder(original,index)
    const current=branch.at(-1).state
    const matched=orders?original[start+orders-1]:original[index]
    // Once both games end, compare final results even if their lengths differ.
    const final=current.winner!==null && original.at(-1).state.winner!==null
    const aligned=!!matched && !final
    return {orders,aligned,final,current,reference:(aligned?matched:original.at(-1)).state,
      originalNext:original[start]?.entry.message,trialNext:branch[index+1]?.entry.message}
  }

  // Store only new events plus two checkpoints. A tab can outlive a replaced
  // or advanced local save, so check both ends before attaching its trial.
  /** @param {BattleRecord[]} original @param {number} index @param {BattleRecord[]} records */
  function pack(original,index,records) {
    /** @type {TrialSave} */
    const saved={index,length:original.length,anchor:original[index],
      latest:original.at(-1),tail:records.slice(index+1)}
    return JSON.stringify(saved)
  }
  /** @param {BattleRecord[]} original @param {string | null} raw */
  function resume(original,raw) {
    if(!raw) return null
    try {
      /** @type {TrialSave} */
      const {index,length,anchor,latest,tail}=JSON.parse(raw)
      if(length!==original.length || !Array.isArray(tail)) return null
      // The controller already upgraded the original history on load.
      B.upgrade(anchor.state)
      B.upgrade(latest.state)
      if(JSON.stringify(anchor)!==JSON.stringify(original[index]) ||
         JSON.stringify(latest)!==JSON.stringify(original.at(-1))) return null
      const records=fork(original,index)
      if(!records) return null
      for(const record of tail) {
        if(!record.entry?.kind || !Array.isArray(record.state?.units) ||
           record.state.scenario!==anchor.state.scenario || records.at(-1).state.winner!==null) return null
        B.upgrade(record.state)
        records.push(record)
      }
      return {index,records}
    } catch {return null}
  }
  return {fork,pack,resume,nextOrder,compare}
}
if(typeof module!=='undefined') module.exports=createTrials
