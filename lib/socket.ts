import { io, Socket } from 'socket.io-client';

class SocketService {
  private socket: Socket | null = null;
  private isConnected = false;

  connect() {
    if (this.socket?.connected) {
      return this.socket;
    }

    const getCookie = (name: string) => {
      const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'))
      return match ? decodeURIComponent(match[1]) : null
    }
    const token = typeof window !== 'undefined'
      ? localStorage.getItem('authToken') || getCookie('workerToken') || getCookie('authToken')
      : null

    this.socket = io(process.env.NODE_ENV === 'production'
      ? process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
      : 'http://localhost:3000', {
      transports: ['websocket', 'polling'],
      timeout: 20000,
      forceNew: true,
      auth: token ? { token } : {}
    });

    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket?.id);
      this.isConnected = true;
    });

    this.socket.on('disconnect', () => {
      console.log('Socket disconnected');
      this.isConnected = false;
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      this.isConnected = false;
    });

    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  sendLocationUpdate(data: {
    userId: string;
    workSessionId: string;
    latitude: number;
    longitude: number;
    accuracy?: number;
    altitude?: number;
    speed?: number;
    heading?: number;
    timestamp?: string;
    companyId: string;
  }) {
    if (!this.socket || !this.isConnected) {
      console.warn('Socket not connected, attempting to reconnect...');
      this.connect();
    }

    if (this.socket) {
      this.socket.emit('location-update', data);
    }
  }

  onLocationSaved(callback: (data: { success: boolean; id: string; timestamp: Date }) => void) {
    if (this.socket) {
      this.socket.on('location-saved', callback);
    }
  }

  onLocationError(callback: (data: { message: string; error?: string }) => void) {
    if (this.socket) {
      this.socket.on('location-error', callback);
    }
  }

  getSocket() {
    return this.socket;
  }

  isSocketConnected() {
    return this.isConnected && this.socket?.connected;
  }
}

// Create a singleton instance
const socketService = new SocketService();

export default socketService;
