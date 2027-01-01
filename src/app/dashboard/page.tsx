"use client";

import * as React from "react";
import { useState, useEffect } from "react";
import { Plus, Search, Filter, FolderKanban, Archive, LogOut } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Sidebar } from "@/components/sidebar";
import { useProjectStore } from "@/store/projectStore";
import { listProjects } from "@/lib/supabase/projects";

type ProjectListItem = {
id: string;
name: string;
category: string | null;
archived: boolean;
created_at: string;
updated_at: string;
revision: number;
};

const FILTERS = [
  { label: "All", value: "all" },
  { label: "Active", value: "active" },
  { label: "Archived", value: "archived" },
];

export default function DashboardPage() {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
const [projects, setProjects] = useState<ProjectListItem[]>([]);
  const user = useProjectStore((s) => s.user);
  const isGuest = useProjectStore((s) => s.isGuest);
  const [loading, setLoading] = useState(false);

  

useEffect(() => {
let cancelled = false;
if (!user) {
setTimeout(() => { if (!cancelled) setProjects([]); }, 0);
return;
}
setTimeout(() => { if (!cancelled) setLoading(true); }, 0);
listProjects({ userId: user.id, archived: false })
.then((data) => { if (!cancelled) setProjects(data); })
.catch(() => { if (!cancelled) setProjects([]); })
.finally(() => { if (!cancelled) setLoading(false); });
return () => { cancelled = true; };
}, [user]);

  const visible = projects.filter((p) => {
    const match = query ? p.name.toLowerCase().includes(query.toLowerCase()) : true;
    const archived = filter === "all" ? true : filter === "active" ? !p.archived : p.archived;
    return match && archived;
  });

  const archivedCount = projects.filter((p) => p.archived).length;

  return (
    <div className="min-h-screen bg-background text-body relative">
      <Sidebar
  mobileDrawerOpen={mobileDrawerOpen}
  setMobileDrawerOpen={setMobileDrawerOpen}
  desktopCollapsed={desktopCollapsed}
  setDesktopCollapsed={setDesktopCollapsed} />

      <main className={`md:ml-64 transition-all duration-300 min-h-screen px-6 py-8`}>
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="h-7 w-7 rounded bg-primary" />
                <span className="font-semibold tracking-tight text-dark">BriefReady</span>
              </div>
              <h1 className="text-2xl font-bold text-dark">Dashboard</h1>
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto justify-end">
              <Button size="sm" asChild>
                <Link href="/new">
                  <Plus className="h-4 w-4 mr-2" /> New project
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid md:grid-cols-4 gap-4 mb-8">
            <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} />
            <FilterSelect value={filter} onChange={(e) => setFilter(e.target.value)} />
            {!user && (
              <a href="/auth/sign-in" className="flex items-center gap-2 rounded-lg border border-input bg-surface px-3 py-2 text-sm font-medium text-body transition-colors hover:bg-lavender">
                <LogOut className="h-4 w-4" /> Sign in
              </a>
            )}
            <span className="flex items-center gap-1 px-3 py-2 rounded-lg border border-input bg-surface text-xs text-muted-foreground">
              <span className="h-2 w-2 rounded-full bg-mint" />
              {isGuest ? "Guest" : "Signed in"}
            </span>
          </div>

          <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  filter === f.value
                    ? "bg-primary border-primary text-surface"
                    : "border-input bg-surface text-body hover:bg-lavender"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-dark">Recent projects</h2>
              {archivedCount > 0 && (
                <span className="text-xs text-muted-foreground">{archivedCount} archived</span>
              )}
            </div>
            {!user ? (
              <EmptyState
                icon={<FolderKanban className="h-6 w-6" />}
                title="No projects yet"
                body="Create your first project by pasting a client request. Sign in to save projects."
                actionLabel="Start reviewing"
                actionHref="/new"
              />
            ) : loading ? (
              <Card className="p-10 text-center">
                <span className="text-muted-foreground text-sm">Loading projects…</span>
              </Card>
            ) : visible.length === 0 ? (
              <EmptyState
                icon={<FolderKanban className="h-6 w-6" />}
                title="No projects yet"
                body="Create your first project by pasting a client request."
                actionLabel="Start reviewing"
                actionHref="/new"
              />
            ) : (
              <div className="space-y-2">
                {visible.map((p) => (
                  <ProjectRow key={p.id} project={p} />
                ))}
              </div>
            )}
          </section>

          {user && archivedCount > 0 && (
            <section className="mt-12">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-dark">Archived projects</h2>
              </div>
              <EmptyState
                icon={<Archive className="h-6 w-6" />}
                title="No archived projects"
                body="Archived projects will appear here."
              />
            </section>
          )}
        </div>
      </main>

      {collapsed && (
        <div className="fixed inset-0 z-[50] bg-black/40 backdrop-blur-sm md:hidden" onClick={() => setCollapsed(false)} />
      )}
    </div>
  );
}

function ProjectRow({ project }: { project: ProjectListItem }) {
  return (
    <Link
      href={`/workspace/${project.id}`}
      className="flex items-center justify-between p-3 rounded-lg border border-input bg-surface hover:bg-lavender transition-colors"
    >
      <div className="flex-1">
        <div className="text-sm font-medium text-dark">{project.name}</div>
        <div className="text-xs text-muted-foreground">
          {project.category ? `${project.category} · ` : ""}
          Rev {project.revision}
        </div>
      </div>
      <Badge variant="secondary" className="text-[10px]">
        {new Date(project.updated_at).toLocaleDateString()}
      </Badge>
    </Link>
  );
}

function SearchInput({ value, onChange }: { value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <div className="relative">
      <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
      <Input
        value={value}
        onChange={onChange}
        placeholder="Search projects"
        className="pl-9"
      />
    </div>
  );
}

function FilterSelect({ value, onChange }: { value: string; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void }) {
  return (
    <div className="relative">
      <Filter className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
      <select
        value={value}
        onChange={onChange}
        className="appearance-none h-10 pl-9 pr-8 rounded-md border border-input bg-surface px-3 py-2 text-sm text-body outline-none focus:ring-2 focus:ring-primary"
      >
        {FILTERS.map((f) => (
          <option key={f.value} value={f.value}>
            {f.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  body,
  actionLabel,
  actionHref,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <Card className="p-10 text-center">
      <div className="mx-auto rounded-lg bg-lavender p-3 mb-4 w-fit">{icon}</div>
      <h3 className="text-lg font-semibold text-dark mb-2">{title}</h3>
      <p className="text-body max-w-xs mx-auto mb-4">{body}</p>
      {actionLabel && actionHref && (
        <Button asChild size="sm">
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      )}
    </Card>
  );
}
