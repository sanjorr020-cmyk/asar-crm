import { Outlet } from 'react-router-dom';
import CrmTabs from '../components/CrmTabs';

export default function CrmLayout({ role }: { role: string | null }) {
  return (
    <div>
      <CrmTabs role={role} />
      <div className="main-body"><Outlet /></div>
    </div>
  );
}
