import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { download, planToCsv, planToJson, openPrint } from "../export.js";
import { cloudEnabled } from "../api.js";
import FindGuest from "./FindGuest.jsx";

export const shareUrl = (planId, guestId) => {
  const u = new URL(window.location.href);
  u.search = "";
  u.hash = "";
  u.searchParams.set("plan", planId);
  if (guestId) u.searchParams.set("guest", guestId);
  return u.toString();
};

export default function ExportTab({ s, a }) {
  const { setup, plan, planId } = s;
  const [guestId, setGuestId] = useState("");
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState("");
  const seated = setup.guests.filter((g) => plan && plan[g.id]);
  const link = planId ? shareUrl(planId, guestId) : "";

  useEffect(() => {
    let alive = true;
    if (!link) return setQr("");
    QRCode.toDataURL(link, { margin: 1, width: 220 }).then((u) => alive && setQr(u)).catch(() => alive && setQr(""));
    return () => {
      alive = false;
    };
  }, [link]);

  if (!plan) return <p className="muted">Run the solver first. Then you can print the chart, export the plan and share a link.</p>;

  return (
    <div>
      <FindGuest setup={setup} plan={plan} onSelect={a.select} />

      <div className="box">
        <h3>Day-of printouts</h3>
        <div className="row">
          <button className="btn primary" onClick={() => (openPrint(setup, plan, "Seating chart") ? setNote("") : setNote("Your browser blocked the print window. Allow pop-ups for this page and try again."))}>
            Print chart and table cards
          </button>
        </div>
        <p className="muted small">Opens a print page with the top-down chart, one card per table and an A to Z guest index. Choose "Save as PDF" in the print dialog for a PDF.</p>
        {note && <p className="note">{note}</p>}
        <div className="row">
          <button className="btn" onClick={() => download("seating-plan.csv", planToCsv(setup, plan), "text/csv")}>Download CSV</button>
          <button className="btn" onClick={() => download("seating-plan.json", planToJson(setup, plan, planId), "application/json")}>Download JSON</button>
        </div>
      </div>

      <div className="box">
        <h3>Share and find-my-table</h3>
        {!cloudEnabled && <p className="note">Share links need the AWS backend. Set VITE_API_URL (see lambda/DEPLOY_AWS.md) and run the solver again.</p>}
        {cloudEnabled && !planId && <p className="note">This plan was solved in the browser, so there is nothing saved to share. Run the solver again once the API is reachable.</p>}
        {planId && (
          <>
            <label className="field">Guest for the QR code
              <select value={guestId} onChange={(e) => setGuestId(e.target.value)}>
                <option value="">Whole chart (anyone can search)</option>
                {seated.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
            <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Share link" />
            <div className="row">
              <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ } }}>
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
            {qr && <img className="qr" src={qr} alt="QR code for the share link" width="160" height="160" />}
            <p className="muted small">The link opens a phone-friendly 2D chart. With a guest chosen it highlights that guest's table. Anyone with the link can see the guest names.</p>
          </>
        )}
      </div>
    </div>
  );
}
