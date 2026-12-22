"use client"

import * as React from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import * as turf from "@turf/turf"
import {
  Search,
  Globe,
  RefreshCw,
  FileSpreadsheet,
  Map as MapIcon,
  Table as TableIcon,
  Flame,
  MapPin,
  ArrowUpDown,
  ExternalLink,
  Loader2,
  FileText,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { ZIMBABWE_PROVINCES } from "@/lib/constants"

const FireMap = dynamic(() => import("@/components/fire-map").then((mod) => mod.FireMap), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full bg-zinc-100 flex items-center justify-center">
      <span className="text-xs font-medium text-zinc-500">Loading protected areas map…</span>
    </div>
  ),
})

interface Park {
  id: string
  name: string
  type: string
  areaKm2: number
  areaLabel: string
  center: [number, number] // [lng, lat] for MapLibre
  hotspots: number
  risk: "High" | "Medium" | "Low"
  province: string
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

type SortField = "hotspots" | "areaKm2" | "name"

export default function NationalParksPage() {
  const { hotspots } = useHotspots(3)
  const [parks, setParks] = React.useState<Park[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [selectedProvince, setSelectedProvince] = React.useState("all")
  const [riskFilter, setRiskFilter] = React.useState<string>("all")
  const [sortField, setSortField] = React.useState<SortField>("hotspots")
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc")
  const [activeTab, setActiveTab] = React.useState("directory")
  const [isSyncing, setIsSyncing] = React.useState(false)
  const [lastUpdated, setLastUpdated] = React.useState<Date>(new Date())

  // Map view state
  const [focusedPark, setFocusedPark] = React.useState<Park | null>(null)
  const [mapBasemap, setMapBasemap] = React.useState<"osm" | "satellite" | "hybrid">("hybrid")

  const loadParks = React.useCallback(
    async (showToast = false) => {
      try {
        const res = await fetch("/data/parks.json", { cache: "no-store" })
        if (!res.ok) throw new Error("Failed to fetch parks dataset")
        const data = await res.json()

        // Pre-parse valid hotspot points for spatial intersection
        const validPoints = (hotspots || [])
          .map((h: any) => {
            const lat = Number(h.latitude ?? h.lat)
            const lng = Number(h.longitude ?? h.lng)
            if (isNaN(lat) || isNaN(lng)) return null
            return {
              raw: h,
              pt: turf.point([lng, lat]),
            }
          })
          .filter(Boolean) as Array<{ raw: any; pt: ReturnType<typeof turf.point> }>

        const mapped: Park[] = (data.features || []).map((f: any, idx: number) => {
          const name = f.properties?.NAME || f.properties?.NAME_ENG || "Unnamed Protected Area"

          // Extract centroid cleanly
          let lon = 29.1549
          let lat = -19.0154
          try {
            const centerPt = turf.centerOfMass(f)
            lon = centerPt.geometry.coordinates[0]
            lat = centerPt.geometry.coordinates[1]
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

          // Count hotspots inside the polygon OR matching park name
          let count = 0
          for (const item of validPoints) {
            const nameMatch = String(item.raw.location_name || "")
              .toLowerCase()
              .includes(name.toLowerCase())
            if (nameMatch) {
              count++
              continue
            }
            try {
              if (
                (f.geometry?.type === "Polygon" || f.geometry?.type === "MultiPolygon") &&
                turf.booleanPointInPolygon(item.pt, f)
              ) {
                count++
              }
            } catch {
              // ignore malformed polygon
            }
          }

          const risk: "High" | "Medium" | "Low" =
            count >= 5 ? "High" : count > 0 ? "Medium" : "Low"
          const areaKm2 = Math.round(Number(f.properties?.GIS_AREA || 0))

          return {
            id: String(f.properties?.SITE_ID || f.properties?.SITE_PID || `park-${idx}`),
            name,
            type: f.properties?.DESIG_ENG || f.properties?.DESIG || "National Park",
            areaKm2,
            areaLabel: `${areaKm2.toLocaleString()} km²`,
            center: [lon, lat],
            hotspots: count,
            risk,
            province: getParkProvince(lon, lat),
          }
        })

        setParks(mapped)
        setLastUpdated(new Date())
        if (showToast) toast.success("Protected areas fire status refreshed.")
      } catch (err) {
        console.error(err)
        if (showToast) toast.error("Failed to refresh protected areas data.")
      } finally {
        setLoading(false)
        setIsSyncing(false)
      }
    },
    [hotspots]
  )

  React.useEffect(() => {
    loadParks(false)
  }, [loadParks])

  const handleRefresh = () => {
    setIsSyncing(true)
    loadParks(true)
  }

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortField(field)
      setSortDir(field === "name" ? "asc" : "desc")
    }
  }

  const filteredParks = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return parks
      .filter((p) => {
        if (selectedProvince !== "all" && p.province !== selectedProvince) return false
        if (riskFilter !== "all" && p.risk !== riskFilter) return false
        if (
          q &&
          !p.name.toLowerCase().includes(q) &&
          !p.type.toLowerCase().includes(q) &&
          !p.province.toLowerCase().includes(q)
        ) {
          return false
        }
        return true
      })
      .sort((a, b) => {
        const mul = sortDir === "asc" ? 1 : -1
        if (sortField === "name") return a.name.localeCompare(b.name) * mul
        const diff = (a[sortField] - b[sortField]) * mul
        if (diff !== 0) return diff
        return b.areaKm2 - a.areaKm2
      })
  }, [parks, search, selectedProvince, riskFilter, sortField, sortDir])

  const stats = React.useMemo(() => {
    const totalArea = parks.reduce((acc, p) => acc + p.areaKm2, 0)
    const activeFires = parks.reduce((acc, p) => acc + p.hotspots, 0)
    const highRisk = parks.filter((p) => p.risk === "High").length
    const mediumRisk = parks.filter((p) => p.risk === "Medium").length
    return {
      totalParks: parks.length,
      activeFires,
      highRisk,
      mediumRisk,
      totalArea: `${totalArea.toLocaleString()} km²`,
    }
  }, [parks])

  const handleExportCSV = () => {
    if (filteredParks.length === 0) {
      toast.error("No protected areas to export.")
      return
    }
    const headers = ["Protected Area", "Designation", "Province", "Area (km2)", "Active Fires", "Risk Level"]
    const rows = filteredParks.map((p) => [
      `"${p.name}"`,
      `"${p.type}"`,
      `"${p.province}"`,
      p.areaKm2,
      p.hotspots,
      p.risk,
    ])
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `ZimFireWatch-Protected-Areas-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${filteredParks.length} protected areas to CSV.`)
  }

  const handleDownloadBrief = () => {
    const affected = [...parks].filter((p) => p.hotspots > 0).sort((a, b) => b.hotspots - a.hotspots)
    const lines = [
      "ZIMFIREWATCH v2.0 — PROTECTED AREAS FIRE STATUS BRIEF",
      `Generated: ${new Date().toLocaleString("en-ZW")} CAT`,
      "============================================================",
      "",
      `Total Protected Areas Monitored : ${stats.totalParks}`,
      `Total Protected Estate          : ${stats.totalArea}`,
      `Active Fire Detections in Parks : ${stats.activeFires}`,
      `High-Risk Parks (>= 5 fires)    : ${stats.highRisk}`,
      `Medium-Risk Parks (1-4 fires)   : ${stats.mediumRisk}`,
      "",
      "PROTECTED AREAS WITH ACTIVE DETECTIONS:",
      ...(affected.length > 0
        ? affected.map(
            (p, i) =>
              `  ${i + 1}. ${p.name} (${p.province}) — ${p.hotspots} active fire(s) | Risk: ${p.risk} | Area: ${p.areaLabel}`
          )
        : ["  No active fire detections currently inside protected area boundaries."]),
      "",
      "Data Source: NASA FIRMS (VIIRS 375m & MODIS 1 km) · ZINGSA",
    ].join("\n")

    const blob = new Blob([lines], { type: "text/plain;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `ZimFireWatch-Parks-Brief-${new Date().toISOString().slice(0, 10)}.txt`
    a.click()
    URL.revokeObjectURL(url)
    toast.success("Protected areas brief downloaded.")
  }

  const locateOnMap = (park: Park) => {
    setFocusedPark(park)
    setActiveTab("map")
  }

  if (loading && parks.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] bg-zinc-100/80">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 text-primary animate-spin" />
          <p className="text-sm font-medium text-zinc-600">
            Loading Zimbabwe&apos;s national parks and protected areas…
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-full bg-zinc-100/80">
      {/* Page Sub-Header */}
      <div className="bg-white border-b border-zinc-300 px-6 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div>
          <h1 className="text-lg font-heading font-bold tracking-tight text-zinc-900 leading-tight">
            National Parks &amp; Protected Areas
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Real-time wildfire exposure across Zimbabwe&apos;s conservation estate · Updated{" "}
            {lastUpdated.toLocaleTimeString("en-ZW", { hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadBrief}
            className="h-9 px-3.5 font-medium text-xs bg-white border border-zinc-300 hover:bg-zinc-50"
          >
            <FileText className="mr-1.5 h-3.5 w-3.5 text-primary" />
            Status Brief
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="h-9 px-3.5 font-medium text-xs bg-white border border-zinc-300 hover:bg-zinc-50"
          >
            <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5 text-primary" />
            Export CSV
          </Button>
          <Button
            variant="default"
            size="sm"
            disabled={isSyncing}
            onClick={handleRefresh}
            className="h-9 px-3.5 font-semibold text-xs bg-primary text-white hover:bg-primary/90"
          >
            <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", isSyncing && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Full-Width Tabbed Workspace */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
        <div className="bg-white border-b border-zinc-300 px-6 sm:px-8 overflow-x-auto">
          <TabsList className="bg-transparent border-none h-11 p-0 gap-6 whitespace-nowrap">
            <TabsTrigger
              value="directory"
              className="h-11 px-1 rounded-none bg-transparent shadow-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary text-xs font-semibold text-zinc-600 gap-2"
            >
              <TableIcon className="h-3.5 w-3.5" />
              Protected Areas Directory ({parks.length})
            </TabsTrigger>
            <TabsTrigger
              value="map"
              className="h-11 px-1 rounded-none bg-transparent shadow-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary text-xs font-semibold text-zinc-600 gap-2"
            >
              <MapIcon className="h-3.5 w-3.5" />
              Parks Fire Map
            </TabsTrigger>
          </TabsList>
        </div>

        {/* TAB 1: PROTECTED AREAS DIRECTORY (Full-Width) */}
        <TabsContent
          value="directory"
          className="m-0 p-5 sm:p-6 max-w-[1600px] w-full mx-auto space-y-5"
        >
          {/* Compact KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Protected Areas</span>
                <span className="text-[10px] text-primary font-medium">ZimParks Estate</span>
              </div>
              <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
                {stats.totalParks}
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Active Fires in Parks</span>
                <span className="text-[10px] text-orange-700 font-medium">Last 72h</span>
              </div>
              <p className="text-xl font-heading font-bold text-orange-700 tabular-nums leading-tight mt-1">
                {stats.activeFires}
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Parks with Fire Risk</span>
                <span className="text-[10px] text-zinc-500">
                  {stats.highRisk} high · {stats.mediumRisk} med
                </span>
              </div>
              <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
                {stats.highRisk + stats.mediumRisk}
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Total Protected Area</span>
                <span className="text-[10px] text-zinc-500">GIS Footprint</span>
              </div>
              <p className="text-xl font-heading font-bold text-primary tabular-nums leading-tight mt-1">
                {stats.totalArea}
              </p>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs p-3.5 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
              <Input
                placeholder="Search protected areas by name, designation, or province…"
                className="pl-9 h-9 bg-zinc-50 border-zinc-300 shadow-none text-xs placeholder:text-zinc-400 focus-visible:ring-1 focus-visible:ring-primary"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <Select value={selectedProvince} onValueChange={(v) => v && setSelectedProvince(v)}>
              <SelectTrigger className="h-9 w-[180px] bg-white border-zinc-300 text-xs font-medium">
                <Globe className="mr-2 h-3.5 w-3.5 text-primary" />
                <SelectValue placeholder="Province" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Provinces
                </SelectItem>
                {ZIMBABWE_PROVINCES.map((p) => (
                  <SelectItem key={p} value={p} className="text-xs">
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-1.5">
              {(["all", "High", "Medium", "Low"] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setRiskFilter(tier)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors",
                    riskFilter === tier
                      ? "bg-primary text-white border-primary"
                      : "bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-100"
                  )}
                >
                  {tier === "all" ? "All Risks" : tier}
                </button>
              ))}
            </div>
          </div>

          {/* Full-Width Directory Table */}
          <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-zinc-50 border-b border-zinc-200">
                  <TableRow className="hover:bg-transparent border-none">
                    <TableHead className="text-xs font-semibold text-zinc-600 py-3 pl-5">
                      <button
                        type="button"
                        onClick={() => toggleSort("name")}
                        className="inline-flex items-center gap-1 hover:text-zinc-900"
                      >
                        Protected Area <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-zinc-600 py-3">
                      Designation
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-zinc-600 py-3">
                      Province
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold text-zinc-600 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("areaKm2")}
                        className="inline-flex items-center gap-1 hover:text-zinc-900 ml-auto"
                      >
                        Area <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold text-zinc-600 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("hotspots")}
                        className="inline-flex items-center gap-1 hover:text-zinc-900 ml-auto"
                      >
                        Active Fires <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </TableHead>
                    <TableHead className="text-center text-xs font-semibold text-zinc-600 py-3">
                      Risk Status
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold text-zinc-600 py-3 pr-5">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredParks.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-12 text-center text-xs text-zinc-500">
                        No protected areas match your current search or filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredParks.map((park) => (
                      <TableRow
                        key={park.id}
                        className="hover:bg-zinc-50 transition-colors border-b border-zinc-100"
                      >
                        <TableCell className="pl-5 py-3 font-semibold text-xs text-zinc-900">
                          {park.name}
                        </TableCell>
                        <TableCell className="py-3 text-xs text-zinc-600">{park.type}</TableCell>
                        <TableCell className="py-3 text-xs text-zinc-600">{park.province}</TableCell>
                        <TableCell className="py-3 text-right text-xs text-zinc-700 tabular-nums">
                          {park.areaLabel}
                        </TableCell>
                        <TableCell className="py-3 text-right text-xs font-semibold tabular-nums">
                          <span
                            className={park.hotspots > 0 ? "text-orange-700" : "text-zinc-500"}
                          >
                            {park.hotspots}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 text-center">
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[11px] font-medium h-5 px-2",
                              park.risk === "High"
                                ? "bg-red-50 text-red-700 border-red-300"
                                : park.risk === "Medium"
                                ? "bg-orange-50 text-orange-700 border-orange-300"
                                : "bg-emerald-50 text-primary border-emerald-300"
                            )}
                          >
                            {park.risk}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3 pr-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => locateOnMap(park)}
                              className="h-7 px-2.5 text-xs border-zinc-300 bg-white hover:bg-zinc-100"
                            >
                              <MapPin className="h-3 w-3 mr-1 text-primary" />
                              Map
                            </Button>
                            <Link
                              href={`/national-parks/${park.id}`}
                              className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white hover:bg-primary hover:text-white hover:border-primary text-xs font-medium text-zinc-700 transition-colors"
                            >
                              Details
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: PARKS FIRE MAP (Full-Width) */}
        <TabsContent value="map" className="m-0 p-4 sm:p-5 max-w-[1600px] w-full mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left Park Quick-Jump Sidebar */}
            <div className="lg:col-span-3 bg-white rounded-lg border border-zinc-300 shadow-2xs flex flex-col overflow-hidden h-72 lg:h-[calc(100vh-11.5rem)] lg:min-h-[580px]">
              <div className="p-3.5 border-b border-zinc-200 bg-zinc-50/70 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-800">Jump to Protected Area</span>
                  <span className="text-[11px] text-zinc-500 tabular-nums">
                    {filteredParks.length} shown
                  </span>
                </div>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                  <Input
                    placeholder="Filter parks…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8 h-8 bg-white border-zinc-300 text-xs"
                  />
                </div>
                <div className="grid grid-cols-3 gap-1">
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
                      variant={mapBasemap === b.id ? "default" : "outline"}
                      onClick={() => setMapBasemap(b.id)}
                      className={cn(
                        "h-7 text-[11px] font-medium px-2",
                        mapBasemap === b.id
                          ? "bg-primary text-white hover:bg-primary/90"
                          : "border-zinc-300 bg-white text-zinc-700"
                      )}
                    >
                      {b.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 custom-scrollbar">
                {filteredParks.map((park) => {
                  const isSelected = focusedPark?.id === park.id
                  return (
                    <button
                      key={park.id}
                      type="button"
                      onClick={() => setFocusedPark(park)}
                      className={cn(
                        "w-full text-left px-3.5 py-2.5 transition-colors flex items-center justify-between gap-2",
                        isSelected ? "bg-primary/10" : "hover:bg-zinc-50"
                      )}
                    >
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "text-xs font-semibold truncate",
                            isSelected ? "text-primary" : "text-zinc-900"
                          )}
                        >
                          {park.name}
                        </p>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {park.province} · {park.areaLabel}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[11px] font-medium h-5 px-1.5 shrink-0 tabular-nums",
                          park.hotspots > 0
                            ? "bg-orange-50 text-orange-700 border-orange-300"
                            : "bg-zinc-50 text-zinc-600 border-zinc-200"
                        )}
                      >
                        {park.hotspots}
                      </Badge>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Right Full-Size Interactive Parks Map */}
            <div className="lg:col-span-9 relative rounded-lg border border-zinc-300 shadow-2xs overflow-hidden bg-white h-[460px] lg:h-[calc(100vh-11.5rem)] lg:min-h-[580px]">
              <FireMap
                key={focusedPark ? `park-${focusedPark.id}` : "parks-national"}
                style={mapBasemap}
                center={focusedPark ? focusedPark.center : [29.8, -19.0]}
                zoom={focusedPark ? 9 : 6}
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

              {/* Top-left summary pill inside map */}
              <div className="absolute top-3 left-3 z-20 bg-white/95 border border-zinc-300 rounded-md px-3.5 py-2 shadow-sm flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-orange-600" />
                  <span className="font-semibold text-zinc-900 tabular-nums">
                    {stats.activeFires} active fires in parks
                  </span>
                </div>
                <span className="text-zinc-300">|</span>
                <span className="text-zinc-600">
                  {stats.totalParks} protected areas ({stats.totalArea})
                </span>
              </div>

              {/* Selected Park Info Card */}
              {focusedPark && (
                <div className="absolute top-3 right-3 z-20 w-72 bg-white border border-zinc-300 rounded-lg shadow-md overflow-hidden">
                  <div className="px-3.5 py-2 bg-primary text-white flex items-center justify-between">
                    <span className="text-xs font-semibold truncate pr-2">{focusedPark.name}</span>
                    <button
                      type="button"
                      onClick={() => setFocusedPark(null)}
                      className="text-white/80 hover:text-white shrink-0"
                      aria-label="Reset view"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="p-3.5 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Designation</span>
                        <span className="font-semibold text-zinc-900">{focusedPark.type}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Province</span>
                        <span className="font-semibold text-zinc-900">{focusedPark.province}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Area</span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {focusedPark.areaLabel}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Active Fires</span>
                        <span className="font-semibold text-orange-700 tabular-nums">
                          {focusedPark.hotspots} ({focusedPark.risk} risk)
                        </span>
                      </div>
                    </div>
                    <Link
                      href={`/national-parks/${focusedPark.id}`}
                      className="w-full h-8 inline-flex items-center justify-center gap-1.5 rounded-md bg-primary hover:bg-primary/90 text-white text-xs font-semibold transition-colors"
                    >
                      Open Park Profile
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
