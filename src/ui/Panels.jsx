export function HelpBar({ mode }) {
  return (
    <div className="help">
      {mode === "fps" && <span>WASD walk · mouse look · Esc frees the cursor</span>}
      {mode === "top" && <span>Top view · click a guest</span>}
      {mode === "chart" && <span>2D chart · click a guest</span>}
      <span>T 3D top view</span>
      <span>R run solver</span>
      <span>L next RSVP</span>
      <span>Q clear</span>
    </div>
  );
}

export function GuestCard({ guest, text, tableName, onClose }) {
  if (!guest) return null;
  const tags = [guest.elderly && "elderly", guest.wheelchair && "wheelchair user", guest.child && "child", guest.side && `${guest.side}'s side`, guest.diet === "veg" && "veg", guest.lock && "locked"].filter(Boolean);
  return (
    <div className="guest-card" role="status">
      <button className="close" onClick={onClose} aria-label="Close guest details">×</button>
      <h3>{guest.name}</h3>
      {tags.length > 0 && <p className="tags">{tags.join(" · ")}</p>}
      <p>{text}</p>
      {tableName && <p className="muted small">{tableName}</p>}
    </div>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  return <div className={`toast ${toast.tone || ""}`} role="status">{toast.text}</div>;
}
