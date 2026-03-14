import { useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { Trophy, AlertTriangle } from 'lucide-react';

// Component to manage push notification subscriptions and display
const PointsNotificationManager = ({ currentUser, API, wsManager }) => {
  const hasRequestedPermission = useRef(false);

  // Request notification permission on mount (for admin users first)
  useEffect(() => {
    if (!currentUser || hasRequestedPermission.current) return;
    
    const requestPermission = async () => {
      if (!('Notification' in window)) {
        console.log('Browser does not support notifications');
        return;
      }

      if (Notification.permission === 'default') {
        // Only prompt for admin first, others will see a settings option
        if (currentUser.role === 'admin') {
          const permission = await Notification.requestPermission();
          console.log('Notification permission:', permission);
        }
      }
      hasRequestedPermission.current = true;
    };

    requestPermission();
  }, [currentUser]);

  // Subscribe to push notifications
  const subscribeToNotifications = useCallback(async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      console.log('Push messaging not supported');
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.error('Notification permission denied');
        return false;
      }

      const registration = await navigator.serviceWorker.ready;
      
      // Check if already subscribed
      let subscription = await registration.pushManager.getSubscription();
      
      if (!subscription) {
        // Generate VAPID key - in production, get from backend
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'
          )
        });
      }

      // Register with backend
      await fetch(`${API}/push/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          keys: {
            p256dh: arrayBufferToBase64(subscription.getKey('p256dh')),
            auth: arrayBufferToBase64(subscription.getKey('auth'))
          },
          rep_id: currentUser.id
        })
      });

      toast.success('Push notifications enabled!');
      return true;
    } catch (error) {
      console.error('Push subscription error:', error);
      toast.error('Failed to enable notifications');
      return false;
    }
  }, [API, currentUser]);

  // Listen for WebSocket messages for real-time notifications
  useEffect(() => {
    if (!wsManager) return;

    const handleMessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        // Handle points notification
        if (data.type === 'points_notification') {
          showPointsToast(data.notification);
        }
      } catch (e) {
        // Not JSON, ignore
      }
    };

    // Add listener if wsManager has addEventListener
    if (wsManager.addEventListener) {
      wsManager.addEventListener('message', handleMessage);
      return () => wsManager.removeEventListener('message', handleMessage);
    }
  }, [wsManager]);

  return null; // This is a utility component, no UI
};

// Show a toast notification for points changes
export const showPointsToast = (notification) => {
  const isPositive = notification.data?.points > 0 || notification.points > 0;
  const points = notification.data?.points || notification.points;
  const repName = notification.data?.rep_name || notification.rep_name;
  const reason = notification.data?.reason || notification.reason;

  if (isPositive) {
    toast.success(
      <div className="flex items-center gap-3">
        <Trophy className="w-5 h-5 text-yellow-500" />
        <div>
          <p className="font-semibold text-green-500">+{Math.abs(points).toLocaleString()} points</p>
          <p className="text-sm text-zinc-400">{repName} - {reason}</p>
        </div>
      </div>,
      {
        duration: 5000,
        position: 'top-right',
      }
    );
  } else {
    toast.error(
      <div className="flex items-center gap-3">
        <AlertTriangle className="w-5 h-5 text-red-500" />
        <div>
          <p className="font-semibold text-red-500">-{Math.abs(points).toLocaleString()} points</p>
          <p className="text-sm text-zinc-400">{repName} - {reason}</p>
        </div>
      </div>,
      {
        duration: 5000,
        position: 'top-right',
      }
    );
  }
};

// Send points notification via API
export const sendPointsNotification = async (API, repId, repName, points, reason, team = null) => {
  try {
    const response = await fetch(`${API}/push/notify/points`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rep_id: repId,
        rep_name: repName,
        points: points,
        reason: reason,
        team: team
      })
    });
    
    const data = await response.json();
    
    // Show local toast for all users
    if (data.success && data.notification) {
      showPointsToast(data.notification);
      
      // Also show browser notification if permission granted
      if (Notification.permission === 'granted') {
        new Notification(data.notification.title, {
          body: data.notification.body,
          icon: '/logo192.png',
          tag: 'turf-war-points',
        });
      }
    }
    
    return data;
  } catch (error) {
    console.error('Error sending points notification:', error);
    return null;
  }
};

// Helper functions
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64(buffer) {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

export default PointsNotificationManager;
