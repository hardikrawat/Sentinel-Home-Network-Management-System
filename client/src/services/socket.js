import { io } from 'socket.io-client';

/**
 * F04: Fixed two bugs in SocketService:
 * 1. listeners Map was keyed by event name, so multiple subscribers to same event would
 *    overwrite each other. Changed to Map<event, Set<callback>>.
 * 2. unsubscribe(event) removed ALL listeners for that event; now accepts specific callback.
 * F18: Added de-duplication guard during reconnect re-registration to prevent double-fires.
 */
class SocketService {
  constructor() {
    this.socket = null;
    // F04: listeners is now Map<eventName, Set<callback>> to support multiple subscribers
    this.listeners = new Map();
  }

  connect(onConnect, onDisconnect) {
    if (this.socket) return;

    this.socket = io({
      reconnectionAttempts: 10,
      reconnectionDelay: 2000
    });

    this.socket.on('connect', () => {
      console.log('WebSocket link connected.');
      if (onConnect) onConnect();

      // F18: Re-register listeners after reconnect — but clear existing socket listeners first
      // to prevent duplicates (socket.io recreates internal event emitter on reconnect)
      for (const [event, callbacks] of this.listeners.entries()) {
        // Remove all previous socket-level listeners for this event
        this.socket.off(event);
        // Re-add each unique callback once
        for (const cb of callbacks) {
          this.socket.on(event, cb);
        }
      }
    });

    this.socket.on('disconnect', () => {
      console.log('WebSocket link dropped.');
      if (onDisconnect) onDisconnect();
    });
  }

  subscribe(event, callback) {
    // F04: Add to the Set for this event (no duplicates within same event)
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);

    if (this.socket) {
      this.socket.on(event, callback);
    }
  }

  unsubscribe(event, callback) {
    // F04: Remove only the specific callback, not all listeners for the event
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
      if (this.listeners.get(event).size === 0) {
        this.listeners.delete(event);
      }
    }
    if (this.socket && callback) {
      this.socket.off(event, callback);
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
