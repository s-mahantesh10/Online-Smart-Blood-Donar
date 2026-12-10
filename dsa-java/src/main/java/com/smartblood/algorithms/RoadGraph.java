package com.smartblood.algorithms;

import com.smartblood.models.RoadEdgeDto;
import com.smartblood.models.RoadNodeDto;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Custom weighted Adjacency-List Graph representing geographical road networks.
 * Vertices represent intersections, areas, and hospitals; edges store distances in km.
 *
 * Space Complexity: O(V + E)
 */
public class RoadGraph {

    public static final class Vertex {
        private final String nodeId;
        private final String nodeName;
        private final double latitude;
        private final double longitude;

        public Vertex(String nodeId, String nodeName, double latitude, double longitude) {
            this.nodeId = nodeId;
            this.nodeName = nodeName;
            this.latitude = latitude;
            this.longitude = longitude;
        }

        public String getNodeId() { return nodeId; }
        public String getNodeName() { return nodeName; }
        public double getLatitude() { return latitude; }
        public double getLongitude() { return longitude; }
    }

    public static final class Edge {
        private final String targetNodeId;
        private final double weightKm;
        private final String roadName;

        public Edge(String targetNodeId, double weightKm, String roadName) {
            this.targetNodeId = targetNodeId;
            this.weightKm = weightKm;
            this.roadName = roadName;
        }

        public String getTargetNodeId() { return targetNodeId; }
        public double getWeightKm() { return weightKm; }
        public String getRoadName() { return roadName; }
    }

    private final Map<String, Vertex> vertices = new HashMap<>();
    private final Map<String, List<Edge>> adjacencyList = new HashMap<>();

    public void addVertex(String nodeId, String nodeName, double latitude, double longitude) {
        if (nodeId == null || nodeId.isBlank()) {
            return;
        }
        vertices.put(nodeId, new Vertex(nodeId, nodeName != null ? nodeName : nodeId, latitude, longitude));
        adjacencyList.putIfAbsent(nodeId, new ArrayList<>());
    }

    public void addEdge(String sourceId, String targetId, double weightKm, String roadName, boolean bidirectional) {
        if (!vertices.containsKey(sourceId) || !vertices.containsKey(targetId) || weightKm <= 0) {
            return;
        }
        adjacencyList.get(sourceId).add(new Edge(targetId, weightKm, roadName));
        if (bidirectional) {
            adjacencyList.get(targetId).add(new Edge(sourceId, weightKm, roadName));
        }
    }

    public static RoadGraph fromDtos(List<RoadNodeDto> nodes, List<RoadEdgeDto> edges) {
        RoadGraph graph = new RoadGraph();
        if (nodes != null) {
            for (RoadNodeDto node : nodes) {
                graph.addVertex(node.getNodeId(), node.getNodeName(), node.getLatitude(), node.getLongitude());
            }
        }
        if (edges != null) {
            for (RoadEdgeDto edge : edges) {
                graph.addEdge(
                        edge.getSourceNodeId(),
                        edge.getTargetNodeId(),
                        edge.getDistanceKm(),
                        edge.getRoadName(),
                        edge.isBidirectional()
                );
            }
        }
        return graph;
    }

    public boolean isEmpty() {
        return vertices.isEmpty();
    }

    public Vertex getVertex(String nodeId) {
        return vertices.get(nodeId);
    }

    public List<Edge> getNeighbors(String nodeId) {
        return adjacencyList.getOrDefault(nodeId, Collections.emptyList());
    }

    /**
     * Finds the nearest road vertex to a coordinate within maxSnapKm.
     * Time Complexity: O(V)
     */
    public Vertex findNearestVertex(double latitude, double longitude, double maxSnapKm) {
        Vertex nearest = null;
        double bestDist = Double.MAX_VALUE;
        for (Vertex vertex : vertices.values()) {
            double d = GeoUtils.haversineKm(latitude, longitude, vertex.getLatitude(), vertex.getLongitude());
            if (d < bestDist && d <= maxSnapKm) {
                bestDist = d;
                nearest = vertex;
            }
        }
        return nearest;
    }

    public int vertexCount() {
        return vertices.size();
    }
}
