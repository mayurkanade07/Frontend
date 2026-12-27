import { Link } from 'react-router-dom';

export default function NotAuthorizedPage() {
  return (
    <section className="card narrow" aria-labelledby="not-authorized-title">
      <h1 id="not-authorized-title">Not authorized</h1>
      <p>You do not have permission to view this page. Please contact an administrator if you believe this is a mistake.</p>
      <Link className="btn btn-secondary" to="/visitors">Back to visitors</Link>
    </section>
  );
}
