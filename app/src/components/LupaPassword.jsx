import { Link } from 'react-router-dom';

export default function LupaPassword() {
  return (
    <main style={{
      display: 'grid',
      placeItems: 'center',
      minHeight: '100vh',
      padding: '1.5rem',
      background: 'linear-gradient(135deg, #00363d, #035b71)',
      color: '#f8fafc',
    }}>
      <section style={{
        width: '100%',
        maxWidth: '28rem',
        padding: '2rem',
        borderRadius: '1rem',
        backgroundColor: '#0f2938',
      }}>
        <h1>Lupa Kata Sandi</h1>
        <p>Hubungi administrator KKF untuk memverifikasi akun dan memperbarui kata sandi Anda.</p>
        <Link to="/login" style={{ color: '#66e3e9' }}>Kembali ke halaman login</Link>
      </section>
    </main>
  );
}
