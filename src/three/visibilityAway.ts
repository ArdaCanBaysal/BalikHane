export function watchVisibilityAway(onReturn: (seconds: number) => void): () => void {
  let hiddenAt: number | null = null;
  const handleVisibility = () => {
    if (document.hidden) {
      hiddenAt = Date.now();
    } else if (hiddenAt !== null) {
      const seconds = (Date.now() - hiddenAt) / 1000;
      hiddenAt = null;
      onReturn(seconds);
    }
  };
  document.addEventListener('visibilitychange', handleVisibility);
  return () => document.removeEventListener('visibilitychange', handleVisibility);
}
