import {
  Routes,
  Route,
  Navigate
} from 'react-router-dom';

// @ts-expect-error AuthContext is implemented in JavaScript without an accompanying declaration file.
import { useAuth } from './context/AuthContext';

// @ts-expect-error Login is implemented in JavaScript without an accompanying declaration file.
import Login from './pages/Login';
// @ts-expect-error Register is implemented in JavaScript without an accompanying declaration file.
import Register from './pages/Register';
// @ts-expect-error Dashboard is implemented in JavaScript without an accompanying declaration file.
import Dashboard from './pages/Dashboard';
// @ts-expect-error DocumentHistory is implemented in JavaScript without an accompanying declaration file.
import DocumentHistory from './pages/DocumentHistory';
// @ts-expect-error DocumentDetails is implemented in JavaScript without an accompanying declaration file.
import DocumentDetails from './pages/DocumentDetails';
// @ts-expect-error NotFound is implemented in JavaScript without an accompanying declaration file.
import NotFound from './pages/NotFound';
// @ts-expect-error ProtectedRoute is implemented in JavaScript without an accompanying declaration file.
import ProtectedRoute from './components/ProtectedRoute';

function App() {

  const { user, loading } = useAuth();

  if (loading) {

    return (
      <div className="loading-screen">
        <h2>Loading OCR Application...</h2>
      </div>
    );

  }

  return (

    <Routes>

      {/* Home */}

      <Route
        path="/"
        element={
          <Navigate
            to={user ? '/dashboard' : '/login'}
            replace
          />
        }
      />

      {/* Authentication */}

      <Route
        path="/login"
        element={
          user
            ? <Navigate to="/dashboard" replace />
            : <Login />
        }
      />

      <Route
        path="/register"
        element={
          user
            ? <Navigate to="/dashboard" replace />
            : <Register />
        }
      />

      {/* Protected Routes */}

      <Route element={<ProtectedRoute />}>

        <Route
          path="/dashboard"
          element={<Dashboard />}
        />

        <Route
          path="/dashboard/history"
          element={<DocumentHistory />}
        />

        <Route
          path="/dashboard/documents/:id"
          element={<DocumentDetails />}
        />

        <Route
          path="/dashboard/*"
          element={<Dashboard />}
        />

      </Route>

      {/* 404 */}

      <Route
        path="*"
        element={<NotFound />}
      />

    </Routes>

  );

}

export default App;