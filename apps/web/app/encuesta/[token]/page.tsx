import type { Metadata } from 'next';
import SurveyForm from './SurveyForm';

export const metadata: Metadata = {
  title: 'Encuesta — Natalia Vasquez Studio',
  description: '¿Cómo te fue en tu cita?',
  robots: { index: false, follow: false },
};

export default function SurveyPage({ params }: { params: { token: string } }) {
  return <SurveyForm token={params.token} />;
}
