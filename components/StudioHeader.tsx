import Link from "next/link";

export function StudioHeader() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 bg-black px-4 lg:px-6">
      <Link href="/" className="text-[15px] font-semibold tracking-tight text-white">
        CoachCaptions<span className="text-violet-400">.ai</span>
      </Link>
      <nav className="flex items-center gap-5 text-sm text-slate-300">
        <Link href="/#tools" className="hover:text-white">
          Tools
        </Link>
        <Link href="/editor" className="hover:text-white">
          Captions
        </Link>
      </nav>
    </header>
  );
}
