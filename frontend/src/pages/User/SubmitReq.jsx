import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lightbulb, Mail, Sparkles, SendHorizontal } from "lucide-react";
import { UserShell } from "@/components/layout/AppShell";
import { Alert, Button, Card, PageHeader } from "@/components/ui";
import api from "@/api/axios";
import { useAuth } from "../../context/AuthContext";
import { clearDraftRequest, readDraftRequest } from "@/lib/draftRequest";

const TIPS = ["What were you trying to do?", "What happened instead?", "Where is it (room, system, page)?", "Any deadline we should know?"];

export default function SubmitReq() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const email = user?.email || "";
  const [issue, setIssue] = useState(readDraftRequest);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (loading) return;
    setError("");

    if (!issue.trim()) {
      setError("Please describe your issue.");
      return;
    }

    try {
      setLoading(true);
      const res = await api.post("/tickets/drafts", { email, issue });
      setIssue("");
      clearDraftRequest();
      navigate("/confirmation", { state: { trackingId: res.data.ticket._id } });
    } catch (err) {
      console.error(err);
      setError("Failed to submit ticket. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const chars = issue.trim().length;
  const quality = chars === 0 ? 0 : chars < 40 ? 1 : chars < 120 ? 2 : 3;
  const qualityLabel = ["", "Add a bit more detail", "Good. Add specifics like a room or system if you can", "That's plenty of detail"][quality];

  return (
    <UserShell wide>
      <PageHeader title="What's going on?" description="Write it the way you'd explain it to a colleague. AI turns it into a ticket for an admin to check." />

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <form onSubmit={handleSubmit}>
          <Card className="overflow-hidden focus-within:ring-2 focus-within:ring-brand-500">
            <div className="flex items-center gap-2 border-b border-ink-100 px-5 py-3 text-sm text-ink-500">
              <Mail className="size-4" />
              Replies go to <span className="font-medium text-ink-800">{email}</span>
            </div>
            <textarea
              value={issue}
              onChange={(e) => setIssue(e.target.value)}
              onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && handleSubmit()}
              placeholder="e.g. The Wi-Fi on the 3rd floor of the engineering building keeps dropping every few minutes since Monday. It happens on both my laptop and phone…"
              autoFocus
              className="block min-h-[280px] w-full resize-y px-5 py-4 text-[16px] leading-relaxed placeholder:text-ink-400 focus:outline-none"
            />
            <div className="flex flex-col gap-3 border-t border-ink-100 bg-ink-50/60 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex gap-1">
                  {[1, 2, 3].map((i) => (
                    <span key={i} className={`h-1 w-6 rounded-full transition-colors ${quality >= i ? "bg-brand-500" : "bg-ink-200"}`} />
                  ))}
                </div>
                <span className="text-xs text-ink-500">{qualityLabel || `${chars} characters`}</span>
              </div>
              <Button type="submit" loading={loading} disabled={!chars}>
                {!loading && <SendHorizontal className="size-4" />}
                Submit request
              </Button>
            </div>
          </Card>
          {loading && (
            <p role="status" className="mt-4 text-sm text-ink-600">
              The AI is writing your ticket. This can take a minute or two, so please keep this page open.
            </p>
          )}
          {error && <Alert className="mt-4">{error}</Alert>}
        </form>

        <aside className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Lightbulb className="size-4 text-amber-500" /> Helpful things to mention
            </div>
            <ul className="mt-3 space-y-2">
              {TIPS.map((tip) => (
                <li key={tip} className="flex gap-2 text-sm text-ink-600">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-ink-300" />
                  {tip}
                </li>
              ))}
            </ul>
          </Card>
          <div className="px-1">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-ink-900">
              <Sparkles className="size-4 text-violet-600" /> What happens next
            </div>
            <p className="mt-1.5 text-[14px] leading-relaxed text-ink-600">
              You'll get a tracking ID by email right away. An admin reviews the AI-drafted ticket, then assigns it to the right person.
            </p>
          </div>
        </aside>
      </div>
    </UserShell>
  );
}
