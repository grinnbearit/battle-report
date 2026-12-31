// @ts-check
// One private registry per engine. Only pending data and continuation frames
// travel with a position. Factories attach handlers once, in wiring order.
function createRuleRuntime() {
  const listeners={
    beforeEndPhase:[], onTurnStart:[], onMoveStart:[], onCombatPhaseStart:[],
    onHitBonus:[], onRoutBonus:[], onBreakUnits:[], onOrderResolved:[], afterOrder:[]
  }
  const hooks={
    /** @param {keyof typeof listeners} name @param {Function} handler */
    on(name,handler) {
      if(!Object.hasOwn(listeners,name)) throw Error('Unknown rule hook: '+name)
      listeners[name].push(handler)
    },
    /** @param {keyof typeof listeners} name */
    run(name,...args) {
      for(const handler of listeners[name]) handler(...args)
    },
    /** @param {keyof typeof listeners} name */
    interrupt(name,...args) {
      return listeners[name].some(handler=>handler(...args))
    },
    /** @param {keyof typeof listeners} name */
    sum(name,...args) {
      return listeners[name].reduce((total,handler)=>total+handler(...args),0)
    }
  }

  /** @type {Map<PendingDecision['kind'], DecisionHandler>} */
  const decisions=new Map()
  /** @param {PendingDecision['kind']} kind @param {DecisionHandler} handler */
  function registerDecision(kind,handler) {
    if(decisions.has(kind)) throw Error('Duplicate decision: '+kind)
    const {plan,prepare,handle,narrow}=handler
    const valid=handle===undefined?typeof narrow==='function':typeof handle==='function' && narrow===undefined
    if(!valid || typeof plan!=='function') throw Error('A decision needs a plan and either handle or narrow: '+kind)
    if(prepare!==undefined && typeof prepare!=='function') throw Error('Invalid decision preparation: '+kind)
    decisions.set(kind,handler)
  }
  /** @param {PendingDecision} pending */
  const decisionFor=pending=>decisions.get(pending.kind)
  return {hooks,registerDecision,decisionFor}
}
if(typeof module!=='undefined') module.exports=createRuleRuntime
