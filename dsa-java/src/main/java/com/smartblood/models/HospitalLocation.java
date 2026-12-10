package com.smartblood.models;

/**
 * Hospital target coordinates and optional mapped road vertex ID.
 */
public class HospitalLocation {
    private int hospitalId;
    private String hospitalName;
    private double latitude;
    private double longitude;
    private String roadNodeId;

    public int getHospitalId() { return hospitalId; }
    public void setHospitalId(int hospitalId) { this.hospitalId = hospitalId; }

    public String getHospitalName() { return hospitalName; }
    public void setHospitalName(String hospitalName) { this.hospitalName = hospitalName; }

    public double getLatitude() { return latitude; }
    public void setLatitude(double latitude) { this.latitude = latitude; }

    public double getLongitude() { return longitude; }
    public void setLongitude(double longitude) { this.longitude = longitude; }

    public String getRoadNodeId() { return roadNodeId; }
    public void setRoadNodeId(String roadNodeId) { this.roadNodeId = roadNodeId; }
}
