import { useEffect } from 'react';
import socketService from '../services/socket';

export const useSocket = (event, callback) => {
  useEffect(() => {
    socketService.subscribe(event, callback);
    return () => {
      socketService.unsubscribe(event);
    };
  }, [event, callback]);
};

export default useSocket;
