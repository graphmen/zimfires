"use client"

import * as React from "react"
import {
  ExternalLink,
  MapPin,
  Phone,
  Mail,
  Globe,
  Satellite,
  Shield,
  AlertTriangle,
  Flame,
  Radio,
} from "lucide-react"
import { Separator } from "@/components/ui/separator"

export function AppFooter() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="bg-primary text-emerald-50/80 border-t border-white/10 mt-auto">
      <div className="px-6 sm:px-8 py-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Column 1 — ZINGSA Branding */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 border border-white/15">
              <Flame className="h-5 w-5 text-orange-400" />
            </div>
            <div>
              <p className="font-heading font-bold text-white text-base leading-tight tracking-tight">
                ZimFireWatch
              </p>
              <p className="text-xs text-emerald-200/80 font-medium">
                Zimbabwe National Geospatial &amp; Space Agency
              </p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-emerald-50/75">
            A near real-time wildfire detection and early warning platform developed by ZINGSA to
            support national disaster risk reduction, forestry protection, and environmental
            monitoring across Zimbabwe.
          </p>
          <a
            href="https://zingsa.ac.zw/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-emerald-200 transition-colors"
          >
            <Globe className="h-3.5 w-3.5" />
            zingsa.ac.zw
            <ExternalLink className="h-3 w-3 opacity-70" />
          </a>
        </div>

        {/* Column 2 — Mandate & Mission */}
        <div className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white border-b border-white/15 pb-2">
            National Mandate
          </h3>
          <ul className="space-y-2.5">
            {[
              { icon: Satellite, text: "Earth Observation & Remote Sensing" },
              { icon: Shield, text: "National Disaster Risk Reduction" },
              { icon: AlertTriangle, text: "Environmental Hazard Monitoring" },
              { icon: Flame, text: "Veld Fire Early Warning Systems" },
              { icon: Radio, text: "Geospatial Data for Crisis Response" },
              { icon: MapPin, text: "National Spatial Data Infrastructure" },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2.5 text-xs text-emerald-50/80">
                <Icon className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                {text}
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3 — Fire Season & Data Sources */}
        <div className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white border-b border-white/15 pb-2">
            Monitoring &amp; Data Sources
          </h3>
          <div className="space-y-3 text-xs leading-relaxed text-emerald-50/80">
            <p>
              Zimbabwe experiences peak veld fire seasons annually between{" "}
              <span className="text-white font-semibold">July and October</span>, affecting
              communal lands, national parks, and commercial farms.
            </p>
            <p>
              Active fire observations are sourced from NASA FIRMS (
              <span className="text-white font-semibold">VIIRS 375m &amp; MODIS 1 km</span>) with
              near real-time latency of approximately 3 hours from satellite overpass.
            </p>
          </div>
          <Separator className="bg-white/10" />
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200/75">
              Integrated Data Sources
            </p>
            <p className="text-xs text-emerald-50/80">
              NASA FIRMS · ESA WorldCover 10m · Google Earth Engine · OpenStreetMap
            </p>
          </div>
        </div>

        {/* Column 4 — Contact */}
        <div className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white border-b border-white/15 pb-2">
            Contact ZINGSA
          </h3>
          <ul className="space-y-3">
            <li className="flex items-start gap-2.5 text-xs text-emerald-50/80">
              <MapPin className="h-3.5 w-3.5 mt-0.5 text-emerald-300 shrink-0" />
              <span>
                630 Churchill Avenue, Mount Pleasant,
                <br />
                Harare, Zimbabwe
                <br />
                <span className="text-emerald-200/70">
                  Zimbabwe Science Park 1, University of Zimbabwe
                </span>
              </span>
            </li>
            <li className="flex items-center gap-2.5 text-xs">
              <Phone className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
              <a href="tel:+2638677009885" className="hover:text-white transition-colors font-medium">
                +263 867 700 9885
              </a>
            </li>
            <li className="flex items-center gap-2.5 text-xs">
              <Mail className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
              <a
                href="mailto:publicrelations@zingsa.ac.zw"
                className="hover:text-white transition-colors font-medium"
              >
                publicrelations@zingsa.ac.zw
              </a>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-white/10 px-6 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 bg-black/15">
        <p className="text-xs text-emerald-100/70">
          © {currentYear} Zimbabwe National Geospatial and Space Agency (ZINGSA). All rights
          reserved.
        </p>

        <span className="text-xs font-medium text-emerald-100/75">ZimFireWatch v2.0</span>
      </div>
    </footer>
  )
}
