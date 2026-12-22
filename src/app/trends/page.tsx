"use client"

import * as React from "react"
import {
  TrendingUp,
  Calendar,
  Flame,
  RefreshCw,
  Globe,
  Layers,
  Filter,
  Thermometer,
  Map as MapIcon,
  BarChart3,
  MapPin,
  Info,
  Trees,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { ExportButton } from "@/components/reports/export-button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ZIMBABWE_PROVINCES, ZIMBABWE_DISTRICTS } from "@/lib/constants"
import { useHotspots } from "@/hooks/use-hotspots"
import dynamic from "next/dynamic"

const FireMap = dynamic(() => import("@/components/fire-map").then((mod) => mod.FireMap), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full bg-zinc-100 rounded-md flex items-center justify-center">
      <span className="text-xs font-medium text-zinc-500">Loading interactive map…</span>
    </div>
  ),
})

export default function TrendsPage() {
  const [fireTrends, setFireTrends] = React.useState<any[]>([])
  const [thermalTrends, setThermalTrends] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [selectedProvince, setSelectedProvince] = React.useState("all")
  const [selectedDistrict, setSelectedDistrict] = React.useState("all")
  const [isSyncing, setIsSyncing] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState("burned-area")

  // Spatial View state
  const [spatialYear, setSpatialYear] = React.useState(2024)
  const [spatialBasemap, setSpatialBasemap] = React.useState<"osm" | "satellite" | "hybrid">("osm")
  const [spatialLayers, setSpatialLayers] = React.useState<Record<string, boolean>>({
    histBurned: true,
    fires: true,
    vegetation: false,
    provinces: true,
    parks: true,
  })
  const [inspectedPoint, setInspectedPoint] = React.useState<any>(null)
  const { hotspots } = useHotspots(3)

  const loadData = React.useCallback(async (district = "Harare") => {
    try {
      const [fireRes, thermalRes] = await Promise.all([
        fetch("/data/burnt_trends.json", { cache: "no-store" }).then((res) => res.json()),
        fetch(`/api/gee/trends?district=${encodeURIComponent(district)}`, {
          cache: "no-store",
        }).then((res) => res.json()),
      ])
      setFireTrends(Array.isArray(fireRes) ? fireRes : [])
      setThermalTrends(thermalRes?.data || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadData(selectedDistrict !== "all" ? selectedDistrict : "Harare")
  }, [loadData, selectedDistrict])

  const handleRefresh = async () => {
    setIsSyncing(true)
    try {
      await loadData(selectedDistrict !== "all" ? selectedDistrict : "Harare")
      toast.success("Trend datasets refreshed.")
    } catch {
      toast.error("Failed to refresh trend datasets.")
    } finally {
      setIsSyncing(false)
    }
  }

  const toggleSpatialLayer = (key: string) => {
    setSpatialLayers((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] bg-zinc-100/80">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="h-6 w-6 text-primary animate-spin" />
          <p className="text-sm font-medium text-zinc-600">Loading historical fire trends…</p>
        </div>
      </div>
    )
  }

  const latestYear = fireTrends[fireTrends.length - 1]
  const prevYear = fireTrends[fireTrends.length - 2]
  const diff =
    latestYear && prevYear
      ? ((latestYear.area_km2 - prevYear.area_km2) / prevYear.area_km2) * 100
      : 0
  const avgArea =
    fireTrends.reduce((acc, t) => acc + (t.area_km2 || 0), 0) / (fireTrends.length || 1)
  const rankedSeasons = [...fireTrends].sort((a, b) => b.area_km2 - a.area_km2)
  const selectedYearRecord = fireTrends.find((t) => t.year === spatialYear)

  const avgTemp =
    thermalTrends.length > 0
      ? thermalTrends.reduce((acc, t) => acc + Number(t.avg_temp || 0), 0) / thermalTrends.length
      : null
  const maxTempRecord =
    thermalTrends.length > 0
      ? [...thermalTrends].sort((a, b) => Number(b.avg_temp || 0) - Number(a.avg_temp || 0))[0]
      : null
  const minTempRecord =
    thermalTrends.length > 0
      ? [...thermalTrends].sort((a, b) => Number(a.avg_temp || 0) - Number(b.avg_temp || 0))[0]
      : null

  return (
    <div className="flex flex-col min-h-full bg-zinc-100/80">
      {/* Page Sub-Header */}
      <div className="bg-white border-b border-zinc-300 px-6 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div>
          <h2 className="text-lg font-heading font-bold text-zinc-900 leading-tight">
            Historical Fire &amp; Climate Trends
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Multi-year burned area, temperature records, and public spatial fire history across
            Zimbabwe (2001–2024)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={selectedProvince}
            onValueChange={(v) => {
              if (v) {
                setSelectedProvince(v)
                setSelectedDistrict("all")
              }
            }}
          >
            <SelectTrigger className="h-9 w-[170px] bg-white border-zinc-300 text-xs font-medium px-3">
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
            <SelectTrigger className="h-9 w-[170px] bg-white border-zinc-300 text-xs font-medium px-3">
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

          <ExportButton
            data={{
              reportId: `TRENDS-${new Date().getFullYear()}`,
              date: new Date().toLocaleString(),
              province: selectedProvince === "all" ? "National (Zimbabwe)" : selectedProvince,
              district: selectedDistrict === "all" ? "All Districts" : selectedDistrict,
              ward: "Consolidated",
              timeRange: "2001–2024 Trend Analysis",
              metrics: {
                hotspots: hotspots.length,
                avgIntensity: 0,
                peakFRP: 0,
                confidence: 94,
                burnedArea: latestYear?.area_km2 || 0,
              },
              historical: {
                baselineAvg: Math.round(avgArea),
                percentChange: Math.round(diff),
                trend: diff > 0 ? "increasing" : "decreasing",
              },
              sensors: {
                modis: Math.round(hotspots.length * 0.35),
                viirs: Math.round(hotspots.length * 0.65),
              },
              summary:
                "Historical burned area analysis across Zimbabwe (2001–2024) demonstrates strong inter-annual variability driven by seasonal rainfall regimes, biomass accumulation, and land-use dynamics.",
              incidents: [],
            }}
            fileName={`Fire-Trends-${selectedProvince}.pdf`}
            variant="outline"
            showText
            label="Export PDF"
            className="h-9 px-3.5 font-medium text-xs bg-white border border-zinc-300 hover:bg-zinc-50"
          />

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
              value="burned-area"
              className="h-11 px-1 rounded-none bg-transparent shadow-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary text-xs font-semibold text-zinc-600 gap-2"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Burned Area Trends
            </TabsTrigger>
            <TabsTrigger
              value="climate"
              className="h-11 px-1 rounded-none bg-transparent shadow-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary text-xs font-semibold text-zinc-600 gap-2"
            >
              <Thermometer className="h-3.5 w-3.5" />
              Climate &amp; Temperature
            </TabsTrigger>
            <TabsTrigger
              value="spatial"
              className="h-11 px-1 rounded-none bg-transparent shadow-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary text-xs font-semibold text-zinc-600 gap-2"
            >
              <MapIcon className="h-3.5 w-3.5" />
              Spatial Fire View
            </TabsTrigger>
          </TabsList>
        </div>

        {/* TAB 1: BURNED AREA TRENDS (Full-Width) */}
        <TabsContent
          value="burned-area"
          className="m-0 p-5 sm:p-6 max-w-[1600px] w-full mx-auto space-y-5"
        >
          {/* Compact KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Long-Term Average</span>
                <span className="text-[10px] text-zinc-500">Per Season</span>
              </div>
              <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
                {Math.round(avgArea).toLocaleString()} km²
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Latest Season</span>
                <span className="text-[10px] font-medium text-orange-700">
                  {latestYear?.year || "2024"}
                </span>
              </div>
              <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
                {latestYear?.area_km2 ? `${latestYear.area_km2.toLocaleString()} km²` : "—"}
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Peak Fire Season</span>
                <span className="text-[10px] text-zinc-500">
                  {rankedSeasons[0]?.area_km2
                    ? `${rankedSeasons[0].area_km2.toLocaleString()} km²`
                    : ""}
                </span>
              </div>
              <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
                {rankedSeasons[0]?.year || "—"}
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Year-on-Year Change</span>
                <span className="text-[10px] text-zinc-500">vs Previous Year</span>
              </div>
              <p
                className={cn(
                  "text-xl font-heading font-bold tabular-nums leading-tight mt-1",
                  diff > 0 ? "text-orange-700" : "text-primary"
                )}
              >
                {diff > 0 ? "+" : ""}
                {diff.toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Main Chart + Season Ranking */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-8 border border-zinc-300 shadow-2xs rounded-lg overflow-hidden bg-white">
              <CardHeader className="flex flex-row items-center justify-between border-b border-zinc-200 bg-zinc-50/60 px-5 py-3.5">
                <div>
                  <CardTitle className="text-sm font-heading font-semibold text-zinc-900">
                    Annual Burned Area Trajectory
                  </CardTitle>
                  <CardDescription className="text-xs text-zinc-500 mt-0.5">
                    Total satellite-mapped burned area per fire season across Zimbabwe (km²)
                  </CardDescription>
                </div>
                <Badge
                  variant="outline"
                  className="text-xs font-medium border-zinc-300 text-zinc-700 bg-white"
                >
                  NASA MODIS / VIIRS
                </Badge>
              </CardHeader>
              <CardContent className="p-5">
                <div className="h-[380px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={fireTrends}>
                      <defs>
                        <linearGradient id="colorBurnedArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#235823" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#235823" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
                      <XAxis
                        dataKey="year"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fontWeight: 500, fill: "#52525b" }}
                        dy={8}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fontWeight: 500, fill: "#52525b" }}
                        tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                        dx={-6}
                      />
                      <Tooltip
                        formatter={(value: any) => [`${Number(value).toLocaleString()} km²`, "Burned Area"]}
                        contentStyle={{
                          backgroundColor: "#ffffff",
                          borderRadius: "8px",
                          border: "1px solid #d4d4d8",
                          color: "#09090b",
                          fontSize: "12px",
                          padding: "8px 12px",
                          boxShadow: "0 4px 12px rgb(0 0 0 / 0.08)",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="area_km2"
                        stroke="#235823"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#colorBurnedArea)"
                        activeDot={{ r: 5, strokeWidth: 0, fill: "#235823" }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-4 border border-zinc-300 shadow-2xs rounded-lg bg-white overflow-hidden">
              <CardHeader className="border-b border-zinc-200 bg-zinc-50/60 px-5 py-3.5">
                <CardTitle className="text-sm font-heading font-semibold text-zinc-900">
                  Fire Seasons Ranked by Burned Area
                </CardTitle>
                <CardDescription className="text-xs text-zinc-500">
                  Highest to lowest total burned area (km²)
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[420px]">
                  <div className="divide-y divide-zinc-200">
                    {rankedSeasons.map((t, idx) => (
                      <div
                        key={t.year}
                        className="flex items-center justify-between px-5 py-3 hover:bg-zinc-50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-medium text-zinc-400 w-5 tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="flex flex-col gap-1">
                            <span className="text-xs font-semibold text-zinc-900 tabular-nums">
                              {t.year} Season
                            </span>
                            <div className="h-1.5 w-32 bg-zinc-200 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary rounded-full"
                                style={{
                                  width: `${(t.area_km2 / (rankedSeasons[0]?.area_km2 || 1)) * 100}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-semibold text-zinc-900 tabular-nums">
                            {t.area_km2.toLocaleString()}
                          </span>
                          <span className="text-[11px] text-zinc-500 ml-1">km²</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>

          {/* Public Context Note */}
          <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-3xl">
              <h3 className="text-sm font-heading font-semibold text-zinc-900">
                Understanding Zimbabwe&apos;s Multi-Year Fire Trends
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Veld fires in Zimbabwe peak during the dry season between July and October,
                primarily affecting savanna woodlands (tree cover) and grasslands. Years following
                above-average rainfall often produce heavier grass fuel loads, increasing burned
                area unless early firebreaks and community fire management are in place.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveTab("spatial")}
              className="h-9 px-4 text-xs font-medium border-zinc-300 bg-white hover:bg-zinc-50 shrink-0"
            >
              <MapIcon className="mr-2 h-3.5 w-3.5 text-primary" />
              Explore Spatial Map
            </Button>
          </div>
        </TabsContent>

        {/* TAB 2: CLIMATE & TEMPERATURE (Full-Width) */}
        <TabsContent
          value="climate"
          className="m-0 p-5 sm:p-6 max-w-[1600px] w-full mx-auto space-y-5"
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Reference Area</span>
                <span className="text-[10px] text-primary font-medium">Climate Series</span>
              </div>
              <p className="text-xl font-heading font-bold text-zinc-900 leading-tight mt-1 truncate">
                {selectedDistrict !== "all"
                  ? selectedDistrict
                  : selectedProvince !== "all"
                  ? selectedProvince
                  : "Harare (National Ref.)"}
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Mean Temperature</span>
                <span className="text-[10px] text-zinc-500">Series Average</span>
              </div>
              <p className="text-xl font-heading font-bold text-zinc-900 tabular-nums leading-tight mt-1">
                {avgTemp !== null ? `${avgTemp.toFixed(1)} °C` : "—"}
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Warmest Year</span>
                <span className="text-[10px] text-orange-700 font-medium">
                  {maxTempRecord?.year || "—"}
                </span>
              </div>
              <p className="text-xl font-heading font-bold text-orange-700 tabular-nums leading-tight mt-1">
                {maxTempRecord ? `${Number(maxTempRecord.avg_temp).toFixed(1)} °C` : "—"}
              </p>
            </div>

            <div className="bg-white px-3.5 py-2.5 rounded-md border border-zinc-300 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Coolest Year</span>
                <span className="text-[10px] text-zinc-500">{minTempRecord?.year || "—"}</span>
              </div>
              <p className="text-xl font-heading font-bold text-primary tabular-nums leading-tight mt-1">
                {minTempRecord ? `${Number(minTempRecord.avg_temp).toFixed(1)} °C` : "—"}
              </p>
            </div>
          </div>

          <Card className="border border-zinc-300 shadow-2xs rounded-lg bg-white overflow-hidden">
            <CardHeader className="border-b border-zinc-200 bg-zinc-50/60 px-5 py-3.5 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-heading font-semibold text-zinc-900">
                  Annual Mean Temperature Trend (°C)
                </CardTitle>
                <CardDescription className="text-xs text-zinc-500 mt-0.5">
                  Satellite-derived annual temperature progression correlated with fire-season
                  drying conditions
                </CardDescription>
              </div>
              <Thermometer className="h-4 w-4 text-orange-600" />
            </CardHeader>
            <CardContent className="p-5">
              {thermalTrends.length === 0 ? (
                <div className="h-[340px] flex items-center justify-center text-xs text-zinc-500">
                  No temperature trend records available for the selected area.
                </div>
              ) : (
                <div className="h-[380px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={thermalTrends}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
                      <XAxis
                        dataKey="year"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fontWeight: 500, fill: "#52525b" }}
                        dy={8}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fontWeight: 500, fill: "#52525b" }}
                        tickFormatter={(v) => `${Number(v).toFixed(1)}°`}
                        dx={-6}
                      />
                      <Tooltip
                        formatter={(value: any) => [`${Number(value).toFixed(2)} °C`, "Mean Temp"]}
                        contentStyle={{
                          borderRadius: "8px",
                          fontSize: "12px",
                          border: "1px solid #d4d4d8",
                          boxShadow: "0 4px 12px rgb(0 0 0 / 0.08)",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="avg_temp"
                        stroke="#ea580c"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: "#ea580c", strokeWidth: 0 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="bg-white rounded-lg border border-zinc-300 shadow-2xs p-5 space-y-2">
            <h3 className="text-sm font-heading font-semibold text-zinc-900">
              How Temperature Influences Wildfire Risk
            </h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Higher surface temperatures accelerate moisture loss from savanna grasses and
              woodland litter during Zimbabwe&apos;s dry season. Combined with low relative
              humidity and dry easterly winds, warm anomalies increase both ignition likelihood and
              rate of fire spread across communal lands, farms, and protected areas.
            </p>
          </div>
        </TabsContent>

        {/* TAB 3: PUBLIC SPATIAL FIRE VIEW (Full-Width) */}
        <TabsContent value="spatial" className="m-0 p-4 sm:p-5 max-w-[1600px] w-full mx-auto">
          {/* Full-Size Map + Clean Controls Sidebar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left Public Controls & Legend Panel */}
            <div className="lg:col-span-3 bg-white rounded-lg border border-zinc-300 shadow-2xs p-4 flex flex-col gap-5">
              {/* Season Year Selector */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-zinc-800">Fire Season Year</Label>
                  <Badge
                    variant="outline"
                    className="text-xs font-semibold border-orange-300 bg-orange-50 text-orange-700 tabular-nums"
                  >
                    {spatialYear}
                  </Badge>
                </div>
                <Slider
                  value={[spatialYear]}
                  min={2020}
                  max={2026}
                  step={1}
                  onValueChange={(val) =>
                    setSpatialYear(Array.isArray(val) ? val[0] : (val as number))
                  }
                  className="[&_[data-slot=slider-range]]:bg-orange-600 [&_[data-slot=slider-thumb]]:border-orange-600"
                />
                <div className="flex justify-between text-[11px] text-zinc-500 tabular-nums">
                  <span>2020</span>
                  <span>2023</span>
                  <span>2026</span>
                </div>
              </div>

              {/* Map Layers */}
              <div className="space-y-3 pt-3 border-t border-zinc-200">
                <Label className="text-xs font-semibold text-zinc-800 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-primary" />
                  Map Layers
                </Label>
                <div className="space-y-3">
                  {[
                    {
                      id: "histBurned",
                      label: "Annual Burned Area",
                      desc: "Areas scarred by fire in the selected year",
                      color: "bg-orange-800",
                      isOrange: true,
                    },
                    {
                      id: "fires",
                      label: "Active Fire Hotspots",
                      desc: "Current NASA FIRMS satellite detections",
                      color: "bg-orange-500",
                      isOrange: true,
                    },
                    {
                      id: "vegetation",
                      label: "Vegetation Health (NDVI)",
                      desc: "Green (moist) vs. dry/sparse vegetation",
                      color: "bg-primary",
                      isOrange: false,
                    },
                    {
                      id: "provinces",
                      label: "Provincial Boundaries",
                      desc: "Zimbabwe's 10 administrative provinces",
                      color: "bg-primary",
                      isOrange: false,
                    },
                    {
                      id: "parks",
                      label: "National Parks & Reserves",
                      desc: "Protected conservation areas",
                      color: "bg-emerald-600",
                      isOrange: false,
                    },
                  ].map((layer) => (
                    <div key={layer.id} className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <Label
                          htmlFor={`spatial-${layer.id}`}
                          className="text-xs font-medium text-zinc-800 cursor-pointer flex items-center gap-2"
                        >
                          <span className={`h-2 w-2 rounded-full shrink-0 ${layer.color}`} />
                          {layer.label}
                        </Label>
                        <p className="text-[11px] text-zinc-500 pl-4 leading-snug">{layer.desc}</p>
                      </div>
                      <Switch
                        id={`spatial-${layer.id}`}
                        checked={!!spatialLayers[layer.id]}
                        onCheckedChange={() => toggleSpatialLayer(layer.id)}
                        className={
                          layer.isOrange
                            ? "data-checked:bg-orange-600 mt-0.5"
                            : "data-checked:bg-primary mt-0.5"
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Basemap Selector */}
              <div className="space-y-2 pt-3 border-t border-zinc-200">
                <Label className="text-xs font-semibold text-zinc-800">Base Map Style</Label>
                <div className="grid grid-cols-3 gap-1.5">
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
                      variant={spatialBasemap === b.id ? "default" : "outline"}
                      onClick={() => setSpatialBasemap(b.id)}
                      className={cn(
                        "h-8 text-xs font-medium",
                        spatialBasemap === b.id
                          ? "bg-primary text-white hover:bg-primary/90"
                          : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                      )}
                    >
                      {b.label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Public Legend */}
              <div className="space-y-2 pt-3 border-t border-zinc-200 mt-auto">
                <Label className="text-xs font-semibold text-zinc-800">How to Read This Map</Label>
                <div className="space-y-1.5 text-xs text-zinc-600">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-orange-600 shrink-0" />
                    <span>Active fire detection (NASA VIIRS / MODIS)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#7c2d12]/70 shrink-0" />
                    <span>Mapped burned area for {spatialYear}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600/35 border border-emerald-700 shrink-0" />
                    <span>National Park / Protected Area</span>
                  </div>
                </div>
                {spatialLayers.vegetation && (
                  <div className="pt-2 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-700">
                      <Trees className="h-3 w-3 text-primary" />
                      Vegetation Index (NDVI)
                    </div>
                    <div className="h-2 w-full rounded-full bg-gradient-to-r from-[#8b4513] via-[#ffff00] via-[#90ee90] to-[#006400]" />
                    <div className="flex justify-between text-[10px] text-zinc-500">
                      <span>Dry / Bare</span>
                      <span>Moderate</span>
                      <span>Dense Green</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Full-Size Interactive Map Canvas */}
            <div className="lg:col-span-9 relative rounded-lg border border-zinc-300 shadow-2xs overflow-hidden bg-white h-[460px] lg:h-[calc(100vh-11.5rem)] lg:min-h-[600px]">
              <FireMap
                style={spatialBasemap}
                zoom={6}
                className="h-full w-full"
                historicalYear={spatialYear}
                activeLayers={spatialLayers}
                hotspots={hotspots}
                layerOpacities={{
                  histBurned: 0.55,
                  fires: 0.85,
                  vegetation: 0.7,
                  provinces: 0.85,
                  parks: 0.3,
                }}
                onIncidentClick={(info) => setInspectedPoint(info)}
              />

              {/* Top-left burned area & active hotspots pill */}
              <div className="absolute top-3 left-3 z-20 bg-white/95 border border-zinc-300 rounded-md px-3.5 py-2 shadow-sm flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                  <span className="text-zinc-500">{spatialYear} Season:</span>
                  <span className="font-heading font-bold text-zinc-900 tabular-nums">
                    {selectedYearRecord
                      ? `${selectedYearRecord.area_km2.toLocaleString()} km² burned`
                      : "Provisional"}
                  </span>
                </div>
                <span className="text-zinc-300">|</span>
                <div className="flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                  <span className="font-semibold text-zinc-900 tabular-nums">
                    {hotspots.length} active hotspots
                  </span>
                </div>
              </div>

              {/* Click-to-Inspect Public Info Card */}
              {inspectedPoint ? (
                <div className="absolute top-3 right-3 z-20 w-72 bg-white border border-zinc-300 rounded-lg shadow-md overflow-hidden">
                  <div className="px-3.5 py-2 bg-primary text-white flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-orange-300" />
                      <span className="text-xs font-semibold">Location Information</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectedPoint(null)}
                      className="text-white/80 hover:text-white"
                      aria-label="Close location details"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="p-3.5 space-y-2.5 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Province</span>
                        <span className="font-semibold text-zinc-900">
                          {inspectedPoint.province || "Zimbabwe"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500 block">District</span>
                        <span className="font-semibold text-zinc-900">
                          {inspectedPoint.district || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Ward</span>
                        <span className="font-semibold text-zinc-900">
                          {inspectedPoint.ward || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Protected Area</span>
                        <span className="font-semibold text-primary">
                          {inspectedPoint.park && inspectedPoint.park !== "None"
                            ? inspectedPoint.park
                            : "Outside parks"}
                        </span>
                      </div>
                    </div>

                    {inspectedPoint.frp && (
                      <div className="p-2 rounded bg-orange-50 border border-orange-200 text-orange-900">
                        Active fire detection ·{" "}
                        <span className="font-semibold">{inspectedPoint.frp} MW</span> (
                        {inspectedPoint.sensor || "NASA FIRMS"})
                      </div>
                    )}

                    <div className="pt-2 border-t border-zinc-200 flex items-center justify-between text-[11px] text-zinc-500 font-mono tabular-nums">
                      <span>
                        {Number(inspectedPoint.lat || inspectedPoint.latitude || 0).toFixed(4)}°,{" "}
                        {Number(inspectedPoint.lng || inspectedPoint.longitude || 0).toFixed(4)}°
                      </span>
                      <span className="font-sans">WGS 84</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="absolute bottom-3 right-3 z-20 bg-white/95 border border-zinc-300 rounded-md px-3 py-1.5 shadow-sm text-xs text-zinc-600">
                  Click anywhere on the map to inspect a location
                </div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

