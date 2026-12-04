import { Link } from 'react-router-dom';

// Общая точка входа: сотрудники открывают одну ссылку и выбирают свой раздел.
export default function HomePage() {
  return (
    <div className="home">
      <h1>Очередь заказов</h1>
      <p className="muted">Выберите раздел</p>
      <nav className="home-list" aria-label="Разделы">
        <Link to="/manager" className="home-item">
          <span className="home-name">Менеджер</span>
          <span className="muted small">Принимать заказы и менять очередь</span>
        </Link>
        <Link to="/shop" className="home-item">
          <span className="home-name">Цех</span>
          <span className="muted small">Отмечать заказы в работе и готовые</span>
        </Link>
      </nav>
      <p className="muted small">
        Экран для клиентов открывается отдельной ссылкой с ключом. Ключ и ссылку задаёт менеджер в разделе «Настройки».
      </p>
    </div>
  );
}
