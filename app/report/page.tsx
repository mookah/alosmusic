"use client";
import { useState } from "react";
import { auth } from "@/lib/firebase";
import SiteShell from "@/components/Site/SiteShell";
export default function ReportPage() {
  const [reason, setReason] = useState("copyright"),
    [description, setDescription] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <SiteShell title="Content review">
      <form
        className="review-form"
        onSubmit={async (event) => {
          event.preventDefault();
          setMessage("");
          if (!auth.currentUser) {
            setMessage("Sign in before submitting a report.");
            return;
          }
          setBusy(true);
          try {
            const response = await fetch("/api/content-report", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${await auth.currentUser.getIdToken()}`,
              },
              body: JSON.stringify({
                songId: new URLSearchParams(window.location.search).get("song"),
                reason,
                description,
              }),
            });
            const result = await response.json();
            setMessage(
              response.ok
                ? "Report submitted for moderator review."
                : result.error,
            );
          } catch {
            setMessage("Couldn't submit. Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1>Report a release</h1>
        <label>
          Reason
          <select
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          >
            <option value="copyright">Copyright or ownership</option>
            <option value="secular">Non-gospel content</option>
            <option value="quality">Audio quality</option>
          </select>
        </label>
        <label>
          Details
          <textarea
            required
            minLength={10}
            maxLength={4000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <button className="music-primary" disabled={busy}>
          {busy ? "Submitting..." : "Submit report"}
        </button>
        <p role="status">{message}</p>
      </form>
    </SiteShell>
  );
}
