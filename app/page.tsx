import raw from '../data/service.json';
import { dashboard, type RecordRow } from '../lib/metrics';
import DashboardView from './dashboard';

export default function Home() {
  return <DashboardView initialData={dashboard(raw as RecordRow[])} />;
}
