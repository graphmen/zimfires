"use client"

import * as React from "react"
import {
  Cloud,
  Sun,
  Moon,
  Wind,
  Crosshair,
  Calendar,
  ChevronDown,
  Droplets,
  Gauge,
  Flame,
  Check,
  Loader2,
  CloudRain,
  Sprout,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

export interface MonitoringStation {
  name: string
  lat: number
  lng: number
}

export const ZIMBABWE_STATIONS: MonitoringStation[] = [
  { name: "Harare", lat: -17.8292, lng: 31.0522 },
  { name: "Bulawayo", lat: -20.1325, lng: 28.6265 },
  { name: "Mutare", lat: -18.9707, lng: 32.6709 },
  { name: "Gweru", lat: -19.45, lng: 29.8167 },
  { name: "Masvingo", lat: -20.0637, lng: 30.8277 },
  { name: "Hwange", lat: -18.3645, lng: 26.4988 },
  { name: "Victoria Falls", lat: -17.9243, lng: 25.8572 },
  { name: "Chiredzi", lat: -21.05, lng: 31.6667 },
  { name: "Kariba", lat: -16.5167, lng: 28.8 },
  { name: "Bindura", lat: -17.3019, lng: 31.3306 },
]

interface ClimatologyData {
  lat: number
  lng: number
  updatedAt: string
  weather: {
    temperature: number
    apparentTemperature: number
    humidity: number
    windSpeed: number
    windGusts: number
    windDirection: string
    pressureHpa: number
    cloudCover: number
    precipitationMm: number
    dailyRainMm: number
    soilMoisture: number | null
    vpdKpa: number | null
    condition: string
    isDay: boolean
    sunrise: string
    sunset: string
    uvMax: number | null
  }
  fireWeather: {
    score: number
    level: string
  }
  airQuality: {
    usAqi: number | null
    label: string
    advisory: string
    pm25: number | null
    pm10: number | null
    co: number | null
    dust: number | null
  }
}

interface MapClimatologyBarProps {
  selectedCoords?: { lat: number; lng: number; label?: string } | null
  activeHotspotsCount: number
  liveTimeWindow: number
  hotspotsLoading: boolean
}

export function MapClimatologyBar({
  selectedCoords,
  activeHotspotsCount,
  liveTimeWindow,
  hotspotsLoading,
}: MapClimatologyBarProps) {
  const [station, setStation] = React.useState<MonitoringStation>(ZIMBABWE_STATIONS[0])
  const [data, setData] = React.useState<ClimatologyData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [openMenu, setOpenMenu] = React.useState<null | "station" | "fire" | "sun" | "aqi">(null)
  const [copied, setCopied] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)

  const activePoint = React.useMemo(() => {
    if (selectedCoords && !isNaN(selectedCoords.lat) && !isNaN(selectedCoords.lng)) {
      return {
        name: selectedCoords.label || "Selected Point",
        lat: selectedCoords.lat,
        lng: selectedCoords.lng,
      }
    }
    return station
  }, [selectedCoords, station])

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetch(`/api/climatology?lat=${activePoint.lat}&lng=${activePoint.lng}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json && !json.error) {
          setData(json)
        }
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [activePoint.lat, activePoint.lng])

  // Close popovers on outside click
  React.useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  const copyCoords = () => {
    const text = `${activePoint.lat.toFixed(5)}, ${activePoint.lng.toFixed(5)}`
    navigator.clipboard.writeText(text)
    setCopied(true)
    toast.success(`Coordinates copied: ${text}`)
    setTimeout(() => setCopied(false), 1800)
  }

  const todayLabel = React.useMemo(
    () =>
      new Date().toLocaleDateString("en-ZW", {
        month: "short",
        day: "numeric",
      }),
    []
  )

  const toggleMenu = (key: "station" | "fire" | "sun" | "aqi") => {
    setOpenMenu((prev) => (prev === key ? null : key))
  }

  const fireLevelColor =
    data?.fireWeather.level === "Extreme"
      ? "text-red-700"
      : data?.fireWeather.level === "High"
      ? "text-orange-700"
      : data?.fireWeather.level === "Moderate"
      ? "text-amber-700"
      : "text-primary"

  const aqiColor =
    (data?.airQuality.usAqi ?? 0) > 150
      ? "text-red-700"
      : (data?.airQuality.usAqi ?? 0) > 100
      ? "text-orange-700"
      : (data?.airQuality.usAqi ?? 0) > 50
      ? "text-amber-700"
      : "text-primary"

  return (
    <div
      ref={containerRef}
      className="flex flex-wrap items-center gap-1.5 pointer-events-auto"
    >
      {/* 1. Location & Weather Chip */}
      <div className="relative">
        <button
          type="button"
          onClick={() => toggleMenu("station")}
          className="h-8 px-2.5 bg-white/95 border border-zinc-300 rounded-md shadow-sm hover:bg-zinc-50 transition-colors flex items-center gap-1.5 text-xs whitespace-nowrap"
        >
          <span className="font-semibold text-zinc-600 uppercase tracking-wide text-[10px] max-w-[90px] truncate">
            {activePoint.name}
          </span>
          <Cloud className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
          <span className="font-heading font-bold text-zinc-900 tabular-nums">
            {loading || !data ? "—°C" : `${Math.round(data.weather.temperature)}°C`}
          </span>
          <span className="hidden 2xl:inline text-[11px] text-zinc-500">
            {loading || !data ? "Loading…" : data.weather.condition}
          </span>
          <ChevronDown className="h-3 w-3 text-zinc-400" />
        </button>

        {openMenu === "station" && (
          <div className="absolute top-11 left-0 w-56 bg-white border border-zinc-300 rounded-lg shadow-lg p-1.5 z-50">
            <div className="px-2.5 py-1.5 text-[11px] font-semibold text-zinc-500 border-b border-zinc-100 mb-1">
              Zimbabwe Weather Stations
            </div>
            <div className="max-h-60 overflow-y-auto custom-scrollbar">
              {ZIMBABWE_STATIONS.map((st) => (
                <button
                  key={st.name}
                  type="button"
                  onClick={() => {
                    setStation(st)
                    setOpenMenu(null)
                  }}
                  className={cn(
                    "w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between transition-colors",
                    station.name === st.name && !selectedCoords
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-zinc-700 hover:bg-zinc-100"
                  )}
                >
                  <span>{st.name}</span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    {st.lat.toFixed(1)}°, {st.lng.toFixed(1)}°
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. Coordinates Chip */}
      <button
        type="button"
        onClick={copyCoords}
        title="Click to copy WGS 84 coordinates"
        className="hidden lg:flex h-8 px-2.5 bg-white/95 border border-zinc-300 rounded-md shadow-sm hover:bg-zinc-50 transition-colors items-center gap-1.5 text-xs whitespace-nowrap"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-primary" />
        ) : (
          <Crosshair className="h-3.5 w-3.5 text-zinc-500" />
        )}
        <span className="font-mono font-medium text-zinc-800 tabular-nums text-[11px]">
          {activePoint.lat.toFixed(4)}, {activePoint.lng.toFixed(4)}
        </span>
      </button>

      {/* 3. Fire Weather & Climatology Chip */}
      <div className="relative">
        <button
          type="button"
          onClick={() => toggleMenu("fire")}
          className="h-8 px-2.5 bg-white/95 border border-zinc-300 rounded-md shadow-sm hover:bg-zinc-50 transition-colors flex items-center gap-1.5 text-xs whitespace-nowrap"
        >
          <Wind className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wide hidden xl:inline">
            Wind
          </span>
          <span className={cn("font-semibold tabular-nums text-[11px]", fireLevelColor)}>
            {loading || !data
              ? "—"
              : `${data.fireWeather.level} · ${Math.round(data.weather.windSpeed)} km/h ${data.weather.windDirection}`}
          </span>
          <ChevronDown className="h-3 w-3 text-zinc-400" />
        </button>

        {openMenu === "fire" && data && (
          <div className="absolute top-10 left-0 w-80 max-w-[calc(100vw-2rem)] bg-white border border-zinc-300 rounded-lg shadow-lg p-4 z-50 space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
              <div>
                <h4 className="text-xs font-semibold text-zinc-900">
                  Fire Climatology · {activePoint.name}
                </h4>
                <p className="text-[11px] text-zinc-500">Live meteorological conditions</p>
              </div>
              <span className={cn("text-xs font-bold", fireLevelColor)}>
                {data.fireWeather.level} Spread Risk
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200">
                <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                  <Droplets className="h-3 w-3 text-primary" /> Relative Humidity
                </span>
                <span className="font-bold text-zinc-900 tabular-nums mt-0.5 block">
                  {data.weather.humidity}%
                </span>
              </div>
              <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200">
                <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                  <Wind className="h-3 w-3 text-primary" /> Wind / Gusts
                </span>
                <span className="font-bold text-zinc-900 tabular-nums mt-0.5 block">
                  {Math.round(data.weather.windSpeed)} / {Math.round(data.weather.windGusts)} km/h{" "}
                  {data.weather.windDirection}
                </span>
              </div>
              <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200">
                <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                  <Sprout className="h-3 w-3 text-primary" /> Soil Moisture (0–7cm)
                </span>
                <span className="font-bold text-zinc-900 tabular-nums mt-0.5 block">
                  {data.weather.soilMoisture !== null
                    ? `${(data.weather.soilMoisture * 100).toFixed(0)}%`
                    : "—"}
                </span>
              </div>
              <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200">
                <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                  <CloudRain className="h-3 w-3 text-primary" /> 24h Rainfall
                </span>
                <span className="font-bold text-zinc-900 tabular-nums mt-0.5 block">
                  {data.weather.dailyRainMm.toFixed(1)} mm
                </span>
              </div>
              <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200">
                <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                  <Gauge className="h-3 w-3 text-zinc-500" /> Pressure
                </span>
                <span className="font-bold text-zinc-900 tabular-nums mt-0.5 block">
                  {Math.round(data.weather.pressureHpa)} hPa
                </span>
              </div>
              <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200">
                <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                  <Flame className="h-3 w-3 text-orange-600" /> Vapour Deficit (VPD)
                </span>
                <span className="font-bold text-zinc-900 tabular-nums mt-0.5 block">
                  {data.weather.vpdKpa !== null ? `${data.weather.vpdKpa.toFixed(2)} kPa` : "—"}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-zinc-500 leading-snug">
              Higher VPD, low humidity, and strong winds dry savanna fuels rapidly and accelerate
              veld fire spread.
            </p>
          </div>
        )}
      </div>

      {/* 4. Sun & Daylight Chip */}
      <div className="relative hidden xl:block">
        <button
          type="button"
          onClick={() => toggleMenu("sun")}
          className="h-8 px-2.5 bg-white/95 border border-zinc-300 rounded-md shadow-sm hover:bg-zinc-50 transition-colors flex items-center gap-1.5 text-xs whitespace-nowrap"
        >
          {data?.weather.isDay === false ? (
            <Moon className="h-3.5 w-3.5 text-zinc-600" />
          ) : (
            <Sun className="h-3.5 w-3.5 text-orange-500" />
          )}
          <span className="font-semibold text-zinc-900 text-[11px]">
            {!data ? "—" : data.weather.isDay ? "Day" : "Night"}
          </span>
          <ChevronDown className="h-3 w-3 text-zinc-400" />
        </button>

        {openMenu === "sun" && data && (
          <div className="absolute top-11 left-0 w-56 bg-white border border-zinc-300 rounded-lg shadow-lg p-3.5 z-50 space-y-2 text-xs">
            <div className="font-semibold text-zinc-900 border-b border-zinc-200 pb-1.5">
              Solar Cycle ({todayLabel})
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Sunrise</span>
              <span className="font-semibold tabular-nums">{data.weather.sunrise} CAT</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Sunset</span>
              <span className="font-semibold tabular-nums">{data.weather.sunset} CAT</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Cloud Cover</span>
              <span className="font-semibold tabular-nums">{data.weather.cloudCover}%</span>
            </div>
            {data.weather.uvMax !== null && (
              <div className="flex justify-between">
                <span className="text-zinc-500">Peak UV Index</span>
                <span className="font-semibold tabular-nums">{data.weather.uvMax.toFixed(1)}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. Air Quality & Smoke Chip */}
      <div className="relative">
        <button
          type="button"
          onClick={() => toggleMenu("aqi")}
          className="h-8 px-2.5 bg-white/95 border border-zinc-300 rounded-md shadow-sm hover:bg-zinc-50 transition-colors flex items-center gap-1.5 text-xs whitespace-nowrap"
        >
          <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wide">
            AQI
          </span>
          <span className={cn("font-bold tabular-nums text-[11px]", aqiColor)}>
            {loading || !data || data.airQuality.usAqi === null
              ? "—"
              : `${data.airQuality.usAqi} · ${data.airQuality.label}`}
          </span>
          <ChevronDown className="h-3 w-3 text-zinc-400" />
        </button>

        {openMenu === "aqi" && data && (
          <div className="absolute top-10 right-0 w-72 max-w-[calc(100vw-2rem)] bg-white border border-zinc-300 rounded-lg shadow-lg p-4 z-50 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
              <div>
                <h4 className="font-semibold text-zinc-900">Air Quality &amp; Smoke</h4>
                <p className="text-[11px] text-zinc-500">{activePoint.name}</p>
              </div>
              <span className={cn("font-bold", aqiColor)}>
                AQI {data.airQuality.usAqi ?? "—"} ({data.airQuality.label})
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 rounded bg-zinc-50 border border-zinc-200">
                <span className="text-[11px] text-zinc-500 block">PM2.5 (Smoke)</span>
                <span className="font-bold text-zinc-900 tabular-nums">
                  {data.airQuality.pm25 !== null ? `${data.airQuality.pm25.toFixed(1)} µg/m³` : "—"}
                </span>
              </div>
              <div className="p-2 rounded bg-zinc-50 border border-zinc-200">
                <span className="text-[11px] text-zinc-500 block">PM10</span>
                <span className="font-bold text-zinc-900 tabular-nums">
                  {data.airQuality.pm10 !== null ? `${data.airQuality.pm10.toFixed(1)} µg/m³` : "—"}
                </span>
              </div>
              <div className="p-2 rounded bg-zinc-50 border border-zinc-200">
                <span className="text-[11px] text-zinc-500 block">Carbon Monoxide</span>
                <span className="font-bold text-zinc-900 tabular-nums">
                  {data.airQuality.co !== null ? `${Math.round(data.airQuality.co)} µg/m³` : "—"}
                </span>
              </div>
              <div className="p-2 rounded bg-zinc-50 border border-zinc-200">
                <span className="text-[11px] text-zinc-500 block">Dust</span>
                <span className="font-bold text-zinc-900 tabular-nums">
                  {data.airQuality.dust !== null ? `${data.airQuality.dust.toFixed(1)} µg/m³` : "—"}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-zinc-600 leading-snug">{data.airQuality.advisory}</p>
          </div>
        )}
      </div>

      {/* 6. Compact Active Hotspots Pill */}
      <div className="h-8 px-2.5 bg-white/95 border border-zinc-300 rounded-md shadow-sm flex items-center gap-1.5 text-xs whitespace-nowrap">
        {hotspotsLoading ? (
          <>
            <Loader2 className="h-3 w-3 text-orange-600 animate-spin" />
            <span className="text-zinc-600 text-[11px]">Loading…</span>
          </>
        ) : (
          <>
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                activeHotspotsCount > 0 ? "bg-orange-600" : "bg-primary"
              )}
            />
            <span className="font-semibold text-zinc-900 tabular-nums text-[11px]">
              {activeHotspotsCount} {activeHotspotsCount === 1 ? "Fire" : "Fires"}
            </span>
            <span className="text-zinc-400 text-[10px]">({liveTimeWindow}h)</span>
          </>
        )}
      </div>
    </div>
  )
}
