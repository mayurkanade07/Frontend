// type: 'success' | 'error' | 'info'. Errors use role="alert"; others are polite live regions.
export default function Alert({ type = 'info', children, className = '' }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${type} ${className}`.trim()} role={type === 'error' ? 'alert' : 'status'} aria-live={type === 'error' ? 'assertive' : 'polite'}>
      {children}
    </div>
  );
}
