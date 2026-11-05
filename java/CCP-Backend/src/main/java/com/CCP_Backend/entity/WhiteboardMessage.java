package com.CCP_Backend.entity;

public class WhiteboardMessage {
    private String type; // e.g., "DRAW", "CLEAR"
    private double startX;
    private double startY;
    private double endX;
    private double endY;
    private String color;
    private double strokeWidth;
    private Long userId;

    public WhiteboardMessage() {}

    // Getters and Setters
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public double getStartX() { return startX; }
    public void setStartX(double startX) { this.startX = startX; }

    public double getStartY() { return startY; }
    public void setStartY(double startY) { this.startY = startY; }

    public double getEndX() { return endX; }
    public void setEndX(double endX) { this.endX = endX; }

    public double getEndY() { return endY; }
    public void setEndY(double endY) { this.endY = endY; }

    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }

    public double getStrokeWidth() { return strokeWidth; }
    public void setStrokeWidth(double strokeWidth) { this.strokeWidth = strokeWidth; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
}