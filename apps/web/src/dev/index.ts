import React from 'react';
import { useInitial } from '@web/dev/useInitial';

const ComponentPreviews = React.lazy(() => import('@web/dev/previews'));

export { ComponentPreviews, useInitial };
