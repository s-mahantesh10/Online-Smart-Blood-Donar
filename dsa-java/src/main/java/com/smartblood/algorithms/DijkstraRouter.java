package com.smartblood.algorithms;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Custom Dijkstra's Shortest-Path Algorithm built on RoadGraph,
 * CustomMinPriorityQueue, HashMap, and HashSet.
 *
 * Time Complexity: O((V + E) log V)
 * Space Complexity: O(V + E)
 */
public class DijkstraRouter {

    private static final class NodeDistance {
        private final String nodeId;
        private final double distance;

        private NodeDistance(String nodeId, double distance) {
            this.nodeId = nodeId;
            this.distance = distance;
        }
    }

    public static final class PathResult {
        private final boolean found;
        private final double distanceKm;
        private final List<String> nodeIds;
        private final List<String> nodeNames;
        private final List<double[]> coordinates;

        public PathResult(boolean found, double distanceKm, List<String> nodeIds,
                          List<String> nodeNames, List<double[]> coordinates) {
            this.found = found;
            this.distanceKm = distanceKm;
            this.nodeIds = nodeIds;
            this.nodeNames = nodeNames;
            this.coordinates = coordinates;
        }

        public boolean isFound() { return found; }
        public double getDistanceKm() { return distanceKm; }
        public List<String> getNodeIds() { return nodeIds; }
        public List<String> getNodeNames() { return nodeNames; }
        public List<double[]> getCoordinates() { return coordinates; }
    }

    /**
     * Finds the shortest weighted path from sourceNodeId to targetNodeId.
     */
    public PathResult findShortestPath(RoadGraph graph, String sourceNodeId, String targetNodeId) {
        if (graph == null || graph.isEmpty()
                || graph.getVertex(sourceNodeId) == null
                || graph.getVertex(targetNodeId) == null) {
            return new PathResult(false, Double.POSITIVE_INFINITY,
                    Collections.emptyList(), Collections.emptyList(), Collections.emptyList());
        }

        Map<String, Double> distances = new HashMap<>();
        Map<String, String> previous = new HashMap<>();
        Set<String> visited = new HashSet<>();
        CustomMinPriorityQueue<NodeDistance> minHeap = new CustomMinPriorityQueue<>(
                Comparator.comparingDouble(nd -> nd.distance)
        );

        distances.put(sourceNodeId, 0.0);
        minHeap.insert(new NodeDistance(sourceNodeId, 0.0));

        while (!minHeap.isEmpty()) {
            NodeDistance current = minHeap.extractMin();
            String currentId = current.nodeId;

            if (!visited.add(currentId)) {
                continue;
            }
            if (currentId.equals(targetNodeId)) {
                break;
            }

            double currentDist = distances.getOrDefault(currentId, Double.POSITIVE_INFINITY);
            for (RoadGraph.Edge edge : graph.getNeighbors(currentId)) {
                String neighborId = edge.getTargetNodeId();
                if (visited.contains(neighborId)) {
                    continue;
                }
                double candidateDist = currentDist + edge.getWeightKm();
                if (candidateDist < distances.getOrDefault(neighborId, Double.POSITIVE_INFINITY)) {
                    distances.put(neighborId, candidateDist);
                    previous.put(neighborId, currentId);
                    minHeap.insert(new NodeDistance(neighborId, candidateDist));
                }
            }
        }

        if (!distances.containsKey(targetNodeId)) {
            return new PathResult(false, Double.POSITIVE_INFINITY,
                    Collections.emptyList(), Collections.emptyList(), Collections.emptyList());
        }

        List<String> pathIds = new ArrayList<>();
        String step = targetNodeId;
        while (step != null) {
            pathIds.add(step);
            step = previous.get(step);
        }
        Collections.reverse(pathIds);

        List<String> pathNames = new ArrayList<>();
        List<double[]> coords = new ArrayList<>();
        for (String id : pathIds) {
            RoadGraph.Vertex v = graph.getVertex(id);
            pathNames.add(v != null ? v.getNodeName() : id);
            if (v != null) {
                coords.add(new double[]{v.getLatitude(), v.getLongitude()});
            }
        }

        double roundedDist = Math.round(distances.get(targetNodeId) * 1000.0) / 1000.0;
        return new PathResult(true, roundedDist, pathIds, pathNames, coords);
    }
}
