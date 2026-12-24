import { useAuth } from '../context/AuthContext';

function Header() {

  const { user } = useAuth();

  const initial = user?.email?.charAt(0).toUpperCase() || 'U';

  return (

    <header className="dashboard-header">

      <div>
        <h2>Dashboard</h2>
        <p>Manage your documents and extracted text</p>
      </div>

      <div className="header-user">

        <div className="user-avatar">
          {initial}
        </div>

        <div className="user-details">
          <strong>My Account</strong>
          <span>{user?.email}</span>
        </div>

      </div>

    </header>

  );

}

export default Header;