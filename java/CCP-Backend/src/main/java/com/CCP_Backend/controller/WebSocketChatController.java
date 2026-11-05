package com.CCP_Backend.controller;

import com.CCP_Backend.entity.RoomMessage;
import com.CCP_Backend.repository.RoomMessageRepository;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

@Controller
public class WebSocketChatController {

    private final RoomMessageRepository roomMessageRepository;

    public WebSocketChatController(RoomMessageRepository roomMessageRepository) {
        this.roomMessageRepository = roomMessageRepository;
    }

    // When a frontend sends a message to /app/chat/{roomId}, 
    // it gets saved to DB and broadcasted to everyone subscribed to /topic/room/{roomId}
    @MessageMapping("/chat/{roomId}")
    @SendTo("/topic/room/{roomId}")
    public RoomMessage handleChatMessage(@DestinationVariable Long roomId, RoomMessage incomingMessage) {
        incomingMessage.setId(null);
        incomingMessage.setRoomId(roomId);
        
        // Save message persistently in database
        return roomMessageRepository.save(incomingMessage);
    }
}