package com.smartblood.models;

import java.util.ArrayList;
import java.util.List;

/**
 * Request body for /api/dsa/match combining blood request details,
 * pre-filtered SQL donor candidates, and optional road-network graph data.
 */
public class BloodRequestPayload {
    private int requestId;
    private String requiredBloodGroup;
    private int unitsRequired = 1;
    private String urgencyLevel = "MEDIUM";
    private int maxResults = 15;
    private Double searchRadiusKm;
    private List<Integer> excludeDonorIds = new ArrayList<>();
    private HospitalLocation hospital;
    private List<DonorCandidate> candidates = new ArrayList<>();
    private List<RoadNodeDto> roadNodes = new ArrayList<>();
    private List<RoadEdgeDto> roadEdges = new ArrayList<>();

    public int getRequestId() { return requestId; }
    public void setRequestId(int requestId) { this.requestId = requestId; }

    public String getRequiredBloodGroup() { return requiredBloodGroup; }
    public void setRequiredBloodGroup(String requiredBloodGroup) { this.requiredBloodGroup = requiredBloodGroup; }

    public int getUnitsRequired() { return unitsRequired; }
    public void setUnitsRequired(int unitsRequired) { this.unitsRequired = unitsRequired; }

    public String getUrgencyLevel() { return urgencyLevel; }
    public void setUrgencyLevel(String urgencyLevel) { this.urgencyLevel = urgencyLevel; }

    public int getMaxResults() { return maxResults; }
    public void setMaxResults(int maxResults) { this.maxResults = maxResults; }

    public Double getSearchRadiusKm() { return searchRadiusKm; }
    public void setSearchRadiusKm(Double searchRadiusKm) { this.searchRadiusKm = searchRadiusKm; }

    public List<Integer> getExcludeDonorIds() { return excludeDonorIds; }
    public void setExcludeDonorIds(List<Integer> excludeDonorIds) { this.excludeDonorIds = excludeDonorIds; }

    public HospitalLocation getHospital() { return hospital; }
    public void setHospital(HospitalLocation hospital) { this.hospital = hospital; }

    public List<DonorCandidate> getCandidates() { return candidates; }
    public void setCandidates(List<DonorCandidate> candidates) { this.candidates = candidates; }

    public List<RoadNodeDto> getRoadNodes() { return roadNodes; }
    public void setRoadNodes(List<RoadNodeDto> roadNodes) { this.roadNodes = roadNodes; }

    public List<RoadEdgeDto> getRoadEdges() { return roadEdges; }
    public void setRoadEdges(List<RoadEdgeDto> roadEdges) { this.roadEdges = roadEdges; }
}
