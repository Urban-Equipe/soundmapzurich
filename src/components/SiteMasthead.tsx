"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SiteMasthead({
  explore = false,
  overlay = false,
}: {
  explore?: boolean;
  overlay?: boolean;
}) {
  const pathname = usePathname();
  const onArchive = pathname.startsWith("/archive");
  const onMap = pathname === "/";
  const onAbout = pathname.startsWith("/about");

  const classes = [
    "masthead",
    overlay ? "masthead--overlay" : "",
    explore ? "masthead--explore" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <header className={classes}>
      <div className="masthead__row">
        <h1 className="masthead__mark">
          <Link
            href={onAbout ? "/" : "/about"}
            className="masthead__brand"
          >
            <span className="sr-only">sono zurich</span>
            <span aria-hidden="true">
              <span className="masthead__sound">
                s<span className="masthead__dot" />n
                <span className="masthead__dot masthead__dot--rec" />
              </span>
              <span className="masthead__map">zurich</span>
            </span>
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
    </header>
  );
}
