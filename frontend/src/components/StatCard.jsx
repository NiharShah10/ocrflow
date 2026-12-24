function StatCard({ title, value, icon, description }) {

  return (

    <div className="stat-card">

      <div className="stat-card-top">

        <span className="stat-icon">
          {icon}
        </span>

      </div>

      <h2>{value}</h2>

      <h4>{title}</h4>

      <p>{description}</p>

    </div>

  );

}

export default StatCard;