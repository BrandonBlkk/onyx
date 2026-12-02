import { Navigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'

const PublicRoute = ({ children }) => {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return null
  }

  if (user) {
    return <Navigate to="/dashboard/resumes" replace />
  }

  return children
}

export default PublicRoute
