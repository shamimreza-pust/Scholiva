import { useEffect, useState } from "react";
import {
  analyticsEnabled,
  getAnalyticsConsent,
  loadAnalytics,
  setAnalyticsConsent,
} from "../utils/analytics";

export default function ConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!analyticsEnabled) return;
    const stored = getAnalyticsConsent();
    if (stored === "granted") loadAnalytics();
    else if (stored !== "denied") setVisible(true);
  }, []);

  if (!visible) return null;

  const decide = (value) => {
    setAnalyticsConsent(value);
    setVisible(false);
    if (value === "granted") loadAnalytics();
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Analytics consent"
      className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-[100] bg-white border border-slate-200 rounded-2xl shadow-2xl p-5"
    >
      <p className="text-sm font-black text-slate-900">Help us improve Scholiva</p>
      <p className="text-xs text-slate-500 font-medium mt-1 leading-relaxed">
        With your permission we use Microsoft Clarity to understand how the app is
        used. Quiz, message, sign-in and settings screens are masked.
        See our{" "}
        <a href="/privacy" className="text-indigo-600 font-bold hover:underline">
          Privacy Policy
        </a>
        .
      </p>
      <div className="flex gap-2 mt-4">
        <button
          type="button"
          onClick={() => decide("granted")}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black hover:bg-indigo-700"
        >
          Allow analytics
        </button>
        <button
          type="button"
          onClick={() => decide("denied")}
          className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-black hover:bg-slate-200"
        >
          Decline
        </button>
      </div>
    </div>
  );
}
