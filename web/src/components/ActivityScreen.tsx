'use client';

import type { ScreenProps } from '@kalantar-bahai/activity-ui';
import AppHeader from './AppHeader';
import Card from './Card';
import Page from './Page';

/** The activity screens' Screen: this app's header (‹, the title, the step under it) and a card for the step. */
export default function ActivityScreen({ title, onBack, backLabel, stay, meta, children }: ScreenProps) {
  return (
    <>
      <AppHeader title={title} subtitle={meta} backButton={{ label: backLabel, onClick: () => { if (!stay()) onBack(); } }} />
      <Page>
        <Card><div className="p-4">{children}</div></Card>
      </Page>
    </>
  );
}
