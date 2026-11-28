import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("Verifying your email address...");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Verification token is missing.");
      return;
    }

    fetch(`${API_BASE}/api/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.message || "Email verification failed.");
        }
        setStatus("success");
        setMessage(data.message || "Your email has been verified!");
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err.message || "Verification link is invalid or expired.");
      });
  }, [token]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full bg-white border border-stone-200 rounded-xl p-8 text-center shadow-sm">
        {status === "loading" && (
          <Loader2 className="w-12 h-12 text-stone-700 animate-spin mx-auto mb-4" />
        )}
        {status === "success" && (
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-4" />
        )}
        {status === "error" && (
          <XCircle className="w-12 h-12 text-rose-600 mx-auto mb-4" />
        )}
        <h1 className="font-serif text-2xl font-medium text-stone-900 mb-2">
          Email Verification
        </h1>
        <p className="text-sm text-stone-600 mb-6">{message}</p>
        <div className="flex items-center justify-center gap-3">
          <Link
            to="/login"
            className="px-5 py-2.5 bg-stone-900 text-white text-sm font-medium rounded-lg hover:bg-stone-800 transition-colors"
          >
            Sign In
          </Link>
          <Link
            to="/products"
            className="px-5 py-2.5 border border-stone-300 text-stone-700 text-sm font-medium rounded-lg hover:bg-stone-50 transition-colors"
          >
            Browse Store
          </Link>
        </div>
      </div>
    </div>
  );
}
