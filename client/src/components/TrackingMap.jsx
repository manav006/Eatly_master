import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const MAP_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const MAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function pin(text) {
  return L.divIcon({
    className: '',
    html: `<div style="font-size:24px;line-height:24px">${text}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 24],
  });
}

// Small map with the restaurant, the customer and the rider's live position.
export default function TrackingMap({ restaurantLocation, customerLocation, riderPosition }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const riderMarkerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const points = [];
    if (restaurantLocation?.coordinates) {
      points.push([restaurantLocation.coordinates[1], restaurantLocation.coordinates[0]]);
    }
    if (customerLocation?.coordinates) {
      points.push([customerLocation.coordinates[1], customerLocation.coordinates[0]]);
    }
    const center = points[0] || [22.3072, 73.1812];

    const map = L.map(containerRef.current).setView(center, 14);
    L.tileLayer(MAP_TILES, { attribution: MAP_ATTRIBUTION, maxZoom: 19 }).addTo(map);

    if (restaurantLocation?.coordinates) {
      L.marker([restaurantLocation.coordinates[1], restaurantLocation.coordinates[0]], {
        icon: pin('🍽️'),
      })
        .addTo(map)
        .bindPopup('Restaurant');
    }
    if (customerLocation?.coordinates) {
      L.marker([customerLocation.coordinates[1], customerLocation.coordinates[0]], {
        icon: pin('🏠'),
      })
        .addTo(map)
        .bindPopup('Deliver here');
    }

    if (points.length === 2) {
      L.polyline(points, { color: '#e23744', dashArray: '6 6', weight: 2 }).addTo(map);
      map.fitBounds(L.latLngBounds(points), { padding: [30, 30] });
    }

    riderMarkerRef.current = L.marker(center, { icon: pin('🛵'), zIndexOffset: 1000 }).addTo(map);
    riderMarkerRef.current.setOpacity(riderPosition ? 1 : 0);

    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 100);

    return () => {
      map.remove();
      mapRef.current = null;
      riderMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!riderMarkerRef.current || !riderPosition) return;
    const latlng = [riderPosition.lat, riderPosition.lng];
    riderMarkerRef.current.setLatLng(latlng).setOpacity(1);
    if (mapRef.current) mapRef.current.panTo(latlng);
  }, [riderPosition]);

  return <div ref={containerRef} className="h-56 w-full rounded-xl bg-gray-200" />;
}
