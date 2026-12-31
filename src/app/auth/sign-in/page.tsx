"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import { Mail, Lock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { getSupabaseStatus } from "@/lib/supabase/status";
import { signIn } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const status = getSupabaseStatus();
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!status.configured) {
      setError("Authentication requires configuration. Set the Supabase environment variables.");
      return;
    }
    setLoading(true);
    try {
      const { error: err } = await signIn(email, password);
      if (err) {
        setError(err);
        return;
      }
      router.replace("/dashboard");
    } catch {
      setError("Sign in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-body flex items-center justify-center px-6">
      <Card className="w-full max-w-md p-8">
        <div className="flex items-center gap-2 mb-6">
          <div className="h-7 w-7 rounded bg-primary" />
          <span className="font-semibold tracking-tight text-dark">BriefReady</span>
        </div>
        <h1 className="text-2xl font-bold text-dark mb-1">Sign in</h1>
        <p className="text-sm text-muted-foreground mb-6">Access your workspace</p>

        {error && (
          <div className="mb-4 p-3 rounded-md border border-destructive/20 bg-destructive/5 text-sm text-destructive">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            leftIcon={<Mail className="h-4 w-4" />}
          />
          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leftIcon={<Lock className="h-4 w-4" />}
          />
          <Button type="submit" className="w-full" disabled={loading || !status.configured}>
            {loading ? "Signing in…" : "Sign in"} <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-body">
          Don&apos;t have an account?{" "}
          <Link href="/auth/sign-up" className="text-primary hover:underline font-medium">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}
