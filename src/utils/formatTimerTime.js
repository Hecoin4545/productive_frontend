export function formatTimerTime(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value) => String(value).padStart(2, '0');
  const time = `${pad(minutes)}:${pad(seconds)}`;

  return hours > 0 ? `${pad(hours)}:${time}` : time;
}
