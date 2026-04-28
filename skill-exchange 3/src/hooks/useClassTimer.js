
import { useState, useEffect } from 'react';

/**
 * useClassTimer Hook
 * Manages countdown timer for class start
 * 
 * Params:
 * - classDate: Date object or ISO string
 * - classTime: Time string (e.g., "14:30")
 * - duration: Duration in minutes
 * 
 * Returns:
 * - timeRemaining: Object { days, hours, minutes, seconds }
 * - hasStarted: Boolean - class has started
 * - isEnded: Boolean - class has ended
 * - progress: 0-100 percentage through the class
 */
export const useClassTimer = ({ classDate, classTime, duration = 60 }) => {
  const [timeRemaining, setTimeRemaining] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
  const [hasStarted, setHasStarted] = useState(false);
  const [isEnded, setIsEnded] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const calculateTime = () => {
      try {
        // Parse the date and time
        const [hours, minutes] = classTime.split(':').map(Number);
        const startDateTime = new Date(classDate);
        startDateTime.setHours(hours, minutes, 0, 0);

        // Calculate end time
        const endDateTime = new Date(startDateTime.getTime() + duration * 60000);

        const now = new Date();

        // Check if class has ended
        if (now >= endDateTime) {
          setIsEnded(true);
          setHasStarted(true);
          setProgress(100);
          return;
        }

        // Check if class has started
        if (now >= startDateTime && now < endDateTime) {
          setHasStarted(true);
          setIsEnded(false);

          // Calculate progress
          const totalDuration = endDateTime.getTime() - startDateTime.getTime();
          const elapsed = now.getTime() - startDateTime.getTime();
          const progressPercent = (elapsed / totalDuration) * 100;
          setProgress(Math.min(progressPercent, 100));

          // Time remaining in class
          const remainingMs = endDateTime.getTime() - now.getTime();
          const totalSeconds = Math.floor(remainingMs / 1000);
          setTimeRemaining({
            days: 0,
            hours: Math.floor(totalSeconds / 3600),
            minutes: Math.floor((totalSeconds % 3600) / 60),
            seconds: totalSeconds % 60,
          });
          return;
        }

        // Class hasn't started yet - show countdown to start
        setHasStarted(false);
        const diffMs = startDateTime.getTime() - now.getTime();
        const totalSeconds = Math.floor(diffMs / 1000);

        setTimeRemaining({
          days: Math.floor(totalSeconds / (3600 * 24)),
          hours: Math.floor((totalSeconds % (3600 * 24)) / 3600),
          minutes: Math.floor((totalSeconds % 3600) / 60),
          seconds: totalSeconds % 60,
        });
      } catch (err) {
        console.error('Error calculating time:', err);
      }
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);

    return () => clearInterval(interval);
  }, [classDate, classTime, duration]);

  return {
    timeRemaining,
    hasStarted,
    isEnded,
    progress,
    formattedTime: `${String(timeRemaining.hours).padStart(2, '0')}:${String(timeRemaining.minutes).padStart(2, '0')}:${String(timeRemaining.seconds).padStart(2, '0')}`,
  };
};
