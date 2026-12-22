"use client"

import * as React from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useParams } from "next/navigation"
import * as turf from "@turf/turf"
import {
  ArrowLeft,
  Flame,
  MapPin,
  Download,
  Loader2,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  TreePine,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { useHotspots } from "@/hooks/use-hotspots"
import { toast } from "sonner"

const FireMap = dynamic(() => import("@/components/fire-map").then((mod) => mod.FireMap), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full bg-zinc-100 flex items-center justify-center">
      <span className="text-xs font-medium text-zinc-500">Loading park boundary map…</span>
    </div>
  ),
})

interface ParkDetail {
  id: string
  name: string
  type: string
  areaKm2: number
  areaLabel: string
  center: [number, number] // [lng, lat]
  province: string
  hotspots: any[]
  risk: "High" | "Medium" | "Low"
}

function getParkProvince(lon: number, lat: number): string {
  if (lon > 31.8) return "Manicaland"
  if (lat < -21.0) {
    if (lon < 30.5) return "Matabeleland South"
    return "Masvingo"
  }
  if (lon < 28.5) {
    if (lat < -20.0) return "Matabeleland South"
    return "Matabeleland North"
  }
  if (lat < -20.0) {
    if (lon < 30.0) return "Matabeleland South"
    if (lon < 31.0) return "Midlands"
    return "Masvingo"
  }
  if (lat < -19.0) {
    if (lon < 29.5) return "Matabeleland North"
    if (lon < 30.5) return "Midlands"
    return "Masvingo"
  }
  if (lat > -17.5) {
    if (lon < 30.5) return "Mashonaland West"
    if (lon < 31.5) return "Mashonaland Central"
    return "Mashonaland East"
  }
  if (lon < 29.0) return "Matabeleland North"
  if (lon < 30.5) return "Mashonaland West"
  if (lon < 31.3) {
    if (lat < -17.8 && lat > -18.2 && lon > 30.8) return "Harare"
    return "Mashonaland West"
  }
  return "Mashonaland East"
}

export default function ParkDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { hotspots } = useHotspots(3)
  const [park, setPark] = React.useState<ParkDetail | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [basemap, setBasemap] = React.useState<"osm" | "satellite" | "hybrid">("hybrid")

  React.useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/data/parks.json")
        const data = await res.json()
        const features = data.features || []
        const idx = features.findIndex(
          (f: any, i: number) =>
            String(f.properties?.SITE_ID) === String(id) ||
            String(f.properties?.SITE_PID) === String(id) ||
            `park-${i}` === String(id)
        )
        if (idx === -1) {
          setPark(null)
          setLoading(false)
          return
        }

        const f = features[idx]
        const name = f.properties?.NAME || f.properties?.NAME_ENG || "Unnamed Protected Area"

        // Centroid [lng, lat]
        let lon = 29.1549
        let lat = -19.0154
        try {
          const c = turf.centerOfMass(f)
          lon = c.geometry.coordinates[0]
          lat = c.geometry.coordinates[1]
        } catch {
          let coords = f.geometry?.coordinates
          while (Array.isArray(coords?.[0]) && Array.isArray(coords?.[0]?.[0])) {
            coords = coords[0]
          }
          if (Array.isArray(coords?.[0]) && coords[0].length >= 2) {
            lon = coords[0][0]
            lat = coords[0][1]
          }
        }

        // Spatial point-in-polygon + name match for active hotspots
        const matchedHotspots = (hotspots || []).filter((h: any) => {
          const nameMatch = String(h.location_name || "")
            .toLowerCase()
            .includes(name.toLowerCase())
          if (nameMatch) return true

          const hLat = Number(h.latitude ?? h.lat)
          const hLng = Number(h.longitude ?? h.lng)
          if (isNaN(hLat) || isNaN(hLng)) return false
          try {
            if (f.geometry?.type === "Polygon" || f.geometry?.type === "MultiPolygon") {
              return turf.booleanPointInPolygon(turf.point([hLng, hLat]), f)
            }
          } catch {
            return false
          }
          return false
        })

        const count = matchedHotspots.length
        const risk: "High" | "Medium" | "Low" =
          count >= 5 ? "High" : count > 0 ? "Medium" : "Low"
        const areaKm2 = Math.round(Number(f.properties?.GIS_AREA || 0))

        setPark({
          id: String(f.properties?.SITE_ID || f.properties?.SITE_PID || `park-${idx}`),
          name,
          type: f.properties?.DESIG_ENG || f.properties?.DESIG || "National Park",
          areaKm2,
          areaLabel: `${areaKm2.toLocaleString()} km²`,
          center: [lon, lat],
          province: getParkProvince(lon, lat),
          hotspots: matchedHotspots,
          risk,
        })
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id, hotspots])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] bg-zinc-100/80">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 text-primary animate-spin" />
          <p className="text-sm font-medium text-zinc-600">Loading protected area profile…</p>
        </div>
      </div>
    )
  }

  if (!park) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] bg-zinc-100/80">
        <div className="bg-white border border-zinc-300 rounded-lg p-8 text-center max-w-sm space-y-3 shadow-2xs">
          <AlertTriangle className="h-8 w-8 text-orange-600 mx-auto" />
          <h2 className="text-base font-heading font-bold text-zinc-900">
            Protected Area Not Found
          </h2>
          <p className="text-xs text-zinc-500">
            No protected area with ID <span className="font-mono">{id}</span> was found in the
            national parks registry.
          </p>
          <Link
            href="/national-parks"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-md bg-primary text-white text-xs font-semibold hover:bg-primary/90"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to National Parks
          </Link>
        </div>
      </div>
    )
  }

  const peakFRP =
    park.hotspots.length > 0
      ? Math.max(...park.hotspots.map((h: any) => Number(h.frp || 0)))
      : 0

  const handleExportBrief = () => {
    const lines = [
      "ZIMFIREWATCH v2.0 — PROTECTED AREA FIRE STATUS BRIEF",
      "============================================================",
      `Protected Area : ${park.name}`,
      `WDPA Site ID   : ${park.id}`,
      `Designation    : ${park.type}`,
      `Province       : ${park.province}`,
      `GIS Area       : ${park.areaLabel}`,
      `Centroid       : ${park.center[1].toFixed(4)}°, ${park.center[0].toFixed(4)}° (WGS 84)`,
      `Risk Status    : ${park.risk}`,
      `Active Fires   : ${park.hotspots.length} (Last 72h)`,
      `Peak FRP       : ${peakFRP > 0 ? `${peakFRP.toFixed(1)} MW` : "N/A"}`,
      `Generated      : ${new Date().toLocaleString("en-ZW")} CAT`,
      "",
      "Source: NASA FIRMS (VIIRS & MODIS) · ZINGSA",
    ].join("\n")

    const blob = new Blob([lines], { type: "text/plain;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${park.name.replace(/\s+/g, "_")}_Fire_Brief.txt`
    a.click()
    URL.revokeObjectURL(url)
    toast.success("Park fire brief downloaded.")
  }

  return (
    <div className="flex flex-col min-h-full bg-zinc-100/80">
      {/* Page Sub-Header */}
      <div className="bg-white border-b border-zinc-300 px-6 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="space-y-1">
          <nav className="flex items-center gap-1.5 text-xs text-zinc-500">
            <Link
              href="/national-parks"
              className="inline-flex items-center gap-1 hover:text-primary font-medium transition-colors"
            >
              <ArrowLeft className="h-3 w-3" />
              National Parks
            </Link>
            <span className="text-zinc-300">/</span>
            <span className="text-zinc-700 font-medium">{park.name}</span>
          </nav>

          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h1 className="text-lg font-heading font-bold text-zinc-900 leading-tight">
              {park.name}
            </h1>
            <span className="text-xs text-zinc-500">
              {park.type} · {park.province}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium",
              park.risk === "High"
                ? "bg-red-50 text-red-700 border-red-300"
                : park.risk === "Medium"
                ? "bg-orange-50 text-orange-700 border-orange-300"
                : "bg-emerald-50 text-primary border-emerald-300"
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                park.risk === "High"
                  ? "bg-red-600"
                  : park.risk === "Medium"
                  ? "bg-orange-600"
                  : "bg-primary"
              )}
            />
            {park.risk} Risk
          </span>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportBrief}
            className="h-9 px-3.5 text-xs font-medium bg-white border-zinc-300 hover:bg-zinc-50"
          >
            <Download className="mr-1.5 h-3.5 w-3.5 text-primary" />
            Export Brief
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-5 sm:p-6 max-w-[1600px] w-full mx-auto space-y-5">
        {/* Compact 4-Card KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">GIS Footprint</span>
              <span className="text-[10px] text-zinc-500">WDPA Boundary</span>
            </div>
            <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
              {park.areaLabel}
            </p>
          </div>

          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Active Fires (72h)</span>
              <span className="text-[10px] text-orange-700 font-medium">NASA FIRMS</span>
            </div>
            <p
              className={cn(
                "text-xl font-heading font-bold tabular-nums leading-tight mt-1",
                park.hotspots.length > 0 ? "text-orange-700" : "text-primary"
              )}
            >
              {park.hotspots.length}
            </p>
          </div>

          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Peak Fire Power</span>
              <span className="text-[10px] text-zinc-500">Max FRP</span>
            </div>
            <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
              {peakFRP > 0 ? `${peakFRP.toFixed(1)} MW` : "—"}
            </p>
          </div>

          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Current Risk Level</span>
              <span className="text-[10px] text-zinc-500">Status</span>
            </div>
            <p
              className={cn(
                "text-xl font-heading font-bold leading-tight mt-1",
                park.risk === "High"
                  ? "text-red-700"
                  : park.risk === "Medium"
                  ? "text-orange-700"
                  : "text-primary"
              )}
            >
              {park.risk}
            </p>
          </div>
        </div>

        {/* 12-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 8 Cols: Interactive Park Map + Active Detections Table */}
          <div className="lg:col-span-8 space-y-5">
            {/* Park Boundary Map */}
            <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs overflow-hidden">
              <div className="px-5 py-3 border-b border-zinc-200 bg-zinc-50/70 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TreePine className="h-4 w-4 text-primary" />
                  <span className="text-sm font-heading font-semibold text-zinc-900">
                    Protected Area Boundary &amp; Active Detections
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: "osm", label: "Streets" },
                      { id: "satellite", label: "Satellite" },
                      { id: "hybrid", label: "Hybrid" },
                    ] as const
                  ).map((b) => (
                    <Button
                      key={b.id}
                      type="button"
                      size="sm"
                      variant={basemap === b.id ? "default" : "outline"}
                      onClick={() => setBasemap(b.id)}
                      className={cn(
                        "h-7 px-2.5 text-xs font-medium",
                        basemap === b.id
                          ? "bg-primary text-white hover:bg-primary/90"
                          : "border-zinc-300 bg-white text-zinc-700"
                      )}
                    >
                      {b.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="h-[420px] w-full relative">
                <FireMap
                  style={basemap}
                  center={park.center}
                  zoom={9}
                  className="h-full w-full"
                  activeLayers={{
                    parks: true,
                    fires: true,
                    provinces: true,
                  }}
                  hotspots={hotspots}
                  layerOpacities={{
                    parks: 0.35,
                    fires: 0.9,
                    provinces: 0.85,
                  }}
                />
              </div>
            </div>

            {/* Active Detections Inside Park */}
            <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs overflow-hidden">
              <div className="px-5 py-3 border-b border-zinc-200 bg-zinc-50/70 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-orange-600" />
                  <span className="text-sm font-heading font-semibold text-zinc-900">
                    Active Fire Detections in {park.name}
                  </span>
                </div>
                <span className="text-xs text-zinc-500 tabular-nums">
                  {park.hotspots.length} detected (last 72h)
                </span>
              </div>

              {park.hotspots.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <ShieldCheck className="h-7 w-7 text-primary mx-auto" />
                  <p className="text-sm font-semibold text-zinc-800">
                    No Active Fires Detected Inside This Park
                  </p>
                  <p className="text-xs text-zinc-500 max-w-md mx-auto">
                    NASA FIRMS (VIIRS 375m and MODIS 1 km) recorded no thermal anomalies within{" "}
                    {park.name}&apos;s boundary over the past 72 hours.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-zinc-50 border-b border-zinc-200">
                      <TableRow className="hover:bg-transparent border-none">
                        <TableHead className="text-xs font-semibold text-zinc-600 py-2.5 pl-5">
                          Acquisition
                        </TableHead>
                        <TableHead className="text-xs font-semibold text-zinc-600 py-2.5">
                          Sensor
                        </TableHead>
                        <TableHead className="text-right text-xs font-semibold text-zinc-600 py-2.5">
                          FRP (MW)
                        </TableHead>
                        <TableHead className="text-xs font-semibold text-zinc-600 py-2.5">
                          Confidence
                        </TableHead>
                        <TableHead className="text-right text-xs font-semibold text-zinc-600 py-2.5 pr-5">
                          Coordinates
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {park.hotspots.map((h: any, i: number) => (
                        <TableRow key={i} className="border-b border-zinc-100">
                          <TableCell className="pl-5 py-2.5 text-xs text-zinc-700 tabular-nums">
                            {h.acq_date || "Recent"} {h.acq_time ? `${h.acq_time} UTC` : ""}
                          </TableCell>
                          <TableCell className="py-2.5 text-xs text-zinc-700">
                            {h.sensor || h.instrument || "VIIRS"}
                          </TableCell>
                          <TableCell className="py-2.5 text-right text-xs font-semibold text-orange-700 tabular-nums">
                            {Number(h.frp || 0).toFixed(1)}
                          </TableCell>
                          <TableCell className="py-2.5 text-xs capitalize text-zinc-700">
                            {h.confidence || "Nominal"}
                          </TableCell>
                          <TableCell className="pr-5 py-2.5 text-right text-xs font-mono text-zinc-600 tabular-nums">
                            {Number(h.latitude ?? h.lat ?? 0).toFixed(4)}°,{" "}
                            {Number(h.longitude ?? h.lng ?? 0).toFixed(4)}°
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </div>

          {/* Right 4 Cols: Metadata & Response Readiness */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs p-5 space-y-4">
              <div className="border-b border-zinc-200 pb-2.5">
                <h2 className="text-sm font-heading font-semibold text-zinc-900">
                  Protected Area Details
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  National conservation registry metadata
                </p>
              </div>

              <div className="divide-y divide-zinc-100 text-xs">
                {[
                  { label: "WDPA Site ID", value: park.id },
                  { label: "Designation", value: park.type },
                  { label: "Province", value: park.province },
                  { label: "GIS Area", value: park.areaLabel },
                  {
                    label: "Centroid (WGS 84)",
                    value: `${park.center[1].toFixed(4)}°, ${park.center[0].toFixed(4)}°`,
                  },
                  { label: "Sensors Monitored", value: "VIIRS (375m) & MODIS (1 km)" },
                  { label: "Overpass Latency", value: "~3 hours near real-time" },
                ].map((row) => (
                  <div key={row.label} className="flex justify-between gap-3 py-2">
                    <span className="text-zinc-500">{row.label}</span>
                    <span className="font-medium text-zinc-900 text-right">{row.value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs p-5 space-y-4">
              <div className="border-b border-zinc-200 pb-2.5">
                <h2 className="text-sm font-heading font-semibold text-zinc-900">
                  Operational Status
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Recommended monitoring posture based on current detections
                </p>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-start gap-2.5 p-3 rounded-md bg-zinc-50 border border-zinc-200">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-zinc-900">Satellite Monitoring Active</p>
                    <p className="text-zinc-600 mt-0.5">
                      Automated NASA FIRMS ingestion checks this park boundary on every satellite
                      overpass.
                    </p>
                  </div>
                </div>

                {park.risk === "High" && (
                  <div className="flex items-start gap-2.5 p-3 rounded-md bg-red-50 border border-red-200">
                    <AlertTriangle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-red-900">Elevated Fire Activity</p>
                      <p className="text-red-800/90 mt-0.5">
                        Multiple active fire detections inside {park.name}. Notify ZimParks rangers
                        and EMA provincial officers for ground verification.
                      </p>
                    </div>
                  </div>
                )}

                {park.risk === "Medium" && (
                  <div className="flex items-start gap-2.5 p-3 rounded-md bg-orange-50 border border-orange-200">
                    <Flame className="h-4 w-4 text-orange-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-orange-900">Active Fire Watch</p>
                      <p className="text-orange-800/90 mt-0.5">
                        Localized fire detections recorded. Continue monitoring fire spread and
                        wind conditions across park boundaries.
                      </p>
                    </div>
                  </div>
                )}

                {park.risk === "Low" && (
                  <div className="flex items-start gap-2.5 p-3 rounded-md bg-emerald-50 border border-emerald-200">
                    <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-zinc-900">Routine Monitoring</p>
                      <p className="text-zinc-600 mt-0.5">
                        No active fire alerts currently triggered inside this protected area.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
