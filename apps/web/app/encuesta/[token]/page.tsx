import type { Metadata } from 'next';
import SurveyForm from './SurveyForm';

export const metadata: Metadata = {
  title: 'Encuesta — Natalia Vasquez Studio',
  description: '¿Cómo te fue en tu cita?',
  robots: { index: false, follow: false },
};

export default async function SurveyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <SurveyForm token={token} />;
}
