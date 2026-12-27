import { useEffect, useState } from 'react';

export function useObjectUrl(file: Blob): string | null {
  const [current, setCurrent] = useState<{ file: Blob; url: string } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setCurrent({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return current?.file === file ? current.url : null;
}
