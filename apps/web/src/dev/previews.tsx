import type { AdventureDraft } from '@questforge/adventure-core';
import { ComponentPreview, Previews } from '@react-buddy/ide-toolbox';
import { PaletteTree } from '@web/dev/palette';
import { App } from '@web/App.tsx';
import { AdventureEditor } from '@web/adventures/editor/components/canvas/AdventureEditor.tsx';
import { adventureDraftMock } from '@web/dev/mocks/adventure-draft.mock.ts';

function AdventureEditorPreview({ draft }: { draft: AdventureDraft }) {
  return (
    <div style={{ width: '100%', height: '100dvh' }}>
      <AdventureEditor adventureDraft={draft} adventureId="preview" userId="preview" reloadDraft={async () => draft} persistenceEnabled={false} />
    </div>
  );
}

const ComponentPreviews = () => {
  return (
    <Previews palette={<PaletteTree />}>
      <ComponentPreview path="/App">
        <App />
      </ComponentPreview>

      <ComponentPreview path="/AdventureEditor">
        <AdventureEditorPreview draft={adventureDraftMock} />
      </ComponentPreview>

      <ComponentPreview path="/AdventureEditorEmpty">
        <AdventureEditorPreview draft={{ draftRevision: 0, scenes: [], transitions: [] }} />
      </ComponentPreview>
    </Previews>
  );
};

export default ComponentPreviews;
