export default function TitleScreen({ onEnter, onChart }) {
  return (
    <div className="title">
      <div className="title-card">
        <h1>Shaadi Seating Solver</h1>
        <p className="lead">
          Paste your guest list, set your hall, and let a solver seat everyone. Walk the hall in 3D, then print the chart for the day.
          When a late RSVP arrives, only a few people move.
        </p>
        <ul className="rules">
          <li>Hard rules never break: capacity, feuds, carers, wheelchair space and access, locked seats</li>
          <li>Comfort rules are scored and tunable: families, warm seats, sides, veg tables, children</li>
          <li>Late RSVPs and cancellations change the plan with as few moves as possible</li>
        </ul>
        <div className="title-actions">
          <button className="btn primary" onClick={onEnter} autoFocus>
            Walk the 3D hall
          </button>
          <button className="btn ghost" onClick={onChart}>
            Open the 2D chart
          </button>
        </div>
        <p className="hint">3D: WASD to walk, mouse to look, Esc to free the cursor. On a phone, use the 2D chart.</p>
      </div>
    </div>
  );
}
