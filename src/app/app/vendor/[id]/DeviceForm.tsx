"use client";

import { useActionState, useState, type ClipboardEvent } from "react";
import { ExternalLink, Loader2, LocateFixed } from "lucide-react";
import { Button } from "@/components/Button";
import { updateDevice, type DeviceFormState } from "../actions";
import { inputClass } from "../../ui";
import { LocationPicker } from "./LocationPicker";

type Device = {
  id: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  low_stock_at: number;
};

type Geo = { status: "idle" | "locating" | "done" | "rough" | "error"; message?: string };

/** Worse than this, the browser guessed from the network (no GPS): fine for a city, not for a shop. */
const ROUGH_METRES = 100;
const distance = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);

/** "28.669200, 77.453800" as copied from Google Maps (or with a space instead of the comma). */
function parsePair(text: string): [string, string] | null {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text);
  return m ? [m[1], m[2]] : null;
}

/** The operator sets the device's name and location. "Use my current location" fills the coordinates. */
export function DeviceForm({ device, unit }: { device: Device; unit: string }) {
  const [state, action, pending] = useActionState<DeviceFormState, FormData>(updateDevice, {});
  const [lat, setLat] = useState(device.latitude?.toString() ?? "");
  const [lng, setLng] = useState(device.longitude?.toString() ?? "");
  const [geo, setGeo] = useState<Geo>({ status: "idle" });

  function locate() {
    if (!("geolocation" in navigator)) {
      setGeo({ status: "error", message: "This browser can't share its location. Type the coordinates instead." });
      return;
    }
    setGeo({ status: "locating" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        const accuracy = pos.coords.accuracy;
        setGeo(
          accuracy > ROUGH_METRES
            ? {
                status: "rough",
                message: `Only approximate: could be ${distance(accuracy)} off. This computer probably has no GPS, so the browser guessed from your internet connection. Drag the pin on the map to the exact spot, or press the button on your phone next to the device.`,
              }
            : { status: "done", message: `Found, accurate to about ${distance(accuracy)}. Check the pin on the map, then press Save.` },
        );
      },
      (err) =>
        setGeo({
          status: "error",
          message:
            err.code === err.PERMISSION_DENIED
              ? "Location permission was refused. Allow location for this site in your browser settings and try again, or type the coordinates."
              : err.code === err.TIMEOUT
                ? "Finding your location took too long. Try again, ideally near a window or outdoors."
                : "Couldn't find your location. Try again, or type the coordinates.",
        }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  // Pasting "lat, lng" into either box fills both.
  function pastePair(e: ClipboardEvent<HTMLInputElement>) {
    const pair = parsePair(e.clipboardData.getData("text"));
    if (!pair) return;
    e.preventDefault();
    setLat(pair[0]);
    setLng(pair[1]);
  }

  const mapUrl = lat && lng ? `https://www.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}` : null;

  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2">
      <input type="hidden" name="machine_id" value={device.id} />
      <label className="text-sm font-medium text-ink sm:col-span-2">
        Name
        <input name="name" required maxLength={80} defaultValue={device.name} className={inputClass} placeholder="City Pharmacy, front counter" />
      </label>
      <label className="text-sm font-medium text-ink sm:col-span-2">
        Address
        <input name="address" maxLength={200} defaultValue={device.address ?? ""} className={inputClass} placeholder="Shop no., street, area, city" />
      </label>

      <div className="rounded-xl bg-surface p-4 ring-1 ring-line sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-ink">Map location</p>
            <p className="text-xs text-muted">
              Put the pin on the device on the map. Or, standing next to the device, press the button on your phone: phones have
              GPS, most laptops don&apos;t. Coordinates copied from Google Maps can be pasted into Latitude.
            </p>
          </div>
          <Button type="button" variant="secondary" onClick={locate} disabled={geo.status === "locating"} className="px-4 py-2.5">
            {geo.status === "locating" ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
            {geo.status === "locating" ? "Finding location…" : "Use my current location"}
          </Button>
        </div>
        <div className="mt-4">
          <LocationPicker
            lat={lat}
            lng={lng}
            onPick={(a, b) => {
              setLat(a);
              setLng(b);
              setGeo({ status: "idle" }); // a GPS warning no longer applies once the pin is placed by hand
            }}
          />
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium text-muted">
            Latitude
            <input name="latitude" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} onPaste={pastePair} className={inputClass} placeholder="28.669200" />
          </label>
          <label className="text-xs font-medium text-muted">
            Longitude
            <input name="longitude" inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} onPaste={pastePair} className={inputClass} placeholder="77.453800" />
          </label>
        </div>
        {geo.message && (
          <p role={geo.status === "error" ? "alert" : "status"} className={`mt-3 text-sm ${geo.status === "error" ? "text-red-600" : geo.status === "rough" ? "text-amber-700" : "text-emerald-700"}`}>
            {geo.message}
          </p>
        )}
        {mapUrl && (
          <a href={mapUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline">
            Check on Google Maps <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      <label className="text-sm font-medium text-ink">
        Low-stock alert at
        <div className="relative">
          <input name="low_stock_at" type="number" min={0} max={1000} required defaultValue={device.low_stock_at} className={`${inputClass} pr-20`} />
          <span className="pointer-events-none absolute right-4 top-1/2 mt-0.5 -translate-y-1/2 text-sm text-muted">{unit}</span>
        </div>
        <span className="mt-1 block text-xs font-normal text-muted">Warn when a medicine has this many or fewer left on this device.</span>
      </label>
      <div className="flex items-center gap-4 sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="h-4 w-4 animate-spin" />} Save</Button>
        {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        {state.ok && !pending && <p className="text-sm font-medium text-brand-700">{state.ok}</p>}
      </div>
    </form>
  );
}
