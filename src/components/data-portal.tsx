"use client"

import * as React from "react"
import { 
  Download, 
  Map as MapIcon, 
  Database, 
  FileJson, 
  Search, 
  Archive, 
  Layers, 
  Globe, 
  Activity,
  ChevronRight,
  Loader2,
  CheckCircle2,
  Flame,
  TreePine,
  ThermometerSun,
  LayoutDashboard
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface Dataset {
  id: string;
  name: string;
  description: string;
  format: string;
  size: string;
  category: string;
  type: 'root' | 'burnt' | 'gee';
  file?: string;
}

const datasets: Dataset[] = [
  // Administrative
  { id: 'districts', name: 'District Boundaries', description: 'National district polygons of Zimbabwe.', format: 'GeoJSON', size: '628 KB', category: 'Administrative', type: 'root', file: 'District.geojson' },
  { id: 'provinces', name: 'Provincial Boundaries', description: 'High-resolution provincial administration limits.', format: 'GeoJSON', size: '274 KB', category: 'Administrative', type: 'root', file: 'Provincial.geojson' },
  { id: 'wards', name: 'Ward Boundaries', description: 'Detailed ward-level administrative polygons.', format: 'GeoJSON', size: '27.6 MB', category: 'Administrative', type: 'root', file: 'Wards.geojson' },
  { id: 'parks', name: 'National Parks & Safaris', description: 'ZPWMA managed protected areas and boundaries.', format: 'GeoJSON', size: '863 KB', category: 'Administrative', type: 'root', file: 'parks.geojson' },

  // Fire Intelligence
  { id: 'active-fires', name: 'Active Fire Hotspots', description: 'Current detection hotspots (MODIS/VIIRS).', format: 'GeoJSON', size: '2.1 MB', category: 'Fire Intelligence', type: 'root', file: 'fires.geojson' },
  { id: 'burned-areas', name: 'Cumulative Burned Areas', description: 'Seasonal fire scars and impact mapping.', format: 'GeoJSON', size: '2.4 MB', category: 'Fire Intelligence', type: 'root', file: 'burned_areas.geojson' },
  { id: 'fire-trends', name: 'Historical Fire Trends', description: 'Annual count statistics from 2001-2024.', format: 'JSON', size: '1 KB', category: 'Fire Intelligence', type: 'root', file: 'historical_trend.json' },

  // GEE Datasets (Requested placeholders/Future)
  { id: 'ndvi', name: 'NDVI Vegetation Index', description: 'Normalized Difference Vegetation Index (Terra/MODIS).', format: 'GeoTIFF/CSV', size: 'Dynamic', category: 'Environmental', type: 'gee' },
  { id: 'lulc', name: 'Landcover Classification', description: 'ESA WorldCover 10m global land cover product.', format: 'GeoTIFF/CSV', size: 'Dynamic', category: 'Environmental', type: 'gee' },
  { id: 'uhi', name: 'Urban Heat Island (UHI)', description: 'Surface Urban Heat Island intensity mapping.', format: 'GeoTIFF/CSV', size: 'Dynamic', category: 'Climate', type: 'gee' },
  { id: 'heat-vuln', name: 'Heat Vulnerability Index', description: 'Integrated climate and socioeconomic vulnerability.', format: 'GeoJSON', size: 'Dynamic', category: 'Climate', type: 'gee' },
  { id: 'landcover-stats', name: 'Land Cover Statistics', description: 'Tabular area breakdown by cover type.', format: 'CSV/PDF', size: '154 KB', category: 'Environmental', type: 'root', file: 'landcover_stats.csv' },
];

// Historical Archives (2001-2024)
const historicalArchives: Dataset[] = Array.from({ length: 24 }, (_, i) => {
  const year = 2001 + i;
  return {
    id: `fire-${year}`,
    name: `Zimbabwe Fire Archive ${year}`,
    description: `Historical fire scar records for the ${year} season.`,
    format: 'GeoJSON',
    size: '3-5 MB',
    category: 'Historical Archive',
    type: 'burnt',
    file: `Zimbabwe_Fire_${year}.geojson`
  } as Dataset;
}).reverse();

export function DataPortal({ children }: { children: React.ReactElement }) {
  const [search, setSearch] = React.useState("")
  const [downloading, setDownloading] = React.useState<string | null>(null)
  const [completed, setCompleted] = React.useState<string | null>(null)

  const handleDownload = async (dataset: Dataset) => {
    if (dataset.type === 'gee') {
      alert("This satellite dataset requires custom regional clipping. Please contact the ZINGSA data team for a specific export.")
      return
    }

    setDownloading(dataset.id)
    try {
      const response = await fetch(`/api/download?file=${dataset.file}&type=${dataset.type}`)
      if (!response.ok) throw new Error("Download failed")
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = dataset.file!
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      
      setCompleted(dataset.id)
      setTimeout(() => setCompleted(null), 3000)
    } catch (error: any) {
      console.error('[Download Error]', error);
      alert(`Download Failed: ${error.message || 'Unknown Error'}. Please ensure the server is responding on port 3001 and the file exists.`);
    } finally {
      setDownloading(null)
    }
  }

  const filteredDatasets = datasets.filter(d => 
    d.name.toLowerCase().includes(search.toLowerCase()) || 
    d.category.toLowerCase().includes(search.toLowerCase())
  )

  const filteredHistory = historicalArchives.filter(d => 
    d.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <Dialog>
      <DialogTrigger render={children} />
      <DialogContent className="sm:max-w-[820px] h-[82vh] bg-white border border-zinc-300 text-zinc-900 p-0 overflow-hidden shadow-xl flex flex-col rounded-lg">
        <DialogHeader className="px-6 py-4 border-b border-zinc-200 bg-zinc-50 shrink-0 space-y-3">
          <div className="flex items-center gap-3 pr-8">
            <div className="h-9 w-9 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <Database className="h-4 w-4 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-base font-heading font-bold text-zinc-900 leading-tight">
                Geospatial Data Portal
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500 mt-0.5">
                Download official Zimbabwe boundaries, fire observations, and annual archives (ZINGSA)
              </DialogDescription>
            </div>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
            <Input
              placeholder="Search datasets by name or category…"
              className="pl-9 bg-white border-zinc-300 text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-1 focus-visible:ring-primary h-9 rounded-md text-xs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </DialogHeader>

        <Tabs defaultValue="standard" className="flex-1 flex flex-col min-h-0 bg-white overflow-hidden">
          <div className="px-6 bg-white border-b border-zinc-200 shrink-0">
            <TabsList className="bg-transparent border-none h-10 p-0 gap-6">
              <TabsTrigger
                value="standard"
                className="h-10 px-1 rounded-none bg-transparent shadow-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary text-xs font-semibold text-zinc-600"
              >
                Core Datasets ({filteredDatasets.length})
              </TabsTrigger>
              <TabsTrigger
                value="history"
                className="h-10 px-1 rounded-none bg-transparent shadow-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-primary text-xs font-semibold text-zinc-600"
              >
                Annual Fire Archives (2001–2024)
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="standard" className="flex-1 m-0 min-h-0 overflow-hidden bg-zinc-50/50">
            <ScrollArea className="h-full">
              <div className="p-5 sm:p-6 space-y-6">
                {['Administrative', 'Fire Intelligence', 'Environmental', 'Climate'].map((cat) => {
                  const catDatasets = filteredDatasets.filter((d) => d.category === cat)
                  if (catDatasets.length === 0) return null

                  return (
                    <div key={cat} className="space-y-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 border-b border-zinc-200 pb-1.5">
                        {cat === 'Fire Intelligence' ? 'Fire & Burned Area Data' : cat}
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {catDatasets.map((dataset) => (
                          <DatasetCard
                            key={dataset.id}
                            dataset={dataset}
                            onDownload={handleDownload}
                            downloading={downloading === dataset.id}
                            completed={completed === dataset.id}
                          />
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="history" className="flex-1 m-0 min-h-0 overflow-hidden bg-zinc-50/50">
            <ScrollArea className="h-full">
              <div className="p-5 sm:p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredHistory.map((dataset) => (
                    <DatasetCard
                      key={dataset.id}
                      dataset={dataset}
                      onDownload={handleDownload}
                      downloading={downloading === dataset.id}
                      completed={completed === dataset.id}
                    />
                  ))}
                </div>
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <div className="px-6 py-3.5 bg-white border-t border-zinc-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-zinc-500">
            Data support:{" "}
            <a
              href="mailto:geospatial@zingsa.ac.zw"
              className="font-medium text-primary hover:underline"
            >
              geospatial@zingsa.ac.zw
            </a>
          </div>
          <Button
            variant="default"
            size="sm"
            onClick={() =>
              window.open('mailto:geospatial@zingsa.ac.zw?subject=Custom Data Export Request')
            }
            className="h-8 bg-primary hover:bg-primary/90 text-white font-semibold text-xs px-4 rounded-md"
          >
            Request Custom Export
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function DatasetCard({
  dataset,
  onDownload,
  downloading,
  completed,
}: {
  dataset: Dataset
  onDownload: (d: Dataset) => void
  downloading: boolean
  completed: boolean
}) {
  const Icon =
    dataset.category === 'Fire Intelligence'
      ? Flame
      : dataset.category === 'Environmental'
      ? TreePine
      : dataset.category === 'Climate'
      ? ThermometerSun
      : MapIcon

  return (
    <div className="bg-white border border-zinc-300 rounded-md p-3.5 shadow-2xs hover:border-zinc-400 transition-colors flex items-start justify-between gap-3">
      <div className="flex items-start gap-3 min-w-0">
        <div className="h-8 w-8 rounded-md flex items-center justify-center shrink-0 bg-zinc-50 border border-zinc-200 text-primary mt-0.5">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h4 className="text-xs font-semibold text-zinc-900 truncate">{dataset.name}</h4>
          <p className="text-[11px] text-zinc-500 leading-snug mt-0.5 line-clamp-2">
            {dataset.description}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <Badge
              variant="outline"
              className="bg-zinc-50 border-zinc-300 text-zinc-700 text-[10px] font-medium h-5 px-1.5"
            >
              {dataset.format}
            </Badge>
            <span className="text-[11px] text-zinc-500 tabular-nums">{dataset.size}</span>
            {dataset.type === 'gee' && (
              <Badge
                variant="outline"
                className="bg-orange-50 border-orange-300 text-orange-700 text-[10px] font-medium h-5 px-1.5"
              >
                On Request
              </Badge>
            )}
          </div>
        </div>
      </div>

      <Button
        variant="outline"
        size="icon"
        disabled={downloading}
        onClick={() => onDownload(dataset)}
        title={`Download ${dataset.name}`}
        className={
          completed
            ? 'h-8 w-8 shrink-0 bg-emerald-50 text-primary border-primary/40'
            : 'h-8 w-8 shrink-0 bg-white text-zinc-700 hover:bg-primary hover:text-white hover:border-primary border-zinc-300'
        }
      >
        {downloading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
        ) : completed ? (
          <CheckCircle2 className="h-3.5 w-3.5" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
      </Button>
    </div>
  )
}
