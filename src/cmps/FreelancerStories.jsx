import { useId } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { openLoginModal } from '../store/user.actions'

// Demo freelancers (not real people), with pravatar photos like the demo data
const STORIES = [
  {
    name: 'Maya Cohen',
    role: 'Brand designer',
    quote: 'I help small businesses look as good as the work they do.',
    imgUrl: 'https://i.pravatar.cc/600?img=47',
  },
  {
    name: 'Daniel Levi',
    role: 'Full-stack developer',
    quote: 'Every project starts with a call, so I build what you actually need.',
    imgUrl: 'https://i.pravatar.cc/600?img=12',
  },
  {
    name: 'Noa Peretz',
    role: 'Video editor',
    quote: 'I turn hours of raw footage into a story people watch to the end.',
    imgUrl: 'https://i.pravatar.cc/600?img=45',
  },
]

const BECOME_SELLER_PATH = '/start_selling'

// The new fiverr.com home's "Hire people, not profiles" (#201)
export function FreelancerStories() {
  const isLoggedIn = useSelector((storeState) => Boolean(storeState.userModule.user))
  const titleId = useId()

  // The Become a seller page needs a user, so a guest signs up first
  function onCreateProfileClick(ev) {
    if (isLoggedIn) return
    ev.preventDefault()
    openLoginModal('join')
  }

  return (
    <section className="freelancer-stories" id="freelancer-stories" aria-labelledby={titleId}>
      <header className="freelancer-stories-header">
        <h2 id={titleId}>Hire people, not profiles</h2>
        <p>Meet the people behind the work, and see how they bring ideas to life.</p>
      </header>

      <ul className="freelancer-stories-list">
        {STORIES.map(({ name, role, quote, imgUrl }) => (
          <li key={name} className="freelancer-story">
            <img src={imgUrl} alt="" loading="lazy" />
            <div className="freelancer-story-text">
              <div className="freelancer-story-person">
                <h3>{name}</h3>
                <p>{role}</p>
              </div>
              <p className="freelancer-story-quote">{quote}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="freelancer-stories-cta">
        Are you a freelancer?{' '}
        <Link to={BECOME_SELLER_PATH} onClick={onCreateProfileClick}>
          Create your makerr profile
        </Link>
      </p>
    </section>
  )
}
