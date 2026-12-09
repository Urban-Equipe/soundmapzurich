export const mapConfig = {
  center: {
    lat: Number(process.env.NEXT_PUBLIC_MAP_CENTER_LAT ?? 47.3769),
    lng: Number(process.env.NEXT_PUBLIC_MAP_CENTER_LNG ?? 8.5417),
  },
  zoom: Number(process.env.NEXT_PUBLIC_MAP_ZOOM ?? 13),
} as const;
