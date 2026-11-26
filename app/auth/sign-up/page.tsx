import { SignUpForm } from "@/components/sign-up-form";
import { Shield, Sparkles, CheckCircle2, Building2 } from "lucide-react";
import Link from "next/link";

export default function SignUpPage() {
  return (
    <div className="flex min-h-svh">
      {/* Left branding panel */}
      <div className="hidden md:flex md:w-1/2 bg-gradient-to-br from-blue-600 via-indigo-700 to-indigo-900 text-white flex-col justify-between p-12 relative overflow-hidden">
        {/* Ambient background glow decoration */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />

        {/* Top brand */}
        <Link href="/" className="flex items-center gap-2.5 z-10 w-fit">
          <div className="p-2 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
            <Shield className="h-6 w-6 text-white" />
          </div>
          <span className="font-bold text-xl tracking-tight">CIVICLINK AI</span>
        </Link>

        {/* Center hero copy */}
        <div className="z-10 max-w-md my-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-medium text-blue-100 mb-6">
            <Sparkles className="h-3.5 w-3.5 text-blue-200" /> Join the civic revolution
          </div>
          <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-4 leading-tight">
            Connect. Report. Resolve.
          </h1>
          <p className="text-xl text-blue-100 text-left max-w-md leading-relaxed mb-8">
            Create your account to start reporting issues or managing civic responses in your area.
          </p>

          <div className="space-y-3">
            <div className="flex items-center gap-3 text-sm text-blue-100/90 bg-white/5 p-3.5 rounded-xl border border-white/10 backdrop-blur-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
              <span>For Citizens: Faster resolutions with automated routing</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-blue-100/90 bg-white/5 p-3.5 rounded-xl border border-white/10 backdrop-blur-sm">
              <Building2 className="h-5 w-5 text-indigo-300 shrink-0" />
              <span>For Officials: Centralized incident dashboard &amp; verification</span>
            </div>
          </div>
        </div>

        {/* Bottom footer text */}
        <div className="z-10 text-xs text-blue-200/60">
          &copy; 2026 CIVICLINK AI. All rights reserved.
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 items-center justify-center p-6 md:p-12 bg-background">
        <div className="w-full max-w-md">
          <SignUpForm />
        </div>
      </div>
    </div>
  );
}
