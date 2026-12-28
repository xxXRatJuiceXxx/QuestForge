import { ComponentPreview, Previews } from '@react-buddy/ide-toolbox';
import { PaletteTree } from '@web/dev/palette';
import { App } from '@web/App.tsx';
import { AdventureEditor } from '@web/adventures/components/editor/AdventureEditor.tsx';
import { adventureDraftMock } from '@web/dev/mocks/adventure-draft.mock.ts';

const ComponentPreviews = () => {
  return (
    <Previews palette={<PaletteTree />}>
      <ComponentPreview path="/App">
        <App />
      </ComponentPreview>

      <ComponentPreview path="/AdventureEditor">
        <div style={{ width: '100%', height: '100dvh' }}>
          <AdventureEditor adventureDraft={adventureDraftMock} />
        </div>
      </ComponentPreview>

      <ComponentPreview path="/AdventureEditorEmpty">
        <div style={{ width: '100%', height: '100dvh' }}>
          <AdventureEditor
            adventureDraft={{
              draftRevision: 0,
              scenes: [],
              transitions: [],
            }}
          />
        </div>
      </ComponentPreview>
      <ComponentPreview path="/AdventureEditor">
        <AdventureEditor adventureDraft={adventureDraftMock}/>
      </ComponentPreview>
    </Previews>
  );
};

export default ComponentPreviews;
