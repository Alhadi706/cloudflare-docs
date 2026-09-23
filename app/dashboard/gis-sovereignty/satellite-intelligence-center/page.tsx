'use client';
import dynamic from 'next/dynamic';
import { GisErrorBoundary } from '../components/GisErrorBoundary';

const SatelliteIntelLegacyShell = dynamic(
  () => import('./components/SatelliteIntelLegacyShell'),
  { ssr: false }
);

export default function SatelliteIntelligenceCenterPage() {
  return (
    <GisErrorBoundary title="تعذر تحميل مركز الاستخبارات الفضائية">
      <SatelliteIntelLegacyShell />
    </GisErrorBoundary>
  );
}
