import { redirect } from 'next/navigation';

// La landing pública vive en su propio repo (NVSLandingPage). Esta app es solo el panel.
export default function Home() {
  redirect('/agenda');
}
