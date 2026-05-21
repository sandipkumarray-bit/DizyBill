import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen grid place-items-center bg-slate-50 p-6">
      <div className="text-center max-w-md">
        <div className="mx-auto w-14 h-14 rounded-full bg-primary-100 text-primary-700 grid place-items-center mb-4">
          <Compass size={26} />
        </div>
        <h1 className="text-3xl font-semibold text-slate-800">Page not found</h1>
        <p className="text-slate-500 mt-2">
          The page you are looking for doesn’t exist or has been moved.
        </p>
        <Link to="/" className="btn-primary mt-6 inline-flex">
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}
