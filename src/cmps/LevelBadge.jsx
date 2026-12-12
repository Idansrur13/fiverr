import { userService } from '../services/user.service'

// The seller's level, like fiverr.com: Top Rated gets an orange badge, Level 1 / 2 are text,
// and the diamonds are only decoration (a screen reader reads "Top Rated", "Level 2").
export function LevelBadge({ level, className = '' }) {
  const label = userService.getLevelLabel(level)
  if (!label) return null
  const diamonds = userService.getLevelDiamonds(level)
  const levelClass = level.toLowerCase().replace('_', '-')

  return (
    <span className={`level-badge ${levelClass} ${className}`}>
      {label}
      {diamonds && (
        <span className="level-badge-diamonds" aria-hidden="true">
          {diamonds}
        </span>
      )}
    </span>
  )
}
