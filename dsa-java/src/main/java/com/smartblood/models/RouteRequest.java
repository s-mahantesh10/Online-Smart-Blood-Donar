package com.smartblood.models;

import java.util.ArrayList;
import java.util.List;

/**
 * Request payload for standalone Dijkstra shortest-route queries.
 */
public class RouteRequest {
    private double sourceLatitude;
    private double sourceLongitude;
    private double targetLatitude;
    private double targetLongitude;
    private String sourceNodeId;
    private String targetNodeId;
    private List<RoadNodeDto> roadNodes = new ArrayList<>();
    private List<RoadEdgeDto> roadEdges = new ArrayList<>();

    public double getSourceLatitude() { return sourceLatitude; }
    public void setSourceLatitude(double sourceLatitude) { this.sourceLatitude = sourceLatitude; }

    public double getSourceLongitude() { return sourceLongitude; }
    public void setSourceLongitude(double sourceLongitude) { this.sourceLongitude = sourceLongitude; }

    public double getTargetLatitude() { return targetLatitude; }
    public void setTargetLatitude(double targetLatitude) { this.targetLatitude = targetLatitude; }

    public double getTargetLongitude() { return targetLongitude; }
    public void setTargetLongitude(double targetLongitude) { this.targetLongitude = targetLongitude; }

    public String getSourceNodeId() { return sourceNodeId; }
    public void setSourceNodeId(String sourceNodeId) { this.sourceNodeId = sourceNodeId; }

    public String getTargetNodeId() { return targetNodeId; }
    public void setTargetNodeId(String targetNodeId) { this.targetNodeId = targetNodeId; }

    public List<RoadNodeDto> getRoadNodes() { return roadNodes; }
    public void setRoadNodes(List<RoadNodeDto> roadNodes) { this.roadNodes = roadNodes; }

    public List<RoadEdgeDto> getRoadEdges() { return roadEdges; }
    public void setRoadEdges(List<RoadEdgeDto> roadEdges) { this.roadEdges = roadEdges; }
}
