"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell, Building2, ChevronRight, CircleHelp, FileText, Landmark, LogOut,
  Megaphone, Menu, Search, Users, WalletCards, X,
} from "lucide-react";
import {
  AdminContractsPanel,
  AdminBudgetPanel,
  AdminNewsPanel,
  AdminSubmissionsPanel,
  AdminUsersPanel,
} from "./admin-panels";

type Representative = {
  id: number;
  name: string;
  role: "MP" | "MLA";
  constituency: string;
  allocated_amount: string;
  committed: string;
  spent: string;
};

type Contract = {
  id: number;
  title: string;
  category: string;
  contractor_name: string;
  total_cost: string;
  spent: string;
  progress: string;
  status: string;
  representative_id: number;
  representative_name: string;
  representative_role: string;
  financial_year: string;
};

type Submission = {
  id: number;
  type: string;
  title: string;
  description: string;
  status: string;
  location: string;
  citizen_name: string;
  representative_name: string | null;
  assigned_to: number | null;
  admin_notes: string | null;
  priority: string | null;
};
type News = { id: number; title: string; content: string };
type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: Session["role"];
  constituency: string | null;
  designation: string | null;
  is_active: boolean;
};
type AdminAnnouncement = News & {
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
};
type Session = {
  id: number;
  name: string;
  email: string;
  role: "ADMIN" | "MP" | "MLA" | "USER";
  constituency?: string;
};

type SubmissionType = "QUERY" | "ISSUE" | "EXPECTATION";

const formatMoney = (value: string | number) => {
  const n = Number(value || 0);
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)} L`;
  return `₹${n.toLocaleString("en-IN")}`;
};

const statusClass = (status: string) =>
  ({
    COMPLETED: "bg-emerald-50 text-emerald-700",
    RESOLVED: "bg-emerald-50 text-emerald-700",
    IN_PROGRESS: "bg-amber-50 text-amber-700",
    ISSUE: "bg-red-50 text-red-700",
    ISSUED: "bg-blue-50 text-blue-700",
    PENDING: "bg-slate-100 text-slate-600",
    ASSIGNED: "bg-violet-50 text-violet-700",
    PENDING_REVIEW: "bg-slate-100 text-slate-600",
  }[status] || "bg-slate-100 text-slate-600");

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<{
    session: Session;
    representatives: Representative[];
    contracts: Contract[];
    submissions: Submission[];
    news: News[];
    adminNews: AdminAnnouncement[];
    users: AdminUser[];
  } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [active, setActive] = useState("Overview");
  const [newsOpen, setNewsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectionOpen, setSelectionOpen] = useState(false);
  const [selectionRole, setSelectionRole] = useState<"MP" | "MLA">("MP");
  const [selectedRepresentativeId, setSelectedRepresentativeId] = useState<number | null>(null);
  const [submissionModal, setSubmissionModal] = useState<SubmissionType | null>(null);
  const [submissionError, setSubmissionError] = useState("");
  const [submissionSuccess, setSubmissionSuccess] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/dashboard");
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!response.ok) {
          const result = await response.json().catch(() => ({ error: "Unable to load dashboard" }));
          setLoadError(result.error);
          return;
        }
        const result = await response.json();
        setData(result);
        setNewsOpen(result.news.length > 0);
        if (result.session.role === "USER") {
          const first = result.representatives.find((item: Representative) => item.role === "MP");
          setSelectedRepresentativeId(first?.id ?? result.representatives[0]?.id ?? null);
          setSelectionOpen(true);
        }
      } catch {
        setLoadError("Unable to load dashboard. Check the database connection and try again.");
      }
    }
    load();
  }, [router]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  async function refreshDashboard() {
    const response = await fetch("/api/dashboard");
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Unable to refresh dashboard data");
    setData(result);
  }

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmissionError("");
    setSubmissionSuccess("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: submissionModal,
        title: form.get("title"),
        description: form.get("description"),
        location: form.get("location"),
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setSubmissionError(result.error || "Unable to submit request");
      return;
    }
    setSubmissionSuccess("Your request has been submitted successfully.");
    setData((current) =>
      current ? { ...current, submissions: [result.submission, ...current.submissions] } : current,
    );
  }

  if (loadError) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#F5F7F3] p-6">
        <div className="w-full max-w-md rounded-2xl border border-red-100 bg-white p-6 text-center shadow-sm">
          <p className="text-lg font-bold text-red-700">Dashboard unavailable</p>
          <p className="mt-2 text-sm text-slate-600">{loadError}</p>
          <button onClick={() => window.location.reload()} className="mt-5 h-11 rounded-xl bg-[#1F6248] px-5 text-sm font-bold text-white">
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#F5F7F3] text-[#1F6248]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1F6248]/20 border-t-[#1F6248]" />
      </div>
    );
  }

  const role = data.session.role;
  const nav =
    role === "ADMIN"
      ? ["Overview", "Budgets", "Contracts", "Submissions", "Users", "News"]
      : role === "USER"
        ? ["Overview", "My Submissions", "Transparency", "Contracts"]
        : ["Overview", "My Submissions", "Contracts", "Budget"];
  const representativesForRole = role === "USER"
    ? data.representatives.filter((item) => item.role === selectionRole)
    : data.representatives;
  const selectedRepresentative =
    role === "USER"
      ? data.representatives.find((item) => item.id === selectedRepresentativeId)
      : data.representatives[0];
  const visibleContracts =
    role === "USER"
      ? selectedRepresentative
        ? data.contracts.filter((contract) => contract.representative_id === selectedRepresentative.id)
        : []
      : data.contracts;
  const filteredContracts = visibleContracts.filter(
    (contract) =>
      contract.title.toLowerCase().includes(query.toLowerCase()) ||
      contract.category.toLowerCase().includes(query.toLowerCase()),
  );
  const mpBudget = (selectedRepresentative?.role === "MP" ? [selectedRepresentative] : data.representatives.filter((item) => item.role === "MP"))
    .reduce((total, item) => total + Number(item.allocated_amount), 0);
  const mlaBudget = (selectedRepresentative?.role === "MLA" ? [selectedRepresentative] : data.representatives.filter((item) => item.role === "MLA"))
    .reduce((total, item) => total + Number(item.allocated_amount), 0);
  const committed = visibleContracts.reduce((total, contract) => total + Number(contract.total_cost), 0);
  const spent = visibleContracts.reduce((total, contract) => total + Number(contract.spent), 0);
  const yearBudget = selectedRepresentative ? Number(selectedRepresentative.allocated_amount) : mpBudget + mlaBudget;

  const modalTitle =
    submissionModal === "QUERY"
      ? "Raise a Query"
      : submissionModal === "ISSUE"
        ? "Report an Issue"
        : "Submit an Expectation";

  return (
    <main className="min-h-screen bg-[#F4F6F2] text-[#1A2E25]">
      {data.news.length > 0 && newsOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#10241B]/55 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <button onClick={() => setNewsOpen(false)} className="absolute right-4 top-4 z-10 rounded-full bg-white/90 p-2 text-slate-500">
              <X size={18} />
            </button>
            <div className="h-28 bg-gradient-to-r from-[#174C38] to-[#2E7055] p-7 text-white">
              <Megaphone size={24} />
              <p className="mt-2 text-xs font-bold uppercase tracking-[.18em] text-[#E8C76A]">Public announcement</p>
            </div>
            <div className="p-7">
              <h2 className="text-2xl font-bold">{data.news[0].title}</h2>
              <p className="mt-3 leading-7 text-slate-600">{data.news[0].content}</p>
              <button onClick={() => setNewsOpen(false)} className="mt-6 h-11 rounded-xl bg-[#1F6248] px-5 text-sm font-bold text-white">
                Continue to dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {role === "USER" && selectionOpen && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-[#10241B]/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.18em] text-[#C69538]">Choose your representative</p>
                <h2 className="mt-2 text-2xl font-bold">Whose work would you like to view?</h2>
              </div>
              {selectedRepresentativeId && (
                <button onClick={() => setSelectionOpen(false)} className="rounded-full p-2 text-slate-400 hover:bg-slate-100">
                  <X size={18} />
                </button>
              )}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              {(["MP", "MLA"] as const).map((item) => (
                <button
                  key={item}
                  onClick={() => {
                    setSelectionRole(item);
                    const first = data.representatives.find((representative) => representative.role === item);
                    setSelectedRepresentativeId(first?.id ?? null);
                  }}
                  className={`rounded-xl border p-4 text-left ${selectionRole === item ? "border-[#1F6248] bg-[#EDF3EF] ring-2 ring-[#1F6248]/10" : "border-slate-200"}`}
                >
                  <p className="text-lg font-bold">{item}</p>
                  <p className="mt-1 text-xs text-slate-500">{item === "MP" ? "Member of Parliament" : "Member of Legislative Assembly"}</p>
                </button>
              ))}
            </div>
            <label className="mt-5 block">
              <span className="mb-2 block text-sm font-semibold">Select {selectionRole}</span>
              <select
                value={selectedRepresentativeId ?? ""}
                onChange={(event) => setSelectedRepresentativeId(Number(event.target.value))}
                className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none"
              >
                {representativesForRole.map((representative) => (
                  <option key={representative.id} value={representative.id}>
                    {representative.name} - {representative.constituency}
                  </option>
                ))}
              </select>
            </label>
            <button
              disabled={!selectedRepresentativeId}
              onClick={() => setSelectionOpen(false)}
              className="mt-6 h-12 w-full rounded-xl bg-[#1F6248] text-sm font-bold text-white disabled:opacity-50"
            >
              View {selectionRole} dashboard
            </button>
          </div>
        </div>
      )}

      {submissionModal && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-[#10241B]/65 p-4 backdrop-blur-sm">
          <form onSubmit={submitRequest} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">{modalTitle}</h2>
              <button type="button" onClick={() => { setSubmissionModal(null); setSubmissionError(""); setSubmissionSuccess(""); }} className="rounded-full p-2 text-slate-400 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>
            <p className="mt-2 rounded-lg bg-[#EDF3EF] px-3 py-2 text-sm text-[#245740]">
              Your request will be reviewed by an administrator and assigned to the appropriate representative.
            </p>
            <label className="mt-5 block">
              <span className="mb-2 block text-sm font-semibold">Title</span>
              <input name="title" required maxLength={120} className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none" />
            </label>
            <label className="mt-4 block">
              <span className="mb-2 block text-sm font-semibold">Location</span>
              <input name="location" required maxLength={160} className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none" />
            </label>
            <label className="mt-4 block">
              <span className="mb-2 block text-sm font-semibold">Details</span>
              <textarea name="description" required maxLength={2000} rows={5} className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none" />
            </label>
            {submissionError && <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{submissionError}</p>}
            {submissionSuccess && <p className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{submissionSuccess}</p>}
            <button type="submit" className="mt-5 h-12 w-full rounded-xl bg-[#1F6248] text-sm font-bold text-white">
              Submit request
            </button>
          </form>
        </div>
      )}

      <aside className={`${menuOpen ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#12372A] text-white transition-transform lg:translate-x-0`}>
        <div className="flex h-20 items-center gap-3 px-6">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#E8B44F] text-[#12372A]"><Landmark size={21} /></div>
          <div><p className="font-bold">Jan Samvad</p><p className="text-[11px] text-white/50">Transparency Portal</p></div>
          <button onClick={() => setMenuOpen(false)} className="ml-auto lg:hidden"><X size={20} /></button>
        </div>
        <nav className="mt-5 flex-1 space-y-1 px-3">
          {nav.map((item, index) => {
            const Icon = [Landmark, WalletCards, Building2, FileText, Users, Bell][index] || CircleHelp;
            return (
              <button key={item} onClick={() => { setActive(item); setMenuOpen(false); }} className={`flex h-12 w-full items-center gap-3 rounded-xl px-4 text-sm transition ${active === item ? "bg-white/12 text-white" : "text-white/60 hover:bg-white/7 hover:text-white"}`}>
                <Icon size={18} />{item}{active === item && <ChevronRight className="ml-auto" size={15} />}
              </button>
            );
          })}
        </nav>
        <div className="m-3 rounded-xl border border-white/8 bg-white/5 p-4">
          <p className="text-xs text-white/45">Signed in as</p>
          <p className="mt-1 truncate text-sm font-semibold">{data.session.name}</p>
          <p className="mt-1 text-xs text-[#E8B44F]">{role}{data.session.constituency && ` · ${data.session.constituency}`}</p>
          <button onClick={logout} className="mt-4 flex items-center gap-2 text-xs text-white/55 hover:text-white"><LogOut size={14} />Sign out</button>
        </div>
      </aside>

      <section className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-20 items-center border-b border-slate-200/70 bg-[#F4F6F2]/95 px-5 backdrop-blur md:px-8">
          <button onClick={() => setMenuOpen(true)} className="mr-3 lg:hidden"><Menu /></button>
          <div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#C69538]">FY 2026–27</p><h1 className="mt-1 text-xl font-bold">{active}</h1></div>
          <div className="ml-auto flex items-center gap-2">
            {role === "USER" && selectedRepresentative && (
              <button onClick={() => setSelectionOpen(true)} className="hidden h-10 items-center rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-[#245740] sm:flex">
                {selectedRepresentative.role} · {selectedRepresentative.name}
              </button>
            )}
            <button onClick={() => setNewsOpen(true)} className="relative grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-500">
              <Bell size={18} />{data.news.length > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />}
            </button>
            <div className="ml-2 hidden h-10 w-10 place-items-center rounded-full bg-[#DDE8E1] text-sm font-bold text-[#1F6248] sm:grid">
              {data.session.name.split(" ").map((item) => item[0]).join("").slice(0, 2)}
            </div>
          </div>
        </header>

        <div className="p-5 md:p-8">
          <div className="mb-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="text-sm text-slate-500">Good morning,</p>
              <h2 className="mt-1 text-3xl font-bold text-[#18382C]">{data.session.name}</h2>
              {role === "USER" && selectedRepresentative && (
                <p className="mt-2 text-sm text-slate-500">Viewing {selectedRepresentative.role}: {selectedRepresentative.name} · {selectedRepresentative.constituency}</p>
              )}
            </div>
            {role === "USER" && (
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setSubmissionModal("QUERY")} className="h-11 rounded-xl bg-[#1F6248] px-4 text-sm font-bold text-white">Raise a Query</button>
                <button onClick={() => setSubmissionModal("ISSUE")} className="h-11 rounded-xl border border-[#C9D7CE] bg-white px-4 text-sm font-bold text-[#245740]">Report an Issue</button>
                <button onClick={() => setSubmissionModal("EXPECTATION")} className="h-11 rounded-xl border border-[#C9D7CE] bg-white px-4 text-sm font-bold text-[#245740]">Submit Expectation</button>
              </div>
            )}
          </div>

          {role === "ADMIN" && active === "Budgets" ? (
            <AdminBudgetPanel representatives={data.representatives} onUpdated={refreshDashboard} />
          ) : role === "ADMIN" && active === "Contracts" ? (
            <AdminContractsPanel contracts={data.contracts} representatives={data.representatives} onUpdated={refreshDashboard} />
          ) : role === "ADMIN" && active === "Submissions" ? (
            <AdminSubmissionsPanel submissions={data.submissions} representatives={data.representatives} onUpdated={refreshDashboard} />
          ) : role === "ADMIN" && active === "Users" ? (
            <AdminUsersPanel users={data.users} currentUserId={data.session.id} onUpdated={refreshDashboard} />
          ) : role === "ADMIN" && active === "News" ? (
            <AdminNewsPanel announcements={data.adminNews} onUpdated={refreshDashboard} />
          ) : active === "My Submissions" ? (
            <SubmissionList submissions={data.submissions} />
          ) : active === "Transparency" ? (
            <TransparencyView representatives={data.representatives} contracts={filteredContracts} />
          ) : active === "Budget" || active === "Budgets" ? (
            <BudgetView representatives={role === "USER" && selectedRepresentative ? [selectedRepresentative] : data.representatives} />
          ) : active === "Contracts" ? (
            <ContractList contracts={filteredContracts} query={query} setQuery={setQuery} />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {role === "USER" ? (
                  <Kpi
                    title={`${selectedRepresentative?.role ?? selectionRole} Yearly Budget`}
                    value={formatMoney(yearBudget)}
                    detail="FY 2026–27"
                    icon={selectedRepresentative?.role === "MLA" ? <Building2 size={20} /> : <Landmark size={20} />}
                  />
                ) : (
                  <>
                    <Kpi title="MP Yearly Budget" value={formatMoney(mpBudget)} detail="FY 2026–27" icon={<Landmark size={20} />} />
                    <Kpi title="MLA Yearly Budget" value={formatMoney(mlaBudget)} detail="FY 2026–27" icon={<Building2 size={20} />} />
                  </>
                )}
                <Kpi title="Total Committed" value={formatMoney(committed)} detail={`${visibleContracts.length} contracts`} icon={<WalletCards size={20} />} />
                <Kpi title="Spent Till Date" value={formatMoney(spent)} detail={`${formatMoney(Math.max(0, yearBudget - spent))} remaining`} icon={<FileText size={20} />} />
              </div>
              <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
                <ContractList contracts={filteredContracts} query={query} setQuery={setQuery} />
                <RecentSubmissions submissions={data.submissions} />
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

function Kpi({ title, value, detail, icon }: { title: string; value: string; detail: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white p-5">
      <div className="flex items-start justify-between">
        <div><p className="text-xs font-semibold text-slate-400">{title}</p><p className="mt-3 text-2xl font-bold text-[#18382C]">{value}</p></div>
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#EDF3EF] text-[#2E7055]">{icon}</div>
      </div>
      <p className="mt-4 text-xs text-slate-400">{detail}</p>
    </div>
  );
}

function ContractList({ contracts, query, setQuery }: { contracts: Contract[]; query: string; setQuery: (value: string) => void }) {
  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white">
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
        <div><h3 className="font-bold">Contract Transparency</h3><p className="mt-1 text-xs text-slate-400">Public projects and work progress</p></div>
        <div className="relative sm:ml-auto">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search contracts" className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none sm:w-52" />
        </div>
      </div>
      {contracts.length === 0 ? <EmptyState title="No contracts found" /> : (
        <div className="divide-y divide-slate-100">
          {contracts.map((contract) => {
            const percent = Math.min(100, Number(contract.progress));
            return (
              <div key={contract.id} className="p-5">
                <div className="flex items-start gap-4">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#EDF3EF] text-[#1F6248]"><Building2 size={20} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="truncate text-sm font-bold">{contract.title}</h4>
                      <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${statusClass(contract.status)}`}>{contract.status.replace("_", " ")}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{contract.category} · {contract.contractor_name} · {contract.representative_name}</p>
                    <div className="mt-4 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600">{formatMoney(contract.spent)} of {formatMoney(contract.total_cost)}</span>
                      <span className="text-slate-400">{percent.toFixed(0)}% complete</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#3B815F]" style={{ width: `${percent}%` }} /></div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function RecentSubmissions({ submissions }: { submissions: Submission[] }) {
  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white">
      <div className="border-b border-slate-100 p-5"><h3 className="font-bold">Recent Submissions</h3><p className="mt-1 text-xs text-slate-400">Citizen feedback and requests</p></div>
      {submissions.length === 0 ? <EmptyState title="No submissions yet" /> : (
        <div className="divide-y divide-slate-100">
          {submissions.slice(0, 5).map((submission) => (
            <div key={submission.id} className="p-5">
              <div className="flex items-center justify-between gap-3"><span className="text-[10px] font-bold uppercase tracking-wider text-[#B78A31]">{submission.type}</span><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${statusClass(submission.status)}`}>{submission.status.replace("_", " ")}</span></div>
              <p className="mt-2 text-sm font-bold">{submission.title}</p><p className="mt-1 text-xs text-slate-400">{submission.location}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function SubmissionList({ submissions }: { submissions: Submission[] }) {
  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white">
      <div className="border-b border-slate-100 p-5"><h3 className="font-bold">My Submissions</h3><p className="mt-1 text-xs text-slate-400">Track your queries, issues and expectations</p></div>
      {submissions.length === 0 ? <EmptyState title="You have not submitted any requests" /> : (
        <div className="divide-y divide-slate-100">{submissions.map((submission) => (
          <div key={submission.id} className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><span className="text-[10px] font-bold uppercase tracking-wider text-[#B78A31]">{submission.type}</span><h3 className="mt-1 font-bold">{submission.title}</h3></div><span className={`rounded-full px-3 py-1 text-[10px] font-bold ${statusClass(submission.status)}`}>{submission.status.replace("_", " ")}</span></div>
            {submission.description && <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">{submission.description}</p>}
            <p className="mt-2 text-xs text-slate-400">{submission.location}{submission.representative_name ? ` · ${submission.representative_name}` : ""}</p>
          </div>
        ))}</div>
      )}
    </section>
  );
}

function TransparencyView({ representatives, contracts }: { representatives: Representative[]; contracts: Contract[] }) {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="rounded-2xl border border-slate-200/70 bg-white p-5">
        <h3 className="font-bold">Representatives</h3>
        <div className="mt-4 divide-y divide-slate-100">{representatives.map((representative) => (
          <div key={representative.id} className="flex items-center justify-between py-4"><div><p className="font-bold">{representative.name}</p><p className="mt-1 text-xs text-slate-400">{representative.role} · {representative.constituency}</p></div><p className="text-sm font-bold text-[#1F6248]">{formatMoney(representative.allocated_amount)}</p></div>
        ))}</div>
      </section>
      <ContractList contracts={contracts} query="" setQuery={() => undefined} />
    </div>
  );
}

function BudgetView({ representatives }: { representatives: Representative[] }) {
  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white">
      <div className="border-b border-slate-100 p-5"><h3 className="font-bold">Budget Overview</h3><p className="mt-1 text-xs text-slate-400">FY 2026–27 allocation and spending</p></div>
      <div className="divide-y divide-slate-100">{representatives.map((representative) => {
        const spent = Number(representative.spent);
        const allocated = Number(representative.allocated_amount);
        return (
          <div key={representative.id} className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold">{representative.name}</p><p className="mt-1 text-xs text-slate-400">{representative.role} · {representative.constituency}</p></div><p className="text-lg font-bold text-[#18382C]">{formatMoney(allocated)}</p></div>
            <div className="mt-4 flex justify-between text-xs text-slate-500"><span>Spent {formatMoney(spent)}</span><span>{formatMoney(Math.max(0, allocated - spent))} remaining</span></div>
            <div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#3B815F]" style={{ width: `${Math.min(100, allocated ? spent / allocated * 100 : 0)}%` }} /></div>
          </div>
        );
      })}</div>
    </section>
  );
}

function EmptyState({ title }: { title: string }) {
  return <div className="grid min-h-40 place-items-center p-6 text-sm text-slate-400">{title}</div>;
}
