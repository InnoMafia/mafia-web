import { useEffect, useState } from 'react';

/**
 * Простой роутинг на hash (#/games, #/table): работает без настройки сервера
 * и при открытии собранного сайта прямо из папки.
 */
export function useHashRoute(): string {
  const read = () => window.location.hash.replace(/^#/, '') || '/';
  const [path, setPath] = useState(read);
  useEffect(() => {
    const onChange = () => {
      setPath(read());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return path;
}

export const navigate = (path: string) => {
  window.location.hash = path;
};
