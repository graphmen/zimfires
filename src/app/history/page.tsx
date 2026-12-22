"use client"

import * as React from "react"
import {
  Search,
  Calendar,
  Globe,
  Filter,
  MapPin,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  FileSpreadsheet,
  Flame,
  ArrowUpDown,
} from "lucide-react"
import { getObservations, getAggregateStats } from "@/app/actions/observation-actions"
import { toast } from "sonner"
import { ExportButton } from "@/components/reports/export-button"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import dynamic from "next/dynamic"
import { cn } from "@/lib/utils"
import { ZIMBABWE_PROVINCES, ZIMBABWE_DISTRICTS } from "@/lib/constants"

const FireMap = dynamic(() => import("@/components/fire-map").then((mod) => mod.FireMap), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full bg-zinc-100 flex items-center justify-center">
      <span className="text-xs font-medium text-zinc-500">Loading map…</span>
    </div>
  ),
})

const years = [2026, 2025, 2024, 2023, 2022, 2021, 2020]
const PAGE_SIZE = 25

type SortField = "timestamp" | "frp" | "confidence" | "province"

export default function HistoryPage() {
  const [selectedYear, setSelectedYear] = React.useState("all")
  const [searchTerm, setSearchTerm] = React.useState("")
  const [selectedProvince, setSelectedProvince] = React.useState("all")
  const [selectedDistrict, setSelectedDistrict] = React.useState("all")
  const [severityFilter, setSeverityFilter] = React.useState<string>("all")
  const [sortField, setSortField] = React.useState<SortField>("timestamp")
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc")
  const [page, setPage] = React.useState(1)
  const [inspectedRecord, setInspectedRecord] = React.useState<any>(null)
  const [isSearching, setIsSearching] = React.useState(false)
  const [realRecords, setRealRecords] = React.useState<any[]>([])
  const [liveStats, setLiveStats] = React.useState<any>(null)

  const runSearch = React.useCallback(async () => {
    setIsSearching(true)
    try {
      const filters = {
        province: selectedProvince,
        district: selectedDistrict,
        year: selectedYear,
        search: searchTerm,
      }

      const [obsResult, statsResult] = await Promise.all([
        getObservations(filters),
        getAggregateStats(filters),
      ])

      if (obsResult.error) throw new Error(obsResult.error)

      const parseGeomCoords = (d: any): { lat: number | null; lng: number | null } => {
        const rawLat = d.latitude ?? d.lat ?? d.metadata?.latitude ?? d.metadata?.lat
        const rawLng = d.longitude ?? d.lon ?? d.lng ?? d.metadata?.longitude ?? d.metadata?.lon
        if (rawLat !== undefined && rawLng !== undefined && !isNaN(Number(rawLat)) && !isNaN(Number(rawLng))) {
          return { lat: Number(rawLat), lng: Number(rawLng) }
        }
        // Handle GeoJSON geom { type: 'Point', coordinates: [lng, lat] }
        if (d.geom && typeof d.geom === "object" && Array.isArray(d.geom.coordinates) && d.geom.coordinates.length >= 2) {
          return { lng: Number(d.geom.coordinates[0]), lat: Number(d.geom.coordinates[1]) }
        }
        // Handle PostGIS EWKB hex Point (0101000020E6100000 + 16 hex bytes X + 16 hex bytes Y)
        if (typeof d.geom === "string" && d.geom.length >= 50 && /^[0-9a-fA-F]+$/.test(d.geom)) {
          try {
            const hex = d.geom
            const hasSrid = hex.slice(2, 10).toLowerCase() === "01000020"
            const offset = hasSrid ? 18 : 10
            const readDoubleLE = (start: number) => {
              const bytes = new Uint8Array(8)
              for (let i = 0; i < 8; i++) {
                bytes[i] = parseInt(hex.slice(start + i * 2, start + i * 2 + 2), 16)
              }
              return new DataView(bytes.buffer).getFloat64(0, true)
            }
            const lng = readDoubleLE(offset)
            const lat = readDoubleLE(offset + 16)
            if (!isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
              return { lat, lng }
            }
          } catch {
            // ignore malformed hex
          }
        }
        return { lat: null, lng: null }
      }

      const formatSensor = (d: any) => {
        if (d.source_type && !["real-time", "realtime", "nrt"].includes(String(d.source_type).toLowerCase())) {
          return String(d.source_type)
        }
        const raw = d.sensor || d.instrument || d.satellite || d.metadata?.instrument || d.metadata?.satellite
        return raw ? String(raw).replace(/_/g, " ") : "VIIRS / MODIS"
      }

      setRealRecords(
        obsResult.data.map((d: any) => {
          const coords = parseGeomCoords(d)
          return {
            id: d.id,
            timestamp: d.observation_time ? new Date(d.observation_time).getTime() : 0,
            date: d.observation_time ? new Date(d.observation_time).toLocaleDateString() : "—",
            sensor: formatSensor(d),
            confidence:
              d.confidence === "high" || d.confidence === "h"
                ? 95
                : d.confidence === "low" || d.confidence === "l"
                ? 35
                : typeof d.confidence === "number"
                ? d.confidence
                : parseInt(d.confidence) || 65,
            frp: Number(d.frp || 0),
            brightness: Number(d.brightness || 0),
            province: d.province || "Zimbabwe",
            district: d.district || "—",
            severity:
              (d.brightness || 0) > 340
                ? "Extreme"
                : (d.brightness || 0) > 320
                ? "Severe"
                : "Moderate",
            latitude: coords.lat,
            longitude: coords.lng,
          }
        })
      )

      setLiveStats(statsResult.stats)
      setPage(1)
    } catch (error) {
      console.error(error)
      toast.error("Query Failed", {
        description: "Unable to load archived observations. Check database connectivity.",
      })
    } finally {
      setIsSearching(false)
    }
  }, [selectedProvince, selectedDistrict, selectedYear, searchTerm])

  React.useEffect(() => {
    runSearch()
  }, [])

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortField(field)
      setSortDir("desc")
    }
    setPage(1)
  }

  const severityCounts = React.useMemo(() => {
    const counts = { all: realRecords.length, Extreme: 0, Severe: 0, Moderate: 0 }
    realRecords.forEach((r) => {
      if (r.severity === "Extreme") counts.Extreme++
      else if (r.severity === "Severe") counts.Severe++
      else counts.Moderate++
    })
    return counts
  }, [realRecords])

  const processedRecords = React.useMemo(() => {
    const filtered =
      severityFilter === "all"
        ? realRecords
        : realRecords.filter((r) => r.severity === severityFilter)

    return [...filtered].sort((a, b) => {
      const mul = sortDir === "asc" ? 1 : -1
      if (sortField === "province") {
        return String(a.province).localeCompare(String(b.province)) * mul
      }
      return ((a[sortField] || 0) - (b[sortField] || 0)) * mul
    })
  }, [realRecords, severityFilter, sortField, sortDir])

  const totalPages = Math.max(1, Math.ceil(processedRecords.length / PAGE_SIZE))
  const paginatedRecords = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return processedRecords.slice(start, start + PAGE_SIZE)
  }, [processedRecords, page])

  const handleExportCSV = () => {
    if (processedRecords.length === 0) {
      toast.error("No records to export.")
      return
    }
    const headers = [
      "Record ID",
      "Date",
      "Province",
      "District",
      "Sensor",
      "FRP (MW)",
      "Confidence (%)",
      "Severity",
    ]
    const rows = processedRecords.map((r) => [
      r.id,
      r.date,
      r.province,
      r.district,
      r.sensor,
      r.frp,
      r.confidence,
      r.severity,
    ])
    const csv = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `ZimFireWatch-History-${selectedProvince}-${selectedYear}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${processedRecords.length} records to CSV.`)
  }

  const peakFRP =
    processedRecords.length > 0 ? Math.max(...processedRecords.map((r) => r.frp)) : 0

  const mapToReport = () => {
    const viirsCount = processedRecords.filter((r) =>
      String(r.sensor || "").toUpperCase().includes("VIIRS")
    ).length
    const modisCount = Math.max(0, processedRecords.length - viirsCount)
    const avgConfidence =
      processedRecords.length > 0
        ? Math.round(
            processedRecords.reduce((acc, r) => acc + (Number(r.confidence) || 0), 0) /
              processedRecords.length
          )
        : 0

    return {
      reportId: `HIST-${selectedYear}-${new Date().toISOString().slice(0, 10)}`,
      date: new Date().toLocaleDateString(),
      province: selectedProvince === "all" ? "National (Zimbabwe)" : selectedProvince,
      district: selectedDistrict === "all" ? "All Districts" : selectedDistrict,
      ward: "Consolidated",
      timeRange: selectedYear === "all" ? "All Available Seasons" : `${selectedYear} Season`,
      metrics: {
        hotspots: processedRecords.length,
        avgIntensity: liveStats?.avgBrightness ? Math.round(liveStats.avgBrightness) : 0,
        peakFRP: Math.round(peakFRP * 10) / 10,
        confidence: avgConfidence,
        burnedArea: liveStats?.estimatedArea
          ? Math.round(liveStats.estimatedArea)
          : Math.round(processedRecords.length * 14.06),
      },
      historical: {
        baselineAvg: 0,
        percentChange: 0,
        trend: "stable" as const,
      },
      sensors: {
        modis: modisCount,
        viirs: viirsCount,
      },
      summary: `Archived fire observations report covering ${processedRecords.length} recorded detections for ${
        selectedProvince === "all" ? "Zimbabwe" : selectedProvince
      } (${selectedYear === "all" ? "all years" : selectedYear}), with a peak Fire Radiative Power of ${peakFRP.toFixed(
        1
      )} MW.`,
      incidents: processedRecords.slice(0, 10).map((r) => ({
        id: String(r.id || "").slice(0, 8).toUpperCase(),
        lat: Number(r.latitude || -19.0154),
        lng: Number(r.longitude || 29.1549),
        frp: r.frp,
        confidence: `${r.confidence}%`,
        sensor: r.sensor,
      })),
    }
  }

  return (
    <div className="flex flex-col min-h-full bg-zinc-100/80">
      {/* Page Sub-Header */}
      <div className="bg-white border-b border-zinc-300 px-6 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div>
          <h2 className="text-lg font-heading font-bold text-zinc-900 leading-tight">
            Historical Fire Records
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Search, filter, inspect, and export archived NASA FIRMS fire observations across
            Zimbabwe
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="h-9 px-3.5 font-medium text-xs bg-white border border-zinc-300 hover:bg-zinc-50"
          >
            <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5 text-primary" />
            Export CSV
          </Button>
          <ExportButton
            data={mapToReport()}
            fileName={`Fire-History-${selectedProvince}-${selectedYear}.pdf`}
            variant="outline"
            showText
            label="Export PDF"
            className="h-9 px-3.5 font-medium text-xs bg-white border border-zinc-300 hover:bg-zinc-50"
          />
          <Button
            variant="default"
            size="sm"
            disabled={isSearching}
            onClick={runSearch}
            className="h-9 px-3.5 font-semibold text-xs bg-primary text-white hover:bg-primary/90"
          >
            <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", isSearching && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border-b border-zinc-300 px-6 sm:px-8 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
            <Input
              placeholder="Search records by ID, province, or district…"
              className="pl-9 h-9 bg-zinc-50 border-zinc-300 shadow-none text-xs placeholder:text-zinc-400 focus-visible:ring-1 focus-visible:ring-primary"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runSearch()}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select value={selectedYear} onValueChange={(v) => v && setSelectedYear(v)}>
              <SelectTrigger className="h-9 w-[125px] bg-white border-zinc-300 text-xs font-medium px-3">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-primary" />
                  <SelectValue placeholder="Year" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Years
                </SelectItem>
                {years.map((y) => (
                  <SelectItem key={y} value={y.toString()} className="text-xs">
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={selectedProvince}
              onValueChange={(v) => {
                if (v) {
                  setSelectedProvince(v)
                  setSelectedDistrict("all")
                }
              }}
            >
              <SelectTrigger className="h-9 w-[180px] bg-white border-zinc-300 text-xs font-medium px-3">
                <div className="flex items-center gap-2">
                  <Globe className="h-3.5 w-3.5 text-primary" />
                  <SelectValue placeholder="Province" />
                </div>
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

            <Select
              value={selectedDistrict}
              onValueChange={(v) => v && setSelectedDistrict(v)}
              disabled={selectedProvince === "all"}
            >
              <SelectTrigger className="h-9 w-[180px] bg-white border-zinc-300 text-xs font-medium px-3">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-primary" />
                  <SelectValue placeholder="District" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Districts
                </SelectItem>
                {ZIMBABWE_DISTRICTS[selectedProvince]?.map((d) => (
                  <SelectItem key={d} value={d} className="text-xs">
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="default"
              size="sm"
              onClick={runSearch}
              disabled={isSearching}
              className="h-9 px-4 font-semibold text-xs bg-primary text-white hover:bg-primary/90"
            >
              {isSearching ? (
                <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="mr-1.5 h-3.5 w-3.5" />
              )}
              Apply Filters
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-5 sm:p-6 max-w-[1600px] w-full mx-auto space-y-5">
        {/* Compact KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Matching Records</span>
              <span className="text-[10px] text-primary font-medium">
                {selectedYear === "all" ? "All Years" : selectedYear}
              </span>
            </div>
            <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
              {processedRecords.length.toLocaleString()}
            </p>
          </div>

          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Peak FRP</span>
              <span className="text-[10px] text-orange-700 font-medium">Radiative Power</span>
            </div>
            <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
              {peakFRP > 0 ? `${peakFRP.toFixed(1)} MW` : "—"}
            </p>
          </div>

          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Peak Brightness</span>
              <span className="text-[10px] text-zinc-500">Max Temp</span>
            </div>
            <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
              {liveStats?.peakBrightness !== undefined
                ? `${Number(liveStats.peakBrightness).toFixed(1)} K`
                : "—"}
            </p>
          </div>

          <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Est. Burned Area</span>
              <span className="text-[10px] text-zinc-500">Selection</span>
            </div>
            <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
              {liveStats?.estimatedArea !== undefined
                ? `${Number(liveStats.estimatedArea).toLocaleString()} ha`
                : "—"}
            </p>
          </div>
        </div>

        {/* Full-Width Records Table */}
        <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs overflow-hidden">
          <div className="px-5 py-3 border-b border-zinc-200 bg-zinc-50/70 flex flex-wrap items-center justify-between gap-3">
            {/* Quick Severity Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All", count: severityCounts.all },
                  { id: "Extreme", label: "Extreme", count: severityCounts.Extreme },
                  { id: "Severe", label: "Severe", count: severityCounts.Severe },
                  { id: "Moderate", label: "Moderate", count: severityCounts.Moderate },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    setSeverityFilter(pill.id)
                    setPage(1)
                  }}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium border transition-colors",
                    severityFilter === pill.id
                      ? "bg-primary text-white border-primary"
                      : "bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-100"
                  )}
                >
                  {pill.label}{" "}
                  <span
                    className={cn(
                      "ml-1 tabular-nums",
                      severityFilter === pill.id ? "text-emerald-100" : "text-zinc-400"
                    )}
                  >
                    {pill.count}
                  </span>
                </button>
              ))}
            </div>

            <span className="text-xs text-zinc-500">
              Click any row to inspect satellite location &amp; details
            </span>
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-zinc-50 border-b border-zinc-200">
                <TableRow className="hover:bg-transparent border-none">
                  <TableHead className="text-xs font-semibold text-zinc-600 py-3 pl-5">
                    Record ID
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-zinc-600 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("timestamp")}
                      className="inline-flex items-center gap-1 hover:text-zinc-900"
                    >
                      Date <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-zinc-600 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("province")}
                      className="inline-flex items-center gap-1 hover:text-zinc-900"
                    >
                      Province <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-zinc-600 py-3">
                    District
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-zinc-600 py-3">Sensor</TableHead>
                  <TableHead className="text-right text-xs font-semibold text-zinc-600 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("frp")}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 ml-auto"
                    >
                      FRP (MW) <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold text-zinc-600 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("confidence")}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 ml-auto"
                    >
                      Confidence <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </TableHead>
                  <TableHead className="text-center text-xs font-semibold text-zinc-600 py-3">
                    Severity
                  </TableHead>
                  <TableHead className="w-10 pr-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRecords.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-12 text-center text-xs text-zinc-500">
                      {isSearching
                        ? "Loading archived fire records…"
                        : "No fire records match the selected filters."}
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRecords.map((inc, index) => (
                    <TableRow
                      key={inc.id ? `${inc.id}-${index}` : `record-${index}`}
                      onClick={() => setInspectedRecord(inc)}
                      className="group hover:bg-zinc-50 transition-colors border-b border-zinc-100 cursor-pointer"
                    >
                      <TableCell className="font-mono font-medium text-xs pl-5 text-zinc-700">
                        {inc.id ? String(inc.id).slice(0, 8).toUpperCase() : "—"}
                      </TableCell>
                      <TableCell className="text-xs text-zinc-600 tabular-nums">
                        {inc.date}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-zinc-900">
                        {inc.province}
                      </TableCell>
                      <TableCell className="text-xs text-zinc-600">{inc.district}</TableCell>
                      <TableCell className="text-xs text-zinc-600">{inc.sensor}</TableCell>
                      <TableCell className="text-right font-semibold text-xs text-zinc-900 tabular-nums">
                        {inc.frp.toFixed(1)}
                      </TableCell>
                      <TableCell className="text-right text-xs text-zinc-700 tabular-nums">
                        {inc.confidence}%
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[11px] font-medium px-2 py-0 h-5",
                            inc.severity === "Extreme"
                              ? "border-red-300 text-red-700 bg-red-50"
                              : inc.severity === "Severe"
                              ? "border-orange-300 text-orange-700 bg-orange-50"
                              : "border-emerald-300 text-primary bg-emerald-50"
                          )}
                        >
                          {inc.severity}
                        </Badge>
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <ChevronRight className="h-4 w-4 text-zinc-400 group-hover:text-primary inline" />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Footer */}
          {processedRecords.length > 0 && (
            <div className="px-5 py-3 border-t border-zinc-200 bg-zinc-50/60 flex items-center justify-between text-xs text-zinc-600">
              <span className="tabular-nums">
                Showing {(page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, processedRecords.length)} of{" "}
                {processedRecords.length.toLocaleString()} records
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5 text-xs bg-white border-zinc-300"
                >
                  <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                  Previous
                </Button>
                <span className="text-xs font-medium text-zinc-700 tabular-nums px-1">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-2.5 text-xs bg-white border-zinc-300"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Clean Record Inspection Side Sheet */}
      <Sheet open={!!inspectedRecord} onOpenChange={(open) => !open && setInspectedRecord(null)}>
        <SheetContent className="w-full sm:w-[500px] bg-white border-l border-zinc-300 p-0 overflow-y-auto">
          {inspectedRecord && (
            <div className="flex flex-col h-full">
              <SheetHeader className="px-6 py-4 bg-zinc-50 border-b border-zinc-200">
                <SheetTitle className="text-base font-heading font-bold text-zinc-900 flex items-center gap-2">
                  <Flame className="h-4 w-4 text-orange-600" />
                  Observation {String(inspectedRecord.id || "").slice(0, 8).toUpperCase()}
                </SheetTitle>
                <SheetDescription className="text-xs text-zinc-500">
                  {[
                    inspectedRecord.district && inspectedRecord.district !== "—"
                      ? inspectedRecord.district
                      : null,
                    inspectedRecord.province || "Zimbabwe",
                  ]
                    .filter(Boolean)
                    .join(", ")}{" "}
                  · {inspectedRecord.date}
                </SheetDescription>
              </SheetHeader>

              {inspectedRecord.latitude !== null && inspectedRecord.longitude !== null ? (
                <div className="h-56 w-full border-b border-zinc-200 relative">
                  <FireMap
                    key={inspectedRecord.id}
                    style="satellite"
                    zoom={11}
                    className="h-full w-full"
                    activeLayers={{
                      fires: true,
                      provinces: true,
                      districts: true,
                    }}
                    hotspots={[
                      {
                        latitude: inspectedRecord.latitude,
                        longitude: inspectedRecord.longitude,
                        frp: inspectedRecord.frp,
                        confidence: inspectedRecord.confidence,
                        sensor: inspectedRecord.sensor,
                      },
                    ]}
                    center={[inspectedRecord.longitude, inspectedRecord.latitude]}
                  />
                </div>
              ) : (
                <div className="px-6 py-4 bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                  Spatial coordinates were not stored for this archived record.
                </div>
              )}

              <div className="p-6 space-y-5 flex-1">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200">
                    <span className="text-[11px] text-zinc-500 block">Fire Radiative Power</span>
                    <span className="text-lg font-heading font-bold text-orange-700 tabular-nums">
                      {inspectedRecord.frp.toFixed(1)} MW
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200">
                    <span className="text-[11px] text-zinc-500 block">Sensor Platform</span>
                    <span className="text-sm font-semibold text-zinc-900">
                      {inspectedRecord.sensor}
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200">
                    <span className="text-[11px] text-zinc-500 block">Confidence</span>
                    <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                      {inspectedRecord.confidence}%
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200">
                    <span className="text-[11px] text-zinc-500 block">Severity</span>
                    <span className="text-sm font-semibold text-zinc-900">
                      {inspectedRecord.severity}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-md bg-zinc-50 border border-zinc-200 flex items-center justify-between text-xs">
                  <span className="text-zinc-500 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    Coordinates
                  </span>
                  <span className="font-mono font-medium text-zinc-800 tabular-nums">
                    {inspectedRecord.latitude
                      ? `${Number(inspectedRecord.latitude).toFixed(4)}°, ${Number(
                          inspectedRecord.longitude
                        ).toFixed(4)}°`
                      : "Not recorded"}
                  </span>
                </div>

                <Separator />

                <div className="flex items-center gap-2.5">
                  <ExportButton
                    data={mapToReport()}
                    fileName={`Observation-${String(inspectedRecord.id || "").slice(0, 8)}.pdf`}
                    variant="default"
                    showText
                    label="Export PDF Report"
                    className="flex-1 h-9 bg-primary hover:bg-primary/90 text-white text-xs font-semibold rounded-md"
                  />
                  <Button
                    variant="outline"
                    className="h-9 px-4 text-xs border-zinc-300"
                    onClick={() => setInspectedRecord(null)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
