import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center px-5 text-center">
      <div>
        <p className="font-mono text-[13px] text-muted">404</p>
        <h1 className="mt-2 font-display text-[32px] font-semibold tracking-[-0.03em]">That page isn't on the ledger.</h1>
        <Link href="/" className="btn mt-6">Back to Overview</Link>
      </div>
    </main>
  );
}
