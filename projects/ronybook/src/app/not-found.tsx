import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-svh place-items-center px-5 text-center">
      <div>
        <p className="font-display text-6xl">404</p>
        <p className="mt-2 text-muted">We couldn&apos;t find that page or booking.</p>
        <Link href="/" className="btn mt-6">Book an appointment</Link>
      </div>
    </div>
  );
}
