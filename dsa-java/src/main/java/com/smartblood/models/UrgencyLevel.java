package com.smartblood.models;

/**
 * Emergency urgency levels mapped to priority weighting in donor ranking.
 */
public enum UrgencyLevel {
    LOW(1.0),
    MEDIUM(0.85),
    HIGH(0.70),
    CRITICAL(0.50);

    private final double distanceWeightMultiplier;

    UrgencyLevel(double distanceWeightMultiplier) {
        this.distanceWeightMultiplier = distanceWeightMultiplier;
    }

    public double getDistanceWeightMultiplier() {
        return distanceWeightMultiplier;
    }

    public static UrgencyLevel fromString(String value) {
        if (value == null || value.isBlank()) {
            return MEDIUM;
        }
        try {
            return UrgencyLevel.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            return MEDIUM;
        }
    }
}
