export function StatCard({ label, value, note }) {
  return (
    <li className="stat-card">
      <p className="stat-card-label">{label}</p>
      <p className="stat-card-value">{value}</p>
      {note && <p className="stat-card-note">{note}</p>}
    </li>
  )
}
