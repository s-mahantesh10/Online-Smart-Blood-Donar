import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import LeafletMap from '../components/LeafletMap';

export default function MapViewPage() {
  const [hospitals, setHospitals] = useState([]);
  const [network, setNetwork] = useState({ nodes: [], edges: [] });
  const [sourceNodeId, setSourceNodeId] = useState('');
  const [targetNodeId, setTargetNodeId] = useState('');
  const [routeResult, setRouteResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.listHospitals(), api.getRoadNetwork()])
      .then(([hospRes, netRes]) => {
        setHospitals(hospRes.hospitals || []);
        setNetwork(netRes);
        if (netRes.nodes?.length >= 2) {
          setSourceNodeId(netRes.nodes[netRes.nodes.length - 1].nodeId);
          setTargetNodeId(netRes.nodes[0].nodeId);
        }
      })
      .catch((err) => setError(err.message));
  }, []);

  async function handleComputeRoute(e) {
    e.preventDefault();
    setError('');
    const src = network.nodes.find((n) => n.nodeId === sourceNodeId);
    const tgt = network.nodes.find((n) => n.nodeId === targetNodeId);
    if (!src || !tgt) {
      return;
    }
    try {
      const res = await api.computeRoute({
        sourceLatitude: src.latitude,
        sourceLongitude: src.longitude,
        targetLatitude: tgt.latitude,
        targetLongitude: tgt.longitude,
        sourceNodeId,
        targetNodeId
      });
      setRouteResult(res.route);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <h2>Hospital & Road Network Map (OpenStreetMap + Dijkstra)</h2>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <form onSubmit={handleComputeRoute} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'end' }}>
          <div className="form-group" style={{ flex: 1, minWidth: 200, marginBottom: 0 }}>
            <label>Start Road Vertex</label>
            <select className="form-control" value={sourceNodeId} onChange={(e) => setSourceNodeId(e.target.value)}>
              {(network.nodes || []).map((n) => (
                <option key={n.nodeId} value={n.nodeId}>{n.nodeName} ({n.nodeType})</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ flex: 1, minWidth: 200, marginBottom: 0 }}>
            <label>Destination Vertex</label>
            <select className="form-control" value={targetNodeId} onChange={(e) => setTargetNodeId(e.target.value)}>
              {(network.nodes || []).map((n) => (
                <option key={n.nodeId} value={n.nodeId}>{n.nodeName} ({n.nodeType})</option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={!sourceNodeId || !targetNodeId}>
            Run Dijkstra Route
          </button>
        </form>

        {routeResult && (
          <div className="alert alert-info" style={{ marginTop: '1rem', marginBottom: 0 }}>
            <strong>Method:</strong> {routeResult.routingMethod} • <strong>Total Distance:</strong> {routeResult.totalDistanceKm} km
            {routeResult.pathNodeNames?.length > 0 && (
              <> • <strong>Path:</strong> {routeResult.pathNodeNames.join(' → ')}</>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <LeafletMap
          hospitals={hospitals}
          roadNodes={network.nodes || []}
          roadEdges={network.edges || []}
          highlightedRoute={routeResult?.pathCoordinates || []}
        />
      </div>
    </div>
  );
}
