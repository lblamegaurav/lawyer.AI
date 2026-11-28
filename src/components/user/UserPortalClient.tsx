"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarClock,
  Download,
  FileText,
  Gavel,
  MapPin,
  Paperclip,
  Scale,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { AuthenticatedClientUser } from "@/lib/auth/user-session";
import { detectCaseCategory, getFollowUpQuestions } from "@/lib/cases/intake";
import {
  CASE_CATEGORIES,
  COURT_LEVEL_TIERS,
  PREFERRED_STATE_OPTIONS,
} from "@/lib/constants/legal-data";
import type {
  ClientCaseRecord,
  PublicVerifiedLawyer,
} from "@/lib/user/portal";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { formatTabularDate, formatTimeShort } from "@/lib/ui/format";

type ClientTab = "new" | "cases" | "advocates";
type IntakeStage = "theory" | "lawyers" | "questions" | "review" | "submitted";

interface PendingAttachment {
  id: string;
  file: File;
  title: string;
  typeLabel: string;
  sizeLabel: string;
}

function ClientCaseStatusBadge({ status }: { status: ClientCaseRecord["status"] }) {
  const cfg =
    status === "closed"
      ? {
          dot: "bg-emerald-600",
          badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
          label: "Completed",
        }
      : status === "active"
      ? {
          dot: "bg-amber-500",
          badge: "bg-amber-50 text-amber-800 border-amber-200",
          label: "Active",
        }
      : {
          dot: "bg-ink-brown",
          badge: "bg-beige text-ink-brown border-border-warm",
          label: "Submitted",
        };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${cfg.badge}`}
    >
      <span className={`h-2 w-2 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export function UserPortalClient({
  user,
  initialCases,
  verifiedLawyers,
}: {
  user: AuthenticatedClientUser;
  initialCases: ClientCaseRecord[];
  verifiedLawyers: PublicVerifiedLawyer[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ClientTab>(
    initialCases.length > 0 ? "cases" : "new"
  );
  const [cases, setCases] = useState<ClientCaseRecord[]>(initialCases);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(
    initialCases[0]?.id ?? null
  );

  // Direct message state on selected case
  const [dmInput, setDmInput] = useState("");
  const [sendingDm, setSendingDm] = useState(false);

  // Additional upload in selected case card
  const [uploadingExtra, setUploadingExtra] = useState(false);
  const extraFileRef = useRef<HTMLInputElement | null>(null);

  // New Case Guided Intake state
  const [stage, setStage] = useState<IntakeStage>("theory");
  const [theoryInput, setTheoryInput] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [selectedLawyer, setSelectedLawyer] =
    useState<PublicVerifiedLawyer | null>(null);
  const [expandedLawyerId, setExpandedLawyerId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<string[]>([]);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [answerInput, setAnswerInput] = useState("");
  const [answers, setAnswers] = useState<Array<{ question: string; answer: string }>>(
    []
  );
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedCaseRef, setSubmittedCaseRef] = useState<string | null>(null);

  // Verified Advocate Directory filters & Consult / Appoint Modal
  const [filterState, setFilterState] = useState<string>("All");
  const [filterCourt, setFilterCourt] = useState<string>("All");
  const [filterCategory, setFilterCategory] = useState<string>("All");
  const [filterMaxFee, setFilterMaxFee] = useState<string>("");
  const [searchLawyer, setSearchLawyer] = useState<string>("");

  const [appointLawyer, setAppointLawyer] =
    useState<PublicVerifiedLawyer | null>(null);
  const [appointTitle, setAppointTitle] = useState("");
  const [appointCategory, setAppointCategory] = useState<string>(CASE_CATEGORIES[0]);
  const [appointDesc, setAppointDesc] = useState("");
  const [appointFiles, setAppointFiles] = useState<File[]>([]);
  const [appointBusy, setAppointBusy] = useState(false);
  const [appointErr, setAppointErr] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredLawyers = verifiedLawyers.filter((l) => {
    if (
      filterState !== "All" &&
      !l.preferredStates.includes(filterState) &&
      !l.stateBarCouncil.toLowerCase().includes(filterState.toLowerCase())
    ) {
      return false;
    }
    if (filterCourt !== "All" && !l.courtLevels.includes(filterCourt)) {
      return false;
    }
    if (
      filterCategory !== "All" &&
      !l.caseCategories.some((c) =>
        c.toLowerCase().includes(filterCategory.toLowerCase())
      )
    ) {
      return false;
    }
    const maxFeeNum = Number.parseInt(filterMaxFee.trim(), 10);
    if (Number.isFinite(maxFeeNum) && maxFeeNum > 0 && l.sessionFeeInr > maxFeeNum) {
      return false;
    }
    const q = searchLawyer.trim().toLowerCase();
    if (q) {
      const hay = `${l.fullName} ${l.specialty} ${l.officeCity ?? ""} ${l.caseCategories.join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  function resetIntake() {
    setStage("theory");
    setTheoryInput("");
    setDescription("");
    setCategory("");
    setSelectedLawyer(null);
    setExpandedLawyerId(null);
    setQuestions([]);
    setQuestionIdx(0);
    setAnswerInput("");
    setAnswers([]);
    setAttachments([]);
    setSubmitError(null);
    setSubmittedCaseRef(null);
  }

  function handleTheorySubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = theoryInput.trim();
    if (trimmed.length < 10) {
      setSubmitError("Please write a short summary (at least 10 characters).");
      return;
    }
    setSubmitError(null);
    const detected = detectCaseCategory(trimmed);
    setDescription(trimmed);
    setCategory(detected);
    setStage("lawyers");
  }

  function handleSelectLawyer(lawyer: PublicVerifiedLawyer | null) {
    setSelectedLawyer(lawyer);
    const qs = getFollowUpQuestions(category);
    setQuestions(qs);
    setQuestionIdx(0);
    setAnswers([]);
    setStage("questions");
  }

  function handleAnswerSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = answerInput.trim();
    if (!trimmed) return;
    const currentQ = questions[questionIdx];
    const nextAnswers = [...answers, { question: currentQ, answer: trimmed }];
    setAnswers(nextAnswers);
    setAnswerInput("");
    if (questionIdx + 1 < questions.length) {
      setQuestionIdx((i) => i + 1);
    } else {
      setStage("review");
    }
  }

  function handleAttachFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setSubmitError(null);

    const added: PendingAttachment[] = [];
    for (const file of Array.from(files)) {
      if (file.size > 5 * 1024 * 1024) {
        setSubmitError(`${file.name} exceeds the 5 MB limit.`);
        continue;
      }
      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        title: file.name,
        typeLabel: file.name.split(".").pop()?.toUpperCase() || "FILE",
        sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      });
    }
    setAttachments((prev) => [...prev, ...added]);
    e.target.value = "";
  }

  async function handleConfirmSubmit() {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const shortTitle =
        description.length > 56 ? `${description.slice(0, 56)}...` : description;
      const formData = new FormData();
      formData.set(
        "payload",
        JSON.stringify({
          title: shortTitle,
          description,
          category,
          selectedLawyerProfileId: selectedLawyer?.id ?? null,
          answers,
        })
      );
      for (const att of attachments) {
        formData.append("files", att.file);
      }

      const res = await fetch("/api/user/cases", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error ?? "Failed to submit case.");
        return;
      }

      const created = data.caseItem as ClientCaseRecord;
      setCases((prev) => [created, ...prev]);
      setSelectedCaseId(created.id);
      setSubmittedCaseRef(created.caseRef);
      setStage("submitted");
    } catch {
      setSubmitError("Network error submitting your case.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAppointSubmit(e: FormEvent) {
    e.preventDefault();
    if (!appointLawyer || appointBusy) return;
    setAppointErr(null);

    if (appointTitle.trim().length < 3) {
      setAppointErr("Enter a clear case title (at least 3 characters).");
      return;
    }
    if (appointDesc.trim().length < 10) {
      setAppointErr("Describe your problem in at least 10 characters.");
      return;
    }

    setAppointBusy(true);
    try {
      const formData = new FormData();
      formData.set(
        "payload",
        JSON.stringify({
          title: appointTitle.trim(),
          description: appointDesc.trim(),
          category: appointCategory,
          selectedLawyerProfileId: appointLawyer.id,
          answers: [],
        })
      );
      for (const file of appointFiles) {
        formData.append("files", file);
      }

      const res = await fetch("/api/user/cases", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setAppointErr(data.error ?? "Failed to appoint advocate.");
        return;
      }

      const created = data.caseItem as ClientCaseRecord;
      setCases((prev) => [created, ...prev]);
      setSelectedCaseId(created.id);
      setAppointLawyer(null);
      setAppointTitle("");
      setAppointDesc("");
      setAppointFiles([]);
      router.push(`/user/cases/${created.id}`);
    } catch {
      setAppointErr("Network error creating consultation case.");
    } finally {
      setAppointBusy(false);
    }
  }

  async function handleExtraCaseUpload(e: ChangeEvent<HTMLInputElement>, caseId: string) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || uploadingExtra) return;
    setUploadingExtra(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch(`/api/user/cases/${caseId}/documents`, {
        method: "POST",
        body: fd,
      });
      if (res.ok) {
        const refreshed = await fetch(`/api/user/cases/${caseId}`);
        if (refreshed.ok) {
          const data = await refreshed.json();
          if (data.caseItem) {
            setCases((prev) =>
              prev.map((c) => (c.id === caseId ? data.caseItem : c))
            );
          }
        }
      }
    } finally {
      setUploadingExtra(false);
    }
  }

  async function handleSendDirectMessage(e: FormEvent, caseId: string) {
    e.preventDefault();
    const trimmed = dmInput.trim();
    if (!trimmed || sendingDm) return;
    setSendingDm(true);
    try {
      const res = await fetch(`/api/user/cases/${caseId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmed }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setCases((prev) =>
          prev.map((c) =>
            c.id === caseId ? { ...c, messages: [...c.messages, data.message] } : c
          )
        );
        setDmInput("");
      }
    } finally {
      setSendingDm(false);
    }
  }

  async function handleAppointmentAction(
    caseId: string,
    appointmentId: string,
    status: "Confirmed" | "Reschedule Requested"
  ) {
    const res = await fetch(
      `/api/user/cases/${caseId}/appointments/${appointmentId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }
    );
    const data = await res.json();
    if (res.ok && Array.isArray(data.appointments)) {
      setCases((prev) =>
        prev.map((c) =>
          c.id === caseId ? { ...c, appointments: data.appointments } : c
        )
      );
    }
  }

  const activeCase = cases.find((c) => c.id === selectedCaseId) ?? null;

  // Live 8s sync for selected case updates (lawyer replies, hearings, court orders, appointments)
  useEffect(() => {
    if (!selectedCaseId || activeTab !== "cases") return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/user/cases/${selectedCaseId}`);
        if (!res.ok) return;
        const data = (await res.json()) as { caseItem?: ClientCaseRecord };
        if (data.caseItem) {
          setCases((prev) =>
            prev.map((c) => (c.id === selectedCaseId ? data.caseItem! : c))
          );
        }
      } catch {
        // Silent transient polling guard
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [selectedCaseId, activeTab]);

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-offwhite lg:overflow-hidden">
      <PortalHeader
        portalLabel="Client Portal"
        authenticatedUser={user.fullName || user.email}
        barEnrollmentNumber={user.fullName ? user.email : null}
        avatarUrl={user.avatarUrl}
      />

      {/* Sub-header Navigation Strip */}
      <div className="border-b border-border-warm bg-surface-white px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab("new");
              if (stage === "submitted") resetIntake();
            }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "new"
                ? "bg-ink-brown text-offwhite"
                : "bg-beige text-ink-brown hover:bg-beige-dark"
            }`}
          >
            + New Case
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("cases")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "cases"
                ? "bg-ink-brown text-offwhite"
                : "bg-beige text-ink-brown hover:bg-beige-dark"
            }`}
          >
            My Cases ({cases.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("advocates")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "advocates"
                ? "bg-ink-brown text-offwhite"
                : "bg-beige text-ink-brown hover:bg-beige-dark"
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            Find Advocates ({verifiedLawyers.length})
          </button>

          <Link
            href="/user/ask-ai"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-beige text-ink-brown hover:bg-beige-dark transition-colors border border-border-warm"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Ask AI
          </Link>
        </div>

        <span className="text-xs text-ink-muted">
          Signed in as <strong className="text-ink-black">{user.email}</strong>
        </span>
      </div>

      {activeTab === "advocates" ? (
        /* VERIFIED ADVOCATES DIRECTORY WITH STATE, COURT, CATEGORY & FEE FILTERS */
        <main className="flex-1 overflow-y-auto px-6 py-8">
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold text-ink-black">
                  Find &amp; Appoint a Verified Advocate
                </h1>
                <p className="text-sm text-ink-muted mt-0.5">
                  Showing only Bar-verified advocates approved for client consultation.
                </p>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                {filteredLawyers.length} Verified Active
              </span>
            </div>

            {/* Filter Bar */}
            <div className="rounded-xl border border-border-warm bg-surface-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-muted" />
                <input
                  type="text"
                  value={searchLawyer}
                  onChange={(e) => setSearchLawyer(e.target.value)}
                  placeholder="Search name, city, skill..."
                  className="w-full rounded-lg border border-border-warm bg-offwhite pl-8 pr-3 py-2 text-xs text-ink-black"
                />
              </div>

              <select
                value={filterState}
                onChange={(e) => setFilterState(e.target.value)}
                aria-label="Filter by State"
                className="rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black"
              >
                <option value="All">All States</option>
                {PREFERRED_STATE_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={filterCourt}
                onChange={(e) => setFilterCourt(e.target.value)}
                aria-label="Filter by Court Level"
                className="rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black"
              >
                <option value="All">All Court Levels</option>
                {COURT_LEVEL_TIERS.map((tier) => (
                  <option key={tier} value={tier}>
                    {tier}
                  </option>
                ))}
              </select>

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                aria-label="Filter by Case Category"
                className="rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black"
              >
                <option value="All">All Case Categories</option>
                {CASE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <input
                type="number"
                min={0}
                value={filterMaxFee}
                onChange={(e) => setFilterMaxFee(e.target.value)}
                placeholder="Max fee (₹) e.g. 3000"
                className="rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black"
              />
            </div>

            {filteredLawyers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-warm bg-surface-white p-10 text-center text-sm text-ink-muted">
                No verified advocates match the current filters. Try clearing a filter or submit to the intake desk under <strong>+ New Case</strong>.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredLawyers.map((lawyer) => (
                  <div
                    key={lawyer.id}
                    className="rounded-xl border border-border-warm bg-surface-white p-5 flex flex-col justify-between shadow-sm space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-base font-semibold text-ink-black">
                            {lawyer.fullName}
                          </h2>
                          <p className="text-xs text-ink-muted mt-0.5">
                            {lawyer.specialty}
                          </p>
                        </div>
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-medium text-emerald-800">
                          ★ {lawyer.rating.toFixed(1)}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {lawyer.caseCategories.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-beige px-2 py-0.5 text-[11px] font-medium text-ink-brown"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      <div className="space-y-1.5 border-t border-border-warm pt-3 text-xs">
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Session Fee</span>
                          <span className="font-mono font-semibold text-ink-black">
                            ₹{lawyer.sessionFeeInr.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Experience</span>
                          <span className="font-medium text-ink-black">
                            {lawyer.experienceYears} Years
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-muted">Courts</span>
                          <span className="font-medium text-ink-black truncate max-w-[160px]">
                            {lawyer.courtLevels.join(", ")}
                          </span>
                        </div>
                        {lawyer.officeCity && (
                          <div className="flex items-center justify-between">
                            <span className="text-ink-muted">Chamber</span>
                            <span className="inline-flex items-center gap-1 font-medium text-ink-black">
                              <MapPin className="h-3 w-3 text-ink-brown" />
                              {lawyer.officeCity}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setAppointLawyer(lawyer);
                        setAppointCategory(lawyer.caseCategories[0] || CASE_CATEGORIES[0]);
                        setAppointErr(null);
                      }}
                      className="w-full rounded-lg bg-ink-brown px-4 py-2.5 text-xs font-semibold text-offwhite hover:bg-accent-brown-hover transition-colors"
                    >
                      Consult / Appoint Lawyer
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      ) : activeTab === "cases" ? (
        <main className="flex-1 overflow-y-auto px-6 py-8">
          <div className="max-w-5xl mx-auto space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold text-ink-black">Your Cases</h1>
                <p className="text-sm text-ink-muted mt-0.5">
                  Matters, documents, court updates, and direct counsel threads.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetIntake();
                  setActiveTab("new");
                }}
                className="px-4 py-2 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover transition-colors"
              >
                + Start New Case
              </button>
            </div>

            {cases.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-warm bg-surface-white p-12 text-center space-y-3">
                <h2 className="text-base font-semibold text-ink-black">
                  No cases created yet
                </h2>
                <p className="text-sm text-ink-muted max-w-md mx-auto">
                  Start your first case or appoint a verified advocate to open a synchronized case room.
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab("new")}
                    className="px-5 py-2.5 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover"
                  >
                    + New Case
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("advocates")}
                    className="px-5 py-2.5 rounded-lg border border-border-warm bg-surface-white text-ink-brown text-xs font-medium hover:bg-beige"
                  >
                    Browse Advocates
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {cases.map((item) => (
                    <div
                      key={item.id}
                      onClick={() =>
                        setSelectedCaseId(selectedCaseId === item.id ? null : item.id)
                      }
                      className={`rounded-xl border bg-surface-white p-5 shadow-sm flex flex-col justify-between cursor-pointer transition-all ${
                        selectedCaseId === item.id
                          ? "border-ink-brown ring-1 ring-ink-brown"
                          : "border-border-warm hover:border-ink-brown/60"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <ClientCaseStatusBadge status={item.status} />
                          <span className="text-xs text-ink-muted">
                            {formatTabularDate(item.receivedAt)}
                          </span>
                        </div>
                        <div className="text-xs font-medium uppercase tracking-wider text-ink-muted mb-1">
                          {item.category}
                        </div>
                        <h2 className="text-base font-semibold text-ink-black mb-1.5 line-clamp-2">
                          {item.title}
                        </h2>
                        <p className="text-xs text-ink-muted leading-relaxed line-clamp-3">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-5 pt-3.5 border-t border-border-warm flex items-center justify-between text-xs font-medium text-ink-brown">
                        <span>{item.caseRef}</span>
                        <Link
                          href={`/user/cases/${item.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-ink-brown hover:underline"
                        >
                          Open Room
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>

                {activeCase && (
                  <div className="rounded-xl border border-border-warm bg-surface-white p-6 space-y-6 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-warm pb-4">
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          {activeCase.category} · {activeCase.caseRef}
                        </span>
                        <h3 className="text-lg font-semibold text-ink-black mt-0.5">
                          {activeCase.title}
                        </h3>
                        <p className="text-xs text-ink-muted mt-1">
                          {activeCase.assignedLawyer
                            ? `Assigned Counsel: ${activeCase.assignedLawyer.fullName} (${activeCase.assignedLawyer.barEnrollmentNumber})`
                            : "Assigned Counsel: Pending Counsel Assignment"}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <ClientCaseStatusBadge status={activeCase.status} />
                        <Link
                          href={`/user/cases/${activeCase.id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-ink-brown px-3.5 py-2 text-xs font-semibold text-offwhite hover:bg-accent-brown-hover"
                        >
                          Open Full 3-Pane Case Room
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>

                    {/* Visual Progress Tracker */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { label: "Submitted", done: true },
                        {
                          label: "Counsel Review",
                          done:
                            activeCase.status !== "new_inquiry" ||
                            Boolean(activeCase.assignedLawyer),
                        },
                        {
                          label: "Consultation",
                          done: activeCase.appointments.length > 0,
                        },
                        { label: "Resolved", done: activeCase.status === "closed" },
                      ].map((step, i) => (
                        <div
                          key={step.label}
                          className={`rounded-lg border px-3 py-2 text-xs flex items-center gap-2 ${
                            step.done
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800 font-medium"
                              : "border-border-warm bg-offwhite text-ink-muted"
                          }`}
                        >
                          <span
                            className={`h-4 w-4 shrink-0 rounded-full text-[10px] font-semibold flex items-center justify-center ${
                              step.done
                                ? "bg-emerald-600 text-white"
                                : "bg-beige text-ink-muted"
                            }`}
                          >
                            {step.done ? "✓" : i + 1}
                          </span>
                          <span>{step.label}</span>
                        </div>
                      ))}
                    </div>

                    {activeCase.answers.length > 0 && (
                      <div className="rounded-lg border border-border-warm bg-offwhite p-4 space-y-2">
                        <div className="text-xs font-semibold text-ink-brown">
                          Submitted Answers
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {activeCase.answers.map((qa, i) => (
                            <div
                              key={i}
                              className="rounded-lg border border-border-warm bg-surface-white p-3 text-xs space-y-1"
                            >
                              <div className="font-medium text-ink-black">
                                {qa.question}
                              </div>
                              <div className="text-ink-muted">{qa.answer}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Uploaded Documents + Additional Upload */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <h4 className="text-xs font-semibold text-ink-black">
                          Uploaded Documents ({activeCase.documents.length})
                        </h4>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            disabled={uploadingExtra}
                            onClick={() => extraFileRef.current?.click()}
                            className="inline-flex items-center gap-1 rounded-md border border-border-warm bg-beige px-2.5 py-1 text-[11px] font-medium text-ink-brown hover:bg-beige-dark"
                          >
                            <Upload className="h-3 w-3" />
                            {uploadingExtra ? "Uploading..." : "Add File"}
                          </button>
                          <input
                            ref={extraFileRef}
                            type="file"
                            accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,.txt,.md,.csv"
                            className="hidden"
                            onChange={(e) => void handleExtraCaseUpload(e, activeCase.id)}
                          />
                          <Link
                            href="/user/ask-ai"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-brown hover:underline"
                          >
                            <Sparkles className="h-3 w-3" />
                            Ask AI about documents →
                          </Link>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {activeCase.documents.map((doc) => (
                          <a
                            key={doc.id}
                            href={`/api/user/cases/${activeCase.id}/documents/${doc.id}/file`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 rounded-lg border border-border-warm bg-offwhite px-3.5 py-2.5 text-xs hover:bg-beige transition-colors"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <FileText className="h-4 w-4 shrink-0 text-ink-brown" />
                              <span className="font-medium text-ink-black truncate">
                                {doc.title}
                              </span>
                            </div>
                            <span className="shrink-0 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">
                              {doc.extractionStatus}
                            </span>
                          </a>
                        ))}
                      </div>
                    </div>

                    {/* Synced Appointments + Hearings + Court Results */}
                    {activeCase.appointments.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold text-ink-black">
                          Scheduled Appointments
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {activeCase.appointments.map((appt) => (
                            <div
                              key={appt.id}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 space-y-2"
                            >
                              <div className="flex items-center justify-between font-semibold">
                                <span className="inline-flex items-center gap-1.5">
                                  <CalendarClock className="h-3.5 w-3.5" />
                                  {appt.title}
                                </span>
                                <span className="uppercase text-[10px]">
                                  {appt.status}
                                </span>
                              </div>
                              <div>
                                {formatTabularDate(appt.date)} · {appt.timeSlot} ({appt.mode})
                              </div>
                              {appt.notes && (
                                <div className="opacity-80">{appt.notes}</div>
                              )}
                              {appt.status === "Proposed" && (
                                <div className="flex gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleAppointmentAction(
                                        activeCase.id,
                                        appt.id,
                                        "Confirmed"
                                      )
                                    }
                                    className="rounded bg-ink-brown px-2.5 py-1 text-[11px] font-medium text-offwhite"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleAppointmentAction(
                                        activeCase.id,
                                        appt.id,
                                        "Reschedule Requested"
                                      )
                                    }
                                    className="rounded border border-emerald-300 bg-surface-white px-2.5 py-1 text-[11px] font-medium text-emerald-900"
                                  >
                                    Request Reschedule
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {(activeCase.hearings.length > 0 || activeCase.results.length > 0) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {activeCase.hearings.length > 0 && (
                          <div className="space-y-2">
                            <h4 className="text-xs font-semibold text-ink-black">
                              Court Hearings
                            </h4>
                            {activeCase.hearings.map((h) => (
                              <div
                                key={h.id}
                                className="rounded-lg border border-border-warm bg-offwhite p-3 text-xs space-y-1"
                              >
                                <div className="font-mono font-semibold text-ink-black">
                                  {formatTabularDate(h.date)} · {h.time}
                                </div>
                                <div className="font-medium text-ink-brown">{h.stage}</div>
                                <div className="text-ink-muted">
                                  {h.courtRoom} · {h.bench}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {activeCase.results.length > 0 && (
                          <div className="space-y-2">
                            <h4 className="text-xs font-semibold text-ink-black">
                              Court Orders &amp; Results
                            </h4>
                            {activeCase.results.map((r) => (
                              <div
                                key={r.id}
                                className="rounded-lg border border-border-warm bg-offwhite p-3 text-xs space-y-1"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="inline-flex items-center gap-1 font-semibold text-ink-black">
                                    <Gavel className="h-3.5 w-3.5 text-ink-brown" />
                                    {r.orderTitle}
                                  </span>
                                  <span className="font-mono text-[10px] text-emerald-800">
                                    {r.outcome}
                                  </span>
                                </div>
                                <p className="text-ink-muted">{r.summary}</p>
                                <a
                                  href={`/api/user/cases/${activeCase.id}/results/${r.id}/download`}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-brown hover:underline"
                                >
                                  <Download className="h-3 w-3" />
                                  Download Order Copy
                                </a>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                      <h4 className="text-sm font-semibold text-ink-black mb-3">
                        Messages with Lawyer
                      </h4>
                      <div className="space-y-2.5 max-h-64 overflow-y-auto mb-3">
                        {activeCase.messages.length === 0 ? (
                          <p className="text-xs text-ink-muted">No messages yet.</p>
                        ) : (
                          activeCase.messages.map((dm) => (
                            <div
                              key={dm.id}
                              className={`rounded-lg p-3 text-xs ${
                                dm.sender === "client"
                                  ? "bg-ink-brown text-offwhite ml-8"
                                  : "bg-offwhite border border-border-warm text-ink-black mr-8"
                              }`}
                            >
                              <div className="opacity-75 text-[10px] mb-1">
                                {dm.sender === "client" ? "You" : dm.senderName} ·{" "}
                                {formatTimeShort(dm.createdAt)}
                              </div>
                              {dm.deletedForEveryone ? (
                                <span className="italic opacity-75">Message deleted</span>
                              ) : (
                                dm.body
                              )}
                            </div>
                          ))
                        )}
                      </div>

                      <form
                        onSubmit={(e) => handleSendDirectMessage(e, activeCase.id)}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={dmInput}
                          onChange={(e) => setDmInput(e.target.value)}
                          placeholder="Write to your lawyer..."
                          className="flex-1 rounded-lg border border-border-warm bg-offwhite px-3.5 py-2 text-xs text-ink-black"
                        />
                        <button
                          type="submit"
                          disabled={sendingDm || !dmInput.trim()}
                          className="px-4 py-2 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover disabled:opacity-50"
                        >
                          {sendingDm ? "Sending..." : "Send"}
                        </button>
                      </form>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      ) : (
        /* + New Case Guided Intake + Right Resources Panel */
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          <section className="flex-1 flex flex-col bg-offwhite overflow-hidden">
            <div className="flex-1 overflow-y-auto p-6 sm:p-8">
              <div className="max-w-3xl mx-auto space-y-6">
                {stage === "theory" && (
                  <div className="py-12 text-center space-y-3">
                    <div className="w-12 h-12 rounded-xl bg-beige border border-border-warm text-ink-brown flex items-center justify-center mx-auto font-serif font-bold text-xl">
                      L
                    </div>
                    <h2 className="text-2xl font-semibold text-ink-black">
                      Enter the basic theory of your case.
                    </h2>
                    <p className="text-sm text-ink-muted max-w-lg mx-auto">
                      Describe what happened in plain language. Attach relevant contracts, notices, or evidence in the Resources panel.
                    </p>
                  </div>
                )}

                {stage !== "theory" && (
                  <div className="rounded-xl border border-border-warm bg-surface-white p-5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                        Your Case Theory
                      </span>
                      <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-beige text-ink-brown border border-border-warm">
                        {category}
                      </span>
                    </div>
                    <p className="text-sm text-ink-black leading-relaxed">
                      {description}
                    </p>
                  </div>
                )}

                {stage === "lawyers" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-ink-black">
                          Recommended Attorneys for {category}
                        </h3>
                        <p className="text-xs text-ink-muted mt-0.5">
                          Select a verified advocate to continue with follow-up intake questions.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectLawyer(null)}
                        className="rounded-lg border border-border-warm bg-surface-white px-3 py-1.5 text-xs font-medium text-ink-brown hover:bg-beige"
                      >
                        Or Submit to Intake Desk Queue →
                      </button>
                    </div>

                    {verifiedLawyers.length === 0 ? (
                      <div className="rounded-xl border border-border-warm bg-surface-white p-6 space-y-3">
                        <p className="text-sm text-ink-black font-medium">
                          Platform Legal Intake Desk
                        </p>
                        <p className="text-xs text-ink-muted">
                          Submit your case to the verified counsel queue and an active advocate will pick it up.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleSelectLawyer(null)}
                          className="px-4 py-2 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover"
                        >
                          Continue to Questions →
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {verifiedLawyers.map((lawyer) => {
                          const isExpanded = expandedLawyerId === lawyer.id;
                          return (
                            <div
                              key={lawyer.id}
                              className="rounded-xl border border-border-warm bg-surface-white p-5 flex flex-col justify-between shadow-sm space-y-4"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <h4 className="text-sm font-semibold text-ink-black">
                                      {lawyer.fullName}
                                    </h4>
                                    <p className="text-xs text-ink-muted mt-0.5">
                                      {lawyer.specialty}
                                    </p>
                                  </div>
                                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                                    Verified
                                  </span>
                                </div>

                                <div className="mt-3 space-y-1.5 text-xs border-t border-border-warm pt-3">
                                  <div className="flex justify-between">
                                    <span className="text-ink-muted">Fee:</span>
                                    <span className="font-medium text-ink-black">
                                      ₹{lawyer.sessionFeeInr.toLocaleString("en-IN")} / session
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-ink-muted">Experience:</span>
                                    <span className="font-medium text-ink-black">
                                      {lawyer.experienceYears} yrs
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-ink-muted">Bar ID:</span>
                                    <span className="font-mono text-[11px] text-ink-black">
                                      {lawyer.barEnrollmentNumber}
                                    </span>
                                  </div>
                                </div>

                                {isExpanded && (
                                  <div className="mt-3 space-y-1 text-xs text-ink-muted leading-relaxed bg-offwhite p-2.5 rounded-lg border border-border-warm">
                                    {lawyer.bio && <p>{lawyer.bio}</p>}
                                    <p className="font-mono text-[10px] text-ink-brown">
                                      {lawyer.courtLevels.join(" · ")}
                                    </p>
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-col gap-2 pt-2 border-t border-border-warm">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedLawyerId(isExpanded ? null : lawyer.id)
                                  }
                                  className="w-full py-1.5 rounded-lg border border-border-warm text-xs font-medium text-ink-brown hover:bg-beige"
                                >
                                  {isExpanded ? "Hide Details" : "View Profile"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSelectLawyer(lawyer)}
                                  className="w-full py-2 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover"
                                >
                                  Select Lawyer →
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {stage === "questions" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>
                        Question {questionIdx + 1} of {questions.length}
                      </span>
                      <span>
                        {selectedLawyer ? selectedLawyer.fullName : "Counsel Intake Desk"}
                      </span>
                    </div>

                    {answers.map((qa, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-border-warm bg-surface-white p-4 space-y-1 text-xs"
                      >
                        <div className="font-medium text-ink-black">{qa.question}</div>
                        <div className="text-ink-muted">{qa.answer}</div>
                      </div>
                    ))}

                    <div className="rounded-xl border border-ink-brown/40 bg-surface-white p-5">
                      <div className="text-xs font-medium uppercase tracking-wider text-ink-muted mb-1">
                        Follow-up Question
                      </div>
                      <div className="text-sm font-semibold text-ink-black">
                        {questions[questionIdx]}
                      </div>
                    </div>
                  </div>
                )}

                {stage === "review" && (
                  <div className="rounded-xl border border-border-warm bg-surface-white p-6 space-y-4">
                    <h3 className="text-base font-semibold text-ink-black">
                      Review Before Submitting
                    </h3>
                    <div className="text-xs space-y-2 text-ink-black">
                      <div>
                        <span className="text-ink-muted">Category:</span>{" "}
                        <strong>{category}</strong>
                      </div>
                      <div>
                        <span className="text-ink-muted">Advocate:</span>{" "}
                        <strong>
                          {selectedLawyer ? selectedLawyer.fullName : "Intake Desk Queue"}
                        </strong>
                      </div>
                      <div>
                        <span className="text-ink-muted">Answers:</span> {answers.length} recorded
                      </div>
                      <div>
                        <span className="text-ink-muted">Attached Files:</span>{" "}
                        {attachments.length} file(s)
                      </div>
                    </div>

                    {submitError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {submitError}
                      </div>
                    )}

                    <div className="flex items-center gap-3 pt-2">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleConfirmSubmit}
                        className="px-5 py-2.5 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover disabled:opacity-50"
                      >
                        {submitting ? "Submitting..." : "Submit Case"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setStage("questions")}
                        className="px-4 py-2.5 rounded-lg border border-border-warm text-xs font-medium text-ink-brown hover:bg-beige"
                      >
                        Back
                      </button>
                    </div>
                  </div>
                )}

                {stage === "submitted" && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 space-y-4">
                    <div className="text-emerald-800 font-semibold text-base">
                      ✓ Case Submitted ({submittedCaseRef})
                    </div>
                    <p className="text-sm text-emerald-900">
                      Your matter and {attachments.length} uploaded file(s) are now active under your account with automatic Gemini case synthesis.
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {selectedCaseId && (
                        <Link
                          href={`/user/cases/${selectedCaseId}`}
                          className="px-4 py-2 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover"
                        >
                          Open 3-Pane Case Room →
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab("cases")}
                        className="px-4 py-2 rounded-lg border border-border-warm bg-surface-white text-ink-brown text-xs font-medium hover:bg-beige"
                      >
                        View in My Cases
                      </button>
                      <button
                        type="button"
                        onClick={resetIntake}
                        className="px-4 py-2 rounded-lg border border-border-warm bg-surface-white text-ink-brown text-xs font-medium hover:bg-beige"
                      >
                        Start Another Case
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {(stage === "theory" || stage === "questions") && (
              <div className="p-4 sm:p-5 border-t border-border-warm bg-surface-white shrink-0">
                {submitError && (
                  <div className="max-w-3xl mx-auto mb-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {submitError}
                  </div>
                )}
                <form
                  onSubmit={
                    stage === "theory" ? handleTheorySubmit : handleAnswerSubmit
                  }
                  className="max-w-3xl mx-auto flex items-center gap-3"
                >
                  <input
                    key={stage === "theory" ? "intake-theory" : `intake-q-${questionIdx}`}
                    type="text"
                    value={stage === "theory" ? theoryInput : answerInput}
                    onChange={(e) =>
                      stage === "theory"
                        ? setTheoryInput(e.target.value)
                        : setAnswerInput(e.target.value)
                    }
                    placeholder={
                      stage === "theory"
                        ? "Enter the basic theory of your case..."
                        : "Type your answer..."
                    }
                    className="flex-1 rounded-lg border border-border-warm bg-offwhite px-4 py-3 text-sm text-ink-black placeholder:text-ink-muted"
                  />
                  <button
                    type="submit"
                    className="px-5 py-3 rounded-lg bg-ink-brown text-offwhite text-sm font-medium hover:bg-accent-brown-hover shrink-0"
                  >
                    {stage === "theory"
                      ? "Analyze Case"
                      : questionIdx + 1 === questions.length
                      ? "Review"
                      : "Next"}
                  </button>
                </form>
              </div>
            )}
          </section>

          {/* Right Resources Panel */}
          <aside className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-border-warm bg-surface-white flex flex-col shrink-0">
            <div className="px-5 py-4 border-b border-border-warm flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink-black">Resources</h3>
              <span className="text-xs px-2 py-0.5 rounded bg-beige text-ink-brown font-medium">
                {attachments.length}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {attachments.length === 0 ? (
                <p className="text-xs text-ink-muted text-center py-6">
                  Attach PDF, DOCX, JPG, PNG, or TXT files.
                </p>
              ) : (
                attachments.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-lg border border-border-warm bg-offwhite p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-ink-black truncate">
                        {att.title}
                      </div>
                      <div className="text-[11px] text-ink-muted mt-0.5">
                        {att.typeLabel} · {att.sizeLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                      }
                      aria-label={`Remove ${att.title}`}
                      className="p-1 text-ink-muted hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-border-warm">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,.txt,.md,.csv"
                onChange={handleAttachFiles}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg border border-border-warm bg-beige text-ink-brown text-xs font-medium hover:bg-beige-dark transition-colors"
              >
                <Paperclip className="h-3.5 w-3.5" />
                + Attach Documents
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Consult / Appoint Lawyer Modal */}
      {appointLawyer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14110f]/45 backdrop-blur-md p-4"
          onClick={() => setAppointLawyer(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Consult or Appoint Advocate"
            className="w-full max-w-xl rounded-2xl border border-border-warm bg-surface-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-warm bg-offwhite px-6 py-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  CONSULT &amp; APPOINT ADVOCATE
                </span>
                <h2 className="text-base font-semibold text-ink-black mt-0.5">
                  {appointLawyer.fullName} ({appointLawyer.barEnrollmentNumber})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAppointLawyer(null)}
                aria-label="Close appointment modal"
                className="rounded-lg border border-border-warm bg-surface-white p-1.5 text-ink-muted hover:text-ink-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleAppointSubmit(e)} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-black">
                    Case Title
                  </label>
                  <input
                    type="text"
                    required
                    value={appointTitle}
                    onChange={(e) => setAppointTitle(e.target.value)}
                    placeholder="e.g. Unpaid Commercial Lease Deposit"
                    className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-black">
                    Case Category
                  </label>
                  <select
                    value={appointCategory}
                    onChange={(e) => setAppointCategory(e.target.value)}
                    className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black"
                  >
                    {CASE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-black">
                  Brief Problem Description
                </label>
                <textarea
                  rows={4}
                  required
                  value={appointDesc}
                  onChange={(e) => setAppointDesc(e.target.value)}
                  placeholder="Describe facts, dates, opposite party, and relief sought..."
                  className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs leading-relaxed text-ink-black"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-black">
                  Initial Document Upload (PDF, DOCX, JPG, PNG, TXT)
                </label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,.txt,.md,.csv"
                  onChange={(e) => {
                    const selected = Array.from(e.target.files ?? []).filter(
                      (f) => f.size <= 5 * 1024 * 1024
                    );
                    setAppointFiles(selected);
                  }}
                  className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black"
                />
                {appointFiles.length > 0 && (
                  <p className="mt-1 font-mono text-[11px] text-ink-muted">
                    {appointFiles.map((f) => f.name).join(", ")}
                  </p>
                )}
              </div>

              {appointErr && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {appointErr}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAppointLawyer(null)}
                  className="rounded-lg border border-border-warm bg-surface-white px-4 py-2 text-xs font-medium text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={appointBusy}
                  className="rounded-lg bg-ink-brown px-5 py-2 text-xs font-semibold text-offwhite hover:bg-accent-brown-hover disabled:opacity-50"
                >
                  {appointBusy
                    ? "Creating Case & Synthesizing..."
                    : "Appoint Lawyer & Open Case Room"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
