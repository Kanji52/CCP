package com.CCP_Backend.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "admin_settings")
public class AdminSetting {

    @Id
    @Column(name = "setting_key", nullable = false)
    private String key;

    @Column(name = "setting_value", nullable = false)
    private String value;

    public AdminSetting() {}

    public AdminSetting(String key, String value) {
        this.key = key;
        this.value = value;
    }

    // Getters and Setters
    public String getKey() { return key; }
    public void setKey(String key) { this.key = key; }

    public String getValue() { return value; }
    public void setValue(String value) { this.value = value; }
}