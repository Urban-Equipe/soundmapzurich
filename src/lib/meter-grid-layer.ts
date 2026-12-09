import type L from "leaflet";
import { cellBounds, type Cell } from "@/lib/grid";

type OccupiedCell = Cell & { count: number };

/** Draws occupied cells only. The 1 m lattice is storage, not a map overlay. */
export function attachOccupiedCells(map: L.Map, leaflet: typeof L): () => void {
  const canvas = leaflet.DomUtil.create("canvas", "meter-grid-canvas");
  canvas.style.pointerEvents = "none";
  map.getPanes().overlayPane.appendChild(canvas);

  const occupied = new Map<string, OccupiedCell>();
  let fetchToken = 0;

  const redraw = () => {
    const size = map.getSize();
    const topLeft = map.containerPointToLayerPoint([0, 0]);
    leaflet.DomUtil.setPosition(canvas, topLeft);
    canvas.width = size.x;
    canvas.height = size.y;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(30, 64, 175, 0.4)";
    for (const cell of occupied.values()) {
      const box = cellBounds(cell);
      const sw = map.latLngToContainerPoint(leaflet.latLng(box.south, box.west));
      const ne = map.latLngToContainerPoint(leaflet.latLng(box.north, box.east));
      ctx.fillRect(sw.x, ne.y, ne.x - sw.x, sw.y - ne.y);
    }
  };

  const loadCells = () => {
    const bounds = map.getBounds();
    const token = ++fetchToken;
    const params = new URLSearchParams({
      west: String(bounds.getWest()),
      south: String(bounds.getSouth()),
      east: String(bounds.getEast()),
      north: String(bounds.getNorth()),
    });

    void fetch(`/api/recordings?${params}`)
      .then((response) => response.json())
      .then((body: { cells?: OccupiedCell[] }) => {
        if (token !== fetchToken) {
          return;
        }
        occupied.clear();
        for (const cell of body.cells ?? []) {
          occupied.set(`${cell.x},${cell.y}`, cell);
        }
        redraw();
      })
      .catch(() => {
        /* Map still works without the API. */
      });
  };

  const onViewChange = () => {
    redraw();
    loadCells();
  };

  map.on("moveend zoomend resize", onViewChange);
  onViewChange();

  return () => {
    map.off("moveend zoomend resize", onViewChange);
    canvas.remove();
  };
}
