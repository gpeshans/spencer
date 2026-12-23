'use client';

import { Download, LoaderCircle } from 'lucide-react';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { download } from '@/lib/download';

/** Downloads one of the app's own files, such as a report's PDF. */
export function DownloadButton({
  address,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'onClick' | 'disabled'> & { address: string }) {
  const [isPreparing, start] = useTransition();
  return (
    <Button
      variant="outline"
      {...props}
      disabled={isPreparing}
      onClick={() =>
        start(async () => {
          const { error } = await download(address);
          if (error) toast.error(error);
        })
      }
    >
      {isPreparing ? <LoaderCircle className="animate-spin" /> : <Download />}
      {children}
    </Button>
  );
}
