import { io } from 'socket.io-client';

class SocketService {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
  }

  connect(onConnect, onDisconnect) {
    if (this.socket) return;

    // Vite proxy handles socket.io connection redirection automatically
    this.socket = io({
      reconnectionAttempts: 10,
      reconnectionDelay: 2000
    });

    this.socket.on('connect', () => {
      console.log('WebSocket link connected.');
      if (onConnect) onConnect();
      
      // Re-register any lost listeners after link drop
      for (const [event, cb] of this.listeners.entries()) {
        this.socket.on(event, cb);
      }
    });

    this.socket.on('disconnect', () => {
      console.log('WebSocket link dropped.');
      if (onDisconnect) onDisconnect();
    });
  }

  subscribe(event, callback) {
    this.listeners.set(event, callback);
    if (this.socket) {
      this.socket.on(event, callback);
    }
  }

  unsubscribe(event) {
    this.listeners.delete(event);
    if (this.socket) {
      this.socket.off(event);
    }
  }

  emit(event, payload) {
    if (this.socket) {
      this.socket.emit(event, payload);
    }
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.listeners.clear();
    }
  }
}

const socketService = new SocketService();
export default socketService;
export { socketService };
