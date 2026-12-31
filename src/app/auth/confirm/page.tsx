"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { Mail, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function ConfirmPage() {
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const params = new URLSearchParams(window.location.search);
      const tokenHash = params.get("token_hash") ?? "";
      const type = (params.get("type") ?? "signup") as "signup" | "email" | "phone" | "recovery" | "invite";
      const next = params.get("next") ?? "/auth/sign-in";

      const supabase = getSupabaseClient();
      if (!supabase) {
        if (!cancelled) {
          setStatus("error");
          setMessage("Supabase is not configured.");
        }
        return;
      }

      try {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type,
        });
        if (cancelled) return;
        if (error) {
          setStatus("error");
          setMessage("Confirmation link is invalid or has expired.");
        } else {
          setStatus("success");
          setMessage("Your email has been confirmed. You can now sign in.");
          // Small delay to let user read, then redirect
          setTimeout(() => {
            if (!cancelled) window.location.href = next;
          }, 1500);
        }
      } catch {
        if (!cancelled) {
          setStatus("error");
          setMessage("Confirmation failed. Please try again.");
        }
      }
    })();
return () => { cancelled = true; };
}, []);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-background text-body flex items-center justify-center px-6">
        <Card className="w-full max-w-md p-8 text-center">
          <p className="text-sm text-muted-foreground">Verifying your email&hellip;</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-body flex items-center justify-center px-6">
      <Card className="w-full max-w-md p-8 text-center">
        <div className={`h-8 w-8 rounded flex items-center justify-center mx-auto mb-4 ${status === "success" ? "bg-mint text-dark" : "bg-destructive/10 text-destructive"}`}>
          {status === "success" ? <Mail className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
        </div>
        <h1 className="text-2xl font-bold text-dark mb-2">
          {status === "success" ? "Email confirmed" : "Confirmation failed"}
        </h1>
        <p className="text-sm text-body mb-6">{message}</p>
        <Link href="/auth/sign-in" className="text-primary hover:underline font-medium">
          Sign in
        </Link>
      </Card>
    </div>
  );
}
