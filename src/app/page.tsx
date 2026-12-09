import { MapView } from "@/components/MapView";

export default function Home() {
  return (
    <div className="relative h-dvh w-full">
      <MapView />
      <div className="pointer-events-none absolute left-4 top-4 z-10 rounded-md bg-white/90 px-3 py-2 text-sm font-medium text-zinc-900">
        Sound Map Zurich
      </div>
    </div>
  );
}
