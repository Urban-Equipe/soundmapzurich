import { MapView } from "@/components/MapView";

export default function Home() {
  return (
    <div className="relative h-dvh w-full">
      <MapView />
      <div className="pointer-events-none absolute left-4 top-4 z-50 rounded-md bg-white px-3 py-2 text-sm font-medium text-zinc-900 ring-1 ring-zinc-200">
        Sound Map Zurich
      </div>
    </div>
  );
}
