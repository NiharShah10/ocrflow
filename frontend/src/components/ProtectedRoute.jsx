import { Navigate, Outlet } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';

function ProtectedRoute() {

  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <h2>Checking authentication...</h2>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;

}

export default ProtectedRoute;