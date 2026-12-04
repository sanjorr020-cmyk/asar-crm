import { Route, Routes } from 'react-router-dom';
import HomePage from './pages/HomePage';
import ManagerPage from './pages/ManagerPage';
import ShopPage from './pages/ShopPage';
import OfficePage from './pages/OfficePage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/manager" element={<ManagerPage />} />
      <Route path="/shop" element={<ShopPage />} />
      <Route path="/office" element={<OfficePage />} />
      <Route path="*" element={<div className="page-404">Страница не найдена</div>} />
    </Routes>
  );
}
