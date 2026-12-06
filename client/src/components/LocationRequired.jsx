import { Link } from 'react-router-dom';

export default function LocationRequired({
  message = 'Choose where you want your food delivered and we will show the restaurants that serve that area.',
}) {
  return (
    <div className="px-4 py-10 text-center">
      <div className="text-4xl">📍</div>
      <h2 className="mt-3 text-lg font-bold">Set your delivery location</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-gray-500">{message}</p>
      <Link
        to="/location"
        className="mt-5 inline-block rounded-xl bg-eatly px-6 py-3 text-sm font-bold text-white"
      >
        Select location
      </Link>
    </div>
  );
}
