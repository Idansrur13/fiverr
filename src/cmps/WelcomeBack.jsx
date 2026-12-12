// The logged in home page's top (#148), instead of the hero: "Welcome back, Maya"
export function WelcomeBack({ user }) {
  const firstName = user.fullname?.trim().split(/\s+/)[0] || 'there'
  return (
    <section className="welcome-back">
      <h1>Welcome back, {firstName}</h1>
      <p>Pick up where you left off, or find something new.</p>
    </section>
  )
}
