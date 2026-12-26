"use client";

import { Suspense, useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import { CheckCircle2, XCircle, Loader2, Phone, User } from "lucide-react";
import { Link } from "@/navigation";
import { quickRespondToOffer } from "@/helper/api/serviceRequestApi";

function RespondContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const action = searchParams.get("action");
  const reason = searchParams.get("reason") || "other";
  const setBusy = searchParams.get("setBusy") === "true";

  const isValidParams = Boolean(
    token && (action === "accept" || action === "decline"),
  );

  const calledRef = useRef(false);

  const [status, setStatus] = useState<"loading" | "success" | "error">(
    isValidParams ? "loading" : "error",
  );
  const [message, setMessage] = useState(
    isValidParams ? "" : "Invalid or incomplete response link.",
  );
  const [clientContact, setClientContact] = useState<{
    name?: string;
    phone?: string;
    preferredMessenger?: string;
  } | null>(null);

  useEffect(() => {
    if (
      !isValidParams ||
      !token ||
      (action !== "accept" && action !== "decline")
    ) {
      return;
    }
    if (calledRef.current) return;
    calledRef.current = true;

    quickRespondToOffer({
      token,
      action,
      reason,
      setBusy,
    })
      .then((data) => {
        setStatus("success");
        setMessage(data.message);
        if (data.clientContact) {
          setClientContact(data.clientContact);
        }
      })
      .catch((err: unknown) => {
        setStatus("error");
        if (axios.isAxiosError(err)) {
          setMessage(err.response?.data?.message || err.message);
        } else {
          setMessage("Error processing response link");
        }
      });
  }, [isValidParams, token, action, reason, setBusy]);

  return (
    <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-100 p-8 text-center space-y-5">
      {status === "loading" && (
        <>
          <Loader2 size={44} className="animate-spin text-ua-blue mx-auto" />
          <h2 className="text-xl font-black text-slate-900">
            Processing your response...
          </h2>
        </>
      )}

      {status === "success" && (
        <>
          <CheckCircle2 size={48} className="text-emerald-600 mx-auto" />
          <h2 className="text-2xl font-black text-slate-900">{message}</h2>

          {clientContact && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-left space-y-2 text-sm">
              <p className="font-bold text-emerald-900 flex items-center gap-2">
                <User size={16} />
                <span>{clientContact.name}</span>
              </p>
              <p className="font-black text-lg text-emerald-800 flex items-center gap-2">
                <Phone size={16} />
                <a href={`tel:${clientContact.phone}`} className="underline">
                  {clientContact.phone}
                </a>
              </p>
            </div>
          )}
        </>
      )}

      {status === "error" && (
        <>
          <XCircle size={48} className="text-red-600 mx-auto" />
          <h2 className="text-xl font-black text-slate-900">{message}</h2>
        </>
      )}

      <Link
        href="/masters"
        className="inline-block mt-4 px-6 py-3 bg-ua-blue text-white font-bold rounded-2xl hover:opacity-95 transition"
      >
        Back to UA-Way
      </Link>
    </div>
  );
}

export default function ServiceRequestMagicRespondPage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4 mt-16">
      <Suspense
        fallback={
          <Loader2 size={44} className="animate-spin text-ua-blue mx-auto" />
        }
      >
        <RespondContent />
      </Suspense>
    </div>
  );
}
