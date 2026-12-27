import { useState } from "react";
import api from "../../utils/api";
import { useToast } from "../../context/ToastContext";
import Modal from "./Modal";

const REASONS = [
  { value: "spam", label: "Spam or scam" },
  { value: "harassment", label: "Harassment or bullying" },
  { value: "hate", label: "Hate speech" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "impersonation", label: "Impersonation" },
  { value: "other", label: "Something else" },
];

export default function ReportModal({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetLabel = "this content",
}) {
  const { showToast } = useToast();
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await api.post("/reports", {
        targetType,
        targetId,
        reason,
        details,
      });
      showToast(res.data?.message || "Report submitted", "success");
      setDetails("");
      setReason("spam");
      onClose();
    } catch (err) {
      showToast(err.response?.data?.message || "Could not submit report", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Report content">
      <form onSubmit={submit} className="space-y-5">
        <p className="text-sm text-slate-500 font-medium">
          Tell us what is wrong with <b className="text-slate-800">{targetLabel}</b>. Reports
          are confidential and reviewed by the Scholiva team.
        </p>
        <div className="space-y-2">
          <label htmlFor="report-reason" className="text-xs font-black text-slate-500 uppercase tracking-widest">
            Reason
          </label>
          <select
            id="report-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {REASONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label htmlFor="report-details" className="text-xs font-black text-slate-500 uppercase tracking-widest">
            Details (optional)
          </label>
          <textarea
            id="report-details"
            rows="3"
            maxLength={1000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Anything that helps us understand the issue..."
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 px-4 py-3 rounded-2xl bg-rose-600 text-white text-sm font-black hover:bg-rose-700 disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit report"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-3 rounded-2xl bg-slate-100 text-slate-600 text-sm font-black hover:bg-slate-200"
          >
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
