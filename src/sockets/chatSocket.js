const socketIO = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { logInfo, logError, logAudit } = require('../config/logger');

class ChatSocket {
  constructor(server) {
    this.io = socketIO(server, {
      cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        methods: ['GET', 'POST'],
        credentials: true
      },
      path: '/socket.io',
      transports: ['websocket', 'polling']
    });
    
    this.connectedUsers = new Map(); // userId -> socketId
    this.userRooms = new Map(); // userId -> roomId
    this.typingUsers = new Map(); // roomId -> Set of typing users
    
    this.initializeMiddleware();
    this.initializeEvents();
    
    logInfo('Chat socket server initialized');
  }

  // Initialize socket middleware for authentication
  initializeMiddleware() {
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.query.token;
        
        if (!token) {
          return next(new Error('Authentication required'));
        }
        
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('-password');
        
        if (!user) {
          return next(new Error('User not found'));
        }
        
        socket.user = user;
        next();
      } catch (error) {
        logError(`Socket authentication error: ${error.message}`);
        next(new Error('Invalid token'));
      }
    });
  }

  // Initialize all socket events
  initializeEvents() {
    this.io.on('connection', (socket) => {
      this.handleConnection(socket);
      
      // User events
      socket.on('user:join', (data) => this.handleUserJoin(socket, data));
      socket.on('user:leave', () => this.handleUserLeave(socket));
      socket.on('user:typing', (data) => this.handleTyping(socket, data));
      socket.on('user:stop-typing', (data) => this.handleStopTyping(socket, data));
      
      // Message events
      socket.on('message:send', (data) => this.handleSendMessage(socket, data));
      socket.on('message:read', (data) => this.handleMessageRead(socket, data));
      socket.on('message:delete', (data) => this.handleDeleteMessage(socket, data));
      socket.on('message:edit', (data) => this.handleEditMessage(socket, data));
      
      // Room events
      socket.on('room:join', (data) => this.handleJoinRoom(socket, data));
      socket.on('room:leave', (data) => this.handleLeaveRoom(socket, data));
      socket.on('room:create', (data) => this.handleCreateRoom(socket, data));
      
      // File events
      socket.on('file:upload', (data) => this.handleFileUpload(socket, data));
      socket.on('file:download', (data) => this.handleFileDownload(socket, data));
      
      // Disconnect
      socket.on('disconnect', () => this.handleDisconnect(socket));
    });
  }

  // Handle new connection
  handleConnection(socket) {
    const userId = socket.user._id.toString();
    this.connectedUsers.set(userId, socket.id);
    logInfo(`User connected: ${userId} (${socket.user.role})`, { socketId: socket.id });
    
    // Broadcast user online status
    this.broadcastUserStatus(userId, 'online');
    
    // Send unread messages
    this.sendUnreadMessages(socket, userId);
  }

  // Handle user joining
  async handleUserJoin(socket, data) {
    try {
      const userId = socket.user._id.toString();
      const { roomId } = data;
      
      if (roomId) {
        await this.joinRoom(socket, roomId);
      }
      
      // Send online users list
      const onlineUsers = Array.from(this.connectedUsers.keys());
      socket.emit('users:online', { users: onlineUsers });
      
      logInfo(`User joined: ${userId}`, { roomId });
    } catch (error) {
      logError(`User join error: ${error.message}`);
      socket.emit('error', { message: 'Failed to join' });
    }
  }

  // Handle user leave
  handleUserLeave(socket) {
    const userId = socket.user._id.toString();
    this.handleDisconnect(socket);
  }

  // Handle typing indicator
  handleTyping(socket, data) {
    const { roomId, recipientId } = data;
    const userId = socket.user._id.toString();
    const userName = socket.user.name;
    const userRole = socket.user.role;
    
    // Track typing users in room
    if (!this.typingUsers.has(roomId)) {
      this.typingUsers.set(roomId, new Set());
    }
    this.typingUsers.get(roomId).add(userId);
    
    // Notify room or specific user
    if (recipientId) {
      const recipientSocketId = this.connectedUsers.get(recipientId);
      if (recipientSocketId) {
        this.io.to(recipientSocketId).emit('user:typing', {
          userId,
          userName,
          userRole,
          roomId
        });
      }
    } else {
      socket.to(roomId).emit('user:typing', {
        userId,
        userName,
        userRole,
        roomId
      });
    }
  }

  // Handle stop typing
  handleStopTyping(socket, data) {
    const { roomId, recipientId } = data;
    const userId = socket.user._id.toString();
    
    // Remove from typing users
    if (this.typingUsers.has(roomId)) {
      this.typingUsers.get(roomId).delete(userId);
    }
    
    // Notify room or specific user
    if (recipientId) {
      const recipientSocketId = this.connectedUsers.get(recipientId);
      if (recipientSocketId) {
        this.io.to(recipientSocketId).emit('user:stop-typing', { userId, roomId });
      }
    } else {
      socket.to(roomId).emit('user:stop-typing', { userId, roomId });
    }
  }

  // Handle sending message
  async handleSendMessage(socket, data) {
    try {
      const { roomId, recipientId, message, type = 'text', metadata = {} } = data;
      const senderId = socket.user._id.toString();
      const senderName = socket.user.name;
      const senderRole = socket.user.role;
      
      // Create message object
      const messageObj = {
        id: this.generateMessageId(),
        senderId,
        senderName,
        senderRole,
        content: message,
        type,
        metadata,
        timestamp: new Date().toISOString(),
        status: 'sent',
        readBy: []
      };
      
      // Save to database (implement your message model)
      await this.saveMessage(messageObj, roomId, recipientId);
      
      // Send to recipient if specified
      if (recipientId) {
        const recipientSocketId = this.connectedUsers.get(recipientId);
        if (recipientSocketId) {
          this.io.to(recipientSocketId).emit('message:receive', {
            ...messageObj,
            roomId
          });
        }
        
        // Also send back to sender for confirmation
        socket.emit('message:sent', {
          ...messageObj,
          recipientId
        });
      } 
      // Send to room
      else if (roomId) {
        socket.to(roomId).emit('message:receive', {
          ...messageObj,
          roomId
        });
        socket.emit('message:sent', messageObj);
      }
      
      logAudit('MESSAGE_SENT', senderId, { recipientId, roomId, messageType: type });
    } catch (error) {
      logError(`Send message error: ${error.message}`);
      socket.emit('error', { message: 'Failed to send message' });
    }
  }

  // Handle message read receipt
  async handleMessageRead(socket, data) {
    try {
      const { messageId, roomId, senderId } = data;
      const readerId = socket.user._id.toString();
      const readerName = socket.user.name;
      
      // Update message status in database
      await this.markMessageAsRead(messageId, readerId);
      
      // Notify original sender
      const senderSocketId = this.connectedUsers.get(senderId);
      if (senderSocketId) {
        this.io.to(senderSocketId).emit('message:read', {
          messageId,
          readBy: {
            id: readerId,
            name: readerName,
            timestamp: new Date().toISOString()
          }
        });
      }
      
      logInfo(`Message read: ${messageId} by ${readerId}`);
    } catch (error) {
      logError(`Message read error: ${error.message}`);
    }
  }

  // Handle message deletion
  async handleDeleteMessage(socket, data) {
    try {
      const { messageId, roomId, recipientId } = data;
      const userId = socket.user._id.toString();
      
      // Check if user has permission to delete
      const canDelete = await this.canDeleteMessage(messageId, userId);
      
      if (!canDelete) {
        socket.emit('error', { message: 'Not authorized to delete this message' });
        return;
      }
      
      // Delete from database
      await this.deleteMessage(messageId);
      
      // Notify recipients
      if (recipientId) {
        const recipientSocketId = this.connectedUsers.get(recipientId);
        if (recipientSocketId) {
          this.io.to(recipientSocketId).emit('message:deleted', { messageId });
        }
      } else if (roomId) {
        socket.to(roomId).emit('message:deleted', { messageId });
      }
      
      socket.emit('message:deleted', { messageId });
      logAudit('MESSAGE_DELETED', userId, { messageId });
    } catch (error) {
      logError(`Delete message error: ${error.message}`);
      socket.emit('error', { message: 'Failed to delete message' });
    }
  }

  // Handle message editing
  async handleEditMessage(socket, data) {
    try {
      const { messageId, newContent, roomId, recipientId } = data;
      const userId = socket.user._id.toString();
      
      // Check if user can edit
      const canEdit = await this.canEditMessage(messageId, userId);
      
      if (!canEdit) {
        socket.emit('error', { message: 'Not authorized to edit this message' });
        return;
      }
      
      // Update in database
      await this.updateMessage(messageId, newContent);
      
      const editedMessage = {
        messageId,
        content: newContent,
        editedAt: new Date().toISOString()
      };
      
      // Notify recipients
      if (recipientId) {
        const recipientSocketId = this.connectedUsers.get(recipientId);
        if (recipientSocketId) {
          this.io.to(recipientSocketId).emit('message:edited', editedMessage);
        }
      } else if (roomId) {
        socket.to(roomId).emit('message:edited', editedMessage);
      }
      
      socket.emit('message:edited', editedMessage);
      logAudit('MESSAGE_EDITED', userId, { messageId });
    } catch (error) {
      logError(`Edit message error: ${error.message}`);
      socket.emit('error', { message: 'Failed to edit message' });
    }
  }

  // Handle joining a room
  async handleJoinRoom(socket, data) {
    try {
      const { roomId } = data;
      await this.joinRoom(socket, roomId);
      
      // Send room history
      const history = await this.getRoomHistory(roomId);
      socket.emit('room:history', { roomId, messages: history });
      
      // Notify room members
      socket.to(roomId).emit('room:user-joined', {
        userId: socket.user._id.toString(),
        userName: socket.user.name,
        timestamp: new Date().toISOString()
      });
      
      logInfo(`User joined room: ${roomId}`, { userId: socket.user._id });
    } catch (error) {
      logError(`Join room error: ${error.message}`);
      socket.emit('error', { message: 'Failed to join room' });
    }
  }

  // Handle leaving a room
  async handleLeaveRoom(socket, data) {
    try {
      const { roomId } = data;
      socket.leave(roomId);
      this.userRooms.delete(socket.user._id.toString());
      
      socket.to(roomId).emit('room:user-left', {
        userId: socket.user._id.toString(),
        userName: socket.user.name,
        timestamp: new Date().toISOString()
      });
      
      logInfo(`User left room: ${roomId}`, { userId: socket.user._id });
    } catch (error) {
      logError(`Leave room error: ${error.message}`);
    }
  }

  // Handle creating a chat room
  async handleCreateRoom(socket, data) {
    try {
      const { participants, roomName, roomType = 'private' } = data;
      const creatorId = socket.user._id.toString();
      
      // Create room in database
      const room = await this.createChatRoom({
        name: roomName,
        type: roomType,
        participants: [creatorId, ...participants],
        createdBy: creatorId,
        createdAt: new Date()
      });
      
      // Join all participants to the room
      for (const participantId of room.participants) {
        const participantSocketId = this.connectedUsers.get(participantId);
        if (participantSocketId) {
          this.io.to(participantSocketId).emit('room:created', room);
        }
      }
      
      socket.emit('room:created', room);
      logAudit('ROOM_CREATED', creatorId, { roomId: room.id, participants });
    } catch (error) {
      logError(`Create room error: ${error.message}`);
      socket.emit('error', { message: 'Failed to create room' });
    }
  }

  // Handle file upload
  async handleFileUpload(socket, data) {
    try {
      const { roomId, recipientId, fileInfo } = data;
      const senderId = socket.user._id.toString();
      
      // Process file upload (implement your file storage logic)
      const uploadedFile = await this.processFileUpload(fileInfo, senderId);
      
      // Send file message
      const messageObj = {
        id: this.generateMessageId(),
        senderId,
        senderName: socket.user.name,
        senderRole: socket.user.role,
        content: `📎 ${fileInfo.filename}`,
        type: 'file',
        metadata: {
          fileId: uploadedFile.id,
          fileName: fileInfo.filename,
          fileSize: fileInfo.size,
          fileType: fileInfo.mimeType,
          fileUrl: uploadedFile.url
        },
        timestamp: new Date().toISOString(),
        status: 'sent'
      };
      
      // Save to database
      await this.saveMessage(messageObj, roomId, recipientId);
      
      // Send to recipient
      if (recipientId) {
        const recipientSocketId = this.connectedUsers.get(recipientId);
        if (recipientSocketId) {
          this.io.to(recipientSocketId).emit('message:receive', messageObj);
        }
      } else if (roomId) {
        socket.to(roomId).emit('message:receive', messageObj);
      }
      
      socket.emit('file:uploaded', messageObj);
    } catch (error) {
      logError(`File upload error: ${error.message}`);
      socket.emit('error', { message: 'Failed to upload file' });
    }
  }

  // Handle file download
  async handleFileDownload(socket, data) {
    try {
      const { fileId, messageId } = data;
      const userId = socket.user._id.toString();
      
      // Get file info from database
      const file = await this.getFileInfo(fileId);
      
      if (!file) {
        socket.emit('error', { message: 'File not found' });
        return;
      }
      
      // Check permission
      const hasAccess = await this.checkFileAccess(fileId, userId);
      
      if (!hasAccess) {
        socket.emit('error', { message: 'Not authorized to download this file' });
        return;
      }
      
      socket.emit('file:download-ready', {
        fileId,
        messageId,
        fileUrl: file.url,
        fileName: file.name
      });
      
      logInfo(`File download requested: ${fileId} by ${userId}`);
    } catch (error) {
      logError(`File download error: ${error.message}`);
      socket.emit('error', { message: 'Failed to download file' });
    }
  }

  // Handle disconnection
  handleDisconnect(socket) {
    const userId = socket.user._id.toString();
    this.connectedUsers.delete(userId);
    this.userRooms.delete(userId);
    
    // Broadcast user offline status
    this.broadcastUserStatus(userId, 'offline');
    
    // Remove from typing indicators
    for (const [roomId, typingSet] of this.typingUsers.entries()) {
      if (typingSet.has(userId)) {
        typingSet.delete(userId);
        socket.to(roomId).emit('user:stop-typing', { userId });
      }
    }
    
    logInfo(`User disconnected: ${userId}`);
  }

  // Helper method to join a room
  async joinRoom(socket, roomId) {
    socket.join(roomId);
    this.userRooms.set(socket.user._id.toString(), roomId);
    
    // Verify room access in database
    const hasAccess = await this.checkRoomAccess(roomId, socket.user._id);
    
    if (!hasAccess) {
      socket.leave(roomId);
      throw new Error('No access to this room');
    }
  }

  // Helper method to broadcast user status
  broadcastUserStatus(userId, status) {
    const userRooms = Array.from(this.userRooms.entries())
      .filter(([uid]) => uid === userId)
      .map(([, roomId]) => roomId);
    
    for (const roomId of userRooms) {
      this.io.to(roomId).emit('user:status', {
        userId,
        status,
        timestamp: new Date().toISOString()
      });
    }
  }

  // Helper method to send unread messages
  async sendUnreadMessages(socket, userId) {
    try {
      const unreadMessages = await this.getUnreadMessages(userId);
      
      if (unreadMessages.length > 0) {
        socket.emit('messages:unread', { messages: unreadMessages });
        
        // Mark as delivered
        for (const message of unreadMessages) {
          await this.markMessageAsDelivered(message.id, userId);
        }
      }
    } catch (error) {
      logError(`Send unread messages error: ${error.message}`);
    }
  }

  // Generate unique message ID
  generateMessageId() {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Database operations (implement these with your actual database)
  
  async saveMessage(messageObj, roomId, recipientId) {
    // Implement saving message to database
    // This would typically save to a Messages collection
    logInfo(`Message saved: ${messageObj.id}`);
    return messageObj;
  }
  
  async markMessageAsRead(messageId, readerId) {
    // Implement marking message as read in database
    logInfo(`Message marked as read: ${messageId} by ${readerId}`);
  }
  
  async markMessageAsDelivered(messageId, userId) {
    // Implement marking message as delivered
    logInfo(`Message delivered: ${messageId} to ${userId}`);
  }
  
  async canDeleteMessage(messageId, userId) {
    // Implement permission check
    return true;
  }
  
  async canEditMessage(messageId, userId) {
    // Implement permission check
    return true;
  }
  
  async deleteMessage(messageId) {
    // Implement message deletion
    logInfo(`Message deleted: ${messageId}`);
  }
  
  async updateMessage(messageId, newContent) {
    // Implement message update
    logInfo(`Message updated: ${messageId}`);
  }
  
  async createChatRoom(roomData) {
    // Implement room creation in database
    logInfo(`Chat room created: ${roomData.name}`);
    return { id: `room_${Date.now()}`, ...roomData };
  }
  
  async checkRoomAccess(roomId, userId) {
    // Implement room access check
    return true;
  }
  
  async getRoomHistory(roomId, limit = 50) {
    // Implement fetching room message history
    return [];
  }
  
  async getUnreadMessages(userId) {
    // Implement fetching unread messages
    return [];
  }
  
  async processFileUpload(fileInfo, userId) {
    // Implement file upload processing
    return {
      id: `file_${Date.now()}`,
      url: `/uploads/${fileInfo.filename}`,
      name: fileInfo.filename
    };
  }
  
  async getFileInfo(fileId) {
    // Implement fetching file info
    return null;
  }
  
  async checkFileAccess(fileId, userId) {
    // Implement file access check
    return true;
  }
}

module.exports = ChatSocket;