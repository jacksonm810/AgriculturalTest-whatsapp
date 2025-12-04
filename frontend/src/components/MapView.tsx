import { useEffect, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix for default marker icons in Leaflet with bundlers
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

// @ts-expect-error - Leaflet icon path fix
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

export interface MapLocation {
  latitude: number;
  longitude: number;
  area_hectares?: number;
  altitude?: number;
  tipo_solo?: string;
}

export interface Parcela {
  tipo: "TRATAMENTO" | "CONTROLE";
  areaHectares?: number;
  coordenadas?: { lat: number; lng: number }[];
}

interface MapViewProps {
  localizacao?: MapLocation | null;
  parcelas?: Parcela[];
  nome?: string;
}

export const MapView = ({ localizacao, parcelas = [], nome }: MapViewProps) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current || !localizacao) return;

    // Clean up previous map
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const { latitude, longitude } = localizacao;

    // Initialize map
    const map = L.map(mapRef.current).setView([latitude, longitude], 14);
    mapInstanceRef.current = map;

    // Add tile layer
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    // Add main marker
    const mainMarker = L.marker([latitude, longitude]).addTo(map);
    mainMarker.bindPopup(
      `<strong>${nome || "Ensaio"}</strong><br/>
       Lat: ${latitude.toFixed(6)}<br/>
       Lng: ${longitude.toFixed(6)}<br/>
       ${localizacao.area_hectares ? `Área: ${localizacao.area_hectares} ha` : ""}
       ${localizacao.tipo_solo ? `<br/>Solo: ${localizacao.tipo_solo}` : ""}`
    );

    // Add parcelas if available
    if (parcelas && parcelas.length > 0) {
      parcelas.forEach((parcela) => {
        if (parcela.coordenadas && parcela.coordenadas.length > 0) {
          const color = parcela.tipo === "TRATAMENTO" ? "#22c55e" : "#f59e0b";
          const polygon = L.polygon(
            parcela.coordenadas.map((c) => [c.lat, c.lng]),
            {
              color,
              fillColor: color,
              fillOpacity: 0.3,
              weight: 2,
            }
          ).addTo(map);

          polygon.bindPopup(
            `<strong>${parcela.tipo === "TRATAMENTO" ? "Área Tratada" : "Área Controle"}</strong>
             ${parcela.areaHectares ? `<br/>Área: ${parcela.areaHectares} ha` : ""}`
          );
        }
      });

      // Fit bounds to include all parcelas
      const allCoords: [number, number][] = [
        [latitude, longitude],
        ...parcelas.flatMap(
          (p) => p.coordenadas?.map((c) => [c.lat, c.lng] as [number, number]) || []
        ),
      ];
      if (allCoords.length > 1) {
        map.fitBounds(L.latLngBounds(allCoords), { padding: [50, 50] });
      }
    }

    // Add scale control
    L.control.scale({ metric: true, imperial: false }).addTo(map);

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [localizacao, parcelas, nome]);

  // No location data - show placeholder
  if (!localizacao) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Mapeamento das Áreas</CardTitle>
          <CardDescription>
            Visualização geográfica das parcelas de tratamento e controle
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="w-full h-96 bg-muted/20 rounded-lg flex items-center justify-center border border-border">
            <div className="text-center">
              <MapPin className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-lg font-medium text-foreground mb-2">
                Localização Não Disponível
              </p>
              <p className="text-sm text-muted-foreground max-w-md">
                Adicione coordenadas de localização para visualizar o mapa do ensaio.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mapeamento das Áreas</CardTitle>
        <CardDescription>
          Visualização geográfica das parcelas de tratamento e controle
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          ref={mapRef}
          className="w-full h-96 rounded-lg border border-border overflow-hidden"
          style={{ zIndex: 0 }}
        />
        <div className="mt-4 flex gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-green-500/30 border-2 border-green-500" />
            <span>Área Tratada</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-amber-500/30 border-2 border-amber-500" />
            <span>Área Controle</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
