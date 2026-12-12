import { useSelector } from 'react-redux'
import { LoginModal } from './LoginModal'
import { closeLoginModal } from '../store/user.actions'

export function AppLoginModal() {
  const loginModalMode = useSelector((storeState) => storeState.userModule.loginModalMode)
  const authErrorMsg = useSelector((storeState) => storeState.userModule.authErrorMsg)
  const mode = loginModalMode || (authErrorMsg ? 'login' : null)

  if (!mode) return null
  return (
    <LoginModal key={mode} mode={mode} initialErrorMsg={authErrorMsg} onClose={closeLoginModal} />
  )
}
