import { Navigate, Route, Routes } from 'react-router-dom';

// Заглушка: экраны очереди добавляются в следующих шагах.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/manager" replace />} />
      <Route path="*" element={<div style={{ padding: 24 }}>Очередь заказов: экраны в разработке</div>} />
    </Routes>
  );
}
