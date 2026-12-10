package com.smartblood.models;

/**
 * Supported ABO/Rh blood groups for preliminary red-cell donor screening.
 */
public enum BloodGroup {
    A_POS("A+"),
    A_NEG("A-"),
    B_POS("B+"),
    B_NEG("B-"),
    AB_POS("AB+"),
    AB_NEG("AB-"),
    O_POS("O+"),
    O_NEG("O-");

    private final String label;

    BloodGroup(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    /**
     * Parses labels like "A+" or enum names like "A_POS".
     */
    public static BloodGroup fromString(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Blood group cannot be empty");
        }
        String normalized = value.trim().toUpperCase();
        for (BloodGroup group : values()) {
            if (group.label.equals(normalized) || group.name().equals(normalized)) {
                return group;
            }
        }
        throw new IllegalArgumentException("Unsupported blood group: " + value);
    }
}
