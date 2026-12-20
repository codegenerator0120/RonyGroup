import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center px-5 text-center">
      <div>
        <p className="text-sm font-medium text-muted">404</p>
        <h1 className="mt-1 text-xl font-semibold">That page isn't here</h1>
        <Link href="/" className="btn mt-5">Back to Overview</Link>
      </div>
    </main>
  );
}
