// frontend/src/hooks/useMessageLimit.js
// ✅ Custom hook for message limit management

import { useState, useEffect, useCallback } from 'react';
import { BASE_URL } from '../services/api';

export const useMessageLimit = (email1, email2) => {
  const [messageCount, setMessageCount] = useState(0);
  const [limit, setLimit] = useState(3);
  const [isLimited, setIsLimited] = useState(false);
  const [remaining, setRemaining] = useState(3);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // ✅ Check message limit
  const checkLimit = useCallback(async () => {
    if (!email1 || !email2) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const res = await fetch(
        `${BASE_URL}/check-message-limit?email1=${email1}&email2=${email2}`
      );

      const data = await res.json();

      if (data.success) {
        setMessageCount(data.messageCount);
        setLimit(data.limit);
        setIsLimited(data.isLimited);
        setRemaining(data.remaining);
      } else {
        setError(data.message || 'Failed to check limit');
      }
    } catch (err) {
      console.error('Check message limit error:', err);
      setError('Failed to check message limit');
    } finally {
      setLoading(false);
    }
  }, [email1, email2]);

  // ✅ Auto-check limit on mount and when emails change
  useEffect(() => {
    checkLimit();
    const interval = setInterval(checkLimit, 10000); // Check every 10 seconds
    return () => clearInterval(interval);
  }, [checkLimit]);

  // ✅ Increment count locally (optimistic update)
  const incrementCount = useCallback(() => {
    setMessageCount((prev) => {
      const newCount = prev + 1;
      setRemaining(Math.max(0, limit - newCount));
      setIsLimited(newCount >= limit);
      return newCount;
    });
  }, [limit]);

  // ✅ Check if can send message
  const canSendMessage = !isLimited;

  return {
    messageCount,
    limit,
    isLimited,
    remaining,
    loading,
    error,
    checkLimit,
    incrementCount,
    canSendMessage
  };
};

export default useMessageLimit;
