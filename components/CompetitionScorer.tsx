"use client";
import { ChevronDown, ChevronUp, Minus, Plus, Save, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import DealerTable from "./DealerTable";
import { calculateRound, dealerLeftSeat, gameEnded, nextDealerToRight, projectSummary, sunMultiplierAllowed, teamForSeat, teammateSeat, validateRawScore, validateRoundInput } from "@/lib/scoring";
import { supabase } from "@/lib/supabase";
import type { GameType, MatchRow, Multiplier, Player, ProjectItem, ProjectType, Round, TeamCode } from "@/lib/types";

const projectTypes: ProjectType[] = ["سرى", "خمسين", "مية", "أربعمئة", "بلوت"];
const emptyProjects = (): ProjectItem[] => [];

export default function CompetitionScorer({players,groupId,onSaved}:{players:Player[];groupId:string|null;onSaved:(match?:MatchRow)=>Promise<void>}){
  const active=players.filter(p=>p.is_active);
  const [selected,setSelected]=useState(["","","",""]);
  const [dealer,setDealer]=useState(0);
  const [dealerChosen,setDealerChosen]=useState(false);
  const [dealerAnimating,setDealerAnimating]=useState(false);
  const [rounds,setRounds]=useState<Round[]>([]);
  const [editing,setEditing]=useState<number|null>(null);
  const [expanded,setExpanded]=useState<number|null>(null);
  const [bidder,setBidder]=useState(0);
  const [originalBidder,setOriginalBidder]=useState(0);
  const [gameType,setGameType]=useState<GameType>("صن");
  const [stage,setStage]=useState<"أول"|"ثاني">("أول");
  const [enteredTeam,setEnteredTeam]=useState<TeamCode>("A");
  const [rawScore,setRawScore]=useState(0);
  const [multiplier,setMultiplier]=useState<Multiplier>(1);
  const [multiplierAnnouncer,setMultiplierAnnouncer]=useState<number|null>(null);
  const [projects,setProjects]=useState<ProjectItem[]>(emptyProjects());
  const [tieWinner,setTieWinner]=useState<TeamCode|null>(null);
  const [kaboot,setKaboot]=useState<TeamCode|null>(null);
  const [reverseKaboot,setReverseKaboot]=useState<TeamCode|null>(null);
  const [notice,setNotice]=useState("");
  const [saving,setSaving]=useState(false);

  const names=selected.map(id=>active.find(p=>p.id===id)?.name||"");
  const validPlayers=new Set(selected.filter(Boolean)).size===4;
  const totals=useMemo(()=>rounds.reduce((x,r)=>({a:x.a+r.team_a_total,b:x.b+r.team_b_total}),{a:0,b:0}),[rounds]);
  const endState=gameEnded(totals.a,totals.b);
  const pSummary=projectSummary(gameType,projects,tieWinner);
  const rawError=validateRawScore(gameType,rawScore);
  const sunDoubleAllowed = sunMultiplierAllowed(gameType, originalBidder, totals.a, totals.b);
  const askelAllowed = originalBidder === dealer || originalBidder === dealerLeftSeat(dealer);

  function choose(index:number,value:string){const copy=[...selected];copy[index]=value;setSelected(copy)}
  function randomDealer(){
    if(!validPlayers){setNotice("اختر أربعة لاعبين مختلفين أولاً");return;}
    setDealerAnimating(true);setNotice("");let count=0;const final=Math.floor(Math.random()*4);
    const timer=setInterval(()=>{setDealer(v=>nextDealerToRight(v));count++;if(count>10+final){clearInterval(timer);setDealer(final);setDealerChosen(true);setDealerAnimating(false);setBidder(final);setOriginalBidder(final);}},90);
  }
  function qty(team:TeamCode,type:ProjectType){return projects.find(p=>p.team===team&&p.type===type)?.quantity||0}
  function changeProject(team:TeamCode,type:ProjectType,delta:number){
    if((gameType!=="حكم"&&type==="بلوت")||(gameType==="حكم"&&type==="أربعمئة"))return;
    const current=qty(team,type);const next=Math.max(0,current+delta);
    setProjects(prev=>[...prev.filter(p=>!(p.team===team&&p.type===type)),...(next?[{team,type,quantity:next} as ProjectItem]:[])]);
  }
  function resetEntry(){setRawScore(0);setMultiplier(1);setMultiplierAnnouncer(null);setProjects(emptyProjects());setTieWinner(null);setKaboot(null);setReverseKaboot(null);setStage("أول");setGameType("صن");setEnteredTeam("A");setEditing(null);setBidder(originalBidder)}
  function saveRound(){
    if(!validPlayers||!dealerChosen){setNotice("اختر اللاعبين وحدد الموزع أولاً");return;}
    if(rawError){setNotice(rawError);return;}
    if(pSummary.tied&&!tieWinner){setNotice("المشاريع متساوية، اختر أي فريق يُحسب له المشروع");return;}
    if(multiplier>1&&gameType!=="حكم"&&!sunDoubleAllowed){setNotice("الدبل في الصن غير متاح حسب نتيجة الصكة الحالية");return;}
    const effectiveBidder=multiplierAnnouncer??originalBidder;
    const input = {
      sequence_no:editing??rounds.length+1,dealer_position:dealer,bidder_position:effectiveBidder,original_bidder_position:originalBidder,
      exposed_card_receiver_position:gameType==="أشكل"?teammateSeat(originalBidder):null,bidding_stage:stage,game_type:gameType,multiplier,
      multiplier_announcer_position:multiplierAnnouncer,entered_team:enteredTeam,raw_card_score:rawScore,kaboot_team:kaboot,
      reverse_kaboot_team:reverseKaboot,projects,tied_project_winner:tieWinner
    } as const;
    const inputErrors=validateRoundInput(input);
    if(inputErrors.length){setNotice(inputErrors[0]);return;}
    const r=calculateRound(input);
    if(editing){setRounds(prev=>prev.map(x=>x.sequence_no===editing?r:x).sort((a,b)=>a.sequence_no-b.sequence_no));}
    else {setRounds(prev=>[...prev,r]);setDealer(nextDealerToRight(dealer));}
    resetEntry();setNotice(r.bidder_failed?"تم تسجيل الراوند — الطالع طاح 😅":"تم تسجيل الراوند");
  }
  function editRound(r:Round){
    setEditing(r.sequence_no);setDealer(r.dealer_position);setBidder(r.original_bidder_position);setOriginalBidder(r.original_bidder_position);setGameType(r.game_type);
    setStage(r.bidding_stage);setEnteredTeam(r.entered_team);setRawScore(r.raw_card_score);setMultiplier(r.multiplier);setMultiplierAnnouncer(r.multiplier_announcer_position);
    setTieWinner(r.tied_project_winner);setKaboot(r.kaboot_team);setReverseKaboot(r.reverse_kaboot_team);
    setProjects(r.projects.map(p=>({...p})));window.scrollTo({top:0,behavior:"smooth"});
  }
  async function saveMatch(){
    if(!supabase||!groupId||!validPlayers||rounds.length===0||!endState.ended)return;
    setSaving(true);setNotice("");
    const kabootA=rounds.filter(r=>r.kaboot_team==="A"||r.reverse_kaboot_team==="A").length;
    const kabootB=rounds.filter(r=>r.kaboot_team==="B"||r.reverse_kaboot_team==="B").length;
    const {data:match,error}=await supabase.from("matches").insert({group_id:groupId,team_a_player_1:selected[0],team_a_player_2:selected[2],team_b_player_1:selected[1],team_b_player_2:selected[3],score_a:totals.a,score_b:totals.b,status:"completed",dealer_start:rounds[0]?.dealer_position??dealer,kaboot_count_a:kabootA,kaboot_count_b:kabootB}).select("id,score_a,score_b,created_at,team_a_player_1,team_a_player_2,team_b_player_1,team_b_player_2,kaboot_count_a,kaboot_count_b").single();
    if(error||!match){setSaving(false);setNotice("تعذر حفظ الصكة");return;}
    const rows=rounds.map(r=>({match_id:match.id,sequence_no:r.sequence_no,dealer_position:r.dealer_position,bidder_position:r.bidder_position,original_bidder_position:r.original_bidder_position,exposed_card_receiver_position:r.exposed_card_receiver_position,bidding_stage:r.bidding_stage,game_type:r.game_type,multiplier:r.multiplier,multiplier_announcer_position:r.multiplier_announcer_position,entered_team:r.entered_team,raw_card_score:r.raw_card_score,team_a_base:r.team_a_base,team_b_base:r.team_b_base,team_a_projects:r.team_a_projects,team_b_projects:r.team_b_projects,team_a_baloot:r.team_a_baloot,team_b_baloot:r.team_b_baloot,counted_project_team:r.counted_project_team,project_items:r.projects,tied_project_winner:r.tied_project_winner,kaboot_team:r.kaboot_team,reverse_kaboot_team:r.reverse_kaboot_team,bidder_failed:r.bidder_failed,team_a_total:r.team_a_total,team_b_total:r.team_b_total}));
    const {error:roundError}=await supabase.from("match_hands").insert(rows);setSaving(false);
    if(roundError){setNotice("حُفظت الصكة لكن تعذر حفظ تفاصيل الراوندات");return;}
    await onSaved(match as MatchRow);setNotice("تم حفظ الصكة وتحديث الدوري");setRounds([]);setSelected(["","","",""]);setDealerChosen(false);setDealer(0);resetEntry();
  }

  return <section className="stack">
    <div className="scoreHero competition"><div><span>الفريق الأول</span><strong>{totals.a}</strong><small>{names[0]||"—"} + {names[2]||"—"}</small></div><div className="scoreDivider">:</div><div><span>الفريق الثاني</span><strong>{totals.b}</strong><small>{names[1]||"—"} + {names[3]||"—"}</small></div></div>
    {totals.a<30&&totals.b>=80&&<div className="banter">بعدكم ما افطرتوا يا مصخرة 😂</div>}
    {totals.b<30&&totals.a>=80&&<div className="banter">بعدكم ما افطرتوا يا مصخرة 😂</div>}
    <div className="card"><span className="eyebrow">المنافسات</span><h2>تجهيز الصكة</h2><div className="selectGrid">{selected.map((value,i)=><select key={i} value={value} onChange={e=>choose(i,e.target.value)}><option value="">{`المقعد ${i+1}`}</option>{active.map(p=><option key={p.id} value={p.id} disabled={selected.includes(p.id)&&value!==p.id}>{p.name}{p.nickname?` (${p.nickname})`:""}</option>)}</select>)}</div><DealerTable names={names} dealer={dealer} onDealer={i=>{setDealer(i);setDealerChosen(true)}}/><button className="primary wide dealerRandom" onClick={randomDealer} disabled={dealerAnimating||!validPlayers}><Sparkles size={18}/>{dealerAnimating?"جاري الاختيار...":"من يبدأ التوزيع؟"}</button></div>
    <div className="card scoreEntry"><div className="sectionHeader"><h3>{editing?`تعديل الراوند ${editing}`:"الراوند الحالي"}</h3>{editing&&<button className="textOnly" onClick={resetEntry}>إلغاء التعديل</button>}</div>
      <label>الطالع<select value={originalBidder} onChange={e=>{const v=Number(e.target.value);setOriginalBidder(v);setBidder(v)}}>{names.map((n,i)=><option key={i} value={i}>{n||`اللاعب ${i+1}`}</option>)}</select></label>
      <div className="twoColumns"><label>مرحلة الشراء<select value={stage} onChange={e=>setStage(e.target.value as "أول"|"ثاني")}><option>أول</option><option>ثاني</option></select></label><label>نوع اللعب<select value={gameType} onChange={e=>{setGameType(e.target.value as GameType);setProjects([])}}><option>صن</option><option>حكم</option><option disabled={!askelAllowed}>أشكل</option></select></label></div>
      <div className="twoColumns"><label>أدخل عدد أي فريق<select value={enteredTeam} onChange={e=>setEnteredTeam(e.target.value as TeamCode)}><option value="A">الفريق الأول</option><option value="B">الفريق الثاني</option></select></label><label>عدد الورق<input type="number" min="0" value={rawScore} onChange={e=>setRawScore(Number(e.target.value))}/></label></div>
      <div className="twoColumns"><label>المضاعفة<select value={multiplier} onChange={e=>{const m=Number(e.target.value) as Multiplier;setMultiplier(m);if(m===1){setMultiplierAnnouncer(null);setBidder(originalBidder)}}}><option value={1}>عادي</option><option value={2} disabled={!sunDoubleAllowed}>دبل</option><option value={3} disabled={!sunDoubleAllowed}>ثري</option><option value={4} disabled={!sunDoubleAllowed}>فور</option><option value={152} disabled={!sunDoubleAllowed}>قهوة</option></select></label><label>آخر من رفع الطلب<select disabled={multiplier===1} value={multiplierAnnouncer??""} onChange={e=>{const v=Number(e.target.value);setMultiplierAnnouncer(v);setBidder(v)}}><option value="">اختر اللاعب</option>{names.map((n,i)=>{const originalTeam=teamForSeat(originalBidder);const expected=multiplier===2||multiplier===4?(originalTeam==="A"?"B":"A"):originalTeam;return <option key={i} value={i} disabled={multiplier!==1&&teamForSeat(i)!==expected}>{n||`اللاعب ${i+1}`}</option>})}</select></label></div>
      <h3>المشاريع</h3><div className="projectTeams">{(["A","B"] as TeamCode[]).map(team=><div className="projectTeam" key={team}><strong>{team==="A"?"الفريق الأول":"الفريق الثاني"}</strong>{projectTypes.filter(t=>!(gameType!=="حكم"&&t==="بلوت")&&!(gameType==="حكم"&&t==="أربعمئة")).map(type=><div className="projectItem" key={type}><span>{type}</span><div><button onClick={()=>changeProject(team,type,-1)}><Minus size={15}/></button><b>{qty(team,type)}</b><button onClick={()=>changeProject(team,type,1)}><Plus size={15}/></button></div></div>)}</div>)}</div>
      {pSummary.tied&&<label>المشاريع متساوية، تُحسب لمن؟<select value={tieWinner??""} onChange={e=>setTieWinner(e.target.value as TeamCode)}><option value="">اختر الفريق</option><option value="A">الفريق الأول</option><option value="B">الفريق الثاني</option></select></label>}
      <div className="kabootRow"><button className={kaboot==="A"?"active":""} onClick={()=>{setKaboot(kaboot==="A"?null:"A");setReverseKaboot(null)}}>كبوت للأول</button><button className={kaboot==="B"?"active":""} onClick={()=>{setKaboot(kaboot==="B"?null:"B");setReverseKaboot(null)}}>كبوت للثاني</button></div>
      {gameType!=="حكم"&&<div className="kabootRow"><button className={reverseKaboot==="A"?"active":""} onClick={()=>{setReverseKaboot(reverseKaboot==="A"?null:"A");setKaboot(null)}}>كبوت عكسي للأول</button><button className={reverseKaboot==="B"?"active":""} onClick={()=>{setReverseKaboot(reverseKaboot==="B"?null:"B");setKaboot(null)}}>كبوت عكسي للثاني</button></div>}
      <button className="primary wide" onClick={saveRound}>{editing?"حفظ تعديل الراوند":"تسجيل الراوند"}</button>{notice&&<p className="formMessage">{notice}</p>}
    </div>
    <div className="card"><div className="sectionHeader"><h3>سجل الراوندات</h3>{endState.ended&&<button className="primary compact" onClick={saveMatch} disabled={saving}><Save size={17}/>{saving?"جاري الحفظ":"إنهاء وحفظ الصكة"}</button>}</div>{endState.suddenDeath&&<p className="formMessage">تعادل بعد ١٥٢ — تبدأ جولة فاصلة</p>}{endState.ended&&<p className="formMessage">انتهت الصكة — فاز {endState.winner==="A"?"الفريق الأول":"الفريق الثاني"}</p>}{rounds.length===0?<p className="empty">ابدأ بتسجيل أول راوند.</p>:<div className="roundList">{[...rounds].reverse().map(r=><div className="roundCard" key={r.sequence_no}><button className="roundRow detailed" onClick={()=>setExpanded(expanded===r.sequence_no?null:r.sequence_no)}><div><span>الراوند {r.sequence_no} · {r.game_type}</span><small>{r.multiplier===152?"قهوة":`×${r.multiplier}`} · {r.bidder_failed?"الطالع طاح":"طلب ناجح"}</small></div><strong>{r.team_a_total} - {r.team_b_total}</strong>{expanded===r.sequence_no?<ChevronUp size={17}/>:<ChevronDown size={17}/>}</button>{expanded===r.sequence_no&&<div className="roundDetails"><span>عدد الورق: {r.raw_card_score}</span><span>الأساس: {r.team_a_base} - {r.team_b_base}</span><span>المشاريع: {r.team_a_projects+r.team_a_baloot} - {r.team_b_projects+r.team_b_baloot}</span><button onClick={()=>editRound(r)}>تعديل الراوند</button></div>}</div>)}</div>}</div>
  </section>
}
