import {
  T20CommandSchema, T20MatchExecutionManifestSchema, T20MatchEventSchema,
  T20CommandReceiptSchema, T20EventChainManifestSchema, T20ScorecardSchema, T20ReplayCaseSchema, T20MatchSetupRequestSchema,
  T20_MATCH_VERSION,T20_EVENT_CHAIN_VERSION,T20_CONDITIONS_VERSION,
  T20_MATCH_V4_VERSION,T20_CONDITIONS_V2_VERSION,T20MatchExecutionManifestV4Schema,T20_MATCH_V5_VERSION,T20MatchExecutionManifestV5Schema,T20_BALL_EVENT_TYPE,T20BallRecordSchema,isCalledBall,standingOrderOf,
  LimitedOversMomentEventSchema,MATCH_MOMENT_VERSION,MOMENT_EVENT_TYPE,MatchResultSchema,type LimitedOversMomentEvent,
  type AnyT20MatchExecutionManifest,type T20BallRecord,
  SCORING_ENGINE_VERSION,PROBABILITY_VERSION,RANDOM_VERSION,
  type T20Command,type T20MatchEvent,type T20CommandReceipt,type T20Scorecard,
  type InningsLedger,type Player,type DeliveryRecorded,type MatchResult,type BowlingPlan,
  type T20MatchSetupRequest,type WorldPack,
} from "@lcxxvi/contracts";
import {FIELD_REGISTRY,T20_POWERPLAY_SLOTS,T20_LATER_SLOTS,T20_CONDITION_POLICY,
  DELIVERY_STAGE_PACK_SHA256,EXP_LUT_SHA256,isBowlingCapable,FROZEN_WORLD_PINS} from "@lcxxvi/data";
import {validateInningsLedger,contextFromLedger,reduceInningsLedger,selectInningsBatter,selectInningsBowler,scoreDelivery} from "@lcxxvi/domain";
import {afterBall,afterInnings,afterOver,ballSet,bowlerRatings,callsFor,recordedKind,signatureBall,effortInForce,t20SpeedRange,T20_05_BOWLING_PACK,type StaminaState,type T20BowlingPack} from "@lcxxvi/data/t20-05";
import {safeOverForMoment} from "@lcxxvi/data/moments";
import {inningsResources,revisedTarget} from "./rain-targets.js";
import {type FrozenT20Setup,isVerifiedFrozenT20Setup,validateT20MatchSetup} from "./world-setup.js";
import {isT20BallChoiceModel,registeredModel,type RegisteredModel} from "./model-registry.js";
import {aggressionLastSeen,bowlT20Ball,opposingBowlerSummary,orderAfterCall,orderAtOverStart,overReached160,ownBowlerSummary,planIsBowlable,recordedBalls,staminaState,type BowledT20Ball} from "./t20-bowling.js";
import {createRandomService,createStateHasher,canonicalStateBytes,sha256Hex} from "./determinism.js";
import {generateDelivery,expectedGeneratorPhase,generatorRuleHash} from "./generator.js";
import {EXP_LUT_VERSION} from "@lcxxvi/contracts";

const hasher=createStateHasher();
const random=createRandomService();
const hash=(v:unknown)=>hasher.hash(v);
const clone=<T>(v:T):T=>structuredClone(v);
const fail=(code:string):never=>{throw new Error(`LC_T20_${code}`);};
function assert(v:unknown,code:string):asserts v {if(!v)fail(code);}
const policyHash=hash(T20_CONDITION_POLICY);
export const T20_CONDITION_POLICY_HASH=policyHash;
const DEFAULT_BOWLING:Omit<BowlingPlan,"bowlerId">={line:"STUMPS",length:"GOOD",variationId:"stock",effort:"NORMAL"};
type Phase="SETUP"|"TOSS"|"AWAITING_INNINGS"|"AWAITING_BATTER"|"AWAITING_BOWLER"|"READY"|"INTERVAL"|"COMPLETE";
type Team=FrozenT20Setup["teams"][number];
type FieldSlot={slotId:string;playerId:string};
type Pitch=FrozenT20Setup["ground"]["pitchPrior"];
export type T20Core={
  phase:Phase; setupHash:string;tossWinnerId:string|null;tossCallerId:string|null;
  battingFirstId:string|null;activeInningsIndex:number;innings:InningsLedger[];
  globalAttemptOrdinal:number;result:MatchResult|null;
  fieldSlots:FieldSlot[];bowlingPlan:BowlingPlan|null;
  battingPlans:Record<string,{aggression:number;intent:"NORMAL"|"ROTATE"|"PROTECT"}>;
  pitch:Pitch;fatigueBp:Record<string,number>;
  /** LC_T20_MATCH_V5 only, and absent in every other match: the unusual moment once it has happened. */
  moment?:LimitedOversMomentEvent|null;
};
export type T20Session={setup:FrozenT20Setup;executionManifest:AnyT20MatchExecutionManifest;
  core:T20Core;revision:number;events:T20MatchEvent[];receipts:Record<string,T20CommandReceipt>;
  commands:T20Command[];genesisHash:string;lastEventHash:string};
function team(s:T20Session|{setup:FrozenT20Setup},id:string):Team{
  const result=s.setup.teams.find(t=>t.teamId===id);assert(result,"UNKNOWN_TEAM");return result;
}
function player(s:T20Session|{setup:FrozenT20Setup},id:string):Readonly<Player>{
  const found=s.setup.teams.flatMap(t=>t.xi).find(p=>p.playerId===id);assert(found,"UNKNOWN_PLAYER");return found;
}
function other(s:T20Session|{setup:FrozenT20Setup},id:string):string{
  const result=s.setup.teams.find(t=>t.teamId!==id);assert(result,"UNKNOWN_OPPONENT");return result.teamId;
}
function ledger(s:T20Session):InningsLedger{const l=s.core.innings[s.core.activeInningsIndex];assert(l,"NO_ACTIVE_INNINGS");return l;}
function activeTeam(s:T20Session):Team{return team(s,ledger(s).innings.battingTeamId);}
function fieldTeam(s:T20Session):Team{return team(s,ledger(s).innings.bowlingTeamId);}
function namedPosition(slotId:string){const result=FIELD_REGISTRY.positions.find(p=>p.slotId===slotId);assert(result,"UNKNOWN_FIELD_POSITION");return result;}
function defaultSlots(outfield:readonly string[],legalBalls:number):FieldSlot[]{
  const positions=legalBalls<36?T20_POWERPLAY_SLOTS:T20_LATER_SLOTS;
  return [...outfield].sort().map((id,index)=>({slotId:positions[index]!,playerId:id}));
}
/** Handedness changes the derived leg/off orientation, never the frozen registry. */
export function validateT20Field(slots:readonly FieldSlot[],outfield:readonly string[],strikerHand:"R"|"L",legalBalls:number):void{
  assert(slots.length===9 && new Set(slots.map(x=>x.playerId)).size===9 &&
    new Set(slots.map(x=>x.slotId)).size===9,"INVALID_FIELD_DUPLICATES");
  assert([...slots.map(x=>x.playerId)].sort().join("|") === [...outfield].sort().join("|"),"INVALID_FIELD_IDENTITIES");
  const positions=slots.map(x=>namedPosition(x.slotId));
  const leg=positions.filter(p=>strikerHand==="R"?p.legSide:!p.legSide);
  const outside=positions.filter(p=>!p.insideCircle).length;
  assert(outside<=(legalBalls<36?2:5),"INVALID_FIELD_POWERPLAY");
  assert(leg.length<=5,"INVALID_FIELD_LEG_SIDE");
  assert(leg.filter(p=>p.behindSquare).length<=2,"INVALID_FIELD_BEHIND_SQUARE");
}
function beginInnings(s:T20Session,battingId:string,index:0|1):InningsLedger{
  const bat=team(s,battingId),bowl=team(s,other(s,battingId));
  const batting=Object.fromEntries(bat.playerIds.map(id=>[id,{runs:0,ballsFaced:0,fours:0,sixes:0,dismissed:false}]));
  const bowling=Object.fromEntries(bowl.playerIds.map(id=>[id,{runsConceded:0,legalBalls:0,wickets:0,maidens:0}]));
  const bowlerLegalBalls=Object.fromEntries(bowl.playerIds.map(id=>[id,0]));
  const outfield=bowl.playerIds.filter(id=>id!==bowl.keeperId).slice(0,9);
  return validateInningsLedger({engineVersion:SCORING_ENGINE_VERSION,rulesId:"LC_T20_01",nextDeliveryIndex:s.core.globalAttemptOrdinal,
    batting,bowling,dismissals:{},keeperId:bowl.keeperId,outfieldIds:outfield,currentOverRuns:0,
    innings:{index,battingTeamId:battingId,bowlingTeamId:bowl.teamId,runs:0,wickets:0,legalBalls:0,deliveryAttempts:0,
    targetToWin:index===1?s.core.innings[0]!.innings.runs+1:null,allocatedBalls:120,
    extras:{wides:0,noBalls:0,byes:0,legByes:0,penalties:0},northBatterId:null,southBatterId:null,
    strikerEnd:"NORTH",battingOrder:[...bat.playerIds],dismissed:[],bowlerId:null,
    previousOverBowlerId:null,bowlerLegalBalls,freeHitPending:false,ballAgeLegalBalls:0,complete:false}});
}
function makeManifest(setup:FrozenT20Setup){
  assert(isVerifiedFrozenT20Setup(setup)&&Object.isFrozen(setup)&&(setup.setupVersion==="LC_T20_SETUP_V1"||setup.setupVersion==="LC_T20_SETUP_V5")&& setup.teams.length===2 && setup.fixtureOnly,"INVALID_FROZEN_SETUP");
  // synthetic-alpha-01, or a registered research model recorded by validateT20ResearchMatchSetup (Stage C option A).
  assert(setup.versions.worldHash===FROZEN_WORLD_PINS.worldCanonicalSha256&&registeredModel(setup.versions.model,setup.versions.modelHash)!==null&&
    setup.stagePackHash===DELIVERY_STAGE_PACK_SHA256 &&setup.versions.rulesHash===generatorRuleHash("LC_T20_01")&&
    setup.versions.random===RANDOM_VERSION&&setup.versions.rules==="LC_T20_01","UNSUPPORTED_PINNED_SETUP");
  const shared={eventChain:T20_EVENT_CHAIN_VERSION,setupHash:hash(setup),
    worldHash:setup.versions.worldHash,rulesHash:setup.versions.rulesHash,modelHash:setup.versions.modelHash,
    stagePackHash:setup.stagePackHash,randomVersion:RANDOM_VERSION,scoringVersion:SCORING_ENGINE_VERSION,
    probabilityVersion:PROBABILITY_VERSION};
  // ADR 051: the model decides the engine. Only calibrated-t20-05 is played by V4; every other model by V1, as before.
  const pack=registeredModel(setup.versions.model,setup.versions.modelHash)!.bowlingPack;
  // ADR 052: a V5 set-up, on the same model, is played by V5. The conditions are V4's.
  if(setup.setupVersion==="LC_T20_SETUP_V5"){assert(pack,"UNSUPPORTED_PINNED_SETUP");
    return T20MatchExecutionManifestV5Schema.parse({engine:T20_MATCH_V5_VERSION,conditionPolicy:T20_CONDITIONS_V2_VERSION,conditionPolicyHash:t20ConditionsV2Hash(pack),...shared});}
  return pack?T20MatchExecutionManifestV4Schema.parse({engine:T20_MATCH_V4_VERSION,conditionPolicy:T20_CONDITIONS_V2_VERSION,conditionPolicyHash:t20ConditionsV2Hash(pack),...shared})
    :T20MatchExecutionManifestSchema.parse({engine:T20_MATCH_VERSION,conditionPolicy:T20_CONDITIONS_VERSION,conditionPolicyHash:policyHash,...shared});
}
/** Conditions V2: V1's pitch wear, and the pack's stamina in place of V1's tiredness. */
export const t20ConditionsV2Hash=(pack:T20BowlingPack=T20_05_BOWLING_PACK):string=>hash([T20_CONDITIONS_V2_VERSION,T20_CONDITION_POLICY,pack.pace]);
/** The two engines whose bowlers choose the ball. A roster match (LC_T20_MATCH_V2 and V3) runs through this file under its own engine name. */
const playsBallChoice=(s:Pick<T20Session,"executionManifest">):boolean=>s.executionManifest.engine===T20_MATCH_V4_VERSION||s.executionManifest.engine===T20_MATCH_V5_VERSION;
/** The bowling pack of a match played by LC_T20_MATCH_V4 or V5, or null for every other match. */
export function t20BowlingPackOf(s:Pick<T20Session,"setup"|"executionManifest">):T20BowlingPack|null{
  if(!playsBallChoice(s))return null;
  const model=registeredModel(s.setup.versions.model,s.setup.versions.modelHash);
  assert(isT20BallChoiceModel(model),"UNSUPPORTED_PINNED_SETUP");return model.bowlingPack;
}
const staminaOf=(s:T20Session,pack:T20BowlingPack):StaminaState=>staminaState(pack,s.core.fatigueBp,s.events,id=>player(s,id));
const setStamina=(s:T20Session,next:StaminaState):void=>{s.core.fatigueBp=Object.fromEntries(Object.entries(next.bp).map(([id,bp])=>[id,10000-bp]));};
/*
 * ADR 052, LC_T20_MATCH_V5: one unusual moment that counts. The innings ledger, the scoring kernel and the generator are
 * frozen and know a T20 innings of 120 balls only, so a ledger keeps saying 120 and this engine ends a shorter innings early,
 * as the rain engine does. The real limits are in the state, `core.moment.ballLimits`.
 */
/** The moment part of a new match's state: nothing at all outside V5, so every older state and its hash are as they were. */
export const t20MomentCore=(setup:FrozenT20Setup):Pick<T20Core,"moment">=>setup.setupVersion==="LC_T20_SETUP_V5"?{moment:null}:{};
/** Legal balls this innings has. 120 unless a moment took an over. */
export const t20BallLimit=(s:Pick<T20Session,"core">,inningsIndex:number):number=>s.core.moment?.ballLimits[inningsIndex as 0|1]??120;
/**
 * How far through a full innings of 120 this one is, for captains and standing orders, whose plans are written in overs of
 * twenty: after the powerplay an innings of 19 overs is one over further on. The same as the balls bowled in every other match.
 */
export function t20PlanningBalls(s:Pick<T20Session,"core">):number{
  const i=ledger(s as T20Session).innings;return i.legalBalls<36?i.legalBalls:i.legalBalls+120-t20BallLimit(s,i.index);
}
/** The pitch's help for the next ball. A wet ball gets less of it; the pitch itself does not change. */
export function t20BallConditions(s:Pick<T20Session,"core">):{seamBp:number;turnBp:number}{
  const {seamBp,turnBp}=s.core.pitch,m=s.core.moment,i=s.core.innings[s.core.activeInningsIndex]?.innings;
  if(!m||!i||m.consequence.dampOvers===0||i.index!==m.innings||i.legalBalls>=(m.over+m.consequence.dampOvers)*6)return {seamBp,turnBp};
  return {seamBp:Math.max(0,seamBp-m.consequence.dampBp),turnBp:Math.max(0,turnBp-m.consequence.dampBp)};
}
/** What LC_T20_MATCH_V5 must write straight after this over, or null. The set-up and the public score decide it, and no draw. */
function momentDue(s:T20Session):LimitedOversMomentEvent|null{
  const {setup,core}=s;
  if(setup.setupVersion!=="LC_T20_SETUP_V5"||!setup.moment.planned||core.moment!==null)return null;
  const planned=setup.moment.planned,i=ledger(s).innings,over=i.legalBalls/6,{consequence}=planned,lost=consequence.oversLost*6;
  if(i.index!==planned.innings||over<planned.over||i.complete)return null;
  const end={legalBalls:i.legalBalls,runs:i.runs,waiting:core.phase!=="AWAITING_BOWLER"};
  if(!safeOverForMoment({...end,ballLimit:120,target:i.targetToWin}))return null;
  const chase=i.index===1,ballLimits:[number,number]=[chase?120:120-lost,120-lost];
  let target:LimitedOversMomentEvent["target"]=null;
  if(lost>0){
    if(chase){
      const first=inningsResources("T20",120,[]),second=inningsResources("T20",120,[{ballsBowled:i.legalBalls,wicketsLost:i.wickets,ballsLost:lost}]);
      target={before:i.targetToWin!,after:revisedTarget("T20",i.targetToWin!-1,first,second)};
    }
    // Losing the over must not itself bring the end of a chase, or of an innings.
    if(!safeOverForMoment({...end,ballLimit:ballLimits[i.index as 0|1],target:target?.after??i.targetToWin}))return null;
  }
  return LimitedOversMomentEventSchema.parse({type:MOMENT_EVENT_TYPE,version:MATCH_MOMENT_VERSION,id:planned.id,innings:i.index,over,consequence,ballLimits,target});
}
/** Ends an innings that a moment has made shorter, with the kernel's own result rules. */
function endShortInnings(s:T20Session):void{
  const c=s.core,l=ledger(s),i=l.innings;
  if(i.complete||i.legalBalls<t20BallLimit(s,i.index))return;
  const copy=clone(l);copy.innings.complete=true;c.innings[c.activeInningsIndex]=validateInningsLedger(copy);
  c.phase="INTERVAL";
  if(i.index===1){const short=i.targetToWin!-1-i.runs;
    c.result=MatchResultSchema.parse(short===0?{kind:"TIE",winnerTeamId:null,marginRuns:null,marginWickets:null,marginType:null,completionReason:"CHASE_COMPLETE_LEVEL"}
      :{kind:"WIN",winnerTeamId:i.bowlingTeamId,marginRuns:short,marginWickets:null,marginType:"RUNS",completionReason:"CHASE_COMPLETE_SHORT"});}
}
export function createT20Session(setup:FrozenT20Setup):T20Session{
  const executionManifest=makeManifest(setup),setupHash=hash(setup);
  const core:T20Core={phase:"SETUP",setupHash,tossWinnerId:null,tossCallerId:null,battingFirstId:null,
    activeInningsIndex:0,innings:[],globalAttemptOrdinal:0,result:null,fieldSlots:[],bowlingPlan:null,battingPlans:{},
    pitch:clone(setup.ground.pitchPrior),fatigueBp:Object.fromEntries(setup.teams.flatMap(t=>t.playerIds).map(id=>[id,0])),...t20MomentCore(setup)};
  const genesisHash=hash([T20_EVENT_CHAIN_VERSION,setupHash,hash(executionManifest)]);
  return {setup,executionManifest,core,revision:0,events:[],receipts:{},commands:[],genesisHash,lastEventHash:genesisHash};
}
function conditionsUpdate(s:T20Session,event:DeliveryRecorded,effort:BowlingPlan["effort"]){
  // V4 charges the bowler from the ball's own record, which follows this event (BALL_RECORDED below).
  if(!playsBallChoice(s)){
    const bowler=player(s,event.bowlerId),spin=!(["FAST","MEDIUM"] as string[]).includes(bowler.bowlingStyle??"");
    const base=spin?12:20,factor=T20_CONDITION_POLICY.effortFactorBp[effort];
    const added=Math.floor((base*factor+5000)/10000);
    s.core.fatigueBp[event.bowlerId]=Math.min(10000,s.core.fatigueBp[event.bowlerId]!+added);
  }
  if(event.legalBall){
    const pitch=clone(s.core.pitch);pitch.wearPoints+=1;
    if(pitch.wearPoints%100===0){pitch.turnBp=Math.min(10000,pitch.turnBp+20);
      pitch.variabilityBp=Math.min(10000,pitch.variabilityBp+10);pitch.seamBp=Math.max(0,pitch.seamBp-10);}
    s.core.pitch=pitch;
  }
}
/** Every payload but a ball record repeats its event type. */
type Payload={type:string;[key:string]:unknown};
/** Replay uses only this deterministic reducer, never generateDelivery or random.uint32. */
function reduceEvent(s:T20Session,kind:string,payload:Payload):void{
  const c=s.core,pack=t20BowlingPackOf(s);
  // V4: every delivery is followed at once by its ball's record, and nothing else is.
  if(pack)assert((s.events[s.events.length-1]?.type==="DELIVERY_RECORDED")===(kind===T20_BALL_EVENT_TYPE),"BALL_RECORD_ORDER");
  // V5: the moment comes straight after its over, and can be neither left out nor put anywhere else.
  const due=s.events[s.events.length-1]?.type==="OVER_COMPLETED"?momentDue(s):null;
  assert((due!==null)===(kind===MOMENT_EVENT_TYPE),"MOMENT_ORDER");
  switch(kind){
    case "TEAMS_CONFIRMED":assert(c.phase==="SETUP","WRONG_PHASE");c.phase="TOSS";break;
    case "TOSS_RESOLVED":assert(c.phase==="TOSS","WRONG_PHASE");assert(team(s,payload.winnerId as string),"INVALID_TOSS");
      c.tossWinnerId=payload.winnerId as string;c.tossCallerId=payload.callerId as string;c.phase="AWAITING_INNINGS";break;
    case "INNINGS_STARTED":{
      const i=payload.inningsIndex as 0|1, batting=payload.battingTeamId as string;
      assert(c.phase==="AWAITING_INNINGS"||c.phase==="INTERVAL","WRONG_PHASE");
      assert(i===c.innings.length&&i<2,"INNINGS_ORDER");
      if(i===0)c.battingFirstId=batting;else assert(other(s,c.battingFirstId!)===batting,"INNINGS_ORDER");
      if(pack&&i===1)setStamina(s,afterInnings(pack.pace,staminaOf(s,pack)));
      const next=beginInnings(s,batting,i);c.innings.push(next);c.activeInningsIndex=i;
      c.fieldSlots=[];c.bowlingPlan=null;c.phase="AWAITING_BATTER";break;}
    case "BATTER_SELECTED":{
      assert(c.phase==="AWAITING_BATTER","WRONG_PHASE");const l=ledger(s),id=payload.playerId as string;
      assert(activeTeam(s).playerIds.includes(id),"INVALID_BATTER_TEAM");
      if(l.innings.northBatterId===null && l.innings.southBatterId===null){
        assert(!l.batting[id]!.dismissed,"DISMISSED_BATTER");
        const copy=clone(l);copy.innings.northBatterId=id;c.innings[c.activeInningsIndex]=validateInningsLedger(copy);
      }else c.innings[c.activeInningsIndex]=selectInningsBatter(l,id);
      const n=ledger(s).innings;c.phase=n.northBatterId===null||n.southBatterId===null?"AWAITING_BATTER":n.bowlerId===null?"AWAITING_BOWLER":"READY";break;}
    case "BOWLER_SELECTED":{
      assert(c.phase==="AWAITING_BOWLER","WRONG_PHASE");const l=ledger(s),id=payload.playerId as string;
      assert(fieldTeam(s).playerIds.includes(id)&&player(s,id).bowlingStyle!==null,"INELIGIBLE_BOWLER");
      const outfield=fieldTeam(s).playerIds.filter(p=>p!==fieldTeam(s).keeperId&&p!==id);
      c.innings[c.activeInningsIndex]=selectInningsBowler(l,id,outfield);
      c.bowlingPlan=pack?{...DEFAULT_BOWLING,...orderAtOverStart(s.events,Math.floor(l.innings.legalBalls/6),id),bowlerId:id}:{...DEFAULT_BOWLING,bowlerId:id};
      c.fieldSlots=defaultSlots(outfield,l.innings.legalBalls);
      const striker= contextFromLedger(ledger(s)).strikerId;
      validateT20Field(c.fieldSlots,outfield,player(s,striker).batHand,l.innings.legalBalls);
      c.phase="READY";break;}
    case "FIELD_CHANGED":{
      assert(c.phase==="READY","WRONG_PHASE");const l=ledger(s),striker=contextFromLedger(l).strikerId;
      const slots=payload.fieldSlots as FieldSlot[];
      validateT20Field(slots,l.outfieldIds,player(s,striker).batHand,l.innings.legalBalls);
      c.fieldSlots=clone(slots);break;}
    case "BATTING_PLAN_CHANGED":{
      assert(c.phase==="READY","WRONG_PHASE");const id=payload.playerId as string;
      assert([ledger(s).innings.northBatterId,ledger(s).innings.southBatterId].includes(id),"BATTER_NOT_ACTIVE");
      c.battingPlans[id]={aggression:payload.aggression as number,intent:payload.intent as "NORMAL"};break;}
    case "BOWLING_PLAN_CHANGED":{
      assert(c.phase==="READY","WRONG_PHASE");assert(payload.bowlerId===ledger(s).innings.bowlerId,"BOWLER_NOT_ACTIVE");
      assert(pack?planIsBowlable(pack,player(s,payload.bowlerId as string),payload as unknown as BowlingPlan):payload.variationId==="stock","UNSUPPORTED_VARIATION");c.bowlingPlan=clone(payload as unknown as BowlingPlan);break;}
    case "DELIVERY_RECORDED":{
      assert(c.phase==="READY","WRONG_PHASE");const l=ledger(s),event=payload.event as DeliveryRecorded;
      assert(payload.attemptOrdinal===c.globalAttemptOrdinal&&event.deliveryIndex===c.globalAttemptOrdinal,"GLOBAL_ATTEMPT_MISMATCH");
      validateT20Field(c.fieldSlots,l.outfieldIds,player(s,contextFromLedger(l).strikerId).batHand,l.innings.legalBalls);
      const outcome=reduceInningsLedger(l,event);c.innings[c.activeInningsIndex]=outcome.ledger;
      c.globalAttemptOrdinal++;
      conditionsUpdate(s,event,c.bowlingPlan!.effort);
      if(outcome.observation.result)c.result=outcome.observation.result;
      if(outcome.observation.inningsComplete)c.phase="INTERVAL";
      else if(outcome.observation.requiredBatterEnd)c.phase="AWAITING_BATTER";
      else if(outcome.observation.overCompleted)c.phase="AWAITING_BOWLER";
      else c.phase="READY";
      if(c.moment)endShortInnings(s);
      break;}
    case T20_BALL_EVENT_TYPE:{
      if(!pack)return fail("UNKNOWN_EVENT");
      const ball:T20BallRecord=T20BallRecordSchema.parse(payload),d=(s.events[s.events.length-1]!.payload as unknown as {event:DeliveryRecorded}).event,plan=c.bowlingPlan!,l=ledger(s);
      assert(ball.attemptOrdinal===d.deliveryIndex&&ball.inningsIndex===d.inningsIndex&&ball.bowlerId===d.bowlerId&&ball.strikerId===d.strikerId&&
        ball.bowled.length===d.executedLength&&(ball.read===null)===(d.legality==="WIDE")&&ball.legalBallsBefore===l.innings.legalBalls-Number(d.legalBall),"BALL_RECORD_MISMATCH");
      const before=staminaOf(s,pack),bowler=player(s,ball.bowlerId);
      assert(ball.effort===effortInForce(pack.pace,plan.effort,before.bp[ball.bowlerId]!),"BALL_RECORD_MISMATCH");
      setStamina(s,afterBall(pack.pace,before,ball.bowlerId,{speed:ball.speedTenths,effort:ball.effort,range:t20SpeedRange(pack,bowler)},bowler.skills.T20.stamina));
      // One called ball, then back to the order before it. Line and effort stay as they were set.
      if(isCalledBall(plan.variationId))c.bowlingPlan={...plan,...orderAfterCall(s.events,Math.floor(ball.legalBallsBefore/6))};
      break;}
    case "OVER_COMPLETED":{
      assert(ledger(s).innings.legalBalls%6===0,"INVALID_OVER_MARKER");const lastBowler=payload.bowlerId as string;
      assert(ledger(s).innings.previousOverBowlerId===lastBowler,"OVER_BOWLER_MISMATCH");
      if(pack)setStamina(s,afterOver(pack.pace,staminaOf(s,pack),fieldTeam(s).playerIds,lastBowler,overReached160(s.events),player(s,lastBowler).skills.T20.stamina));
      else for(const id of fieldTeam(s).playerIds){
        if(id!==lastBowler)c.fatigueBp[id]=Math.max(0,c.fatigueBp[id]!-15);
      }break;}
    case MOMENT_EVENT_TYPE:{
      const m=LimitedOversMomentEventSchema.parse(payload),{restBp,scuffBp}=m.consequence;assert(pack&&due&&hash(m)===hash(due),"MOMENT_MISMATCH");
      if(restBp)setStamina(s,afterInnings({...pack.pace,restAtInningsBp:restBp},staminaOf(s,pack)));
      if(scuffBp)c.pitch={...c.pitch,turnBp:Math.min(10000,c.pitch.turnBp+scuffBp)};
      if(m.target){const copy=clone(ledger(s));copy.innings.targetToWin=m.target.after;c.innings[c.activeInningsIndex]=validateInningsLedger(copy);}
      c.moment=m;break;}
    case "INNINGS_COMPLETED":assert(ledger(s).innings.complete,"INVALID_INNINGS_MARKER");c.phase=c.activeInningsIndex===0?"INTERVAL":c.phase;break;
    case "MATCH_COMPLETED":assert(c.activeInningsIndex===1&&ledger(s).innings.complete&&c.result!==null,"INVALID_RESULT_MARKER");c.phase="COMPLETE";break;
    default:fail("UNKNOWN_EVENT");
  }
}
function emit(s:T20Session,commandId:string,type:string,payload:Payload):void{
  reduceEvent(s,type,payload);
  const sequence=s.events.length+1,previousHash=s.lastEventHash,stateHash=hash(s.core);
  const eventHash=hash([T20_EVENT_CHAIN_VERSION,sequence,commandId,type,payload,previousHash,stateHash]);
  const entry=T20MatchEventSchema.parse({version:T20_EVENT_CHAIN_VERSION,sequence,commandId,type,payload,previousHash,stateHash,eventHash});
  s.events.push(entry);s.lastEventHash=eventHash;
}
/**
 * ADR 048: the shot sector a fielding slot covers in a generator request. The registered field (LC_FIELD_CONTRACT_01)
 * for every model without a terms pack, exactly as before; calibrated-t20-04's field contract 02, set for the batter on
 * strike (so the same batter-relative sector for either hand), for that model. Slot names, depths, roles and the field
 * rules are unchanged.
 */
export function t20SlotSector(model:Pick<RegisteredModel,"termsPack">,slotId:string,registrySector:number):number{
  const contract=model.termsPack?.fieldContract;
  if(!contract)return registrySector;
  const sector=(contract.sectors as Readonly<Record<string,number>>)[slotId];
  assert(sector!==undefined,"UNKNOWN_FIELD_POSITION");
  return sector;
}
type ChainEvent={type:string;payload:unknown};
/**
 * ADR 048, calibrated-t20-04's spell predictability term: the current bowler's earlier legal balls in his current spell
 * whose intended length was this ball's, for a length the term counts (a yorker or a short ball), else 0. His spell is
 * this over and each over two before it that he also bowled, unbroken (overs o, o - 2, o - 4, ... from one end). Counted
 * from the recorded event chain (the plan in force at each DELIVERY_RECORDED: the default length on BOWLER_SELECTED, then
 * each BOWLING_PLAN_CHANGED), so it needs no new state and replays from the commands. Undefined for a model without
 * the term. The same count as the research harness (scripts/stage-c/t2004/t2004-model.ts `repeatedSpellBalls`).
 */
export function t20SpellRepeatedLengthBalls(model:Pick<RegisteredModel,"termsPack">,events:readonly ChainEvent[],inningsIndex:number,
  bowlerId:string,intended:string,legalBalls:number):number|undefined{
  const p=model.termsPack?.predictability;
  if(!p)return undefined;
  if(!(p.lengths as readonly string[]).includes(intended))return 0;
  const over=Math.floor(legalBalls/6);
  let length:string|null=null;
  const legal=new Map<number,number>();
  const history:{over:number;intended:string|null;ordinal:number}[]=[];
  for(const e of events){
    const payload=e.payload as Record<string,unknown>;
    if(e.type==="INNINGS_STARTED")length=null;
    else if(e.type==="BOWLER_SELECTED")length=DEFAULT_BOWLING.length;
    else if(e.type==="BOWLING_PLAN_CHANGED")length=payload.length as string;
    else if(e.type==="DELIVERY_RECORDED"){
      const d=payload.event as DeliveryRecorded;
      if(!d.legalBall)continue;
      const before=legal.get(d.inningsIndex)??0;
      if(d.inningsIndex===inningsIndex&&d.bowlerId===bowlerId)history.push({over:Math.floor(before/6),intended:length,ordinal:d.deliveryIndex});
      legal.set(d.inningsIndex,before+1);
    }
    // ADR 051: from LC_T20_MATCH_V4 the bowler chooses the length, so the ball's own record says what it was aimed at.
    else if(e.type===T20_BALL_EVENT_TYPE){
      const ball=payload as unknown as T20BallRecord,last=history[history.length-1];
      if(last&&ball.inningsIndex===inningsIndex&&ball.bowlerId===bowlerId&&last.ordinal===ball.attemptOrdinal)last.intended=ball.meant.length;
    }
  }
  const bowled=new Set(history.map(h=>h.over));
  let start=over;
  while(bowled.has(start-2))start-=2;
  return history.filter(h=>h.over>=start&&h.over<=over&&(over-h.over)%2===0&&h.intended===intended).length;
}
/**
 * ADR 051: the ball about to be bowled in an LC_T20_MATCH_V4 match, or null for every other engine. The choice is made here, in the
 * step that bowls it, from the state and events before it. No draw is used.
 */
export function nextT20Ball(s:T20Session):BowledT20Ball|null{
  const pack=t20BowlingPackOf(s);if(!pack)return null;
  const model=registeredModel(s.setup.versions.model,s.setup.versions.modelHash)!,l=ledger(s),context=contextFromLedger(l),plan=s.core.bowlingPlan!;
  return bowlT20Ball(pack,{matchId:s.setup.matchId,attemptOrdinal:s.core.globalAttemptOrdinal,inningsIndex:l.innings.index as 0|1,legalBalls:l.innings.legalBalls,
    bowler:player(s,context.bowlerId),striker:player(s,context.strikerId),ballsFaced:l.batting[context.strikerId]!.ballsFaced,
    aggression:s.core.battingPlans[context.strikerId]?.aggression??2,aggressionSeen:aggressionLastSeen(s.events,context.strikerId),battingOrder:l.innings.battingOrder,
    staminaBp:10000-s.core.fatigueBp[context.bowlerId]!,plan,...t20BallConditions(s),balls:recordedBalls(s.events),
    repeated:length=>t20SpellRepeatedLengthBalls(model,s.events,l.innings.index,context.bowlerId,length,l.innings.legalBalls)!});
}
/** ADR 051: the plan fields that call one ball at this length from a bowler, or null if they have none. The bouncer if they have it, else the stock ball, else the first. */
export function t20CalledBallFor(s:T20Session,playerId:string,length:BowlingPlan["length"]):Pick<BowlingPlan,"variationId"|"length">|null{
  const pack=t20BowlingPackOf(s);if(!pack)return null;
  const calls=callsFor(pack,player(s,playerId)).filter(c=>c.length===length),call=calls.find(c=>c.kind==="BOUNCER")??calls[0];
  return call?{variationId:recordedKind(call.kind),length}:null;
}
/**
 * ADR 051: a bowler of the innings in progress, as their own side knows them and as the other side can see them, with the
 * stamina below which nobody can bowl flat out. Null outside an LC_T20_MATCH_V4 match, and for a player who does not bowl.
 */
export function t20BowlerSummaries(s:T20Session,playerId:string){
  const pack=t20BowlingPackOf(s),l=s.core.innings[s.core.activeInningsIndex],bowler=s.setup.teams.flatMap(t=>t.xi).find(p=>p.playerId===playerId);
  if(!pack||!l||!bowler?.bowlingStyle||!l.bowling[playerId])return null;
  const now={bowler,staminaBp:10000-s.core.fatigueBp[playerId]!,inningsIndex:l.innings.index,legalBalls:l.innings.legalBalls,events:s.events};
  return {own:ownBowlerSummary({...now,pack,bowlerLegalBalls:l.bowling[playerId]!.legalBalls,stamina:staminaOf(s,pack)}),opposing:opposingBowlerSummary(now),flatOutFloorBp:pack.pace.flatOutFloorBp};
}
/**
 * ADR 051: what the match screen's worker needs about the bowler on now, everything the engine knows, for `buildDuelView` to
 * cut down to what the player may see: their balls, their speeds, their stamina and what they have been told. Null between
 * overs and in every other match.
 */
export function t20BowlerOnNow(s:T20Session){
  const pack=t20BowlingPackOf(s),plan=s.core.bowlingPlan;if(!pack||!plan||s.core.phase==="COMPLETE")return null;
  const bowler=player(s,plan.bowlerId),range=t20SpeedRange(pack,bowler),set=ballSet(pack.balls,bowlerRatings(bowler)),kind=recordedKind;
  const over=Math.floor(ledger(s).innings.legalBalls/6),called=isCalledBall(plan.variationId),
    standing=standingOrderOf(called?orderAfterCall(s.events,over).variationId:plan.variationId)!;
  return {playerId:plan.bowlerId,set:set.map(b=>kind(b.kind)),signature:kind(signatureBall(set)),staminaBp:10000-s.core.fatigueBp[plan.bowlerId]!,
    usualTenths:range.normal,topTenths:range.best,calls:callsFor(pack,bowler).map(c=>({kind:kind(c.kind),length:c.length})),
    order:called?plan.variationId:standing.order,/** What the plan goes back to after a called ball; the order itself otherwise. */then:standing.order,
    /** Lengths the standing orders tell them to leave out when the choice is theirs. */leftOut:standing.leftOut};
}
/** The bowling part of a ball's generator request that the plan decides: LC_T20_MATCH_V4 reads it from the ball chosen. */
export function t20PlannedBowling(s:T20Session,ball:BowledT20Ball|null){
  const plan=s.core.bowlingPlan!;
  return {line:plan.line,intendedLength:ball?.chosen.call.length??plan.length,effort:ball?.chosen.effort??plan.effort,variationId:"stock" as const,
    ...(ball?{ballTerms:ball.chosen.terms}:{})};
}
/** The generator request for the next ball. Never sent to a page: it holds the seed. */
export function t20GeneratorRequest(s:T20Session){
  const model=registeredModel(s.setup.versions.model,s.setup.versions.modelHash);assert(model!==null,"UNSUPPORTED_PINNED_SETUP");
  const l=ledger(s),context=contextFromLedger(l),bat=player(s,context.strikerId),bowl=player(s,context.bowlerId),
    keeper=player(s,context.keeperId),skills=bat.skills.T20,bowSkills=bowl.skills.T20;
  validateT20Field(s.core.fieldSlots,l.outfieldIds,bat.batHand,l.innings.legalBalls);
  const ball=nextT20Ball(s),planned=t20PlannedBowling(s,ball);
  const req={kind:"GENERATE_DELIVERY" as const,generatorVersion:"LC_CONDITIONAL_DELIVERY_V1" as const,
    stagePackId:"synthetic-alpha-01-delivery-v1" as const,stagePackHash:DELIVERY_STAGE_PACK_SHA256,
    randomVersion:RANDOM_VERSION,probabilityVersion:PROBABILITY_VERSION,modelId:model.modelId,
    modelHash:model.modelHash,lutVersion:EXP_LUT_VERSION,lutHash:EXP_LUT_SHA256,rulesHash:s.setup.versions.rulesHash,
    matchId:s.setup.matchId,seed:s.setup.seed,attemptOrdinal:s.core.globalAttemptOrdinal,format:"T20" as const,
    phase:expectedGeneratorPhase("T20",l.innings.legalBalls),context,
    bowling:{bowlingStyle:bowl.bowlingStyle!,controlRating:bowSkills.control,movementRating:bowSkills.movement,
      fatigueBp:s.core.fatigueBp[bowl.playerId]!,...planned,
      ...(model.skillPack?{variationRating:bowSkills.variation}:{}),
      ...(model.termsPack?{repeatedLengthBalls:t20SpellRepeatedLengthBalls(model,s.events,l.innings.index,bowl.playerId,
        planned.intendedLength,l.innings.legalBalls)!}:{})},
    batting:{defenceRating:skills.defence,timingRating:skills.timing,powerRating:skills.power,
      rotationRating:skills.rotation,vsPaceRating:skills.vsPace,vsSpinRating:skills.vsSpin,
      aggression:s.core.battingPlans[bat.playerId]?.aggression??2,intent:s.core.battingPlans[bat.playerId]?.intent??"NORMAL",
      attemptedStroke:true,shotSectorWeights:[...bat.shotSectorWeights]},
    conditions:t20BallConditions(s),
    field:{keeper:{keepingRating:keeper.skills.T20.keeping,catchingRating:keeper.skills.T20.catching,
      throwingRating:keeper.skills.T20.throwing},slots:s.core.fieldSlots.map(slot=>{
      const f=player(s,slot.playerId),position=namedPosition(slot.slotId);
      return {playerId:slot.playerId,sector:t20SlotSector(model,slot.slotId,position.sector),depth:position.depth,
        role:slot.slotId.startsWith("slip")?"SLIP" as const:"NORMAL" as const,
        catchingRating:f.skills.T20.catching,throwingRating:f.skills.T20.throwing};})},
  };
  return {req,context,ball};
}
function generate(s:T20Session){
  const {req,context,ball}=t20GeneratorRequest(s),generated=generateDelivery(req);
  const event=scoreDelivery(context,generated.resolution);
  return {event,traceHash:hash(generated.trace),ball};
}
function commitDelivery(s:T20Session,commandId:string,event:DeliveryRecorded,traceHash:string,ball:BowledT20Ball|null):void{
  const ordinal=s.core.globalAttemptOrdinal;
  emit(s,commandId,"DELIVERY_RECORDED",{type:"DELIVERY_RECORDED",event,attemptOrdinal:ordinal,traceHash});
  if(ball)emit(s,commandId,T20_BALL_EVENT_TYPE,ball.record(event) as unknown as Payload);
  const l=ledger(s),overCompleted=event.legalBall&&l.innings.legalBalls%6===0;
  if(overCompleted)emit(s,commandId,"OVER_COMPLETED",{type:"OVER_COMPLETED",bowlerId:event.bowlerId});
  if(overCompleted){const moment=momentDue(s);if(moment)emit(s,commandId,MOMENT_EVENT_TYPE,moment);}
  if(l.innings.complete){
    emit(s,commandId,"INNINGS_COMPLETED",{type:"INNINGS_COMPLETED",inningsIndex:s.core.activeInningsIndex});
    if(s.core.activeInningsIndex===1)emit(s,commandId,"MATCH_COMPLETED",{type:"MATCH_COMPLETED",result:s.core.result});
    else emit(s,commandId,"INNINGS_STARTED",{type:"INNINGS_STARTED",inningsIndex:1,battingTeamId:other(s,l.innings.battingTeamId)});
  }
}
/** Controlled exact fixture injection bypasses only random sampling, NEVER scoring/rules/reducer.
 * Not accepted by the public command boundary, CLI or production match worker. */
export function applyT20FixtureResolution(input:T20Session,resolution:unknown):T20Session{
  assert(input.core.phase==="READY","FIXTURE_NOT_READY");
  const s:T20Session={...input,core:clone(input.core),events:[...input.events],receipts:{...input.receipts},commands:[...input.commands]};
  const context=contextFromLedger(ledger(s)),ball=nextT20Ball(s);
  const event=scoreDelivery(context,resolution);
  const commandId=`fixture-${s.events.length+1}`;
  commitDelivery(s,commandId,event,hash(["FIXTURE_ONLY",resolution]),ball);
  s.revision++;
  return s;
}
function runAdvance(s:T20Session,commandId:string,scope:"DELIVERY"|"OVER"){
  assert(s.core.phase==="READY","WRONG_PHASE");
  const currentOver=Math.floor(ledger(s).innings.legalBalls/6);
  let steps=0;
  while(s.core.phase==="READY"&&steps<60){
    const {event,traceHash,ball}=generate(s);
    commitDelivery(s,commandId,event,traceHash,ball);
    steps++;
    const l=ledger(s);
    if(scope==="DELIVERY"||Math.floor(l.innings.legalBalls/6)!==currentOver)break;
  }
  assert(steps<60,"ADVANCE_ATTEMPT_LIMIT");
}
/** All command effects are prepared in a clone; rejection changes neither state nor receipts/draws. */
export function executeT20Command(input:T20Session,raw:unknown):{session:T20Session;receipt:T20CommandReceipt}{
  const command=T20CommandSchema.parse(raw);
  const existing=input.receipts[command.commandId];if(existing)return {session:input,receipt:existing};
  assert(command.expectedRevision===input.revision,"STALE_REVISION");
  const s: T20Session={...input,core:clone(input.core),events:[...input.events],receipts:{...input.receipts},commands:[...input.commands]};
  const start=s.events.length+1,id=command.commandId;
  const actionTeam=(teamId:string)=>{assert(s.setup.teams.some(t=>t.teamId===teamId),"ACTOR_TEAM_UNKNOWN");
    assert(command.actorId===`USER:${teamId}`||command.actorId===`AI:${teamId}`||command.actorId==="SYSTEM","ACTOR_UNAUTHORISED");};
  switch(command.kind){
    case "CONFIRM_TEAMS":assert(command.actorId==="SYSTEM","ACTOR_UNAUTHORISED");emit(s,id,"TEAMS_CONFIRMED",{type:"TEAMS_CONFIRMED"});break;
    case "CALL_TOSS":{
      actionTeam(command.payload.teamId);assert(s.core.phase==="TOSS","WRONG_PHASE");
      const coin=random.uint32({seed:s.setup.seed,domain:"TOSS",entityId:s.setup.matchId,eventOrdinal:0,stageName:"coin",drawIndex:0})%2===0?"HEADS":"TAILS";
      const winner=command.payload.call===coin?command.payload.teamId:other(s,command.payload.teamId);
      emit(s,id,"TOSS_RESOLVED",{type:"TOSS_RESOLVED",callerId:command.payload.teamId,winnerId:winner,call:command.payload.call,coin});break;}
    case "CHOOSE_INNINGS":{
      actionTeam(command.payload.teamId);assert(command.payload.teamId===s.core.tossWinnerId,"NOT_TOSS_WINNER");
      assert(s.core.phase==="AWAITING_INNINGS","WRONG_PHASE");
      const batting=command.payload.choice==="BAT"?command.payload.teamId:other(s,command.payload.teamId);
      emit(s,id,"INNINGS_STARTED",{type:"INNINGS_STARTED",inningsIndex:0,battingTeamId:batting});break;}
    case "SET_BATTER":actionTeam(command.payload.teamId);assert(s.core.phase==="AWAITING_BATTER"&&command.payload.teamId===activeTeam(s).teamId,"WRONG_TEAM_OR_PHASE");
      emit(s,id,"BATTER_SELECTED",{type:"BATTER_SELECTED",playerId:command.payload.playerId});break;
    case "SET_BOWLER":actionTeam(command.payload.teamId);assert(s.core.phase==="AWAITING_BOWLER"&&command.payload.teamId===fieldTeam(s).teamId,"WRONG_TEAM_OR_PHASE");
      emit(s,id,"BOWLER_SELECTED",{type:"BOWLER_SELECTED",playerId:command.payload.bowlerId});break;
    case "SET_FIELD":actionTeam(command.payload.teamId);assert(s.core.phase==="READY"&&command.payload.teamId===fieldTeam(s).teamId,"WRONG_TEAM_OR_PHASE");
      emit(s,id,"FIELD_CHANGED",{type:"FIELD_CHANGED",fieldSlots:command.payload.fieldSlots});break;
    case "SET_BATTING_PLAN":{
      const batting=activeTeam(s);actionTeam(batting.teamId);
      emit(s,id,"BATTING_PLAN_CHANGED",{type:"BATTING_PLAN_CHANGED",...command.payload});break;}
    case "SET_BOWLING_PLAN":{
      const bowling=fieldTeam(s);actionTeam(bowling.teamId);
      emit(s,id,"BOWLING_PLAN_CHANGED",{type:"BOWLING_PLAN_CHANGED",...command.payload});break;}
    case "ADVANCE":assert(command.actorId==="SYSTEM","ACTOR_UNAUTHORISED");runAdvance(s,id,command.payload.scope);break;
    default:fail("UNKNOWN_COMMAND");
  }
  assert(s.events.length>=start,"COMMAND_WITH_NO_EVENT");
  s.revision=input.revision+1;
  const receipt=T20CommandReceiptSchema.parse({commandId:id,committedRevision:s.revision,fromSequence:start,
    toSequence:s.events.length,lastEventHash:s.lastEventHash});
  s.receipts[id]=receipt;s.commands.push(command);
  return {session:s,receipt};
}
/** Verify every chained event and every rule transition without sampling any random number. */
export function replayT20Events(setup:FrozenT20Setup,events:readonly T20MatchEvent[],manifest?:ReturnType<typeof T20EventChainManifestSchema.parse>):T20Session{
  return replayT20EventsFromInitial(createT20Session(setup),events,manifest);
}
export function replayT20EventsFromInitial(s:T20Session,events:readonly T20MatchEvent[],manifest?:ReturnType<typeof T20EventChainManifestSchema.parse>):T20Session{
  assert(s.revision===0&&s.events.length===0&&s.core.phase==="SETUP","REPLAY_INITIAL_STATE");
  for(const [index,raw] of events.entries()){
    const e=T20MatchEventSchema.parse(raw);
    assert(e.sequence===index+1&&e.previousHash===s.lastEventHash,"REPLAY_CHAIN_GAP");
    assert(e.eventHash===hash([T20_EVENT_CHAIN_VERSION,e.sequence,e.commandId,e.type,e.payload,e.previousHash,e.stateHash]),"REPLAY_EVENT_HASH");
    reduceEvent(s,e.type,e.payload as Payload);
    if(e.stateHash!==hash(s.core))fail("REPLAY_STATE_HASH");
    s.events.push(e);s.lastEventHash=e.eventHash;
  }
  if(manifest){const m=T20EventChainManifestSchema.parse(manifest);
    assert(m.version===T20_EVENT_CHAIN_VERSION&&m.genesisHash===s.genesisHash&&m.finalEventHash===s.lastEventHash&&
      m.finalStateHash===hash(s.core)&&m.eventCount===events.length&&m.executionManifestHash===hash(s.executionManifest),"REPLAY_MANIFEST_MISMATCH");}
  return s;
}
export function eventChainManifest(s:T20Session){return T20EventChainManifestSchema.parse({
  version:T20_EVENT_CHAIN_VERSION,genesisHash:s.genesisHash,finalEventHash:s.lastEventHash,
  finalStateHash:hash(s.core),eventCount:s.events.length,executionManifestHash:hash(s.executionManifest)});}
export function resimulateT20Commands(s:T20Session):void{
  let replay=createT20Session(s.setup);
  for(const cmd of s.commands)replay=executeT20Command(replay,cmd).session;
  assert(replay.events.length===s.events.length,"RESIMULATION_LENGTH");
  for(let i=0;i<s.events.length;i++)assert(
    sha256Hex(canonicalStateBytes(replay.events[i]))===sha256Hex(canonicalStateBytes(s.events[i])),`RESIMULATION_MISMATCH_${i}`);
  assert(hash(replay.core)===hash(s.core),"RESIMULATION_FINAL_STATE");
}
/** Fixture autopilot consumes accepted public innings/known XI, never hidden seed/future draws. */
export function fixtureAutopilotStep(s:T20Session):T20Command{
  const id=`auto-${String(s.revision+1).padStart(6,"0")}`;
  const base={commandId:id,expectedRevision:s.revision};
  if(s.core.phase==="SETUP")return {...base,actorId:"SYSTEM",kind:"CONFIRM_TEAMS",payload:{}};
  if(s.core.phase==="TOSS")return {...base,actorId:`AI:${s.setup.teams[0].teamId}`,kind:"CALL_TOSS",
    payload:{teamId:s.setup.teams[0].teamId,call:"HEADS"}};
  if(s.core.phase==="AWAITING_INNINGS")return {...base,actorId:`AI:${s.core.tossWinnerId}`,kind:"CHOOSE_INNINGS",
    payload:{teamId:s.core.tossWinnerId!,choice:"BAT"}};
  const l=ledger(s);
  if(s.core.phase==="AWAITING_BATTER"){
    const t=activeTeam(s),occupied=new Set([l.innings.northBatterId,l.innings.southBatterId,...l.innings.dismissed]);
    const choice=t.playerIds.find(pid=>!occupied.has(pid));assert(choice,"NO_ELIGIBLE_BATTER");
    return {...base,actorId:`AI:${t.teamId}`,kind:"SET_BATTER",payload:{teamId:t.teamId,playerId:choice}};
  }
  if(s.core.phase==="AWAITING_BOWLER"){
    const t=fieldTeam(s);
    const candidates=t.xi.filter(p=>p.bowlingStyle!==null&&p.playerId!==t.keeperId&&
      p.playerId!==l.innings.previousOverBowlerId&&l.bowling[p.playerId]!.legalBalls<24)
      .sort((a,b)=>l.bowling[a.playerId]!.legalBalls-l.bowling[b.playerId]!.legalBalls||a.playerId.localeCompare(b.playerId));
    assert(candidates.length,"NO_ELIGIBLE_BOWLER");
    return {...base,actorId:`AI:${t.teamId}`,kind:"SET_BOWLER",payload:{teamId:t.teamId,bowlerId:candidates[0]!.playerId}};
  }
  assert(s.core.phase==="READY","INVALID_AUTOPILOT_PHASE");
  return {...base,actorId:"SYSTEM",kind:"ADVANCE",payload:{scope:"OVER"}};
}
/** One fully seeded exhibition. Optional command callback supports interrupted in-memory resume. */
export function runFixtureT20(setup:FrozenT20Setup,maxCommands=400):T20Session{
  let s=createT20Session(setup);
  while(s.core.phase!=="COMPLETE"){
    assert(s.revision<maxCommands,"FIXTURE_COMMAND_LIMIT");
    s=executeT20Command(s,fixtureAutopilotStep(s)).session;
  }
  return s;
}
export function projectT20Scorecard(s:T20Session):T20Scorecard{
  assert(s.core.phase==="COMPLETE"&&s.core.innings.length===2&&s.core.result,"SCORECARD_NOT_COMPLETE");
  const innings=s.core.innings.map((l,index)=>{
    validateInningsLedger(l);
    const deliveryEvents=s.events.filter(e=>e.type==="DELIVERY_RECORDED" &&
      (e.payload as {event:DeliveryRecorded}).event.inningsIndex===index);
    let runs=0,legalBalls=0;const fallOfWickets=[] as {playerId:string;runs:number;legalBalls:number;sequence:number}[];
    for(const e of deliveryEvents){const d=(e.payload as {event:DeliveryRecorded}).event;
      runs+=d.batRuns+Object.values(d.extras).reduce((a,b)=>a+b,0);legalBalls+=Number(d.legalBall);
      if(d.dismissal)fallOfWickets.push({playerId:d.dismissal.playerId,runs,legalBalls,sequence:e.sequence});}
    assert(runs===l.innings.runs&&legalBalls===l.innings.legalBalls&&deliveryEvents.length===l.innings.deliveryAttempts,"PROJECTED_SCORE_MISMATCH");
    const i=l.innings;
    return {battingTeamId:i.battingTeamId,bowlingTeamId:i.bowlingTeamId,runs:i.runs,wickets:i.wickets,
      legalBalls:i.legalBalls,overs:`${Math.floor(i.legalBalls/6)}.${i.legalBalls%6}`,extras:clone(i.extras),
      batting:clone(l.batting),bowling:clone(l.bowling),fallOfWickets,targetToWin:i.targetToWin};
  });
  return T20ScorecardSchema.parse({matchId:s.setup.matchId,innings,result:s.core.result});
}
export function textT20Scorecard(s:T20Session):string{
  const card=projectT20Scorecard(s);
  const text=card.innings.map((i,index)=>{
    const t=team(s,i.battingTeamId);
    const batting=t.playerIds.filter(pid=>i.batting[pid]!.ballsFaced||i.batting[pid]!.dismissed||i.batting[pid]!.runs)
      .map(pid=>`${player(s,pid).name.padEnd(22)} ${String(i.batting[pid]!.runs).padStart(3)} (${i.batting[pid]!.ballsFaced})`).join("\n");
    const bowl=team(s,i.bowlingTeamId).playerIds.filter(pid=>i.bowling[pid]!.legalBalls)
      .map(pid=>`${player(s,pid).name.padEnd(22)} ${Math.floor(i.bowling[pid]!.legalBalls/6)}.${i.bowling[pid]!.legalBalls%6} ${i.bowling[pid]!.runsConceded}/${i.bowling[pid]!.wickets}`).join("\n");
    return `INNINGS ${index+1}: ${t.name} ${i.runs}/${i.wickets} (${i.overs} overs)${i.targetToWin?` target ${i.targetToWin}`:""}\n${batting}\nExtras ${Object.values(i.extras).reduce((a,b)=>a+b,0)} | wides ${i.extras.wides} no-balls ${i.extras.noBalls} byes ${i.extras.byes} leg-byes ${i.extras.legByes}\nBOWLING\n${bowl}`;});
  const r=card.result;
  return `${text.join("\n\n")}\n\nRESULT: ${r.kind}${r.winnerTeamId?` ${team(s,r.winnerTeamId).name}`:""}${r.marginType?` by ${r.marginRuns??r.marginWickets} ${r.marginType.toLowerCase()}`:""}\n`;
}

/** Frozen 100-seed input corpus selector. Data/world records are never mutated. */
export function createT20CorpusRequest(raw:unknown,baseRaw:unknown,world:WorldPack):T20MatchSetupRequest{
  const record=T20ReplayCaseSchema.parse(raw),base=T20MatchSetupRequestSchema.parse(baseRaw);
  assert(world.packId==="fictional-eight-01"&&new Set(record.teamIds).size===2,"INVALID_CORPUS_WORLD_OR_TEAMS");
  assert(world.grounds.some(g=>g.groundId===record.groundId),"INVALID_CORPUS_GROUND");
  const players=new Map(world.players.map(p=>[p.playerId,p]));
  const selections=record.teamIds.map(id=>{
    const t=world.teams.find(t=>t.teamId===id);assert(t,"UNKNOWN_CORPUS_TEAM");
    const available=t.squadIds.map(id=>players.get(id)).filter((p):p is Player=>p!==undefined);
    assert(available.length===20,"INCOMPLETE_CORPUS_SQUAD");
    const keeper=available.find(p=>p.role==="KEEPER");assert(keeper,"NO_CORPUS_KEEPER");
    const bowlers=available.filter(p=>p.playerId!==keeper.playerId&&isBowlingCapable(p)).slice(0,6);
    assert(bowlers.length===6,"INSUFFICIENT_CORPUS_BOWLERS");
    const chosen=[keeper,...bowlers,...available.filter(p=>p.playerId!==keeper.playerId&&!bowlers.some(b=>b.playerId===p.playerId))].slice(0,11);
    return {teamId:id,playerIds:chosen.map(p=>p.playerId),captainId:chosen[0]!.playerId,keeperId:keeper.playerId};
  }) as T20MatchSetupRequest["selectedTeams"];
  return T20MatchSetupRequestSchema.parse({...base,setup:{...base.setup,gameId:`g-${record.caseId}`,
    matchId:`m-${record.caseId}`,seed:record.seed,teamIds:record.teamIds,groundId:record.groundId},selectedTeams:selections});
}

/**
 * Rebuild a persisted session through the same validated setup and command path used by live play.
 * Persisted core state is never trusted directly: commands are resimulated and every event byte/hash,
 * receipt, revision and terminal core state must match the stored snapshot.
 */
export function rehydrateT20Session(
  raw: unknown,
  worldBytes: Readonly<Uint8Array>,
  manifestInput: unknown,
): T20Session {
  assert(!!raw && typeof raw === "object" && !Array.isArray(raw), "SAVE_SHAPE");
  const stored = raw as Partial<T20Session>;
  const candidateSetup = stored.setup as FrozenT20Setup | undefined;
  assert(!!candidateSetup && (candidateSetup.setupVersion === "LC_T20_SETUP_V1" || candidateSetup.setupVersion === "LC_T20_SETUP_V5"), "SAVE_SETUP");
  assert(Array.isArray(candidateSetup.teams) && candidateSetup.teams.length === 2, "SAVE_TEAMS");
  const recorded = registeredModel(candidateSetup.versions.model, candidateSetup.versions.modelHash);
  const setup = validateT20MatchSetup(
    {
      // A save records the model its match used. V1 means synthetic-alpha-01, as before; a registered gameplay model
      // (calibrated-t20-01, owner decision 29 November 2026) is rebuilt from a V2 request.
      // ADR 048: a save on the T20 exhibition model (calibrated-t20-04) is rebuilt from a V3 request.
      // ADR 052: a V5 set-up brings its moment, which the validator works out again and compares.
      ...(candidateSetup.setupVersion === "LC_T20_SETUP_V5" ? { moment: candidateSetup.moment } : {}),
      setupVersion: candidateSetup.setupVersion === "LC_T20_SETUP_V5" ? "LC_T20_SETUP_V5"
        : candidateSetup.versions.model === "synthetic-alpha-01" ? "LC_T20_SETUP_V1"
        : isT20BallChoiceModel(recorded) ? "LC_T20_SETUP_V4" // ADR 051
        : recorded?.t20ExhibitionGameplay ? "LC_T20_SETUP_V3" : "LC_T20_SETUP_V2",
      setup: {
        schemaVersion: "1.0.0",
        gameId: candidateSetup.gameId,
        matchId: candidateSetup.matchId,
        format: "T20",
        worldPackId: FROZEN_WORLD_PINS.worldPackId,
        rulesId: candidateSetup.versions.rules,
        modelId: candidateSetup.versions.model,
        randomId: candidateSetup.versions.random,
        seed: candidateSetup.seed,
        teamIds: candidateSetup.teams.map((t) => t.teamId),
        groundId: candidateSetup.ground.groundId,
        capabilities: { limitedOversRain: false, superOver: false, injuries: false, prediction: false },
      },
      worldFileSha256: FROZEN_WORLD_PINS.worldFileSha256,
      worldCanonicalSha256: candidateSetup.versions.worldHash,
      rulesHash: candidateSetup.versions.rulesHash,
      modelHash: candidateSetup.versions.modelHash,
      stagePackHash: candidateSetup.stagePackHash,
      selectedTeams: candidateSetup.teams.map((t) => ({
        teamId: t.teamId,
        playerIds: [...t.playerIds],
        captainId: t.captainId,
        keeperId: t.keeperId,
      })),
    },
    worldBytes,
    manifestInput,
  );
  assert(Array.isArray(stored.commands), "SAVE_COMMANDS");
  let rebuilt = createT20Session(setup);
  for (const rawCommand of stored.commands) rebuilt = executeT20Command(rebuilt, rawCommand).session;
  assert(typeof stored.revision === "number" && rebuilt.revision === stored.revision, "SAVE_REVISION");
  assert(Array.isArray(stored.events) && hash(rebuilt.events) === hash(stored.events), "SAVE_EVENTS");
  assert(stored.core !== undefined && hash(rebuilt.core) === hash(stored.core), "SAVE_CORE");
  assert(stored.receipts !== undefined && hash(rebuilt.receipts) === hash(stored.receipts), "SAVE_RECEIPTS");
  assert(stored.executionManifest !== undefined && hash(rebuilt.executionManifest) === hash(stored.executionManifest), "SAVE_MANIFEST");
  assert(stored.genesisHash === rebuilt.genesisHash && stored.lastEventHash === rebuilt.lastEventHash, "SAVE_CHAIN");
  return rebuilt;
}
/** For LC_T20_MATCH_V6 (t20-review-match.ts), which plays V5's rules with an umpire between the ball and its record. */
export {reduceEvent as reduceT20Event,momentDue as t20MomentDue};
