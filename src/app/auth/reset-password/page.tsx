"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Mail, Lock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { resetPassword } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { error: err } = await resetPassword(email);
      if (err) {
        setError(err);
        return;
      }
      setSent(true);
    } catch {
      setError("Password reset failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="min-h-screen bg-background text-body flex items-center justify-center px-6">
        <Card className="w-full max-w-md p-8 text-center">
          <div className="h-8 w-8 rounded bg-mint text-dark flex items-center justify-center mx-auto mb-4">
            <Mail className="h-4 w-4" />
          </div>
          <h1 className="text-2xl font-bold text-dark mb-2">Reset link sent</h1>
          <p className="text-sm text-body mb-6">
            Check your email for a link to reset your password.
          </p>
          <Link href="/auth/sign-in" className="text-primary hover:underline font-medium">
            Back to sign in
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-body flex items-center justify-center px-6">
      <Card className="w-full max-w-md p-8">
        <div className="flex items-center gap-2 mb-6">
          <div className="h-7 w-7 rounded bg-primary" />
          <span className="font-semibold tracking-tight text-dark">BriefReady</span>
        </div>
        <h1 className="text-2xl font-bold text-dark mb-1">Reset your password</h1>
        <p className="text-sm text-muted-foreground mb-6">Enter your email and we&rsquo;ll send a reset link.</p>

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
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Sending…" : "Send reset link"} <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-body">
          Remember your password?{" "}
          <Link href="/auth/sign-in" className="text-primary hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
