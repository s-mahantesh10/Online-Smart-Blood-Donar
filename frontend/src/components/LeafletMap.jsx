import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * Interactive OpenStreetMap + Leaflet viewer rendering hospitals, road network edges,
 * highlighted Dijkstra shortest-path routes, and optional click-to-pick coordinates.
 */
export default function LeafletMap({
  center = [12.9716, 77.5946],
  hospitals = [],
  roadNodes = [],
  roadEdges = [],
  highlightedRoute = [],
  selectedPoint = null,
  radiusCircle = null,
  onPickLocation = null,
  height = 440
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const onPickRef = useRef(onPickLocation);

  useEffect(() => {
    onPickRef.current = onPickLocation;
  }, [onPickLocation]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }
    const map = L.map(containerRef.current).setView(center, 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    map.on('click', (e) => {
      if (onPickRef.current) {
        onPickRef.current(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      }
    });

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) {
      return;
    }

    group.clearLayers();
    const nodeMap = new Map(roadNodes.map((n) => [n.nodeId, n]));

    roadEdges.forEach((edge) => {
      const src = nodeMap.get(edge.sourceNodeId);
      const tgt = nodeMap.get(edge.targetNodeId);
      if (src && tgt) {
        L.polyline(
          [
            [src.latitude, src.longitude],
            [tgt.latitude, tgt.longitude]
          ],
          { color: '#64748b', weight: 2.5, opacity: 0.6, dashArray: '5, 5' }
        )
          .bindPopup(`${edge.roadName} (${edge.distanceKm} km)`)
          .addTo(group);
      }
    });

    roadNodes.forEach((node) => {
      L.circleMarker([node.latitude, node.longitude], {
        radius: 5,
        color: '#0f766e',
        fillColor: '#14b8a6',
        fillOpacity: 0.85
      })
        .bindPopup(`<strong>${node.nodeName}</strong><br/>Type: ${node.nodeType}`)
        .addTo(group);
    });

    hospitals.forEach((h) => {
      L.circleMarker([Number(h.latitude), Number(h.longitude)], {
        radius: 9,
        color: '#991b1b',
        fillColor: '#dc2626',
        fillOpacity: 0.95,
        weight: 2
      })
        .bindPopup(`<strong>${h.hospital_name}</strong><br/>${h.address || ''}<br/>${h.contact_number || ''}`)
        .addTo(group);
    });

    if (radiusCircle && Number.isFinite(radiusCircle.lat) && Number.isFinite(radiusCircle.lng) && radiusCircle.radiusKm > 0) {
      L.circle([radiusCircle.lat, radiusCircle.lng], {
        radius: radiusCircle.radiusKm * 1000,
        color: radiusCircle.color || '#dc2626',
        fillColor: radiusCircle.color || '#dc2626',
        fillOpacity: 0.08,
        weight: 2,
        dashArray: '6, 6'
      })
        .bindPopup(`Search Radius: ${radiusCircle.radiusKm} km`)
        .addTo(group);
    }

    if (selectedPoint && Number.isFinite(selectedPoint[0]) && Number.isFinite(selectedPoint[1])) {
      L.circleMarker(selectedPoint, {
        radius: 9,
        color: '#1d4ed8',
        fillColor: '#2563eb',
        fillOpacity: 0.9,
        weight: 2
      })
        .bindPopup(`Selected Location<br/>${selectedPoint[0].toFixed(4)}, ${selectedPoint[1].toFixed(4)}`)
        .addTo(group);
    }

    if (highlightedRoute.length >= 2) {
      const routeLine = L.polyline(highlightedRoute, {
        color: '#dc2626',
        weight: 5,
        opacity: 0.95
      }).addTo(group);

      const startPoint = highlightedRoute[0];
      L.circleMarker(startPoint, {
        radius: 8,
        color: '#1d4ed8',
        fillColor: '#3b82f6',
        fillOpacity: 0.95
      })
        .bindPopup('Route Origin')
        .addTo(group);

      map.fitBounds(routeLine.getBounds().pad(0.25));
    } else if (selectedPoint && Number.isFinite(selectedPoint[0]) && Number.isFinite(selectedPoint[1])) {
      map.panTo(selectedPoint);
    } else if (hospitals.length > 0) {
      map.setView([Number(hospitals[0].latitude), Number(hospitals[0].longitude)], 12);
    }
  }, [hospitals, roadNodes, roadEdges, highlightedRoute, selectedPoint, radiusCircle]);

  return (
    <div
      ref={containerRef}
      className="map-box"
      style={{
        height: `${height}px`,
        cursor: onPickLocation ? 'crosshair' : 'grab'
      }}
    />
  );
}
