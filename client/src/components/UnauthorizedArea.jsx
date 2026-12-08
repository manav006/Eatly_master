import { Link } from 'react-router-dom';
import { areaPathForRole } from '../lib/constants.js';

export default function UnauthorizedArea({ role }) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-8 text-center">
      <h1 className="text-2xl font-bold text-amber-800">Area not available for your role</h1>
      <p className="mt-2 text-amber-700">
        You are signed in as <span className="font-semibold">{role}</span>.
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Link
          to={areaPathForRole(role)}
          className="rounded-lg bg-eatly px-4 py-2 font-semibold text-white hover:bg-eatly-dark"
        >
          Go to my area
        </Link>
        <Link
          to="/"
          className="rounded-lg border border-eatly px-4 py-2 font-semibold text-eatly hover:bg-red-50"
        >
          Switch to customer view
        </Link>
      </div>
    </div>
  );
}
