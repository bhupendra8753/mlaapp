"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Landmark, LockKeyhole, Mail } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("citizen@civic.gov.in");
  const [password, setPassword] = useState("Demo@123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setLoading(true); setError("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type":"application/json" }, body: JSON.stringify({email,password}) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) setError(data.error || "Sign in failed");
      else router.push(data.redirect);
    } catch {
      setError("Unable to reach the login service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return <main className="grid min-h-screen lg:grid-cols-[1.1fr_.9fr]">
    <section className="hidden lg:flex relative overflow-hidden bg-[#12372A] p-14 text-white flex-col justify-between">
      <div className="absolute -left-28 -top-24 h-96 w-96 rounded-full border-[55px] border-white/5" />
      <div className="absolute bottom-[-180px] right-[-100px] h-[480px] w-[480px] rounded-full border-[70px] border-[#E8B44F]/10" />
      <div className="relative flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-xl bg-[#E8B44F] text-[#12372A]"><Landmark size={23}/></div><div><p className="text-lg font-bold">Jan Samvad</p><p className="text-xs text-white/60">Constituency Transparency</p></div></div>
      <div className="relative max-w-xl"><p className="mb-5 text-sm font-bold uppercase tracking-[.24em] text-[#E8B44F]">Public accountability</p><h1 className="text-6xl font-semibold leading-[1.08]">Your constituency.<br/>Clearly accountable.</h1><p className="mt-6 max-w-lg text-lg leading-8 text-white/65">Track budgets, monitor projects and raise issues directly with your elected representatives.</p></div>
      <p className="relative text-xs text-white/45">Government Public Information Portal · FY 2026–27</p>
    </section>
    <section className="flex items-center justify-center bg-[#F7F8F5] px-6 py-12">
      <div className="w-full max-w-md"><div className="mb-10 lg:hidden flex items-center gap-3 text-[#12372A]"><div className="grid h-11 w-11 place-items-center rounded-xl bg-[#12372A] text-[#E8B44F]"><Landmark size={23}/></div><b>Jan Samvad</b></div>
        <p className="mb-2 text-sm font-bold uppercase tracking-[.18em] text-[#C69538]">Secure portal</p><h2 className="text-4xl font-bold text-[#18382C]">Welcome back</h2><p className="mt-3 text-sm text-slate-500">Sign in to manage or track constituency activity.</p>
        <form onSubmit={submit} className="mt-9 space-y-5"><label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Email address</span><div className="relative"><Mail className="absolute left-4 top-3.5 text-slate-400" size={18}/><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-12 pr-4 outline-none focus:border-[#2E6B50] focus:ring-4 focus:ring-[#2E6B50]/10"/></div></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Password</span><div className="relative"><LockKeyhole className="absolute left-4 top-3.5 text-slate-400" size={18}/><input required type="password" value={password} onChange={e=>setPassword(e.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-12 pr-4 outline-none focus:border-[#2E6B50] focus:ring-4 focus:ring-[#2E6B50]/10"/></div></label>
        {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}<button disabled={loading} className="h-12 w-full rounded-xl bg-[#1F6248] text-sm font-bold text-white shadow-lg shadow-[#1F6248]/15 transition hover:bg-[#174C38] disabled:opacity-60">{loading?"Signing in…":"Sign in securely"}</button></form>
      </div>
    </section>
  </main>;
}
