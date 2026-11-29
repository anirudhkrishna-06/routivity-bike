"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Member = { id: string; name: string; email?: string | null; status: string; role: string; userId?: string | null };

function readCachedMembers(tripId: string) {
  try {
    const value = window.localStorage.getItem(`routivity-members-${tripId}`);
    return value ? (JSON.parse(value) as Member[]) : [];
  } catch {
    return [];
  }
}

export function MembersPanel({ tripId }: { tripId: string }) {
  const [members, setMembers] = useState<Member[]>(() => typeof window === "undefined" ? [] : readCachedMembers(tripId));
  const [invite, setInvite] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [codePending, setCodePending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [online, setOnline] = useState(true);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/trips/${tripId}/members`);
      const body = await response.json() as { members?: Member[]; error?: string };
      if (!response.ok) throw new Error(body.error || "Unable to load members.");
      const next = body.members || [];
      setMembers(next);
      window.localStorage.setItem(`routivity-members-${tripId}`, JSON.stringify(next));
      setError("");
    } catch (caught) {
      if (readCachedMembers(tripId).length) setError("Showing saved member information. Reconnect to refresh it.");
      else setError(caught instanceof Error ? caught.message : "Unable to load members.");
    }
  }, [tripId]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    void load();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, [load]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!online) return setError("Member changes need a connection.");
    const response = await fetch(`/api/trips/${tripId}/members`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email: invite }) });
    const body = await response.json() as { inviteUrl?: string; error?: string };
    if (!response.ok) setError(body.error || "Unable to create invite.");
    else { setInviteUrl(window.location.origin + body.inviteUrl); setName(""); setInvite(""); void load(); }
  }

  async function generateCode() {
    if (!online) return setError("Sharing codes need a connection.");
    setCodePending(true); setError("");
    const response = await fetch(`/api/trips/${tripId}/members`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "code" }) });
    const body = await response.json() as { code?: string; error?: string };
    setCodePending(false);
    if (!response.ok) setError(body.error || "Unable to create sharing code.");
    else setJoinCode(window.location.origin + "/join?code=" + encodeURIComponent(body.code || ""));
  }

  async function copyShare() {
    if (!joinCode) return;
    await navigator.clipboard.writeText(joinCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return <main className="members-page"><div className="members-card"><Image src="/logo.png" alt="Routivity" width={150} height={54}/><p>Create member slots first, then share a secure code. A new person chooses the slot that belongs to them before they join.</p>{error && <div className="auth-error">{error}</div>}<div className="member-list">{members.map((member) => <div className="member-line" key={member.id}><span>{member.name.slice(0, 2).toUpperCase()}</span><div><b>{member.name}</b><small>{member.email || "No email yet"}</small></div><em>{member.userId ? "joined" : "ready to join"}</em></div>)}</div><form className="invite-form" onSubmit={submit}><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Participant name" required disabled={!online}/><input value={invite} onChange={(event) => setInvite(event.target.value)} placeholder="Email address (optional)" type="email" disabled={!online}/><button disabled={!online}>Invite</button></form><div className="share-code-card"><div><h2>Share with a code</h2><p>One active code, valid for 30 days. The recipient signs in and chooses their prepared member slot.</p></div><button className="share-code-button" onClick={() => void generateCode()} disabled={codePending || !online}>{codePending ? "Creating..." : joinCode ? "Regenerate code" : "Create code"}</button>{joinCode && <div className="share-code-result"><code>{decodeURIComponent(joinCode.split("code=")[1] || "")}</code><button onClick={() => void copyShare()}>{copied ? "Copied" : "Copy join link"}</button><small>{joinCode}</small></div>}</div>{inviteUrl && <div className="invite-result">Secure invite link<input readOnly value={inviteUrl} onFocus={(event) => event.currentTarget.select()}/></div>}</div></main>;
}
