import { router } from 'expo-router';
import React from 'react';
import { TailorWizard } from '../components/training/TailorWizard';
import { toast } from '../lib/dialog';
import { useSettings } from '../providers/SettingsProvider';

/** Trénink na míru: otázky a hotový plán. */
export default function Tailored() {
  const { t } = useSettings();
  return (
    <TailorWizard
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/training'))}
      onDone={(id, started, saved) => {
        if (!started) return router.replace(`/plan/${id}`);
        toast(t(saved ? 'tr.oldSaved' : 'tm.started'));
        router.dismissTo('/training');
      }}
    />
  );
}
