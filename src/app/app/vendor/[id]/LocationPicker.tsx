"use client";

import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";

/** All of India, for a device with no location yet. */
const INDIA: [number, number] = [22.5, 79];
/** Close enough to tell one shop from the next. */
const STREET_ZOOM = 17;

/** Drawn in code, so no marker images need serving (Leaflet's default ones break under bundlers). */
const pinIcon = (L: typeof Leaflet) =>
  L.divIcon({
    className: "",
    iconSize: [30, 42],
    iconAnchor: [15, 41],
    html: `<svg viewBox="0 0 30 42" width="30" height="42" aria-hidden="true" style="filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.35))">
      <path d="M15 1C7.3 1 1 7.2 1 14.9 1 25.3 15 41 15 41s14-15.7 14-26.1C29 7.2 22.7 1 15 1z" fill="#2360e2" stroke="#fff" stroke-width="2"/>
      <circle cx="15" cy="15" r="5" fill="#fff"/>
    </svg>`,
  });

function toPoint(lat: string, lng: string): [number, number] | null {
  if (!lat.trim() || !lng.trim()) return null;
  const a = Number(lat);
  const b = Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 ? [a, b] : null;
}

/**
 * A street map with a pin for the device. Click the map or drag the pin to set the coordinates; typed,
 * pasted or GPS coordinates move the pin. OpenStreetMap tiles: free, no key, attribution required.
 */
export function LocationPicker({ lat, lng, onPick }: { lat: string; lng: string; onPick: (lat: string, lng: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const leaflet = useRef<{ L: typeof Leaflet; map: Leaflet.Map; marker: Leaflet.Marker | null } | null>(null);
  const report = useRef(onPick);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    report.current = onPick;
  });

  // Leaflet needs the browser, so it loads here rather than on the server.
  useEffect(() => {
    let cancelled = false;
    import("leaflet")
      .then((mod) => {
        const L = (mod.default ?? mod) as typeof Leaflet;
        if (cancelled || !box.current) return;
        const map = L.map(box.current, { scrollWheelZoom: false }).setView(INDIA, 5);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
        }).addTo(map);
        map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noreferrer">Leaflet</a>');
        // Scrolling the page shouldn't zoom the map until someone has clicked into it.
        map.on("focus", () => map.scrollWheelZoom.enable());
        map.on("blur", () => map.scrollWheelZoom.disable());
        map.on("click", (e) => report.current(e.latlng.lat.toFixed(6), e.latlng.lng.toFixed(6)));
        leaflet.current = { L, map, marker: null };
        setReady(true);
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      leaflet.current?.map.remove();
      leaflet.current = null;
    };
  }, []);

  // Keep the pin on the coordinates in the boxes, and bring it into view.
  const point = toPoint(lat, lng);
  const pLat = point?.[0] ?? null;
  const pLng = point?.[1] ?? null;
  useEffect(() => {
    const lf = leaflet.current;
    if (!ready || !lf) return;
    if (pLat === null || pLng === null) {
      lf.marker?.remove();
      lf.marker = null;
      return;
    }
    const at = lf.L.latLng(pLat, pLng);
    if (lf.marker) {
      lf.marker.setLatLng(at);
    } else {
      const marker = lf.L.marker(at, { draggable: true, icon: pinIcon(lf.L), keyboard: false }).addTo(lf.map);
      marker.on("dragend", () => {
        const p = marker.getLatLng();
        report.current(p.lat.toFixed(6), p.lng.toFixed(6));
      });
      lf.marker = marker;
    }
    if (lf.map.getZoom() < 15 || !lf.map.getBounds().contains(at)) lf.map.setView(at, Math.max(lf.map.getZoom(), STREET_ZOOM));
  }, [ready, pLat, pLng]);

  return (
    <div>
      {/* isolate: Leaflet's own z-indexes stay under the site header */}
      <div className="relative isolate h-72 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-line sm:h-80">
        <div ref={box} className="h-full w-full" aria-label="Map: click or drag the pin to set the device's location" />
        {!ready && (
          <p className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-muted">
            {failed ? "The map couldn't load. Type or paste the coordinates instead." : "Loading map…"}
          </p>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">
        Click the map or drag the pin to the exact spot. Click the map first to zoom with the scroll wheel.
      </p>
    </div>
  );
}
