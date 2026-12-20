import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <div style={{ padding: 'var(--s-6)', display: 'grid', gap: 'var(--s-3)' }}>
      <h1>Không có trang này</h1>
      <Link to="/">Về bàn giác</Link>
    </div>
  )
}
