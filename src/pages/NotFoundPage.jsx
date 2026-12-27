import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="card narrow" aria-labelledby="not-found-title">
      <h1 id="not-found-title">Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <Link className="btn btn-secondary" to="/visitors">Back to visitors</Link>
    </section>
  );
}
