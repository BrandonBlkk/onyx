import { Navigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'

const ProtectedRoute = ({ children }) => {
    const { user, isLoading } = useAuth()

    if (isLoading) {
        return null
    }

    if (!user) {
        return <Navigate to="/auth/signin" replace />
    }

    return children
}

export default ProtectedRoute
