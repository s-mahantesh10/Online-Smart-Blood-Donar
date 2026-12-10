package com.smartblood.models;

/**
 * Donor candidate payload forwarded from Node.js/MySQL to the Java DSA engine.
 */
public class DonorCandidate {
    private int donorId;
    private int userId;
    private String displayName;
    private String bloodGroup;
    private double latitude;
    private double longitude;
    private String availabilityStatus;
    private String verificationStatus;
    private String lastDonationDate;
    private int completedDonationsCount;

    public int getDonorId() { return donorId; }
    public void setDonorId(int donorId) { this.donorId = donorId; }

    public int getUserId() { return userId; }
    public void setUserId(int userId) { this.userId = userId; }

    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }

    public String getBloodGroup() { return bloodGroup; }
    public void setBloodGroup(String bloodGroup) { this.bloodGroup = bloodGroup; }

    public double getLatitude() { return latitude; }
    public void setLatitude(double latitude) { this.latitude = latitude; }

    public double getLongitude() { return longitude; }
    public void setLongitude(double longitude) { this.longitude = longitude; }

    public String getAvailabilityStatus() { return availabilityStatus; }
    public void setAvailabilityStatus(String availabilityStatus) { this.availabilityStatus = availabilityStatus; }

    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    public String getLastDonationDate() { return lastDonationDate; }
    public void setLastDonationDate(String lastDonationDate) { this.lastDonationDate = lastDonationDate; }

    public int getCompletedDonationsCount() { return completedDonationsCount; }
    public void setCompletedDonationsCount(int completedDonationsCount) { this.completedDonationsCount = completedDonationsCount; }
}
