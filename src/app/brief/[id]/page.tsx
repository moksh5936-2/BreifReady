"use client";

import * as React from "react";
import { useState } from "react";
import { Copy, ArrowRight, Edit2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useProjectStore } from "@/store/projectStore";
import { RequirementClassification } from "@/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

const SECTIONS: Array<{ key: string; title: string }> = [
  { key: "overview", title: "Project overview" },
  { key: "deliverables", title: "Confirmed deliverables" },
  { key: "requirements", title: "Functional requirements" },
  { key: "nonfunctional", title: "Non-functional requirements" },
  { key: "client", title: "Client responsibilities" },
  { key: "developer", title: "Developer responsibilities" },
  { key: "exclusions", title: "Explicit exclusions" },
  { key: "constraints", title: "Delivery constraints" },
  { key: "decisions", title: "Outstanding decisions" },
  { key: "questions", title: "Clarification questions" },
  { key: "readiness", title: "Readiness assessment" },
  { key: "checklist", title: "Deliverables checklist" },
];

const TO_BE_CONFIRMED = "To be confirmed";

export default function BriefEditorPage() {
  const project = useProjectStore((s) => s.project);
  const setBrief = useProjectStore((s) => s.setBrief);
  const classifyRequirement = useProjectStore((s) => s.classifyRequirement);
  const removeRequirement = useProjectStore((s) => s.removeRequirement);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [sectionValue, setSectionValue] = useState("");

  const approved = project.requirements.filter((r) => r.approved && r.classification === "CONFIRMED");

  function sectionContent(key: string): string {
    switch (key) {
      case "overview":
        return [
          project.name || "Untitled project",
          project.category ? `Category: ${project.category}` : "",
          "",
          "Client request:",
          project.clientRequest || TO_BE_CONFIRMED,
        ].filter(Boolean).join("\n");
      case "deliverables":
        return approved.length
          ? approved.map((r) => `• ${r.title}`).join("\n")
          : TO_BE_CONFIRMED;
case "requirements": {
  const features = approved.filter((r) => r.category === "FEATURE");
  return features.length
    ? features.map((r) => `• ${r.title}`).join("\n")
    : TO_BE_CONFIRMED;
}
case "nonfunctional": {
  const nonfunctional = project.requirements.filter(
    (r) => r.category === "NON_FUNCTIONAL" || r.category === "CONSTRAINT",
  );
  return nonfunctional.length
    ? nonfunctional.map((r) => `• ${r.title}`).join("\n")
    : TO_BE_CONFIRMED;
}
      case "client":
        return [
          "• Provide content (text, images) as needed.",
          "• Supply feedback on deliverables in a timely manner.",
        ].join("\n");
      case "developer":
        return approved.map((r) => `• Deliver ${r.title.toLowerCase()}`).join("\n") || TO_BE_CONFIRMED;
      case "exclusions": {
        const excluded = project.requirements.filter((r) => r.disposition === "EXCLUDED");
        return excluded.length
          ? excluded.map((r) => `• ${r.title}`).join("\n")
          : "None explicitly stated.";
      }
case "constraints": {
  const deadlines = project.requirements.filter((r) => r.semanticDecisionKey === "delivery.deadline");
  return deadlines.length
    ? deadlines.map((r) => `• ${r.title}${r.description ? ` — ${r.description}` : ""}`).join("\n")
    : TO_BE_CONFIRMED;
}
      case "decisions":
        return project.questions.filter((q) => !q.answered).length
          ? project.questions.filter((q) => !q.answered).map((q) => `• ${q.text}`).join("\n")
          : "All decisions resolved.";
      case "questions":
        return project.questions.filter((q) => !q.answered).length
          ? project.questions.filter((q) => !q.answered).map((q) => `• ${q.text}`).join("\n")
          : "None outstanding.";
      case "readiness":
        return [
          `Status: ${project.readiness.state.replace(/_/g, " ")}`,
          `Score: ${project.readiness.score}`,
          ...project.readiness.blockers.map((b) => `• Blocker: ${b}`),
          ...project.readiness.factors.map((f) => `• Factor: ${f}`),
        ].filter(Boolean).join("\n");
      case "checklist":
        return approved.map((r) => `• [ ] ${r.title}`).join("\n") || "No approved deliverables.";
      default:
        return "";
    }
  }

  function copyText(text: string) {
    navigator.clipboard.writeText(text);
  }

  return (
    <div className="min-h-screen bg-background text-body">
      <nav className="sticky top-0 z-40 border-b border-input bg-surface px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <Link href={`/workspace/${project.id ? project.id : encodeURIComponent(project.name.toLowerCase().replace(/\s+/g, "-"))}`} className="flex items-center gap-2 no-print">
            <ArrowRight className="h-5 w-5" />
            <span className="text-sm font-medium text-body">Back to workspace</span>
          </Link>
          <Button className="ml-auto no-print" onClick={() => window.print()}>
            Print brief
          </Button>
          <Button className="ml-auto" onClick={() => {
            const full = SECTIONS.map((s) => `# ${s.title}\n${sectionContent(s.key)}\n`).join("\n");
            navigator.clipboard.writeText(full);
          }}>
            Copy brief
          </Button>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <h1 className="text-3xl font-bold text-dark mb-2">Project brief</h1>
        <p className="text-body mb-8">Generated from approved project state. Tentative, missing and excluded items do not appear in confirmed deliverables.</p>

        <div className="print-page">
          <h1 className="print-title">{project.name || "Untitled project"}</h1>
          <p className="print-subtitle">{project.clientRequest || "To be confirmed"}</p>
          <hr className="print-divider" />
          {SECTIONS.map((section) => (
            <div key={section.key} className="print-section">
              <h2 className="text-xl font-semibold text-dark mb-2">{section.title}</h2>
              <div className="whitespace-pre-wrap break-words text-sm text-body">{sectionContent(section.key)}</div>
            </div>
          ))}
        </div>

        <div className="space-y-6">
          {SECTIONS.map((section) => (
            <Card key={section.key} className="p-0 overflow-hidden no-print">
              <div className="border-b border-input bg-background/50 px-5 py-4 flex items-center justify-between">
                <h3 className="font-semibold text-dark">{section.title}</h3>
                <Button variant="ghost" size="sm" onClick={() => copyText(sectionContent(section.key))} title="Copy section">
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <div className="p-5">
                {editingSection === section.key ? (
                  <div className="space-y-3">
                    <Textarea
                      value={sectionValue}
                      onChange={(e) => setSectionValue(e.target.value)}
                      className="min-h-[200px]"
                    />
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => setEditingSection(null)}>Cancel</Button>
                      <Button size="sm" onClick={() => { setBrief(sectionValue); setEditingSection(null); }}>Save</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="whitespace-pre-wrap break-words text-sm text-body">{sectionContent(section.key)}</div>
                    <div className="mt-3 flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => { setSectionValue(sectionContent(section.key)); setEditingSection(section.key); }}>
                        <Edit2 className="h-4 w-4 mr-2" /> Edit
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </Card>
          ))}

          <Card className="p-5">
            <h3 className="font-semibold text-dark mb-3">Requirements</h3>
            <div className="space-y-3">
              {project.requirements.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No requirements.</p>
              ) : (
                project.requirements.map((req) => (
                  <div key={req.id} className="flex items-center justify-between p-3 rounded-lg border border-input bg-surface">
                    <div className="flex-1">
                      <div className="text-sm font-medium text-dark">{req.title}</div>
                      <div className="text-xs text-muted-foreground truncate max-w-[400px]">{req.description}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={req.classification === "CONFIRMED" ? "secondary" : req.classification === "UNCLEAR" ? "default" : "destructive"} className="text-[10px]">
                        {req.classification}
                      </Badge>
                      <select
                        value={req.classification}
                        onChange={(e) => classifyRequirement(req.id, e.target.value as RequirementClassification)}
                        className="h-7 rounded-md border border-input bg-surface px-2 text-[10px] outline-none focus:ring-2 focus:ring-primary"
                      >
                        <option value="CONFIRMED">Confirmed</option>
                        <option value="UNCLEAR">Unclear</option>
                        <option value="MISSING">Missing</option>
                      </select>
                      <input
                        type="checkbox"
                        checked={req.approved}
                        onChange={() => { /* approved handled via toggle in workspace */ }}
                        className="h-3 w-3 rounded border-input"
                        aria-label="Approve requirement"
                        readOnly
                      />
                      <Button variant="outline" size="sm" onClick={() => removeRequirement(req.id)} className="text-destructive hover:bg-destructive/10 p-1.5">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
