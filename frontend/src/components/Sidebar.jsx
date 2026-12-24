import {
  NavLink,
  useNavigate
} from 'react-router-dom';

import { useAuth } from '../context/AuthContext';

function Sidebar() {

  const { logout } = useAuth();

  const navigate = useNavigate();

  const handleLogout = async () => {

    const { error } = await logout();

    if (error) {
      alert(error.message);
      return;
    }

    navigate('/login', { replace: true });

  };

  return (

    <aside className="sidebar">

      <div className="sidebar-logo">
        <h2>OCR<span>Flow</span></h2>
      </div>

      <nav className="sidebar-nav">

        <p className="nav-heading">
          MAIN MENU
        </p>

        <NavLink
          to="/dashboard"
          end
          className={({ isActive }) =>
            isActive ? 'nav-link active' : 'nav-link'
          }
        >
          <span>▦</span>
          Dashboard
        </NavLink>

        <NavLink
          to="/dashboard/upload"
          className={({ isActive }) =>
            isActive ? 'nav-link active' : 'nav-link'
          }
        >
          <span>＋</span>
          Upload Document
        </NavLink>

        <NavLink
          to="/dashboard/history"
          className={({ isActive }) =>
            isActive ? 'nav-link active' : 'nav-link'
          }
        >
          <span>◷</span>
          Document History
        </NavLink>

        <p className="nav-heading">
          ACCOUNT
        </p>

        <NavLink
          to="/dashboard/profile"
          className={({ isActive }) =>
            isActive ? 'nav-link active' : 'nav-link'
          }
        >
          <span>◉</span>
          My Profile
        </NavLink>

      </nav>

      <div className="sidebar-bottom">

        <button
          className="logout-button"
          onClick={handleLogout}
        >
          <span>↪</span>
          Logout
        </button>

      </div>

    </aside>

  );

}

export default Sidebar;