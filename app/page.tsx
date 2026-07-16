"use client";
import { useCallback, useEffect, useState } from "react";
import ThemeToggle from "@/components/ThemeToggle";
import Nav, { type Tab } from "@/components/Nav";
import PlayersPanel from "@/components/PlayersPanel";
import CasualScorer from "@/components/CasualScorer";
import CompetitionScorer from "@/components/CompetitionScorer";
import HomePanel from "@/components/HomePanel";
import StandingsPanel from "@/components/StandingsPanel";
import { isSupabaseConfigured, SHARED_GROUP_CODE, supabase } from "@/lib/supabase";
import type { MatchRow, Player } from "@/lib/types";

export default function Page(){
 const [tab,setTab]=useState<Tab>("home"); const [players,setPlayers]=useState<Player[]>([]); const [matches,setMatches]=useState<MatchRow[]>([]); const [groupId,setGroupId]=useState<string|null>(null); const [loading,setLoading]=useState(true); const [error,setError]=useState("");
 const load=useCallback(async()=>{if(!supabase){setError("لم تتم إضافة بيانات Supabase في إعدادات الموقع");setLoading(false);return;}setLoading(true);const {data:group,error:gErr}=await supabase.from("groups").select("id").eq("invite_code",SHARED_GROUP_CODE).single();if(gErr||!group){setError("لم يتم تشغيل ملف migration.sql في Supabase");setLoading(false);return;}setGroupId(group.id);const [{data:p,error:pErr},{data:m,error:mErr}]=await Promise.all([supabase.from("players").select("id,name,nickname,is_active,created_at").eq("group_id",group.id).order("created_at"),supabase.from("matches").select("id,score_a,score_b,created_at,team_a_player_1,team_a_player_2,team_b_player_1,team_b_player_2,kaboot_count_a,kaboot_count_b").eq("group_id",group.id).eq("status","completed").order("created_at",{ascending:false})]);if(pErr||mErr)setError("تعذر تحميل البيانات من Supabase");else{setPlayers((p||[]) as Player[]);setMatches((m||[]) as MatchRow[]);setError("");}setLoading(false);},[]);
 useEffect(()=>{load()},[load]);
 return <main className="appShell"><header className="topBar"><div className="logo"><span>♠</span><div><strong>ساحة البلوت</strong><small>الحسبة والمنافسات</small></div></div><ThemeToggle/></header><div className="content">{!isSupabaseConfigured&&<div className="alert">أضف متغيرات Supabase في Vercel ثم أعد النشر.</div>}{error&&<div className="alert">{error}</div>}{loading?<div className="loading">جاري تجهيز الطاولة...</div>:<>{tab==="home"&&<HomePanel players={players} matches={matches} setTab={setTab}/>} {tab==="players"&&<PlayersPanel players={players} groupId={groupId} refresh={load}/>} {tab==="casual"&&<CasualScorer/>} {tab==="competition"&&<CompetitionScorer players={players} groupId={groupId} onSaved={async(match)=>{if(match)setMatches(current=>[match,...current.filter(x=>x.id!==match.id)]);await load();}}/>} {tab==="standings"&&<StandingsPanel players={players} matches={matches}/>}</>}</div><Nav tab={tab} setTab={setTab}/></main>
}
