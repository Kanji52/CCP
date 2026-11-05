package com.CCP_Backend.controller;

import com.CCP_Backend.entity.SignalingMessage;
import com.CCP_Backend.entity.WhiteboardMessage;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

@Controller
public class WebSocketWhiteboardController {

    public WebSocketWhiteboardController() {
    }


 // Broadcast whiteboard drawing actions to everyone in the room
    @MessageMapping("/room/{roomId}/draw")
    @SendTo("/topic/room/{roomId}/whiteboard")
    public WhiteboardMessage handleWhiteboardAction(@DestinationVariable Long roomId, WhiteboardMessage message) {
        // You can choose to save snapshot states to the database later if needed,
        // but for live drawing, fast broadcasting is key.
        return message;
    }
    
 // Forward WebRTC signaling (offers, answers, ICE candidates) between peers in a study room
    @MessageMapping("/room/{roomId}/signal")
    @SendTo("/topic/room/{roomId}/signal")
    public SignalingMessage handleSignaling(@DestinationVariable Long roomId, SignalingMessage message) {
        // The backend acts as a relay pipe, passing the WebRTC connection handshake 
        // from one student's browser to the other students in the virtual room.
        return message;
    }
}