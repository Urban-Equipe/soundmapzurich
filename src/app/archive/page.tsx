import { Suspense } from "react";
import { ArchiveView } from "@/components/ArchiveView";
import { parseDir, parseGroup, parseSort, parseTag } from "@/lib/archive-query";
import { SiteMasthead } from "@/components/SiteMasthead";

type Search = Promise<{
  from?: string | string[];
  to?: string | string[];
  sort?: string | string[];
  dir?: string | string[];
  group?: string | string[];
  tag?: string | string[];
}>;

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

async function ArchiveBody({ searchParams }: { searchParams: Search }) {
  const query = await searchParams;
  return (
    <ArchiveView
      from={first(query.from)}
      to={first(query.to)}
      sort={parseSort(first(query.sort))}
      dir={parseDir(first(query.dir))}
      group={parseGroup(first(query.group))}
      tag={parseTag(first(query.tag))}
    />
  );
}

export default function ArchivePage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="archive-page">
      <SiteMasthead />
      <Suspense fallback={<p className="archive__empty">Loading recordings.</p>}>
        <ArchiveBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
