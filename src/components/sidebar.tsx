"use client";

import * as React from "react";
import { ChevronLeft, LayoutDashboard, Link2, LogOut, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useProjectStore } from "@/store/projectStore";

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
}

export function Sidebar({ collapsed, setCollapsed }: SidebarProps) {
  const { user, isGuest, signOut } = useProjectStore((s) => ({
    user: s.user,
    isGuest: s.isGuest,
    signOut: s.signOut,
  }));

  async function handleSignOut() {
    await signOut();
  }

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-input bg-surface shadow-sm transition-all duration-300",
        collapsed ? "w-16 -translate-x-full md:-translate-x-0" : "w-64 md:translate-x-0"
      )}
    >
      <div className="flex items-center justify-between h-14 border-b border-input px-4 shrink-0">
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="h-6 w-6 rounded bg-primary"></div>
          {!collapsed && (
            <span className="font-semibold tracking-tight text-dark">BriefReady</span>
          )}
        </div>
        <button
          aria-label="Toggle sidebar"
          className="rounded-md p-2 text-muted-foreground hover:bg-lavender md:hidden"
          onClick={() => setCollapsed(true)}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <a
          href="/dashboard"
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            "bg-primary text-surface"
          )}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span className="hidden sm:block">Dashboard</span>
        </a>
        <a
          href="/new"
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            "text-body hover:bg-lavender hover:text-dark"
          )}
        >
          <Link2 className="h-5 w-5" />
          <span className="hidden sm:block">New project</span>
        </a>
      </nav>

      <div className="border-t border-input pt-4 px-3">
        <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
          <div className="h-2 w-2 rounded-full bg-mint" />
          <span>{isGuest ? "Guest session" : "Signed in"}</span>
        </div>
        {user && !collapsed && (
          <div className="px-3 py-2">
            <div className="flex items-center gap-2 mb-2 text-sm text-body truncate">
              <User className="h-4 w-4 text-muted-foreground" />
              <span className="truncate">{user.email}</span>
            </div>
          </div>
        )}
        <div className="px-3">
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-body transition-colors hover:bg-lavender hover:text-dark"
          >
            <LogOut className="h-4 w-4" />
            <span>{isGuest ? "Account" : "Sign out"}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
