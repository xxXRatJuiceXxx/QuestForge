import { lazy, Suspense } from 'react';
import { QueryStatus } from '@web/common/ui/QueryStatus.tsx';
import { skipToken, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { canonicalUuidSchema } from '@questforge/adventure-core';
import { withNavigate, type WithNavigateProps } from '@web/common/hooks/withNavigate.tsx';
import { getAdventureDraft } from '@web/common/api/adventure/draft/adventure-draft.api.ts';
import { appRouteTree } from '@web/common/router/router.config.tsx';
import '@web/adventures/editor/pages/adventure-editor-page.css';

const AdventureEditor = lazy(async () => {
  const { AdventureEditor } = await import('@web/adventures/editor/components/canvas/AdventureEditor.tsx');
  return { default: AdventureEditor };
});

interface AdventureEditorPageProps {
  userId: string;
}

function AdventureEditorPageElement({ userId, params }: AdventureEditorPageProps & WithNavigateProps<'adventureId'>) {
  const { data: adventureId } = canonicalUuidSchema.safeParse(params.adventureId);
  const { adventures } = appRouteTree.authenticated.children;
  const { isPending, data, isError, refetch } = useQuery({
    queryKey: ['adventures', userId, adventureId, 'draft'],
    queryFn: adventureId ? () => getAdventureDraft(adventureId) : skipToken,
  });

  return (
    <section className="adventure-editor-page" aria-labelledby="adventure-editor-heading">
      <div className="adventure-editor-page__header">
        <Link className="back" to={adventures.path}>
          <ArrowLeft size={17} aria-hidden="true" />К приключениям
        </Link>
        <h1 id="adventure-editor-heading">Редактор приключения</h1>
      </div>
      <div className="adventure-editor-page__canvas">
        {!adventureId ? (
          <QueryStatus error="Некорректный ID приключения" />
        ) : isPending ? (
          <QueryStatus />
        ) : isError ? (
          <QueryStatus error="Не удалось загрузить черновик" retry={() => void refetch()} />
        ) : (
          <Suspense fallback={<QueryStatus />}>
            <AdventureEditor key={userId + ':' + adventureId + ':' + data.draftRevision} adventureDraft={data} adventureId={adventureId} userId={userId} />
          </Suspense>
        )}
      </div>
    </section>
  );
}

export const AdventureEditorPage = withNavigate<AdventureEditorPageProps, 'adventureId'>(AdventureEditorPageElement);
