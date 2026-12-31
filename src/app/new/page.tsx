"use client";

import * as React from "react";
import { useState } from "react";
import { Play, Trash2, ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { useProjectStore } from "@/store/projectStore";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";

const EXAMPLE_REQUEST =
  "Build a simple booking page for my salon. Show our services and prices. I'll send the photos. We need it live ASAP. Maybe take deposits later.";

const MAX_CHARS = 5000;

function DetailsStep({
  name,
  setName,
  category,
  setCategory,
  request,
  setRequest,
  onContinue,
}: {
  name: string;
  setName: (v: string) => void;
  category: string;
  setCategory: (v: string) => void;
  request: string;
  setRequest: (v: string) => void;
  onContinue: () => void;
}) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); onContinue(); }} className="space-y-6">
      <Card className="p-6">
        <Input
          label="Project name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Salon booking page"
        />
        <Input
          label="Category (optional)"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="e.g. Hospitality, Web design"
        />
      </Card>

      <Card className="p-6">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-body">Client request</label>
          <Button type="button" variant="outline" size="sm" onClick={() => setRequest(EXAMPLE_REQUEST)}>
            <Play className="h-4 w-4 mr-2" /> Load example
          </Button>
        </div>
        <Textarea
          label=""
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          placeholder="Paste the incomplete client request here…"
        />
        <div className="flex justify-end mt-2">
          <span className="text-xs text-muted-foreground">{request.length} / {MAX_CHARS}</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRequest("")}
          disabled={!request.length}
        >
          <Trash2 className="h-4 w-4 mr-2" /> Clear input
        </Button>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {name.trim() && request.trim() ? "Ready to continue" : "Enter a name and request to continue"}
        </p>
        <Button type="submit" disabled={!name.trim() || !request.trim()} size="lg" className="w-full md:w-auto">
          Continue <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </form>
  );
}

function ModeStep({
  analysisMode,
  setAnalysisMode,
  geminiConfigured,
  onCreate,
  onBack,
  loading,
}: {
  analysisMode: "local" | "ai-assisted";
  setAnalysisMode: (v: "local" | "ai-assisted") => void;
  geminiConfigured: boolean;
  onCreate: (mode: "local" | "ai-assisted") => void;
  onBack: () => void;
  loading: boolean;
}) {
  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-dark">How would you like to analyze?</h2>
            <p className="text-sm text-body mt-1">Your input is kept as entered either way.</p>
          </div>
          <Button variant="outline" size="sm" onClick={onBack}>
            Back
          </Button>
        </div>

        <div className="space-y-3">
          <label className="flex items-center gap-3 cursor-pointer select-none p-3 rounded-lg border border-input bg-surface hover:bg-lavender">
            <input
              type="radio"
              name="mode"
              value="local"
              checked={analysisMode === "local"}
              onChange={() => setAnalysisMode("local")}
              className="appearance-none h-5 w-5 rounded-full border-input border-2 checked:bg-primary checked:border-primary"
            />
            <span className="text-sm font-medium text-body">Local analysis</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer select-none p-3 rounded-lg border border-input bg-surface hover:bg-lavender">
            <input
              type="radio"
              name="mode"
              value="ai-assisted"
              checked={analysisMode === "ai-assisted"}
              onChange={() => setAnalysisMode("ai-assisted")}
              disabled={!geminiConfigured}
              className="appearance-none h-5 w-5 rounded-full border-input border-2 checked:bg-primary checked:border-primary"
            />
            <div className="flex-1">
              <span className="text-sm font-medium text-body">AI-assisted (Gemini)</span>
              {!geminiConfigured && (
                <p className="text-xs text-muted-foreground mt-1">Requires GEMINI_API_KEY configuration.</p>
              )}
            </div>
            <Badge variant={geminiConfigured ? "secondary" : "default"}>
              {geminiConfigured ? "Configured" : "Not configured"}
            </Badge>
          </label>
        </div>

        <Card className="mt-6 p-4 border-l-4 border-peach bg-peach/10">
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-primary mt-0.5" />
            <div className="text-sm text-body">
              <p className="font-medium text-dark">Privacy notice</p>
              <p className="mt-1">
                Local analysis runs entirely in the browser and sends nothing to an external
                service. AI-assisted extraction sends the client request to Google Gemini only
                when you explicitly select this mode. Nothing is stored without your account.
              </p>
            </div>
          </div>
        </Card>

        <Button
          onClick={() => onCreate(analysisMode)}
          size="lg"
          className="w-full"
          disabled={loading || (analysisMode === "ai-assisted" && !geminiConfigured)}
        >
          {loading ? "Analyzing…" : "Create workspace"} <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </Card>
    </div>
  );
}

export default function NewProjectPage() {
  const router = useRouter();
  const runAnalysis = useProjectStore((s) => s.runAnalysis);
  const applyAnalysis = useProjectStore((s) => s.applyAnalysis);
  const analysisResult = useProjectStore((s) => s.analysisResult);
  const analysisLoading = useProjectStore((s) => s.analysisLoading);
  const [step, setStep] = useState<"details" | "mode">("details");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [request, setRequest] = useState("");
  const [analysisMode, setAnalysisMode] = useState<"local" | "ai-assisted">("local");
  const [geminiConfigured, setGeminiConfigured] = useState(false);

  const setProject = useProjectStore((s) => s.setProject);
  const setProjectName = useProjectStore((s) => s.setProjectName);
  const setCategoryStore = useProjectStore((s) => s.setCategory);
  const setClientRequest = useProjectStore((s) => s.setClientRequest);

  React.useEffect(() => {
    fetch("/api/ai-status")
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => setGeminiConfigured(!!data?.configured))
      .catch(() => setGeminiConfigured(false));
  }, []);

  const handleContinue = () => {
    if (!name.trim() || !request.trim()) return;
    setProjectName(name.trim());
    setCategoryStore(category.trim() || null);
    setClientRequest(request);
    setProject({
      id: "",
      name: name.trim(),
      category: category.trim() || null,
      clientRequest: request,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
archived: false,
revision: 1,
ownerId: null,
      requirements: [],
      evidence: [],
      dependencies: [],
      conflicts: [],
      questions: [],
      impacts: [],
      scopeChanges: [],
      readiness: { state: "BLOCKED", score: 0, blockers: [], factors: [] },
      brief: "",
      currentVersionId: null,
    });
    setStep("mode");
  };

  const createProject = async (mode: "local" | "ai-assisted") => {
    if (!name.trim()) return;
    const result = await runAnalysis(mode);
    if (result) applyAnalysis(result);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
    router.push(`/workspace/${slug}`);
  };

  return (
    <div className="min-h-screen bg-background text-body">
      <nav className="sticky top-0 z-40 border-b border-input bg-background/80 backdrop-blur-backdrop px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="h-7 w-7 rounded bg-primary" />
            <span className="font-semibold tracking-tight text-dark">BriefReady</span>
          </Link>
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-6 py-8">
        <h1 className="text-3xl font-bold text-dark mb-2">New project</h1>
        <p className="text-body mb-8">Give your project a name and paste the client request.</p>

        {step === "details" ? (
          <DetailsStep
            name={name}
            setName={setName}
            category={category}
            setCategory={setCategory}
            request={request}
            setRequest={setRequest}
            onContinue={handleContinue}
          />
        ) : (
          <ModeStep
            analysisMode={analysisMode}
            setAnalysisMode={setAnalysisMode}
            geminiConfigured={geminiConfigured}
            onCreate={createProject}
            onBack={() => setStep("details")}
            loading={analysisLoading}
          />
        )}
      </main>
    </div>
  );
}
