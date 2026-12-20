/**
 * Piece colours are named after textile dyes. Muted on purpose: they sit on the fabric
 * and must not compete with the red of a violation or the chalk of a selection.
 */
export const DYES = [
  { name: 'Chàm', fill: '#5873a8', edge: '#2f4778' },
  { name: 'Củ nâu', fill: '#a8735a', edge: '#6e4533' },
  { name: 'Lá bàng', fill: '#8a9a62', edge: '#566238' },
  { name: 'Mặc nưa', fill: '#56606e', edge: '#2e3641' },
  { name: 'Nghệ', fill: '#cfa64a', edge: '#8a6a1e' },
  { name: 'Sim', fill: '#8a6188', edge: '#573a56' },
  { name: 'Rêu', fill: '#4f8578', edge: '#2c574d' },
  { name: 'Gạch', fill: '#b86a4b', edge: '#7a3d25' },
  { name: 'Lam nhạt', fill: '#8fb0cf', edge: '#4f7698' },
  { name: 'Hồng đào', fill: '#c98f8f', edge: '#8c5252' },
  { name: 'Ô liu', fill: '#9c9a52', edge: '#64622a' },
  { name: 'Đất', fill: '#9d8a72', edge: '#665640' },
  { name: 'Tím than', fill: '#6c6aa8', edge: '#423f76' },
  { name: 'Ngọc', fill: '#6aa79a', edge: '#3a6f63' },
  { name: 'Mận', fill: '#a35d74', edge: '#6b3348' },
  { name: 'Tro', fill: '#9aa3a8', edge: '#5f686d' },
] as const

export const dyeAt = (i: number) => DYES[((i % DYES.length) + DYES.length) % DYES.length]
