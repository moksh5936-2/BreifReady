"use client";

import * as React from "react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { LayoutDashboard, List, GitBranch, MessageCircle, GitCompare, FileText, Maximize2, Play, RefreshCw, Save, Clock, AlertTriangle } from "lucide-react";
import Link from "next/link";
import { useProjectStore } from "@/store/projectStore";
import { Requirement, RequirementClassification } from "@/types";
import { semanticLabel } from "@/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const TABS = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "requirements", label: "Requirements", icon: List },
  { key: "dependencies", label: "Dependencies", icon: GitBranch },
  { key: "clarifications", label: "Clarifications", icon: MessageCircle },
  { key: "scope-changes", label: "Scope changes", icon: GitCompare },
  { key: "brief", label: "Project brief", icon: FileText },
];

const CLASS_LABELS: Record<string, string> = {
  CONFIRMED: "Confirmed",
  UNCLEAR: "Unclear",
  MISSING: "Missing",
};

const CLASS_VARIANT: Record<string, string> = {
  CONFIRMED: "secondary",
  UNCLEAR: "default",
  MISSING: "destructive",
};

export default function WorkspacePage({ params }: { params: { id: string } }) {
const router = useRouter();
const project = useProjectStore((s) => s.project);
const analysisResult = useProjectStore((s) => s.analysisResult);
const runAnalysis = useProjectStore((s) => s.runAnalysis);
const applyAnalysis = useProjectStore((s) => s.applyAnalysis);
const analysisMode = useProjectStore((s) => s.analysisMode);
const setAnalysisMode = useProjectStore((s) => s.setAnalysisMode);
const analysisLoading = useProjectStore((s) => s.analysisLoading);
const answerQuestion = useProjectStore((s) => s.answerQuestion);
const saveProject = useProjectStore((s) => s.saveProject);
const loadProject = useProjectStore((s) => s.loadProject);
const { user, isGuest } = useProjectStore((s) => ({ user: s.user, isGuest: s.isGuest }));
const [tab, setTab] = useState<string>("overview");
const [answerValues, setAnswerValues] = useState<Record<string, string>>({});
const [editingId, setEditingId] = useState<string | null>(null);
const [editTitle, setEditTitle] = useState("");
const [editDesc, setEditDesc] = useState("");
const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "unsaved" | null>(null);
const [loaded, setLoaded] = useState(false);

useEffect(() => {
if (!user || !params.id) return;
let cancelled = false;
loadProject(params.id)
.then(() => { if (!cancelled) setSaveStatus("saved"); })
.catch(() => { if (!cancelled) setSaveStatus(null); })
.finally(() => { if (!cancelled) setLoaded(true); });
return () => { cancelled = true; };
}, [user, params.id, loaded, loadProject]);

async function handleSave() {
if (!user) return;
setSaveStatus("saving");
try {
await saveProject();
setSaveStatus("saved");
} catch {
setSaveStatus(null);
}
}

function handleRunAnalysis() {
runAnalysis(analysisMode);
const result = useProjectStore.getState().analysisResult;
if (result) {
applyAnalysis(result);
if (user) handleSave();
}
}

const addRequirement = useProjectStore((s) => s.addRequirement);
const updateRequirement = useProjectStore((s) => s.updateRequirement);
const removeRequirement = useProjectStore((s) => s.removeRequirement);
const classifyRequirement = useProjectStore((s) => s.classifyRequirement);
const toggleEssential = useProjectStore((s) => s.toggleEssential);
const toggleApproved = useProjectStore((s) => s.toggleApproved);

const confirmed = project.requirements.filter((r) => r.classification === "CONFIRMED");
  const unclear = project.requirements.filter((r) => r.classification === "UNCLEAR");
  const missing = project.requirements.filter((r) => r.classification === "MISSING");

  function startEdit(req: (typeof project.requirements)[number]) {
    setEditingId(req.id);
    setEditTitle(req.title);
    setEditDesc(req.description);
  }

  function saveEdit() {
    if (!editingId) return;
    updateRequirement(editingId, { title: editTitle, description: editDesc });
setEditingId(null);
}

return (
    <div className="min-h-screen bg-background text-body">
      <header className="border-b border-input bg-surface sticky top-0 z-20 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="rounded-md p-2 text-muted-foreground hover:bg-lavender">
              <LayoutDashboard className="h-5 w-5" />
            </Link>
<div>
<div className="font-semibold text-dark">{project.name || "Untitled project"}</div>
<div className="text-xs text-muted-foreground">
{project.category ? `${project.category} · ` : ""}{isGuest ? "Guest session" : "Signed in"}
</div>
</div>
</div>
<div className="hidden md:flex items-center gap-2 border border-input rounded-lg overflow-hidden">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors ${
                  tab === t.key
                    ? "bg-primary text-surface"
                    : "text-body hover:bg-lavender hover:text-dark"
                }`}
              >
                <t.icon className="h-4 w-4" />
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleRunAnalysis} disabled={analysisLoading}>
              {analysisLoading ? "Analyzing…" : <><Play className="h-4 w-4 mr-2" /> Analyze request</>}
            </Button>
            <Button variant="outline" size="sm" onClick={() => addRequirement({ title: "", description: "", category: "General", classification: "UNCLEAR", disposition: "UNDECIDED", originalQuote: null, sourceReference: null, essential: false, approved: false, origin: "manual", semanticDecisionKey: null })} disabled={analysisLoading}>
              <List className="h-4 w-4 mr-2" /> Add requirement
            </Button>
<Badge variant="secondary" className="text-[10px]">
{analysisMode === "ai-assisted" ? "AI-assisted (Gemini)" : "Local analysis"}
</Badge>
{user && (
<Badge variant={saveStatus === "saved" ? "secondary" : saveStatus === "saving" ? "default" : "destructive"} className="text-[10px]">
{saveStatus === "saved" ? "Saved" : saveStatus === "saving" ? "Saving…" : "Unsaved"}
</Badge>
)}
<Button variant="outline" size="sm" onClick={handleSave} disabled={!user || saveStatus === "saving"} className="hidden sm:flex">
<Save className="h-4 w-4 mr-2" /> Save
</Button>
</div>
</div>
</header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left section */}
          <div className="lg:col-span-3 space-y-6">
            <Card className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-5 w-5 rounded bg-primary" />
                <h3 className="font-semibold text-dark">Client request</h3>
              </div>
              <div className="text-sm text-body whitespace-pre-wrap text-muted-foreground">
                {project.clientRequest || "No request entered yet."}
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-5 w-5 rounded bg-mint text-dark text-[10px] flex items-center justify-center">E</div>
                <h3 className="font-semibold text-dark">Source evidence</h3>
              </div>
              <div className="text-sm text-body text-muted-foreground">
                {project.evidence.length ? (
                  project.evidence.map((e) => (
                    <div key={e.id} className="mb-3 last:mb-0">
                      <p className="text-sm text-body mb-1">{e.text}</p>
                      <p className="text-xs text-muted-foreground">Source: {e.source}</p>
                    </div>
                  ))
                ) : (
                  <span className="italic">No evidence captured yet.</span>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-5 w-5 rounded bg-peach text-dark text-[10px] flex items-center justify-center">C</div>
                <h3 className="font-semibold text-dark">Clarification history</h3>
              </div>
              <div className="text-sm text-body text-muted-foreground">
                {project.questions.length ? (
                  project.questions.map((q) => (
                    <div key={q.id} className="mb-3 last:mb-0">
                      <p className="text-sm text-body">{q.text}</p>
                      {q.answered ? (
                        <p className="text-xs text-muted-foreground mt-1">Answer: {q.answer}</p>
                      ) : (
                        <p className="text-xs text-muted-foreground mt-1">Unanswered</p>
                      )}
                    </div>
                  ))
                ) : (
                  <span className="italic">No clarifications yet.</span>
                )}
              </div>
            </Card>
          </div>

          {/* Centre section */}
          <div className="lg:col-span-6 space-y-6">
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-dark">Requirement editor</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Editable requirement rows. Classifications drive readiness.
                  </p>
                </div>
                <Badge variant={CLASS_VARIANT[project.readiness.state] as "default" | "outline" | "destructive" | "secondary"} className="text-xs">
                  {project.readiness.state.replace(/_/g, " ")}
                </Badge>
              </div>
              {project.requirements.length === 0 ? (
                <div className="text-center py-10 text-body">
                  <p className="text-sm">No requirements yet. Add one above or edit the client request.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {project.requirements.map((req) => (
                    <RequirementRow
                      key={req.id}
                      req={req}
                      isEditing={editingId === req.id}
                      onSave={saveEdit}
                      onEdit={() => startEdit(req)}
                      onRemove={() => removeRequirement(req.id)}
                      onClassify={(c) => classifyRequirement(req.id, c as RequirementClassification)}
                      onToggleEssential={() => toggleEssential(req.id)}
                      onToggleApproved={() => toggleApproved(req.id)}
                      onCancel={() => setEditingId(null)}
                      saveTitle={editTitle}
                      saveDesc={editDesc}
                      setSaveTitle={setEditTitle}
                      setSaveDesc={setEditDesc}
                    />
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h3 className="font-semibold text-dark mb-3">Classification summary</h3>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <SummaryChip label="Confirmed" count={confirmed.length} />
                <SummaryChip label="Unclear" count={unclear.length} />
                <SummaryChip label="Missing" count={missing.length} />
              </div>
            </Card>

            {analysisResult && (
              <Card className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-dark">Analysis results</h3>
                  <Button variant="outline" size="sm" onClick={handleRunAnalysis}>
                    <RefreshCw className="h-4 w-4" /> Re-run
                  </Button>
                </div>
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-dark uppercase tracking-wider mb-1">Dependencies</p>
                    <div className="space-y-2">
                      {analysisResult.dependencies.length ? (
                        analysisResult.dependencies.map((d) => (
                          <div key={d.id} className="p-2 rounded-lg border border-input bg-surface text-sm">
                            <span className="text-muted-foreground">{d.reason}</span>
                          </div>
                        ))
                      ) : (
                        <span className="text-xs italic text-muted-foreground">No dependencies detected.</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-dark uppercase tracking-wider mb-1">Conflicts</p>
                    <div className="space-y-2">
                      {analysisResult.conflicts.length ? (
                        analysisResult.conflicts.map((c) => (
                          <div key={c.id} className="p-2 rounded-lg border border-destructive/20 bg-destructive/5 text-sm">
                            <p className="text-body mb-1">{c.explanation}</p>
                            <p className="text-xs text-muted-foreground">Severity: {c.severity}</p>
                          </div>
                        ))
                      ) : (
                        <span className="text-xs italic text-muted-foreground">No conflicts detected.</span>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            )}
          </div>

          {/* Right section */}
          <div className="lg:col-span-3 space-y-6">
            <Card className="p-5">
              <h3 className="font-semibold text-dark mb-3">Project readiness</h3>
              <div className="mb-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                  <span>Readiness score</span>
                  <span className="font-semibold text-dark">{project.readiness.score}</span>
                </div>
                <div className="w-full bg-input rounded-full h-2">
                  <div className="h-2 rounded-full bg-primary" style={{ width: `${project.readiness.score}%` }} />
                </div>
              </div>
              <p className="text-sm text-body mb-3">{project.readiness.state.replace(/_/g, " ")}</p>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-dark uppercase tracking-wider mb-1">Blockers</p>
                <ul className="text-sm text-body space-y-1">
                  {project.readiness.blockers.length ? (
                    project.readiness.blockers.map((b) => (
                      <li key={b} className="flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded bg-destructive" /> <span>{b}</span>
                      </li>
                    ))
                  ) : (
                    <span className="italic text-muted-foreground">None</span>
                  )}
                </ul>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-dark">Prioritised questions</h3>
                <Button variant="outline" size="sm" onClick={() => setTab("clarifications")}>
                  <Maximize2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-3">
                {project.questions.length ? (
                  project.questions
                    .sort((a, b) => { const o = { high: 3, medium: 2, low: 1 }; return o[b.priority] - o[a.priority]; })
                    .map((q) => (
                      <div key={q.id} className="p-3 rounded-lg border border-input bg-surface">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-body">{q.text}</span>
                          <Badge variant="secondary" className="text-[10px]">{q.priority}</Badge>
                        </div>
                        {q.answered ? (
                          <div className="text-xs text-muted-foreground">Answer: {q.answer}</div>
                        ) : (
                          <div className="mt-2 flex items-center gap-2">
                            <Input
                              value={answerValues[q.id] ?? ""}
                              onChange={(e) => setAnswerValues({ ...answerValues, [q.id]: e.target.value })}
                              placeholder="Type your answer…"
                              className="h-9 flex-1"
                            />
                            <Button size="sm" onClick={() => {
                              const ans = answerValues[q.id];
                              if (!ans) return;
                              answerQuestion(q.id, ans);
                              setAnswerValues({ ...answerValues, [q.id]: "" });
                            }}>
                              Answer
                            </Button>
                          </div>
                        )}
                      </div>
                    ))
                ) : (
                  <span className="text-sm italic text-muted-foreground">No questions yet.</span>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="font-semibold text-dark mb-3">Recommended next action</h3>
              <div className="text-sm text-body mb-4">
                {missing.length > 0
                  ? `Resolve ${missing.length} missing decision${missing.length > 1 ? "s" : ""} before proceeding.`
                  : unclear.length > 0
                  ? `Clarify ${unclear.length} unclear requirement${unclear.length > 1 ? "s" : ""}.`
                  : "Requirements look complete. Generate the project brief."}
              </div>
              <Button
                className="w-full"
onClick={() => {
setTab("brief");
const briefId = project.id ? project.id : encodeURIComponent(project.name.toLowerCase().replace(/\s+/g, "-"));
router.push(`/brief/${briefId}`);
}}
              >
                Open brief editor
              </Button>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

function RequirementRow({
  req,
  isEditing,
  onSave,
  onEdit,
  onRemove,
  onClassify,
  onToggleEssential,
  onToggleApproved,
  onCancel,
  saveTitle,
  saveDesc,
  setSaveTitle,
  setSaveDesc,
}: {
  req: Requirement;
  isEditing: boolean;
  onSave: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onClassify: (c: string) => void;
  onToggleEssential: () => void;
  onToggleApproved: () => void;
  onCancel: () => void;
  saveTitle: string;
  saveDesc: string;
  setSaveTitle: (v: string) => void;
  setSaveDesc: (v: string) => void;
}) {
  if (isEditing) {
    return (
      <div className="p-3 rounded-lg border border-primary bg-primary/5">
        <Input value={saveTitle} onChange={(e) => setSaveTitle(e.target.value)} className="mb-2" />
        <Textarea value={saveDesc} onChange={(e) => setSaveDesc(e.target.value)} className="mb-3" />
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onSave}>Save</Button>
          <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 rounded-lg border border-input bg-surface hover:border-primary/50 transition-colors group">
      <div className="flex items-center justify-between mb-2">
        <Input
          value={semanticLabel(req.semanticDecisionKey, req.title)}
          readOnly
          className="bg-transparent border-none w-full focus:ring-0 text-sm font-medium text-dark"
        />
        <div className="flex items-center gap-1">
          <Badge variant={CLASS_VARIANT[req.classification] as "default" | "outline" | "destructive" | "secondary"} className="text-[10px]">
            {CLASS_LABELS[req.classification] || req.classification}
          </Badge>
          <Badge variant="outline" className="text-[10px]">
            {req.origin === "ai" ? "Gemini" : req.origin === "client" ? "Client" : "Manual"}
          </Badge>
        </div>
      </div>
      <p className="text-sm text-body mb-3 whitespace-pre-wrap">{req.description}</p>
      <div className="flex items-center gap-2 text-xs">
        <label className="flex items-center gap-1 cursor-pointer">
          <input
            type="checkbox"
            checked={req.essential}
            onChange={onToggleEssential}
            className="h-3 w-3 rounded border-input"
          />
          Essential
        </label>
        <label className="flex items-center gap-1 cursor-pointer ml-auto">
          <input
            type="checkbox"
            checked={req.approved}
            onChange={onToggleApproved}
            className="h-3 w-3 rounded border-input"
          />
          Approved
        </label>
      </div>
      <div className="flex gap-1 mt-3">
        <select
          value={req.classification}
          onChange={(e) => onClassify(e.target.value)}
          className="flex-1 h-8 rounded-md border border-input bg-surface px-2 text-xs outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="CONFIRMED">Confirmed</option>
          <option value="UNCLEAR">Unclear</option>
          <option value="MISSING">Missing</option>
        </select>
        <Button variant="outline" size="sm" onClick={onEdit}>
          Edit
        </Button>
        <Button variant="outline" size="sm" onClick={onRemove} className="text-destructive hover:bg-destructive/10">
          Remove
        </Button>
      </div>
    </div>
  );
}

function SummaryChip({ label, count }: { label: string; count: number }) {
  return (
    <div className="p-3 rounded-lg border border-input bg-surface">
      <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
      <div className="text-lg font-bold text-dark">{count}</div>
    </div>
  );
}
