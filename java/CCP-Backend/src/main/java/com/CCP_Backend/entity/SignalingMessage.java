package com.CCP_Backend.entity;

public class SignalingMessage {
    private String type; // "offer", "answer", "candidate"
    private Object payload; // The SDP offer/answer or ICE candidate details
    private Long senderId;
    private Long targetUserId; // Optional: specific user or broadcast to room

    public SignalingMessage() {}

    // Getters and Setters
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public Object getPayload() { return payload; }
    public void setPayload(Object payload) { this.payload = payload; }

    public Long getSenderId() { return senderId; }
    public void setSenderId(Long senderId) { this.senderId = senderId; }

    public Long getTargetUserId() { return targetUserId; }
    public void setTargetUserId(Long targetUserId) { this.targetUserId = targetUserId; }
}