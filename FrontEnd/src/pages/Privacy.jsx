import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function Privacy() {
  return (
    <div className="min-h-screen bg-slate-50 py-12 px-6">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-100 shadow-sm p-8 md:p-12">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-slate-500 hover:text-indigo-600 font-bold text-sm mb-8"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Scholiva
        </Link>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Privacy Policy</h1>
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mt-2">
          Last updated: December 2026
        </p>

        <div className="mt-8 space-y-6 text-sm text-slate-600 leading-relaxed font-medium">
          <section>
            <h2 className="text-base font-black text-slate-900 mb-1">What we collect</h2>
            <p>
              Account details you provide (name, email address, hashed password, role,
              profile information and links you add), the classrooms you join, the quizzes
              and posts you create, and messages you send to other users.
            </p>
          </section>
          <section>
            <h2 className="text-base font-black text-slate-900 mb-1">How we use it</h2>
            <p>
              To operate your account, deliver quizzes and classroom features, show your
              profile and content to people you share it with, and keep the service safe
              (including reviewing reports you submit). Passwords are stored only as bcrypt
              hashes. We do not sell personal data.
            </p>
          </section>
          <section>
            <h2 className="text-base font-black text-slate-900 mb-1">Analytics</h2>
            <p>
              Microsoft Clarity is loaded only if you accept analytics. It records
              anonymised usage such as page navigation and clicks. Sign-in, quiz, messaging
              and settings screens are masked. You can decline or clear your choice by
              clearing site data in your browser.
            </p>
          </section>
          <section>
            <h2 className="text-base font-black text-slate-900 mb-1">Your choices</h2>
            <p>
              You can edit your profile at any time, block other users from your profile
              page, and report content that breaks community rules. To request a copy of
              your data or deletion of your account, contact the Scholiva team using the
              contact details on the project repository.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
