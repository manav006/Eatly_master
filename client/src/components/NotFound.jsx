import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="mt-2 text-gray-500">The page you are looking for does not exist.</p>
      <Link to="/" className="mt-4 inline-block font-semibold text-eatly hover:underline">
        Go to home
      </Link>
    </div>
  );
}
