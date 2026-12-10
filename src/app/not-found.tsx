import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="rounded-2xl border border-slate-700 bg-slate-900/90 p-8 shadow-2xl">
        <h1 className="text-2xl font-bold text-white">Laboratory or Page Not Found</h1>
        <p className="mt-2 text-sm text-slate-300">
          The requested route does not exist in TraceLab. Choose one of the six CS simulations from
          the Concept Library.
        </p>
        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-300"
          >
            Return to Concept Library
          </Link>
        </div>
      </div>
    </div>
  );
}
