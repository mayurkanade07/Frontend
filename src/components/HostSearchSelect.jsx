import { useEffect, useRef, useState } from 'react';
import { searchHosts } from '../services/api.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';

/**
 * Type-ahead host picker (ARIA combobox + listbox).
 * value: { id, fullName } | null. onChange receives the selected host or null.
 */
export default function HostSearchSelect({ id, value, onChange, onBlur, disabled = false, invalid = false, describedBy }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [hosts, setHosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef(null);
  const debouncedQuery = useDebouncedValue(query, 300);
  const listId = `${id}-listbox`;

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    searchHosts(debouncedQuery.trim())
      .then((result) => {
        if (cancelled) return;
        setHosts(Array.isArray(result) ? result : []);
        setActiveIndex(-1);
      })
      .catch(() => {
        if (!cancelled) {
          setHosts([]);
          setFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, open]);

  function select(host) {
    onChange(host);
    setQuery('');
    setOpen(false);
  }

  function clear() {
    onChange(null);
    setQuery('');
    // Wait for the input to be rendered again before focusing it.
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) setOpen(true);
      else if (hosts.length) setActiveIndex((i) => (i + 1) % hosts.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (open && hosts.length) setActiveIndex((i) => (i <= 0 ? hosts.length - 1 : i - 1));
    } else if (event.key === 'Enter') {
      if (open && activeIndex >= 0 && hosts[activeIndex]) {
        event.preventDefault(); // do not submit the form while choosing
        select(hosts[activeIndex]);
      }
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        setOpen(false);
      }
    }
  }

  if (value) {
    return (
      <div className="host-selected" id={id} role="group" aria-label="Selected host" aria-describedby={describedBy}>
        <span className="host-selected-name">{value.fullName}</span>
        {!disabled && (
          <button type="button" className="btn btn-secondary btn-small" onClick={clear} aria-label="Clear selected host">
            Clear
          </button>
        )}
      </div>
    );
  }

  const isSearching = loading || query.trim() !== debouncedQuery.trim();

  return (
    <div className="combobox">
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-activedescendant={open && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
        placeholder="Type to search hosts"
        value={query}
        disabled={disabled}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          if (onBlur) onBlur();
        }}
        onKeyDown={handleKeyDown}
      />
      {open && (
        <ul className="combobox-list" id={listId} role="listbox" aria-label="Hosts">
          {isSearching && <li className="combobox-status" role="presentation">Searching...</li>}
          {!isSearching && failed && <li className="combobox-status" role="presentation">Unable to load hosts.</li>}
          {!isSearching && !failed && hosts.length === 0 && (
            <li className="combobox-status" role="presentation">No hosts found</li>
          )}
          {!isSearching &&
            hosts.map((host, index) => (
              <li
                key={host.id}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={index === activeIndex ? 'combobox-option active' : 'combobox-option'}
                // mousedown (not click) so the input's blur does not close the list first
                onMouseDown={(e) => {
                  e.preventDefault();
                  select(host);
                }}
              >
                {host.fullName}
                {host.department ? <span className="muted"> - {host.department}</span> : null}
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
