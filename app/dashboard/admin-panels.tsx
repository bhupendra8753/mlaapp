"use client";

import { useState } from "react";

type AdminRepresentative = {
  id: number;
  name: string;
  role: "MP" | "MLA";
  constituency: string | null;
  allocated_amount: string;
};

type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: "ADMIN" | "MP" | "MLA" | "USER";
  constituency: string | null;
  designation: string | null;
  is_active: boolean;
};

type AdminAnnouncement = {
  id: number;
  title: string;
  content: string;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
};

type AdminSubmission = {
  id: number;
  type: string;
  title: string;
  description: string;
  location: string;
  citizen_name: string;
  representative_name: string | null;
  assigned_to: number | null;
  status: string;
  priority: string | null;
  admin_notes: string | null;
};

type AdminContract = {
  id: number;
  title: string;
  category: string;
  contractor_name: string;
  total_cost: string;
  status: string;
  representative_id: number;
  representative_name: string;
  financial_year: string;
};

type Role = AdminUser["role"];

const fieldClass = "h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#2E6B50]";
const buttonClass = "h-10 rounded-lg bg-[#1F6248] px-4 text-sm font-bold text-white disabled:opacity-50";

async function responseError(response: Response, fallback: string) {
  const result = await response.json().catch(() => ({}));
  return result.error || fallback;
}

function Feedback({ error, success }: { error: string; success: string }) {
  return (
    <>
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {success && <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</p>}
    </>
  );
}

export function AdminContractsPanel({
  contracts,
  representatives,
  onUpdated,
}: {
  contracts: AdminContract[];
  representatives: AdminRepresentative[];
  onUpdated: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  async function createContract(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const startDate = String(form.get("startDate") || "");
    const expectedEndDate = String(form.get("expectedEndDate") || "");
    try {
      const response = await fetch("/api/admin/contracts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.get("title"),
          description: form.get("description"),
          category: form.get("category"),
          contractorName: form.get("contractorName"),
          representativeId: form.get("representativeId"),
          financialYear: form.get("financialYear"),
          totalCost: form.get("totalCost"),
          status: form.get("status"),
          startDate: startDate || null,
          expectedEndDate: expectedEndDate || null,
        }),
      });
      if (!response.ok) {
        setError(await responseError(response, "Unable to create contract"));
        return;
      }
      formElement.reset();
      setSuccess("Contract created.");
      await onUpdated();
    } catch {
      setError("Unable to create contract. Check the dates and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200/70 bg-white p-5">
        <h2 className="font-bold">Create Contract</h2>
        <form onSubmit={createContract} className="mt-5 grid gap-4 md:grid-cols-2">
          <label><span className="mb-1 block text-xs font-semibold">Contract title</span><input name="title" required minLength={2} maxLength={180} className={fieldClass} /></label>
          <label><span className="mb-1 block text-xs font-semibold">Category</span><input name="category" required maxLength={100} className={fieldClass} /></label>
          <label><span className="mb-1 block text-xs font-semibold">Contractor</span><input name="contractorName" required maxLength={180} className={fieldClass} /></label>
          <label><span className="mb-1 block text-xs font-semibold">Representative</span><select name="representativeId" required className={fieldClass}><option value="">Select MP or MLA</option>{representatives.map((representative) => <option key={representative.id} value={representative.id}>{representative.role} · {representative.name}</option>)}</select></label>
          <label><span className="mb-1 block text-xs font-semibold">Financial year</span><input name="financialYear" required pattern="\d{4}-\d{2}" defaultValue="2026-27" className={fieldClass} /></label>
          <label><span className="mb-1 block text-xs font-semibold">Total cost (₹)</span><input name="totalCost" required type="number" min="0" step="1" className={fieldClass} /></label>
          <label><span className="mb-1 block text-xs font-semibold">Status</span><select name="status" className={fieldClass}><option value="PENDING">Pending</option><option value="ISSUED">Issued</option><option value="IN_PROGRESS">In progress</option><option value="COMPLETED">Completed</option></select></label>
          <div className="grid grid-cols-2 gap-3">
            <label><span className="mb-1 block text-xs font-semibold">Start date</span><input name="startDate" type="date" className={fieldClass} /></label>
            <label><span className="mb-1 block text-xs font-semibold">Expected end</span><input name="expectedEndDate" type="date" className={fieldClass} /></label>
          </div>
          <label className="md:col-span-2"><span className="mb-1 block text-xs font-semibold">Description</span><textarea name="description" maxLength={5000} rows={3} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#2E6B50]" /></label>
          <div className="md:col-span-2"><button disabled={saving || representatives.length === 0} className={buttonClass}>{saving ? "Creating…" : "Create contract"}</button><Feedback error={error} success={success} /></div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200/70 bg-white">
        <div className="border-b border-slate-100 p-5"><h2 className="font-bold">Manage Contracts</h2><p className="mt-1 text-xs text-slate-400">Update each contract’s status and total cost.</p></div>
        {contracts.length === 0 ? <EmptyState>No contracts found.</EmptyState> : (
          <div className="divide-y divide-slate-100">{contracts.map((contract) => <ContractEditor key={contract.id} contract={contract} onUpdated={onUpdated} />)}</div>
        )}
      </section>
    </div>
  );
}

function ContractEditor({ contract, onUpdated }: { contract: AdminContract; onUpdated: () => Promise<void> }) {
  const [status, setStatus] = useState(contract.status);
  const [totalCost, setTotalCost] = useState(contract.total_cost);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const response = await fetch("/api/admin/contracts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: contract.id, status, totalCost }),
      });
      if (!response.ok) {
        setError(await responseError(response, "Unable to update contract"));
        return;
      }
      setSuccess("Contract updated.");
      await onUpdated();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 p-5 md:grid-cols-[1fr_150px_180px_auto] md:items-end">
      <div className="min-w-0"><p className="truncate font-bold">{contract.title}</p><p className="mt-1 text-xs text-slate-400">{contract.representative_name} · {contract.financial_year}</p></div>
      <label><span className="mb-1 block text-xs font-semibold">Status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className={fieldClass}><option value="PENDING">Pending</option><option value="ISSUED">Issued</option><option value="IN_PROGRESS">In progress</option><option value="COMPLETED">Completed</option></select></label>
      <label><span className="mb-1 block text-xs font-semibold">Total cost (₹)</span><input required type="number" min="0" step="1" value={totalCost} onChange={(event) => setTotalCost(event.target.value)} className={fieldClass} /></label>
      <div><button disabled={saving} className={buttonClass}>{saving ? "Saving…" : "Save"}</button><Feedback error={error} success={success} /></div>
    </form>
  );
}

export function AdminBudgetPanel({
  representatives,
  onUpdated,
}: {
  representatives: AdminRepresentative[];
  onUpdated: () => Promise<void>;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white">
      <div className="border-b border-slate-100 p-5">
        <h2 className="font-bold">Manage Budgets</h2>
        <p className="mt-1 text-xs text-slate-400">Set the FY 2026–27 allocation for each active MP and MLA.</p>
      </div>
      {representatives.length === 0 ? <EmptyState>No active representatives to manage.</EmptyState> : (
        <div className="divide-y divide-slate-100">
          {representatives.map((representative) => (
            <BudgetEditor key={representative.id} representative={representative} onUpdated={onUpdated} />
          ))}
        </div>
      )}
    </section>
  );
}

function BudgetEditor({
  representative,
  onUpdated,
}: {
  representative: AdminRepresentative;
  onUpdated: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/admin/budgets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          representativeId: representative.id,
          allocatedAmount: form.get("allocatedAmount"),
          financialYear: "2026-27",
        }),
      });
      if (!response.ok) {
        setError(await responseError(response, "Unable to update budget"));
        return;
      }
      setSuccess("Budget updated.");
      await onUpdated();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 p-5 md:flex-row md:items-end">
      <div className="min-w-0 flex-1">
        <p className="font-bold">{representative.name} <span className="text-xs font-semibold text-[#B78A31]">{representative.role}</span></p>
        <p className="mt-1 text-xs text-slate-400">{representative.constituency || "Constituency not set"} · Current: ₹{Number(representative.allocated_amount).toLocaleString("en-IN")}</p>
        <Feedback error={error} success={success} />
      </div>
      <label className="block md:w-56">
        <span className="mb-1 block text-xs font-semibold text-slate-600">New allocation (₹)</span>
        <input name="allocatedAmount" required type="number" min="0" step="1" defaultValue={representative.allocated_amount} className={fieldClass} />
      </label>
      <button disabled={saving} className={buttonClass}>{saving ? "Saving…" : "Save budget"}</button>
    </form>
  );
}

export function AdminUsersPanel({
  users,
  currentUserId,
  onUpdated,
}: {
  users: AdminUser[];
  currentUserId: number;
  onUpdated: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [creating, setCreating] = useState(false);

  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setCreating(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          password: form.get("password"),
          role: form.get("role"),
          constituency: form.get("constituency"),
          designation: form.get("designation"),
        }),
      });
      if (!response.ok) {
        setError(await responseError(response, "Unable to create user"));
        return;
      }
      formElement.reset();
      setSuccess("User account created. Share the temporary password securely with the new user.");
      await onUpdated();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200/70 bg-white p-5">
        <h2 className="font-bold">Create User Account</h2>
        <p className="mt-1 text-xs text-slate-400">Choose the account role and set its initial password.</p>
        <form onSubmit={createUser} className="mt-5 grid gap-4 md:grid-cols-2">
          <label><span className="mb-1 block text-xs font-semibold">Full name</span><input name="name" required minLength={2} maxLength={120} className={fieldClass} /></label>
          <label><span className="mb-1 block text-xs font-semibold">Email</span><input name="email" required type="email" maxLength={254} className={fieldClass} /></label>
          <label><span className="mb-1 block text-xs font-semibold">Initial password</span><input name="password" required type="password" minLength={8} maxLength={128} className={fieldClass} /></label>
          <label><span className="mb-1 block text-xs font-semibold">Role</span><select name="role" className={fieldClass}><option value="USER">Citizen / User</option><option value="MP">MP</option><option value="MLA">MLA</option><option value="ADMIN">Admin</option></select></label>
          <label><span className="mb-1 block text-xs font-semibold">Constituency (required for MP/MLA)</span><input name="constituency" maxLength={180} className={fieldClass} /></label>
          <label><span className="mb-1 block text-xs font-semibold">Designation (optional)</span><input name="designation" maxLength={120} className={fieldClass} /></label>
          <div className="md:col-span-2"><button disabled={creating} className={buttonClass}>{creating ? "Creating…" : "Create account"}</button><Feedback error={error} success={success} /></div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200/70 bg-white">
        <div className="border-b border-slate-100 p-5"><h2 className="font-bold">Manage Users</h2><p className="mt-1 text-xs text-slate-400">Update account roles or deactivate access.</p></div>
        {users.length === 0 ? <EmptyState>No users found.</EmptyState> : (
          <div className="divide-y divide-slate-100">
            {users.map((user) => <UserEditor key={user.id} user={user} currentUserId={currentUserId} onUpdated={onUpdated} />)}
          </div>
        )}
      </section>
    </div>
  );
}

function UserEditor({
  user,
  currentUserId,
  onUpdated,
}: {
  user: AdminUser;
  currentUserId: number;
  onUpdated: () => Promise<void>;
}) {
  const [role, setRole] = useState<Role>(user.role);
  const [isActive, setIsActive] = useState(user.is_active);
  const [constituency, setConstituency] = useState(user.constituency || "");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const isCurrentUser = user.id === currentUserId;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: user.id, role, isActive, constituency }),
      });
      if (!response.ok) {
        setError(await responseError(response, "Unable to update user"));
        return;
      }
      setSuccess("Account updated.");
      await onUpdated();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 p-5 lg:grid-cols-[1fr_150px_1fr_140px_auto] lg:items-end">
      <div className="min-w-0">
        <p className="truncate font-bold">{user.name}</p>
        <p className="truncate text-xs text-slate-400">{user.email}</p>
      </div>
      <label><span className="mb-1 block text-xs font-semibold">Role</span><select disabled={isCurrentUser} value={role} onChange={(event) => setRole(event.target.value as Role)} className={fieldClass}><option value="USER">Citizen</option><option value="MP">MP</option><option value="MLA">MLA</option><option value="ADMIN">Admin</option></select></label>
      <label><span className="mb-1 block text-xs font-semibold">Constituency</span><input disabled={isCurrentUser || (role !== "MP" && role !== "MLA")} value={constituency} onChange={(event) => setConstituency(event.target.value)} maxLength={180} className={fieldClass} /></label>
      <label><span className="mb-1 block text-xs font-semibold">Access</span><select disabled={isCurrentUser} value={isActive ? "active" : "inactive"} onChange={(event) => setIsActive(event.target.value === "active")} className={fieldClass}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
      <div><button disabled={saving || isCurrentUser} className={buttonClass}>{saving ? "Saving…" : "Save"}</button><Feedback error={error} success={success} /></div>
    </form>
  );
}

export function AdminNewsPanel({
  announcements,
  onUpdated,
}: {
  announcements: AdminAnnouncement[];
  onUpdated: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  async function createAnnouncement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const startsAt = String(form.get("startsAt") || "");
    const endsAt = String(form.get("endsAt") || "");
    try {
      const response = await fetch("/api/admin/news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.get("title"),
          content: form.get("content"),
          startsAt: startsAt ? new Date(startsAt).toISOString() : null,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        }),
      });
      if (!response.ok) {
        setError(await responseError(response, "Unable to create announcement"));
        return;
      }
      formElement.reset();
      setSuccess("Announcement created and published.");
      await onUpdated();
    } catch {
      setError("Unable to create announcement. Check the dates and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200/70 bg-white p-5">
        <h2 className="font-bold">Create Announcement</h2>
        <p className="mt-1 text-xs text-slate-400">Active announcements appear as a pop-up to portal users.</p>
        <form onSubmit={createAnnouncement} className="mt-5 space-y-4">
          <label className="block"><span className="mb-1 block text-xs font-semibold">Title</span><input name="title" required minLength={2} maxLength={160} className={fieldClass} /></label>
          <label className="block"><span className="mb-1 block text-xs font-semibold">Announcement</span><textarea name="content" required maxLength={5000} rows={4} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#2E6B50]" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label><span className="mb-1 block text-xs font-semibold">Starts at (optional)</span><input name="startsAt" type="datetime-local" className={fieldClass} /></label>
            <label><span className="mb-1 block text-xs font-semibold">Ends at (optional)</span><input name="endsAt" type="datetime-local" className={fieldClass} /></label>
          </div>
          <button disabled={saving} className={buttonClass}>{saving ? "Publishing…" : "Publish announcement"}</button>
          <Feedback error={error} success={success} />
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200/70 bg-white">
        <div className="border-b border-slate-100 p-5"><h2 className="font-bold">Announcements</h2><p className="mt-1 text-xs text-slate-400">Manage whether an announcement is active.</p></div>
        {announcements.length === 0 ? <EmptyState>No announcements yet.</EmptyState> : (
          <div className="divide-y divide-slate-100">
            {announcements.map((announcement) => <AnnouncementRow key={announcement.id} announcement={announcement} onUpdated={onUpdated} />)}
          </div>
        )}
      </section>
    </div>
  );
}

function AnnouncementRow({
  announcement,
  onUpdated,
}: {
  announcement: AdminAnnouncement;
  onUpdated: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function toggleActive() {
    setError("");
    setSaving(true);
    try {
      const response = await fetch("/api/admin/news", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: announcement.id, isActive: !announcement.is_active }),
      });
      if (!response.ok) {
        setError(await responseError(response, "Unable to update announcement"));
        return;
      }
      await onUpdated();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{announcement.title}</h3><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${announcement.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{announcement.is_active ? "Active" : "Inactive"}</span></div>
        <p className="mt-2 text-sm text-slate-600">{announcement.content}</p>
        <p className="mt-2 text-xs text-slate-400">{announcement.starts_at ? `Starts ${new Date(announcement.starts_at).toLocaleString()}` : "No start date"} · {announcement.ends_at ? `Ends ${new Date(announcement.ends_at).toLocaleString()}` : "No end date"}</p>
        {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
      </div>
      <button type="button" disabled={saving} onClick={toggleActive} className="h-10 shrink-0 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 disabled:opacity-50">{saving ? "Saving…" : announcement.is_active ? "Deactivate" : "Activate"}</button>
    </div>
  );
}

export function AdminSubmissionsPanel({
  submissions,
  representatives,
  onUpdated,
}: {
  submissions: AdminSubmission[];
  representatives: AdminRepresentative[];
  onUpdated: () => Promise<void>;
}) {
  const pendingCount = submissions.filter((submission) => submission.status === "PENDING_REVIEW").length;
  return (
    <section className="rounded-2xl border border-slate-200/70 bg-white">
      <div className="border-b border-slate-100 p-5"><h2 className="font-bold">Submission Review</h2><p className="mt-1 text-xs text-slate-400">{pendingCount} awaiting review · Assign to an active MP/MLA and update status.</p></div>
      {submissions.length === 0 ? <EmptyState>No citizen submissions yet.</EmptyState> : (
        <div className="divide-y divide-slate-100">
          {submissions.map((submission) => (
            <SubmissionEditor key={submission.id} submission={submission} representatives={representatives} onUpdated={onUpdated} />
          ))}
        </div>
      )}
    </section>
  );
}

function SubmissionEditor({
  submission,
  representatives,
  onUpdated,
}: {
  submission: AdminSubmission;
  representatives: AdminRepresentative[];
  onUpdated: () => Promise<void>;
}) {
  const [assignedTo, setAssignedTo] = useState(
    submission.assigned_to && representatives.some((representative) => representative.id === submission.assigned_to)
      ? String(submission.assigned_to)
      : "",
  );
  const [status, setStatus] = useState(submission.status);
  const [priority, setPriority] = useState(submission.priority || "MEDIUM");
  const [adminNotes, setAdminNotes] = useState(submission.admin_notes || "");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const response = await fetch("/api/admin/submissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: submission.id,
          assignedTo: assignedTo || null,
          status,
          priority,
          adminNotes,
        }),
      });
      if (!response.ok) {
        setError(await responseError(response, "Unable to update submission"));
        return;
      }
      setSuccess("Submission updated.");
      await onUpdated();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-wider text-[#B78A31]">{submission.type}</span><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${submission.status === "PENDING_REVIEW" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>{submission.status.replace("_", " ")}</span></div>
          <h3 className="mt-1 font-bold">{submission.title}</h3>
          <p className="mt-1 text-xs text-slate-400">From {submission.citizen_name} · {submission.location}</p>
        </div>
      </div>
      <p className="text-sm leading-6 text-slate-600">{submission.description}</p>
      <div className="grid gap-3 md:grid-cols-3">
        <label><span className="mb-1 block text-xs font-semibold">Assign representative</span><select value={assignedTo} onChange={(event) => { setAssignedTo(event.target.value); if (event.target.value && status === "PENDING_REVIEW") setStatus("ASSIGNED"); if (!event.target.value && status !== "PENDING_REVIEW") setStatus("PENDING_REVIEW"); }} className={fieldClass}><option value="">Unassigned</option>{representatives.map((representative) => <option key={representative.id} value={representative.id}>{representative.role} · {representative.name}</option>)}</select></label>
        <label><span className="mb-1 block text-xs font-semibold">Status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className={fieldClass}><option value="PENDING_REVIEW">Pending review</option><option value="ASSIGNED">Assigned</option><option value="IN_PROGRESS">In progress</option><option value="RESOLVED">Resolved</option></select></label>
        <label><span className="mb-1 block text-xs font-semibold">Priority</span><select value={priority} onChange={(event) => setPriority(event.target.value)} className={fieldClass}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></label>
      </div>
      <label className="block"><span className="mb-1 block text-xs font-semibold">Admin notes</span><textarea value={adminNotes} onChange={(event) => setAdminNotes(event.target.value)} maxLength={2000} rows={2} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#2E6B50]" /></label>
      <div className="flex flex-wrap items-center gap-3"><button disabled={saving} className={buttonClass}>{saving ? "Saving…" : "Save review"}</button><Feedback error={error} success={success} />{submission.representative_name && <span className="text-xs text-slate-400">Assigned to {submission.representative_name}</span>}</div>
    </form>
  );
}

function EmptyState({ children }: { children: string }) {
  return <div className="grid min-h-32 place-items-center p-6 text-sm text-slate-400">{children}</div>;
}
