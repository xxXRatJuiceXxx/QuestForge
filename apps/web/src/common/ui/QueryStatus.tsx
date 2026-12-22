import { LoaderCircle, RefreshCw } from 'lucide-react';
import { Button } from '@web/common/ui/Button.tsx';

export function QueryStatus({ error, retry }: { error?: string; retry?: VoidFunction }) {
  return (
    <div className="status" role={error ? 'alert' : 'status'}>
      {error || (
        <>
          <LoaderCircle className="spin" />
          Загрузка...
        </>
      )}
      {error && retry && (
        <Button variant="plain" onClick={retry}>
          <RefreshCw size={16} />
          Повторить
        </Button>
      )}
    </div>
  );
}
