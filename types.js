// Zero-build JSDoc type contracts for Battle Report's state, commands, engine env and editions.
// Not loaded at runtime; referenced by editors, agents and optional `tsc --noEmit` checks.

/**
 * @typedef {{x: number, y: number}} Point
 */

/**
 * @typedef {{x: number, y: number, w: number, h: number, a: number}} Box
 */

/**
 * @typedef {Box & {type: 'wood' | 'ruin'}} TerrainFeature
 */

/**
 * @typedef {Object} MountProfile
 * @property {string} id
 * @property {string} name
 * @property {'stomp' | 'gore'} attack
 * @property {number} m
 * @property {number} i
 * @property {number} ws
 * @property {number} str
 * @property {number} [halfCost]
 * @property {number} [speedPenalty]
 * @property {number} [saveBonus]
 * @property {boolean} [unruly]
 * @property {boolean} [defendsFlank]
 */

/**
 * @typedef {Object} Hero
 * @property {string} id
 * @property {string} name
 * @property {0 | 1} side
 * @property {number} m
 * @property {number} ws
 * @property {number} bs
 * @property {number} str
 * @property {number} t
 * @property {number} w
 * @property {number} i
 * @property {number} attacks
 * @property {number} ld
 * @property {number} cl
 * @property {number} save
 * @property {boolean} shield
 * @property {number} points
 * @property {string} weapon
 * @property {boolean} [leads]
 * @property {boolean} [rear]
 * @property {number} [tookCommand]
 * @property {number} [handover]
 * @property {boolean} [wizard]
 * @property {number} [level]
 * @property {number} [power]
 * @property {number} [mp]
 * @property {number} [int]
 * @property {number} [wp]
 * @property {string[]} [spells]
 * @property {number} [active]
 * @property {number} [used]
 * @property {number} [wounded]
 * @property {boolean} [hammer]
 * @property {boolean} [aura]
 * @property {number} [injured]
 */

/**
 * @typedef {Object} Unit
 * @property {string} id
 * @property {string} name
 * @property {0 | 1} side
 * @property {string} [race] Edition race ID. Missing on historical saves.
 * @property {number} portrait
 * @property {string} weapon
 * @property {string} gear
 * @property {number} x
 * @property {number} y
 * @property {number} a
 * @property {number} w
 * @property {number} h
 * @property {number} files
 * @property {number} rows
 * @property {number} n
 * @property {number} max
 * @property {number} base
 * @property {number} [depth]
 * @property {number} m
 * @property {number} [pace]
 * @property {number} points
 * @property {number} save
 * @property {boolean} shield
 * @property {number} ws
 * @property {number} bs
 * @property {number} str
 * @property {number} t
 * @property {number} i
 * @property {number} ld
 * @property {number} cl
 * @property {boolean} leader
 * @property {number} [standardSlot] Zero-based position of this unit’s own bearer.
 * @property {1 | 2} [standardLoss] Unit Leadership penalty for loss or capture.
 * @property {Object<string, number>} contacts
 * @property {boolean} follow
 * @property {boolean} charged
 * @property {boolean} unformed
 * @property {boolean} routing
 * @property {number} spent
 * @property {number} man
 * @property {boolean} done
 * @property {number} [rounds]
 * @property {number} [stragglers]
 * @property {boolean} [pushed]
 * @property {boolean} [yielded]
 * @property {boolean} [evaded]
 * @property {number} [interrupted] Side-turn when an enemy interrupted an animosity fight.
 * @property {boolean} [brawlRout] Automatically pass the next eligible rally test.
 * @property {boolean} [noReserve]
 * @property {boolean} [reserve]
 * @property {number} [reserveTravel]
 * @property {number} [rapidTurn]
 * @property {number} [recover]
 * @property {number} [broke]
 * @property {number} [rallied]
 * @property {string | null} [pursuing]
 * @property {number} [range]
 * @property {number} [reacted]
 * @property {number} [chargedTurn]
 * @property {number} [firedAtCharge]
 * @property {number} [missileTurn]
 * @property {number} [beforeMissiles]
 * @property {boolean} [disgraced]
 * @property {boolean} [enthuse]
 * @property {boolean} [dispirit]
 * @property {number | null} [refusedHack]
 * @property {MountProfile} [mount]
 * @property {Hero} [hero]
 * @property {boolean} [solo]
 * @property {'cannon' | 'stone'} [engine]
 * @property {number} [heat]
 * @property {string} [disabled]
 * @property {number} [lastShot] Side-turn of an engine discharge or ordinary crossbow volley.
 * @property {number} [shifted] Side-turn of an engine or crossbow move or manoeuvre.
 */

/**
 * @typedef {Object} RegimentalStandard
 * @property {string} owner Original regiment ID, even if a surviving character rejoins elsewhere.
 * @property {string} name Original regiment name.
 * @property {0 | 1} side Original army.
 * @property {string | null} holder Current regiment, or null when down.
 * @property {number} [slot] Trophy or allied carrier position. An owner's flag uses Unit.standardSlot.
 * @property {0 | 1} [awarded] Army recovering a ground flag after victory.
 */

/** @typedef {{owner: string, defender: string, claimant: string}} FlagClaim */

/**
 * @typedef {Object} DecisionHandler
 * @property {(s:BattleState, e:LogEntry, next:PendingDecision)=>boolean} [prepare] Recheck a queued choice before presenting it.
 * @property {(s:BattleState, pending:PendingDecision)=>Command} plan
 * @property {(s:BattleState, e:LogEntry, cmd:Command, before:BattleState)=>string|void} [handle] Resolve the entire order.
 * @property {(s:BattleState, e:LogEntry, cmd:Command)=>string|void} [narrow] Constrain an ordinary order, then let play validate it.
 */

/**
 * @typedef {Object} PendingDecision
 * @property {'brawl' | 'hatred' | 'response' | 'redirect' | 'challenge' | 'answer' | 'battleMagic' | 'augment' | 'pursuit' | 'expand' | 'targetFlag' | 'capture' | 'flagFight'} kind
 * @property {string} id
 * @property {0 | 1} side
 * @property {string} [target]
 * @property {string} [source]
 * @property {number} [boost]
 * @property {any[]} [choices] For hatred, nearest eligible IDs for declare or shoot in the current phase.
 * @property {string} [resumeAfter] Legacy shooter ID migrated to an endPhase frame.
 * @property {any} [from]
 * @property {any} [to]
 * @property {boolean} [personal]
 * @property {boolean} [substitute]
 * @property {any} [result] Combat totals, deferred tests, fallen flags, offers and claims.
 * @property {string} [owner] Flag owner ID.
 * @property {number} [max] Eligible attacks before rolls.
 * @property {string} [attacker] Attacking profile name.
 * @property {string} [selected] Original combat order.
 * @property {{duels: any[], refused: any[], aims: number[]}} [contest]
 * @property {FlagClaim[]} [claims]
 * @property {string[]} [charged]
 */

/**
 * @typedef {Object} Scenario
 * @property {'field' | 'flank' | 'crossbows'} id
 * @property {string} name
 * @property {number} turnLimit
 * @property {string} saveKey
 * @property {string} href
 * @property {string} description
 * @property {string} deployment
 * @property {string} opening
 * @property {[string, string]} sides
 * @property {number} width
 * @property {number} height
 * @property {TerrainFeature[]} terrain
 * @property {[string, string]} [generals] Profile IDs for the shared roster.
 * @property {[string, string]} [wizards] Profile IDs in spellbook order.
 * @property {Array<{engine: 'cannon' | 'stone', side: 0 | 1, x: number, y: number, a: number, id?: string}>} [engines]
 * @property {() => Unit[]} [roster] Fixed forces with their own deployment.
 * @property {(units: {pike: Unit, guard: Unit, orc: Unit, tusk: Unit, bow: Unit | false, redbow: Unit | false}, mounted: boolean, books: string[][] | null) => void} [place]
 */

/**
 * @typedef {Object} StartOptions
 * @property {number} [seed]
 * @property {Scenario['id']} [scenario]
 * @property {boolean} [archers]
 * @property {boolean} [mounted]
 * @property {boolean} [characters]
 * @property {string[][] | null} [books]
 * @property {boolean} [engines]
 * @property {{standards?: boolean, hatred?: boolean, animosity?: boolean}} [rules]
 */

/**
 * @typedef {{kind: 'turnStart'} | {kind: 'endPhase', after: string}} ContinuationFrame
 */

/**
 * @typedef {Object} BattleState
 * @property {string} [edition]
 * @property {Scenario['id']} scenario
 * @property {number} seed
 * @property {number[]} [dice]
 * @property {number} turn
 * @property {number} turnLimit
 * @property {0 | 1} side
 * @property {number} phase
 * @property {PendingDecision | null} pending
 * @property {Array<{id: string, target: string, redirected?: boolean}>} declarations
 * @property {Array<PendingDecision>} [decisions]
 * @property {Array<{id: string, direction: number, chasing: any[], choices: any[]}>} [routes]
 * @property {any} [contest]
 * @property {RegimentalStandard[]} [standards] Present only in the optional preset.
 * @property {{claims: FlagClaim[]}} [flagFight] Persists through challenges, attack declarations and magic.
 * @property {boolean} [animosity] Optional in Bolt Pass. Missing means off.
 * @property {{charge:string,target:string} | {jeers:string[]}} [quarrel] Compulsory movement to resolve after declarations.
 * @property {[string,string]} [brawl] Orc attacker and rival in friendly combat.
 * @property {boolean} [hatred] Optional Bolt Pass psychology. Missing means off.
 * @property {boolean} [characters]
 * @property {boolean} [magic]
 * @property {Array<{engine: string, x: number, y: number, a: number, captured?: boolean}>} [emplacements]
 * @property {[boolean, boolean]} [slain]
 * @property {ContinuationFrame[]} [continuations] Deferred engine steps waiting on pending decisions.
 * @property {boolean} [turnStartPanic] Legacy save flag upgraded to a turnStart continuation.
 * @property {0 | 1 | 2 | null} winner
 * @property {Unit[]} units
 */

/**
 * Arguments on parameterized buttons before HTML converts values to strings.
 * @typedef {'pick'|'lay'|'positionFlag'|'capture'|'challenge'|'join'|'single'|'riskhero'|'redirect'|'shoot'|'risk'|'target'} TargetAction
 * @typedef {Record<TargetAction, {target:string}> & {
 *   spell: {spell:string},
 *   cast: {spell:string, target:string, character:0 | 1},
 *   rule: {topic:string},
 *   record: {index:number},
 *   commandOrder: {order:string},
 *   targetFlag: {value:number},
 *   issue: {order:string, dir?:'left'},
 *   manoeuvreOption: {order:'turn'|'reform', value:number}
 * }} ActionFields
 */

/**
 * @typedef {Object} Command
 * positionFlag uses target (flag owner) and value (slot). targetFlag uses value (attack count).
 * capture uses target (claimant regiment). decline leaves the flag down. fight starts the extra round.
 * @property {string} kind
 * @property {string} [id]
 * @property {string} [target]
 * @property {number} [value]
 * @property {number} [x]
 * @property {number} [y]
 * @property {boolean} [risk]
 * @property {boolean} [aimHero]
 * @property {string} [spell]
 * @property {boolean} [character]
 * @property {number} [boost]
 */

/**
 * @typedef {{name: string, rolls: number[], threshold?: number, pass?: boolean, marked?: boolean}} RollRecord
 */

/**
 * Ordered facts for one accepted command. Unit references are IDs. Rounds
 * count side turns. Older entries may lack the event list altogether.
 * @typedef {(
 *   {type: 'animosity_charge', unit: string, target: string} |
 *   {type: 'animosity_jeers', units: string[], involved: string[], round: number} |
 *   {type: 'brawl_resolved', units: string[], totals: number[]} |
 *   {type: 'hatred_compelled', unit: string, action: 'charge' | 'shoot', choices: string[]} |
 *   {type: 'hatred_order', unit: string, order: 'declare' | 'shoot', target: string} |
 *   {type: 'hatred_pursuit', unit: string, target: string} |
 *   {type: 'melee_started', unit: string, opponents: string[]} |
 *   {type: 'phase_entered', phase: number, side: 0 | 1, round: number} |
 *   {type: 'stationary_fired' | 'stationary_shifted', unit: string, round: number} |
 *   {type: 'reaction_blocked', unit: string, attacker: string, reason: 'fired' | 'moved', round: number} |
 *   {type: 'ranged_attack', unit: string, side: 0 | 1, losses: number, weapon?: string, engine?: string} |
 *   {type: 'engine_disabled', unit: string, engine: string, reason: string} |
 *   {type: 'general_slain', side: 0 | 1, name: string} |
 *   {type: 'unit_routed' | 'unit_rallied', unit: string, side: 0 | 1} |
 *   {type: 'unit_destroyed', unit: string, side: 0 | 1, fled?: boolean} |
 *   {type: 'standard_fallen', owner: string, holder: string} |
 *   {type: 'standard_taken', owner: string, name: string, by: string, friendly: boolean}
 * )} DomainEvent
 */

/**
 * @typedef {Object} LogEntry
 * @property {string} kind
 * @property {string} [id]
 * @property {string} [target]
 * @property {boolean} [animosity] Cite the animosity rule.
 * @property {boolean} [hatred] Cite the hatred rule for this entry.
 * @property {string} message
 * @property {string[]} notes
 * @property {RollRecord[]} rolls
 * @property {DomainEvent[]} [events] An empty array means the command produced no report events.
 * @property {0 | 1} side
 * @property {[number, number, number, number]} [arrow]
 * @property {any} [shot]
 * @property {string} [spell]
 * @property {string} [engine]
 */

/**
 * @typedef {{state: BattleState, entry: LogEntry}} BattleRecord
 * @typedef {BattleRecord | {error: string}} PlayResult
 */

/**
 * @typedef {Object} TrialSave
 * @property {number} index Selected event in the original history, starting at zero.
 * @property {number} length Original record count.
 * @property {BattleRecord} anchor Original event at index.
 * @property {BattleRecord} latest Last event in the original battle.
 * @property {BattleRecord[]} tail Trial events after the selected event.
 */

/**
 * @typedef {Object} EditionConfig
 * @property {string} id
 * @property {string} name
 * @property {string[]} phases
 * @property {Readonly<{CHARGE: number, MOVE: number, COMBAT: number, RESERVE: number, RALLY: number, SHOOT: number, MAGIC: number}>} PHASE
 * @property {number[]} turnOrder
 * @property {Object<string, any>[]} races
 * @property {(id: string) => any} race
 * @property {{label:string, cost:number}[]} armour
 * @property {Object<string, any>} weapons
 * @property {Object<string, MountProfile>} mounts
 * @property {Object<string, any>[]} generals
 * @property {Object<string, any>} spells
 * @property {Object<string, any>[]} wizards
 * @property {Object<string, any>} engines
 * @property {number[][]} hitTable
 * @property {(ws: number, def: number, bonus?: number) => number} toHit
 * @property {(str: number, t: number) => number} toDamage
 * @property {(u: Unit, count: number) => number} rankBonus
 * @property {(u: Unit, name: string) => Array<{mod: number, note: string}>} testModifiers
 * @property {{generalBonus: number, standardBonus: number, lateRallyFactor: number, drawMargin: number}} scoring
 */
