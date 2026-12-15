"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SiteMasthead({ explore = false }: { explore?: boolean }) {
  const pathname = usePathname();
  const onArchive = pathname.startsWith("/archive");
  const onMap = pathname === "/";
  const onAbout = pathname.startsWith("/about");

  return (
    <header className={explore ? "masthead masthead--explore" : "masthead"}>
      <div className="masthead__row">
        <h1 className="masthead__mark">
          <Link
            href={onAbout ? "/" : "/about"}
            className="masthead__brand"
          >
            <span className="masthead__sound">sono</span>
            <span className="masthead__map">zurich</span>
          </Link>
        </h1>
        <nav className="masthead__nav" aria-label="Site">
          <Link href="/" aria-current={onMap ? "page" : undefined}>
            Map
          </Link>
          <Link
            href="/archive"
            aria-current={onArchive ? "page" : undefined}
          >
            Archive
          </Link>
        </nav>
      </div>
      <p className="masthead__tag">
        An archival sound project mapping the soundscapes of Zurich
      </p>
    </header>
  );
}
