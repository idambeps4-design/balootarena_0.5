"use client";
import { Archive, Pencil, RotateCcw, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Player } from "@/lib/types";

export default function PlayersPanel({ players, groupId, refresh }: { players: Player[]; groupId: string | null; refresh: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const normalized = useMemo(() => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("ar"), [name]);

  async function addPlayer() {
    if (!supabase || !groupId || !normalized) return;
    if (players.some(p => p.name.trim().replace(/\s+/g, " ").toLocaleLowerCase("ar") === normalized)) {
      setMessage("هذا اللاعب موجود مسبقاً"); return;
    }
    setBusy(true); setMessage("");
    const { error } = await supabase.from("players").insert({ group_id: groupId, name: name.trim().replace(/\s+/g, " "), is_active: true });
    setBusy(false);
    if (error) setMessage(error.message.includes("duplicate") ? "هذا اللاعب موجود مسبقاً" : "تعذر إضافة اللاعب");
    else { setName(""); setMessage("تمت إضافة اللاعب"); await refresh(); }
  }

  async function rename(player: Player) {
    if (!supabase) return;
    const next = prompt("اكتب الاسم الجديد", player.name)?.trim().replace(/\s+/g, " ");
    if (!next || next === player.name) return;
    if (players.some(p => p.id !== player.id && p.name.toLocaleLowerCase("ar") === next.toLocaleLowerCase("ar"))) {
      alert("هذا الاسم مستخدم من لاعب آخر"); return;
    }
    const { error } = await supabase.from("players").update({ name: next }).eq("id", player.id);
    if (error) alert("تعذر تعديل الاسم"); else await refresh();
  }

  async function toggle(player: Player) {
    if (!supabase) return;
    const { error } = await supabase.from("players").update({ is_active: !player.is_active }).eq("id", player.id);
    if (error) alert("تعذر تحديث اللاعب"); else await refresh();
  }

  return <section className="stack">
    <div className="card heroCard">
      <div><span className="eyebrow">إدارة اللاعبين</span><h2>سجل اللاعب مرة واحدة</h2><p>بعدها تختاره من القائمة في كل مباراة بدون تكرار الأسماء.</p></div>
      <div className="addPlayerBox"><input value={name} onChange={e=>setName(e.target.value)} placeholder="اسم اللاعب" onKeyDown={e=>e.key==="Enter"&&addPlayer()} /><button className="primary" onClick={addPlayer} disabled={busy}><UserPlus size={18}/>{busy?"جاري الإضافة":"إضافة لاعب"}</button></div>
      {message && <p className="formMessage">{message}</p>}
    </div>
    <div className="playerGrid">{players.map(player => <article className={`playerCard ${player.is_active?"":"inactive"}`} key={player.id}>
      <div className="avatar">{player.name.charAt(0)}</div><div className="playerMeta"><strong>{player.name}{player.nickname?` (${player.nickname})`:""}</strong><span>{player.is_active?"نشط":"مؤرشف"}</span></div>
      <div className="rowActions"><button onClick={()=>rename(player)} title="تعديل"><Pencil size={17}/></button><button onClick={()=>toggle(player)} title={player.is_active?"أرشفة":"استعادة"}>{player.is_active?<Archive size={17}/>:<RotateCcw size={17}/>}</button></div>
    </article>)}</div>
  </section>;
}
