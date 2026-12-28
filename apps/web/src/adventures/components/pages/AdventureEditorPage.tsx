import { QueryStatus } from '@web/common/ui/QueryStatus.tsx';
import { skipToken, useQuery } from '@tanstack/react-query';
import { withNavigate, type WithNavigateProps } from '@web/common/hooks/withNavigate.tsx';
import { AdventureEditor } from '@web/adventures/components/editor/AdventureEditor.tsx';
import { getAdventureDraft } from '@web/common/api/adventure/draft/adventure-draft.api.ts';

interface AdventureEditorPageProps {
  userId: string;
}

function AdventureEditorPageElement({ userId, params }: AdventureEditorPageProps & WithNavigateProps<'adventureId'>) {
  const { adventureId } = params;
  const { isPending, data, isError, refetch } = useQuery({
    queryKey: ['adventures', userId, adventureId, 'draft'],
    queryFn: adventureId ? () => getAdventureDraft(adventureId) : skipToken,
  });

  if (!adventureId) return <QueryStatus error="Некорректный ID приключения" />;
  if (isPending) return <QueryStatus />;
  if (isError && !data) return <QueryStatus error="Не удалось загрузить черновик" retry={() => void refetch()} />;
  return (
    <section className="adventure-editor-page">
      <AdventureEditor key={adventureId} adventureDraft={data} />
    </section>
  );
}

export const AdventureEditorPage = withNavigate<AdventureEditorPageProps, 'adventureId'>(AdventureEditorPageElement);
