package com.smartblood.models;

import java.util.ArrayList;
import java.util.List;

/**
 * Ranked donor match returned to Node.js and React.
 */
public class RankedDonorResult {
    private int rank;
    private int donorId;
    private int userId;
    private String displayName;
    private String bloodGroup;
    private double straightLineDistanceKm;
    private double routeDistanceKm;
    private String routingMethod;
    private List<String> routePath = new ArrayList<>();
    private List<double[]> routeCoordinates = new ArrayList<>();
    private double matchScore;
    private boolean exactBloodMatch;
    private String availabilityStatus;
    private String compatibilityNote;
    private int completedDonationsCount;
    private boolean eligibilityConfirmed;
    private String eligibilityNote;

    public int getRank() { return rank; }
    public void setRank(int rank) { this.rank = rank; }

    public int getDonorId() { return donorId; }
    public void setDonorId(int donorId) { this.donorId = donorId; }

    public int getUserId() { return userId; }
    public void setUserId(int userId) { this.userId = userId; }

    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }

    public String getBloodGroup() { return bloodGroup; }
    public void setBloodGroup(String bloodGroup) { this.bloodGroup = bloodGroup; }

    public double getStraightLineDistanceKm() { return straightLineDistanceKm; }
    public void setStraightLineDistanceKm(double straightLineDistanceKm) { this.straightLineDistanceKm = straightLineDistanceKm; }

    public double getRouteDistanceKm() { return routeDistanceKm; }
    public void setRouteDistanceKm(double routeDistanceKm) { this.routeDistanceKm = routeDistanceKm; }

    public String getRoutingMethod() { return routingMethod; }
    public void setRoutingMethod(String routingMethod) { this.routingMethod = routingMethod; }

    public List<String> getRoutePath() { return routePath; }
    public void setRoutePath(List<String> routePath) { this.routePath = routePath; }

    public List<double[]> getRouteCoordinates() { return routeCoordinates; }
    public void setRouteCoordinates(List<double[]> routeCoordinates) { this.routeCoordinates = routeCoordinates; }

    public double getMatchScore() { return matchScore; }
    public void setMatchScore(double matchScore) { this.matchScore = matchScore; }

    public boolean isExactBloodMatch() { return exactBloodMatch; }
    public void setExactBloodMatch(boolean exactBloodMatch) { this.exactBloodMatch = exactBloodMatch; }

    public String getAvailabilityStatus() { return availabilityStatus; }
    public void setAvailabilityStatus(String availabilityStatus) { this.availabilityStatus = availabilityStatus; }

    public String getCompatibilityNote() { return compatibilityNote; }
    public void setCompatibilityNote(String compatibilityNote) { this.compatibilityNote = compatibilityNote; }

    public int getCompletedDonationsCount() { return completedDonationsCount; }
    public void setCompletedDonationsCount(int completedDonationsCount) { this.completedDonationsCount = completedDonationsCount; }

    public boolean isEligibilityConfirmed() { return eligibilityConfirmed; }
    public void setEligibilityConfirmed(boolean eligibilityConfirmed) { this.eligibilityConfirmed = eligibilityConfirmed; }

    public String getEligibilityNote() { return eligibilityNote; }
    public void setEligibilityNote(String eligibilityNote) { this.eligibilityNote = eligibilityNote; }
}
