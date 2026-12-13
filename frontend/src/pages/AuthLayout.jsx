import Logo from "../components/Logo";
import "../styles/auth.css";

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth">
      <aside className="auth__aside on-dark">
        <Logo light />
        <div className="auth__pitch">
          <p className="auth__pitch-title">Message your customers under your own name.</p>
          <ul className="auth__points">
            <li>Send to one customer or paste a whole list, from the dashboard or the API.</li>
            <li>Ghana numbers in any format: 024…, 233… or +233…</li>
            <li>Test keys are free and send nothing. Live sends come from a prepaid GHS wallet.</li>
          </ul>
        </div>
        <p className="auth__aside-foot">SMS and phone verification for Ghana.</p>
      </aside>

      <main className="auth__main">
        <div className="auth__mobile-logo"><Logo /></div>
        <div className="auth__panel">
          <h1 className="auth__title">{title}</h1>
          {subtitle && <p className="auth__subtitle">{subtitle}</p>}
          {children}
          {footer && <p className="auth__footer">{footer}</p>}
        </div>
      </main>
    </div>
  );
}
