import Icon from './Icon';
import Button from './Button';

/**
 * Visible failure state for live-data sections. Shown whenever the backend
 * is unreachable or errors — never silently replaced with static data.
 */
export default function DataError({ message, onRetry, title = "Couldn't load live data" }) {
  return (
    <div className="empty-state" role="alert">
      <Icon name="AlertCircle" size={40} />
      <h3>{title}</h3>
      <p>{message || 'The catalog service did not respond. Check that the backend is running, then retry.'}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry} icon={<Icon name="Zap" size={16} />}>
          Retry
        </Button>
      )}
    </div>
  );
}
