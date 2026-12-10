package com.smartblood.models;

import java.util.ArrayList;
import java.util.List;

/**
 * Response payload from Dijkstra shortest-path routing.
 */
public class RouteResponse {
    private boolean roadPathFound;
    private String routingMethod;
    private double totalDistanceKm;
    private double straightLineDistanceKm;
    private List<String> pathNodeIds = new ArrayList<>();
    private List<String> pathNodeNames = new ArrayList<>();
    private List<double[]> pathCoordinates = new ArrayList<>();

    public boolean isRoadPathFound() { return roadPathFound; }
    public void setRoadPathFound(boolean roadPathFound) { this.roadPathFound = roadPathFound; }

    public String getRoutingMethod() { return routingMethod; }
    public void setRoutingMethod(String routingMethod) { this.routingMethod = routingMethod; }

    public double getTotalDistanceKm() { return totalDistanceKm; }
    public void setTotalDistanceKm(double totalDistanceKm) { this.totalDistanceKm = totalDistanceKm; }

    public double getStraightLineDistanceKm() { return straightLineDistanceKm; }
    public void setStraightLineDistanceKm(double straightLineDistanceKm) { this.straightLineDistanceKm = straightLineDistanceKm; }

    public List<String> getPathNodeIds() { return pathNodeIds; }
    public void setPathNodeIds(List<String> pathNodeIds) { this.pathNodeIds = pathNodeIds; }

    public List<String> getPathNodeNames() { return pathNodeNames; }
    public void setPathNodeNames(List<String> pathNodeNames) { this.pathNodeNames = pathNodeNames; }

    public List<double[]> getPathCoordinates() { return pathCoordinates; }
    public void setPathCoordinates(List<double[]> pathCoordinates) { this.pathCoordinates = pathCoordinates; }
}
