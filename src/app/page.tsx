"use client"

import * as React from "react"
import {
  Map as MapIcon,
  Layers,
  Calendar,
  BarChart3,
  X,
  MapPin,
  Globe,
  Activity,
  Target,
  Trees,
  Thermometer,
  Flame,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Clock,
  PanelLeftClose,
  PanelLeftOpen,
  Loader2,
} from "lucide-react"
import dynamic from "next/dynamic"

// FireMap must be dynamically imported to avoid SSR issues with MapLibre GL
const FireMap = dynamic(() => import("@/components/fire-map").then((mod) => mod.FireMap), {
  ssr: false,
})
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { useHotspots } from "@/hooks/use-hotspots"
import { ExportButton } from "@/components/reports/export-button"
import { MapClimatologyBar } from "@/components/map-climatology-bar"

export default function MapExplorerPage() {
  const [activeLayers, setActiveLayers] = React.useState<Record<string, boolean>>({
    provinces: false,
    districts: false,
    wards: false,
    parks: true,
    fires: true,
    burned: false,
    vegetation: false,
    histBurned: false,
    histFires: false,
    ndviMask: false,
    urbanHeat: false,
    heatVulnerability: false,
    landcover: false,
  })
  const [layerOpacities, setLayerOpacities] = React.useState<Record<string, number>>({
    provinces: 0.85,
    districts: 0.7,
    wards: 0.5,
    parks: 0.3,
    fires: 0.85,
    burned: 0.8,
    vegetation: 0.8,
    histBurned: 0.45,
    histFires: 0.8,
    landcover: 0.8,
    urbanHeat: 0.8,
    heatVulnerability: 0.8,
  })
  const [mappingMode, setMappingMode] = React.useState<"simple" | "time" | "heatmap">("simple")
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false)
  const [liveTimeWindow, setLiveTimeWindow] = React.useState(72)

  // Auto-collapse layers sidebar on small screens so the map gets full width
  React.useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarCollapsed(true)
    }
  }, [])

  const [basemap, setBasemap] = React.useState("osm")
  const [historicalYear, setHistoricalYear] = React.useState(2024)
  const [selectedIncident, setSelectedIncident] = React.useState<any>(null)
  const [isProbingLandcover, setIsProbingLandcover] = React.useState(false)
  const [selectedLandcover, setSelectedLandcover] = React.useState<string | null>(null)
  const [trends, setTrends] = React.useState<any[]>([])
  const [collapsedLegends, setCollapsedLegends] = React.useState<Record<string, boolean>>({
    ndvi: false,
    uhi: false,
    heat: false,
    landcover: false,
    fireTime: false,
    fireHeatmap: false,
    base: true,
    basemap: true,
  })

  const toggleLegend = (id: string) => {
    setCollapsedLegends((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  React.useEffect(() => {
    fetch("/data/burnt_trends.json")
      .then((res) => res.json())
      .then(setTrends)
      .catch(console.error)
  }, [])

  const toggleLayer = (id: string) => {
    setActiveLayers((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const currentYearTrend = trends.find((t) => t.year === historicalYear)

  // Fetch the 3-day window as it's the most reliable across all sensors
  const { hotspots, loading: hotspotsLoading } = useHotspots(3)
  const filteredHotspots = React.useMemo(() => {
    if (!hotspots) return []
    return hotspots.filter((h) => {
      const hAgo = h.hours_ago !== undefined ? h.hours_ago : 0
      return hAgo <= liveTimeWindow
    })
  }, [hotspots, liveTimeWindow])

  const activeLayerCount = React.useMemo(
    () => Object.values(activeLayers).filter(Boolean).length,
    [activeLayers]
  )

  const exportMetrics = React.useMemo(() => {
    const frps = filteredHotspots.map((h: any) => Number(h.frp) || 0).filter((v) => v > 0)
    const peakFRP = frps.length > 0 ? Math.max(...frps) : 0
    const avgFRP = frps.length > 0 ? frps.reduce((a, b) => a + b, 0) / frps.length : 0
    const viirsCount = filteredHotspots.filter((h: any) =>
      String(h.sensor || h.instrument || "VIIRS").toUpperCase().includes("VIIRS")
    ).length
    const modisCount = Math.max(0, filteredHotspots.length - viirsCount)
    const highConfCount = filteredHotspots.filter((h: any) =>
      ["high", "h"].includes(String(h.confidence || "").toLowerCase())
    ).length
    const confidencePct =
      filteredHotspots.length > 0 ? Math.round((highConfCount / filteredHotspots.length) * 100) : 0
    const estBurnedAreaHa = Math.round(filteredHotspots.length * 14.06 * 10) / 10

    return {
      peakFRP: Math.round(peakFRP * 10) / 10,
      avgFRP: Math.round(avgFRP * 10) / 10,
      viirsCount,
      modisCount,
      confidencePct,
      estBurnedAreaHa,
    }
  }, [filteredHotspots])

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden bg-background relative">
      {/* Map Layers Sidebar (drawer overlay on mobile, docked on md+) */}
      <aside
        className={`${
          sidebarCollapsed
            ? "w-0 overflow-hidden border-r-0"
            : "w-80 max-w-[85vw] border-r fixed md:relative inset-y-16 md:inset-y-0 left-0 shadow-xl md:shadow-none"
        } border-zinc-300 bg-white flex flex-col z-40 md:z-20 transition-all duration-200 ease-in-out flex-shrink-0`}
      >
        <div className="px-4 py-3.5 border-b border-zinc-300 flex items-center justify-between bg-zinc-50/70 min-w-[20rem]">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-primary/10">
              <Layers className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="font-heading font-semibold text-sm text-zinc-900 leading-tight">
                Map Layers
              </h2>
              <p className="text-[11px] text-zinc-500">
                {activeLayerCount} active {activeLayerCount === 1 ? "layer" : "layers"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <ExportButton
              fileName="ZimFireWatch-Situational-Report.pdf"
              variant="ghost"
              className="h-8 w-8 text-zinc-600 hover:text-primary hover:bg-primary/10"
              data={{
                reportId: `ZFW-${new Date().toISOString().slice(0, 10)}`,
                date: new Date().toLocaleString(),
                province: "National (Zimbabwe)",
                district: "All Districts",
                ward: "Consolidated",
                timeRange: `Last ${liveTimeWindow} Hours`,
                metrics: {
                  hotspots: filteredHotspots.length,
                  avgIntensity: exportMetrics.avgFRP,
                  peakFRP: exportMetrics.peakFRP,
                  confidence: exportMetrics.confidencePct,
                  burnedArea: exportMetrics.estBurnedAreaHa,
                },
                historical: {
                  baselineAvg: currentYearTrend?.area_km2 || 0,
                  percentChange: 0,
                  trend: "stable",
                },
                sensors: {
                  modis: exportMetrics.modisCount,
                  viirs: exportMetrics.viirsCount,
                },
                summary: `Active fire summary for Zimbabwe over the last ${liveTimeWindow} hours based on NASA FIRMS (VIIRS and MODIS) observations. Total active detections: ${filteredHotspots.length}, with a peak Fire Radiative Power of ${exportMetrics.peakFRP} MW.`,
                incidents: filteredHotspots.slice(0, 10).map((h: any, i: number) => ({
                  id: `DET-${i + 1}`,
                  lat: Number(h.lat || h.latitude || 0),
                  lng: Number(h.lng || h.longitude || 0),
                  frp: Number(h.frp || 0),
                  confidence: String(h.confidence || "Nominal"),
                  sensor: String(h.sensor || "VIIRS"),
                })),
              }}
            />
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60"
              onClick={() => setSidebarCollapsed(true)}
              title="Collapse layer panel"
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar min-w-[20rem]">
          <div className="p-4 space-y-6 pb-8">
            {/* Satellite & Earth Observation Layers */}
            <div className="space-y-3">
              <Label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Satellite &amp; Earth Observation
              </Label>
              <div className="space-y-2.5">
                {[
                  { id: "fires", label: "Active Fire Hotspots (NASA FIRMS)", tone: "orange" },
                  { id: "burned", label: "Burned Area Scars (MODIS)", tone: "orange" },
                  { id: "vegetation", label: "Vegetation Index (NDVI)", tone: "emerald" },
                  { id: "landcover", label: "Land Cover (ESA WorldCover 10m)", tone: "emerald" },
                  { id: "urbanHeat", label: "Land Surface Temperature (UHI)", tone: "orange" },
                  { id: "heatVulnerability", label: "Thermal Vulnerability Index", tone: "orange" },
                ].map((layer) => {
                  const isOrange = layer.tone === "orange"
                  return (
                    <div key={layer.id} className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Label
                          htmlFor={layer.id}
                          className="text-[13px] cursor-pointer flex items-center gap-2 text-zinc-700 hover:text-zinc-950 transition-colors font-medium"
                        >
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              isOrange ? "bg-orange-600" : "bg-primary"
                            }`}
                          />
                          {layer.label}
                        </Label>
                        <Switch
                          id={layer.id}
                          checked={!!activeLayers[layer.id]}
                          onCheckedChange={() => toggleLayer(layer.id)}
                          className={
                            isOrange ? "data-checked:bg-orange-600" : "data-checked:bg-primary"
                          }
                        />
                      </div>

                      {activeLayers[layer.id] && (
                        <div className="flex items-center gap-3 pl-4 pr-1">
                          <span className="text-[11px] text-zinc-500 w-12">Opacity</span>
                          <Slider
                            value={[(layerOpacities[layer.id] ?? 0.8) * 100]}
                            min={0}
                            max={100}
                            step={5}
                            onValueChange={(val) => {
                              const rawVal = Array.isArray(val) ? val[0] : val
                              const newVal = (rawVal ?? 80) / 100
                              if (!isNaN(newVal)) {
                                setLayerOpacities((prev) => ({ ...prev, [layer.id]: newVal }))
                              }
                            }}
                            className={`flex-1 ${
                              isOrange
                                ? "[&_[data-slot=slider-range]]:bg-orange-600 [&_[data-slot=slider-thumb]]:border-orange-600"
                                : "[&_[data-slot=slider-range]]:bg-primary [&_[data-slot=slider-thumb]]:border-primary"
                            }`}
                          />
                          <span className="text-[11px] font-mono text-zinc-500 w-8 text-right">
                            {Math.round((layerOpacities[layer.id] ?? 0.8) * 100)}%
                          </span>
                        </div>
                      )}

                      {/* Specific Controls for Fire Hotspots */}
                      {layer.id === "fires" && activeLayers.fires && (
                        <div className="ml-4 mt-2 p-3 rounded-lg bg-zinc-50 border border-zinc-200/80 space-y-3.5">
                          <div className="space-y-1.5">
                            <Label className="text-[11px] font-medium text-zinc-600">
                              Display Style
                            </Label>
                            <div className="grid grid-cols-3 bg-zinc-200/70 p-0.5 rounded-md gap-0.5">
                              {(
                                [
                                  { id: "simple", label: "Points" },
                                  { id: "time", label: "Recency" },
                                  { id: "heatmap", label: "Heatmap" },
                                ] as const
                              ).map((mode) => (
                                <button
                                  key={mode.id}
                                  type="button"
                                  className={`h-7 rounded text-xs font-medium transition-colors ${
                                    mappingMode === mode.id
                                      ? "bg-white shadow-xs text-orange-700 font-semibold"
                                      : "text-zinc-600 hover:text-zinc-900"
                                  }`}
                                  onClick={() => setMappingMode(mode.id)}
                                >
                                  {mode.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <Label className="text-[11px] font-medium text-zinc-600">
                                Time Window
                              </Label>
                              <span className="text-xs font-semibold text-orange-700 tabular-nums">
                                Last {liveTimeWindow}h
                              </span>
                            </div>
                            <Slider
                              value={[liveTimeWindow]}
                              min={1}
                              max={168}
                              step={1}
                              onValueChange={(val) => {
                                const newVal = Array.isArray(val) ? val[0] : val
                                if (newVal !== undefined && !isNaN(newVal as number)) {
                                  setLiveTimeWindow(newVal as number)
                                }
                              }}
                              className="flex-1 [&_[data-slot=slider-range]]:bg-orange-600 [&_[data-slot=slider-thumb]]:border-orange-600"
                            />
                            <div className="flex items-center justify-between gap-1 pt-0.5">
                              {[24, 48, 72, 168].map((hrs) => (
                                <button
                                  key={hrs}
                                  type="button"
                                  onClick={() => setLiveTimeWindow(hrs)}
                                  className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors ${
                                    liveTimeWindow === hrs
                                      ? "bg-orange-50 border-orange-300 text-orange-700"
                                      : "bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-100"
                                  }`}
                                >
                                  {hrs === 168 ? "7d" : `${hrs}h`}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <Separator />

            {/* Administrative & Protected Areas */}
            <div className="space-y-3">
              <Label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Administrative &amp; Protected Areas
              </Label>
              <div className="space-y-2.5">
                {[
                  { id: "provinces", label: "Provinces (10)" },
                  { id: "districts", label: "Districts (59)" },
                  { id: "wards", label: "Wards (1,200)" },
                  { id: "parks", label: "National Parks & Reserves" },
                ].map((layer) => (
                  <div key={layer.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Label
                        htmlFor={layer.id}
                        className="text-[13px] cursor-pointer flex items-center gap-2 text-zinc-700 hover:text-zinc-950 transition-colors font-medium"
                      >
                        <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                        {layer.label}
                      </Label>
                      <Switch
                        id={layer.id}
                        checked={!!activeLayers[layer.id]}
                        onCheckedChange={() => toggleLayer(layer.id)}
                        className="data-checked:bg-primary"
                      />
                    </div>
                    {activeLayers[layer.id] && (
                      <div className="flex items-center gap-3 pl-4 pr-1">
                        <span className="text-[11px] text-zinc-500 w-12">Opacity</span>
                        <Slider
                          value={[(layerOpacities[layer.id] ?? 0.4) * 100]}
                          min={0}
                          max={100}
                          step={5}
                          onValueChange={(val) => {
                            const rawVal = Array.isArray(val) ? val[0] : val
                            const newVal = (rawVal ?? 40) / 100
                            if (!isNaN(newVal)) {
                              setLayerOpacities((prev) => ({ ...prev, [layer.id]: newVal }))
                            }
                          }}
                          className="flex-1 [&_[data-slot=slider-range]]:bg-primary [&_[data-slot=slider-thumb]]:border-primary"
                        />
                        <span className="text-[11px] font-mono text-zinc-500 w-8 text-right">
                          {Math.round((layerOpacities[layer.id] ?? 0.4) * 100)}%
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            {/* Historical Layers */}
            <div className="space-y-3">
              <Label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Historical Fire Archive
              </Label>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="histBurned"
                    className="text-[13px] cursor-pointer flex items-center gap-2 text-zinc-700 hover:text-zinc-950 transition-colors font-medium"
                  >
                    <span className="h-2 w-2 rounded-full bg-orange-800 shrink-0" />
                    Annual Burned Area
                  </Label>
                  <Switch
                    id="histBurned"
                    checked={activeLayers.histBurned}
                    onCheckedChange={() => toggleLayer("histBurned")}
                    className="data-checked:bg-orange-600"
                  />
                </div>

                {activeLayers.histBurned && (
                  <div className="ml-4 p-3 rounded-lg bg-zinc-50 border border-zinc-200/80 space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] text-zinc-500 w-12">Opacity</span>
                      <Slider
                        value={[(layerOpacities.histBurned ?? 0.4) * 100]}
                        min={0}
                        max={100}
                        step={5}
                        onValueChange={(val) => {
                          const rawVal = Array.isArray(val) ? val[0] : val
                          const newVal = (rawVal ?? 40) / 100
                          if (!isNaN(newVal)) {
                            setLayerOpacities((prev) => ({ ...prev, histBurned: newVal }))
                          }
                        }}
                        className="flex-1 [&_[data-slot=slider-range]]:bg-orange-600 [&_[data-slot=slider-thumb]]:border-orange-600"
                      />
                      <span className="text-[11px] font-mono text-zinc-500 w-8 text-right">
                        {Math.round((layerOpacities.histBurned ?? 0.4) * 100)}%
                      </span>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-zinc-200/80">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-800">
                          Fire Season: {historicalYear}
                        </span>
                        <Calendar className="h-3.5 w-3.5 text-orange-600" />
                      </div>
                      <Slider
                        value={[historicalYear]}
                        min={2020}
                        max={2026}
                        step={1}
                        onValueChange={(val) =>
                          setHistoricalYear(Array.isArray(val) ? val[0] : (val as number))
                        }
                        className="[&_[data-slot=slider-range]]:bg-orange-600 [&_[data-slot=slider-thumb]]:border-orange-600"
                      />
                      <div className="flex items-center justify-between text-[11px] text-zinc-500">
                        <span>2020</span>
                        <span>2026</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 leading-snug">
                        Derived from NASA MODIS/VIIRS burned area products. Recent seasons remain
                        provisional.
                      </p>

                      {currentYearTrend && (
                        <div className="p-2.5 rounded-md bg-orange-50 border border-orange-200/70 flex items-center gap-2.5">
                          <BarChart3 className="h-4 w-4 text-orange-600 shrink-0" />
                          <div className="flex flex-col">
                            <span className="text-[11px] text-orange-800 font-medium">
                              Burned Area ({historicalYear})
                            </span>
                            <span className="text-sm font-bold text-orange-900 tabular-nums">
                              {currentYearTrend.area_km2.toLocaleString()} km²
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="histFires"
                    className="text-[13px] cursor-pointer flex items-center gap-2 text-zinc-700 hover:text-zinc-950 transition-colors font-medium"
                  >
                    <span className="h-2 w-2 rounded-full bg-orange-500 shrink-0" />
                    Historical Fire Archive (2001–2024)
                  </Label>
                  <Switch
                    id="histFires"
                    checked={activeLayers.histFires}
                    onCheckedChange={() => toggleLayer("histFires")}
                    className="data-checked:bg-orange-600"
                  />
                </div>
                {activeLayers.histFires && (
                  <div className="flex items-center gap-3 pl-4 pr-1">
                    <span className="text-[11px] text-zinc-500 w-12">Opacity</span>
                    <Slider
                      value={[(layerOpacities.histFires ?? 0.8) * 100]}
                      min={0}
                      max={100}
                      step={5}
                      onValueChange={(val) => {
                        const rawVal = Array.isArray(val) ? val[0] : val
                        const newVal = (rawVal ?? 80) / 100
                        if (!isNaN(newVal)) {
                          setLayerOpacities((prev) => ({ ...prev, histFires: newVal }))
                        }
                      }}
                      className="flex-1 [&_[data-slot=slider-range]]:bg-orange-600 [&_[data-slot=slider-thumb]]:border-orange-600"
                    />
                    <span className="text-[11px] font-mono text-zinc-500 w-8 text-right">
                      {Math.round((layerOpacities.histFires ?? 0.8) * 100)}%
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Map Canvas */}
      <div className="flex-1 relative bg-zinc-100">
        <FireMap
          style={basemap}
          activeLayers={activeLayers}
          historicalYear={historicalYear}
          onIncidentClick={(info) => {
            setSelectedIncident(info)
            if (info) {
              const latVal =
                info.lat !== undefined
                  ? info.lat
                  : info.latitude !== undefined
                  ? parseFloat(info.latitude)
                  : null
              const lngVal =
                info.lng !== undefined
                  ? info.lng
                  : info.longitude !== undefined
                  ? parseFloat(info.longitude)
                  : null

              if (latVal !== null && lngVal !== null && !isNaN(latVal) && !isNaN(lngVal)) {
                setIsProbingLandcover(true)
                fetch(`/api/gee/probe?lat=${latVal}&lng=${lngVal}`)
                  .then((res) => res.json())
                  .then((data) => {
                    setSelectedLandcover(data.landcover || "Unclassified")
                    setIsProbingLandcover(false)
                  })
                  .catch(() => {
                    setSelectedLandcover("Data Unavailable")
                    setIsProbingLandcover(false)
                  })
              } else {
                setSelectedLandcover("Unclassified")
              }
            }
          }}
          hotspots={filteredHotspots}
          mappingMode={mappingMode}
          layerOpacities={layerOpacities}
        />

        {/* Top Map Controls Row: Layers Toggle + Basemap Switcher + Live Weather, Air Quality & Fire Climatology Bar */}
        <div className="absolute top-3 left-3 right-14 z-30 flex flex-wrap items-center gap-1.5 pointer-events-none">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="pointer-events-auto h-8 px-2.5 flex items-center gap-1.5 bg-white/95 border border-zinc-300 rounded-md shadow-sm hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700 transition-colors whitespace-nowrap"
              title="Show map layers"
            >
              <PanelLeftOpen className="h-3.5 w-3.5 text-primary" />
              <span>Layers</span>
            </button>
          )}
          <div className="relative pointer-events-auto">
            <button
              type="button"
              className="h-8 px-2.5 bg-white/95 border border-zinc-300 rounded-md shadow-sm hover:bg-zinc-50 transition-colors flex items-center gap-1.5 text-xs whitespace-nowrap"
              onClick={() => toggleLegend("basemap")}
            >
              <Globe className="h-3.5 w-3.5 text-zinc-500" />
              <span className="font-semibold text-zinc-700 text-[11px]">Basemap</span>
              {collapsedLegends.basemap ? (
                <ChevronDown className="h-3 w-3 text-zinc-400" />
              ) : (
                <ChevronUp className="h-3 w-3 text-zinc-400" />
              )}
            </button>

            {!collapsedLegends.basemap && (
              <div className="absolute top-10 left-0 bg-white border border-zinc-300 rounded-md shadow-lg p-1 flex flex-row gap-1 z-50">
                {[
                  { id: "osm", icon: MapIcon, label: "Streets" },
                  { id: "satellite", icon: Globe, label: "Satellite" },
                  { id: "hybrid", icon: Layers, label: "Hybrid" },
                  { id: "midnight", icon: Target, label: "Dark" },
                ].map((b) => (
                  <Button
                    key={b.id}
                    variant={basemap === b.id ? "default" : "ghost"}
                    size="sm"
                    className={`h-8 justify-center gap-1.5 px-2.5 text-xs font-medium ${
                      basemap === b.id
                        ? "bg-primary text-white hover:bg-primary/90"
                        : "text-zinc-700 hover:bg-zinc-100"
                    }`}
                    onClick={() => {
                      setBasemap(b.id)
                      toggleLegend("basemap")
                    }}
                  >
                    <b.icon className="h-3.5 w-3.5" />
                    {b.label}
                  </Button>
                ))}
              </div>
            )}
          </div>

          <MapClimatologyBar
            selectedCoords={
              selectedIncident &&
              !isNaN(Number(selectedIncident.lat ?? selectedIncident.latitude)) &&
              !isNaN(Number(selectedIncident.lng ?? selectedIncident.longitude))
                ? {
                    lat: Number(selectedIncident.lat ?? selectedIncident.latitude),
                    lng: Number(selectedIncident.lng ?? selectedIncident.longitude),
                    label:
                      selectedIncident.district && selectedIncident.district !== "None"
                        ? selectedIncident.district
                        : selectedIncident.province || "Selected Point",
                  }
                : null
            }
            activeHotspotsCount={filteredHotspots.length}
            liveTimeWindow={liveTimeWindow}
            hotspotsLoading={hotspotsLoading}
          />
        </div>

        {/* Floating Incident Inspection Card */}
        {selectedIncident && (
          <div className="absolute top-14 right-3 w-[calc(100vw-1.5rem)] sm:w-80 z-40">
            <Card className="border border-zinc-300 shadow-md bg-white overflow-hidden rounded-lg">
              <div className="px-4 py-2.5 bg-primary text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-orange-300" />
                  <span className="text-xs font-semibold">Location &amp; Detection Details</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-white/80 hover:text-white hover:bg-white/10"
                  onClick={() => setSelectedIncident(null)}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
              <CardContent className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] text-zinc-500 block">Province</span>
                    <span className="text-xs font-semibold text-zinc-900 truncate block">
                      {selectedIncident.province}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500 block">District</span>
                    <span className="text-xs font-semibold text-zinc-900 truncate block">
                      {selectedIncident.district}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500 block">Ward</span>
                    <span className="text-xs font-semibold text-zinc-900 truncate block">
                      {selectedIncident.ward}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500 block">Protected Area</span>
                    <span
                      className={`text-xs font-semibold truncate block ${
                        selectedIncident.park !== "None"
                          ? "text-primary"
                          : "text-zinc-400 font-normal"
                      }`}
                    >
                      {selectedIncident.park}
                    </span>
                  </div>
                </div>

                {/* Historical Burned Area Record */}
                {selectedIncident.isBurnedArea && (
                  <div className="pt-3 border-t border-zinc-200 space-y-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-700 block">
                      Burned Area Record
                    </span>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-md bg-orange-50 border border-orange-200/70">
                        <div className="flex items-center gap-1.5 text-orange-700 mb-0.5">
                          <Maximize2 className="h-3 w-3" />
                          <span className="text-[11px] font-medium">Burned Area</span>
                        </div>
                        <span className="text-sm font-bold text-zinc-900 tabular-nums">
                          {selectedIncident.area_ha
                            ? `${selectedIncident.area_ha} ha`
                            : selectedIncident.area_km2
                            ? `${selectedIncident.area_km2} km²`
                            : "Calculating…"}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200">
                        <div className="flex items-center gap-1.5 text-zinc-500 mb-0.5">
                          <Calendar className="h-3 w-3" />
                          <span className="text-[11px] font-medium">Season</span>
                        </div>
                        <span className="text-sm font-bold text-zinc-900 tabular-nums">
                          {selectedIncident.year || historicalYear}
                        </span>
                      </div>
                    </div>

                    {(selectedIncident.month || selectedIncident.date) && (
                      <div className="flex items-center gap-3 px-2.5 py-1.5 rounded-md bg-zinc-50 border border-zinc-200 text-xs text-zinc-600">
                        {selectedIncident.month && <span>{selectedIncident.month}</span>}
                        {selectedIncident.date && (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3 text-zinc-400" />
                            {selectedIncident.date}
                          </span>
                        )}
                        {selectedIncident.time && (
                          <Badge variant="outline" className="ml-auto text-[10px] h-5">
                            {selectedIncident.time}
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Active Fire Detection */}
                {(selectedIncident.isHotspot || selectedIncident.sensor) && (
                  <div className="pt-3 border-t border-zinc-200 space-y-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-700 block">
                      Active Fire Detection
                    </span>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200">
                        <span className="text-[11px] text-zinc-500 block">Acquisition Date</span>
                        <span className="text-xs font-semibold text-zinc-900">
                          {selectedIncident.acq_date || "N/A"}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-md bg-zinc-50 border border-zinc-200">
                        <span className="text-[11px] text-zinc-500 block">Acquisition Time</span>
                        <span className="text-xs font-semibold text-zinc-900 tabular-nums">
                          {selectedIncident.acq_time || "N/A"} UTC
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-2.5 rounded-md bg-zinc-50 border border-zinc-200">
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Sensor</span>
                        <span className="text-xs font-semibold text-zinc-900">
                          {selectedIncident.sensor || "NASA FIRMS"}
                        </span>
                      </div>
                      {selectedIncident.frp && (
                        <div className="text-right">
                          <span className="text-[11px] text-zinc-500 block">
                            Fire Radiative Power
                          </span>
                          <span className="text-xs font-bold text-orange-700 tabular-nums">
                            {selectedIncident.frp} MW
                          </span>
                        </div>
                      )}
                    </div>

                    {selectedIncident.hours_ago !== undefined && (
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-orange-50 border border-orange-200/70 text-xs text-orange-800">
                        <Clock className="h-3.5 w-3.5 text-orange-600" />
                        <span>
                          Detected {Number(selectedIncident.hours_ago || 0).toFixed(1)} hours ago
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-zinc-200">
                  <span className="text-[11px] text-zinc-500 block mb-1.5">
                    Land Cover (ESA WorldCover)
                  </span>
                  <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-zinc-50 border border-zinc-200">
                    {isProbingLandcover ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 text-primary animate-spin" />
                        <span className="text-xs text-zinc-500">Querying land cover…</span>
                      </>
                    ) : (
                      <>
                        <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                        <span className="text-xs font-semibold text-zinc-900">
                          {selectedLandcover || "Unclassified / Mixed"}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px] text-zinc-500">
                  <span className="font-mono tabular-nums">
                    {Number(selectedIncident.lat || selectedIncident.latitude || 0).toFixed(4)}°,{" "}
                    {Number(selectedIncident.lng || selectedIncident.longitude || 0).toFixed(4)}°
                  </span>
                  <span>WGS 84</span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Legends Container */}
        <div className="absolute bottom-5 left-4 z-30 flex flex-col gap-2.5 max-h-[45vh] overflow-y-auto custom-scrollbar pr-1">
          {/* NDVI Legend */}
          {activeLayers.vegetation && (
            <Card className="border border-zinc-200 shadow-sm bg-white/95 p-0 overflow-hidden w-64">
              <button
                type="button"
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-zinc-50 transition-colors"
                onClick={() => toggleLegend("ndvi")}
              >
                <div className="flex items-center gap-2">
                  <Trees className="h-3.5 w-3.5 text-primary" />
                  <span className="text-xs font-semibold text-zinc-800">
                    Vegetation Index (NDVI)
                  </span>
                </div>
                {collapsedLegends.ndvi ? (
                  <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                )}
              </button>
              {!collapsedLegends.ndvi && (
                <div className="px-3 pb-3 space-y-2 border-t border-zinc-100 pt-2">
                  <div className="h-2 w-full rounded-full bg-gradient-to-r from-[#8b4513] via-[#ffff00] via-[#90ee90] to-[#006400]" />
                  <div className="flex justify-between text-[11px] text-zinc-500">
                    <span>Arid (0.0)</span>
                    <span>Sparse</span>
                    <span>Dense (0.9+)</span>
                  </div>
                </div>
              )}
            </Card>
          )}

          {/* Urban Heat Legend */}
          {activeLayers.urbanHeat && (
            <Card className="border border-zinc-200 shadow-sm bg-white/95 p-0 overflow-hidden w-64">
              <button
                type="button"
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-zinc-50 transition-colors"
                onClick={() => toggleLegend("uhi")}
              >
                <div className="flex items-center gap-2">
                  <Thermometer className="h-3.5 w-3.5 text-orange-600" />
                  <span className="text-xs font-semibold text-zinc-800">
                    Land Surface Temperature
                  </span>
                </div>
                {collapsedLegends.uhi ? (
                  <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                )}
              </button>
              {!collapsedLegends.uhi && (
                <div className="px-3 pb-3 pt-2 border-t border-zinc-100 flex flex-col gap-1.5">
                  {[
                    { name: "Extreme", color: "#7a0177" },
                    { name: "High", color: "#f03b20" },
                    { name: "Moderate", color: "#fecc5c" },
                    { name: "Low", color: "#ffffb2" },
                    { name: "Cool", color: "#5A86AD" },
                  ].map((level) => (
                    <div key={level.name} className="flex items-center gap-2">
                      <div
                        className="h-2.5 w-5 rounded-xs border border-black/10"
                        style={{ backgroundColor: level.color }}
                      />
                      <span className="text-[11px] text-zinc-600">{level.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Heat Risk Legend */}
          {activeLayers.heatVulnerability && (
            <Card className="border border-zinc-200 shadow-sm bg-white/95 p-0 overflow-hidden w-64">
              <button
                type="button"
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-zinc-50 transition-colors"
                onClick={() => toggleLegend("heat")}
              >
                <div className="flex items-center gap-2">
                  <Flame className="h-3.5 w-3.5 text-orange-600" />
                  <span className="text-xs font-semibold text-zinc-800">
                    Thermal Vulnerability
                  </span>
                </div>
                {collapsedLegends.heat ? (
                  <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                )}
              </button>
              {!collapsedLegends.heat && (
                <div className="px-3 pb-3 pt-2 border-t border-zinc-100 flex flex-col gap-1.5">
                  {[
                    { name: "Extreme", color: "darkred" },
                    { name: "High", color: "red" },
                    { name: "Elevated", color: "yellow" },
                    { name: "Mild", color: "cyan" },
                    { name: "Low", color: "blue" },
                  ].map((level) => (
                    <div key={level.name} className="flex items-center gap-2">
                      <div
                        className="h-2.5 w-5 rounded-xs border border-black/10"
                        style={{ backgroundColor: level.color }}
                      />
                      <span className="text-[11px] text-zinc-600">{level.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* ESA Land Cover Legend */}
          {activeLayers.landcover && (
            <Card className="border border-zinc-200 shadow-sm bg-white/95 p-0 overflow-hidden w-64">
              <button
                type="button"
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-zinc-50 transition-colors"
                onClick={() => toggleLegend("landcover")}
              >
                <div className="flex items-center gap-2">
                  <MapIcon className="h-3.5 w-3.5 text-primary" />
                  <span className="text-xs font-semibold text-zinc-800">
                    Land Cover (ESA 10m)
                  </span>
                </div>
                {collapsedLegends.landcover ? (
                  <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                )}
              </button>
              {!collapsedLegends.landcover && (
                <div className="px-3 pb-3 pt-2 border-t border-zinc-100 grid grid-cols-2 gap-x-2 gap-y-1.5">
                  {[
                    { name: "Tree Cover", color: "#006400" },
                    { name: "Shrubland", color: "#ffbb22" },
                    { name: "Grassland", color: "#ffff4c" },
                    { name: "Cropland", color: "#f096ff" },
                    { name: "Built-up", color: "#fa0000" },
                    { name: "Bare / Sparse", color: "#b4b4b4" },
                    { name: "Water", color: "#0064c8" },
                    { name: "Wetland", color: "#0096a0" },
                    { name: "Mangroves", color: "#00cf75" },
                    { name: "Moss / Lichen", color: "#fae6a0" },
                  ].map((item) => (
                    <div key={item.name} className="flex items-center gap-1.5">
                      <div
                        className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/10"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-[11px] text-zinc-600 truncate">{item.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Fire Heatmap Legend */}
          {activeLayers.fires && mappingMode === "heatmap" && (
            <Card className="border border-zinc-200 shadow-sm bg-white/95 p-0 overflow-hidden w-64">
              <button
                type="button"
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-zinc-50 transition-colors"
                onClick={() => toggleLegend("fireHeatmap")}
              >
                <div className="flex items-center gap-2">
                  <Flame className="h-3.5 w-3.5 text-orange-600" />
                  <span className="text-xs font-semibold text-zinc-800">
                    Fire Intensity (FRP)
                  </span>
                </div>
                {collapsedLegends.fireHeatmap ? (
                  <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                )}
              </button>
              {!collapsedLegends.fireHeatmap && (
                <div className="px-3 pb-3 pt-2 border-t border-zinc-100 space-y-2">
                  <div className="h-2 w-full rounded-full bg-gradient-to-r from-emerald-500/20 via-orange-400 to-orange-600" />
                  <div className="flex justify-between text-[11px] text-zinc-500">
                    <span>Low Density</span>
                    <span>High Intensity</span>
                  </div>
                </div>
              )}
            </Card>
          )}

          {/* Time-Based Hotspot Legend */}
          {activeLayers.fires && mappingMode === "time" && (
            <Card className="border border-zinc-200 shadow-sm bg-white/95 p-0 overflow-hidden w-64">
              <button
                type="button"
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-zinc-50 transition-colors"
                onClick={() => toggleLegend("fireTime")}
              >
                <div className="flex items-center gap-2">
                  <Activity className="h-3.5 w-3.5 text-orange-600" />
                  <span className="text-xs font-semibold text-zinc-800">
                    Time Since Detection
                  </span>
                </div>
                {collapsedLegends.fireTime ? (
                  <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                )}
              </button>
              {!collapsedLegends.fireTime && (
                <div className="px-3 pb-3 pt-2 border-t border-zinc-100 grid grid-cols-2 gap-x-3 gap-y-1.5">
                  {[
                    { label: "< 1 Hour", color: "#ea580c" },
                    { label: "1–3 Hours", color: "#f97316" },
                    { label: "3–6 Hours", color: "#fb923c" },
                    { label: "6–12 Hours", color: "#fdba74" },
                    { label: "12–24 Hours", color: "#10b981" },
                    { label: "1–2 Days", color: "#059669" },
                    { label: "2–3 Days", color: "#047857" },
                    { label: "> 3 Days", color: "#064e3b" },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-2">
                      <div
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-[11px] text-zinc-600">{item.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Base Legend */}
          <Card className="border border-zinc-200 shadow-sm bg-white/95 p-0 overflow-hidden w-64">
            <button
              type="button"
              className="w-full px-3 py-2 flex items-center justify-between hover:bg-zinc-50 transition-colors"
              onClick={() => toggleLegend("base")}
            >
              <span className="text-xs font-semibold text-zinc-700">Map Legend</span>
              {collapsedLegends.base ? (
                <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
              )}
            </button>
            {!collapsedLegends.base && (
              <div className="px-3 pb-3 pt-2 border-t border-zinc-100 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full bg-orange-600" />
                  <span className="text-xs text-zinc-700">Active Fire (VIIRS / MODIS)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-xs bg-[#331a1a] opacity-80" />
                  <span className="text-xs text-zinc-700">Burned Area Scar</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-xs bg-primary/40 border border-primary" />
                  <span className="text-xs text-zinc-700">National Park / Reserve</span>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
